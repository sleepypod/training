"""Convert a wearable's raw night into wearable-capture-v1, and validate such a file.

A capture is what a ring or band recorded itself: heartbeats, movement windows,
orientation and skin temperature. It is a reference to compare the pod with, never a
stage-model feature and never a stage label (docs/wearable-capture.md). Nothing is
averaged, repaired or dropped here except rows the device could not date reliably.
"""
import argparse
from contextlib import contextmanager
import csv
from datetime import datetime, timedelta
import hashlib
import io
import json
import math
from pathlib import Path
import zipfile

import capture_common as cc

VERSION = 'wearable-capture-v1'
# rrMs outside these bounds cannot be a heartbeat interval at all; `artifact` says which are plausible.
RR_BOUNDS_MS = (100, 10_000)
ARTIFACTS = (None, 'range', 'jump', 'device')
STREAMS = {
    # stream: (time column, required columns, True when rows are windows of windowSeconds ending at the time)
    'beats': ('tMs', ('rrMs', 'artifact'), False),
    'movement': ('endMs', ('activity',), True),
    'orientation': ('endMs', ('xG', 'yG', 'zG'), True),
    'temperature': ('tMs', ('sensor', 'tempC'), False),
}
OURA_FILES = ('rr_intervals', 'sleep_movement_30s', 'motion_30s', 'skin_temperature')
# Only rows dated between two phone synchronisations (~1 s) are kept.
OURA_CLOCK = 'anchor'


def parse(doc):
    """Validate a capture and return it. Optional cells may be null; a missing reading is never zero."""
    if not isinstance(doc, dict) or doc.get('version') != VERSION:
        raise ValueError('Unsupported wearable capture version')
    device = doc.get('device')
    if not isinstance(device, dict):
        raise ValueError('device: expected object')
    for key in ('kind', 'vendor'):
        cc.text(device.get(key), f'device.{key}')
    start = cc.number(doc.get('recordedFromMs'), 'recordedFromMs', 0, True)
    end = cc.number(doc.get('recordedToMs'), 'recordedToMs', 0, True)
    if end <= start:
        raise ValueError('Empty or reversed recording')
    offset = cc.number(doc.get('utcOffsetSeconds'), 'utcOffsetSeconds', integer=True)
    if doc.get('timeZone') is not None and datetime.fromtimestamp(start / 1000, cc.zone(doc['timeZone'])).utcoffset().total_seconds() != offset:
        raise ValueError('UTC offset disagrees with recorded time zone')
    clock = doc.get('clock')
    if not isinstance(clock, dict):
        raise ValueError('clock: expected object')
    cc.text(clock.get('source'), 'clock.source')
    cc.number(clock.get('uncertaintyMs'), 'clock.uncertaintyMs', 0)
    streams = doc.get('streams')
    if not isinstance(streams, dict) or not streams or set(streams) - set(STREAMS):
        raise ValueError('streams: expected at least one of ' + ', '.join(STREAMS))
    for name, stream in streams.items():
        time, required, windowed = STREAMS[name]
        if not isinstance(stream, dict):
            raise ValueError(f'{name}: expected object')
        columns = {k: v for k, v in stream.items() if isinstance(v, list)}
        if any(k not in columns for k in (time, *required)) or len({len(v) for v in columns.values()}) != 1:
            raise ValueError(f'{name}: missing or mismatched columns')
        if set(stream) - set(columns) - {'windowSeconds', 'activityUnit', 'timeIs'}:
            raise ValueError(f'{name}: unknown field')
        if windowed:
            cc.number(stream.get('windowSeconds'), f'{name}.windowSeconds', 1)
        previous = None
        for t in columns[time]:
            cc.number(t, f'{name}.{time}', 0, True)
            if not start <= t <= end or previous is not None and t < previous:
                raise ValueError(f'{name}: times outside the recording or out of order')
            previous = t
        for key, values in columns.items():
            if key == time:
                continue
            for value in values:
                if key == 'artifact':
                    if value not in ARTIFACTS:
                        raise ValueError('beats.artifact: expected null, range, jump or device')
                elif value is not None or key in required:
                    cc.number(value, f'{name}.{key}')
        if name == 'beats' and any(not RR_BOUNDS_MS[0] <= rr <= RR_BOUNDS_MS[1] for rr in columns['rrMs']):
            raise ValueError('beats.rrMs: not a heartbeat interval')
        if name == 'temperature' and any(not 0 <= v <= 60 for v in columns['tempC']):
            raise ValueError('temperature.tempC: expected degrees Celsius')
    return doc


def night_key(doc, zone):
    # Noon-to-noon local night, as for Watch motion.
    return (datetime.fromtimestamp(doc['recordedFromMs'] / 1000, cc.zone(zone)) - timedelta(hours=12)).date().isoformat()


@contextmanager
def oura_file(path, name):
    """One CSV of an Oura research export, read from the ZIP or folder without extracting anything."""
    path = Path(path)
    if path.is_dir():
        matches = [p for p in path.rglob(name) if p.is_file()]
        if len(matches) != 1:
            raise ValueError(f'Export must contain exactly one {name}')
        with matches[0].open(newline='') as stream:
            yield stream
        return
    with zipfile.ZipFile(path) as archive:
        matches = [n for n in archive.namelist() if n == name or n.endswith('/' + name)]
        if len(matches) != 1:
            raise ValueError(f'Export must contain exactly one {name}')
        with archive.open(matches[0]) as raw:
            yield io.TextIOWrapper(raw, newline='')


def oura_rows(path, name):
    """(kept rows sorted by time, rows dropped for an unreliable clock)."""
    with oura_file(path, name + '.csv') as stream:
        rows = list(csv.DictReader(stream))
    kept = [r for r in rows if r['clock_source'] == OURA_CLOCK]
    for row in kept:
        row['ms'] = round(float(row['unix_s']) * 1000)
    return sorted(kept, key=lambda r: r['ms']), len(rows) - len(kept)


def optional(value):
    return None if value == '' else float(value)


def from_oura(path, time_zone=None):
    """wearable-capture-v1 from an Oura research export (format version 1), ring serial left out."""
    with oura_file(path, 'manifest.json') as stream:
        manifest = json.load(stream)
    if manifest.get('export_version') != 1:
        raise ValueError('Unsupported Oura research export version')
    rows, dropped = {}, {}
    for name in OURA_FILES:
        rows[name], dropped[name] = oura_rows(path, name)
    beats, movement, motion, temperature = (rows[name] for name in OURA_FILES)
    streams = {}
    if beats:
        streams['beats'] = {'tMs': [r['ms'] for r in beats], 'rrMs': [float(r['rr_ms']) for r in beats],
                            'artifact': [r['artifact'] or None for r in beats], 'amplitude': [optional(r['amplitude']) for r in beats]}
    if movement:
        # The export does not say whether a row's time starts or ends its window; the ring writes a window once it has closed.
        streams['movement'] = {'windowSeconds': 30, 'timeIs': 'window end (assumed)', 'activityUnit': 'g, mean amplitude deviation',
                               'endMs': [r['ms'] for r in movement], 'activity': [float(r['mad_mean_g']) for r in movement],
                               **{key: [optional(r[column]) for r in movement] for key, column in [
                                   ('activityMax', 'mad_max_g'), ('activityIqr', 'mad_iqr_g'), ('angleChangeMean', 'finger_angle_mean'),
                                   ('angleChangeMax', 'finger_angle_max'), ('angleChangeIqr', 'finger_angle_iqr')]}}
    if motion:
        streams['orientation'] = {'windowSeconds': 30, 'timeIs': 'window end (assumed)', 'endMs': [r['ms'] for r in motion],
                                  # About 1/1000 g per count, by the export's README.
                                  **{key: [float(r[column]) / 1000 for r in motion] for key, column in [('xG', 'avg_x'), ('yG', 'avg_y'), ('zG', 'avg_z')]},
                                  'movingSeconds': [optional(r['motion_seconds']) for r in motion]}
    if temperature:
        streams['temperature'] = {'tMs': [r['ms'] for r in temperature], 'sensor': [int(r['sample_in_packet']) for r in temperature],
                                  'tempC': [float(r['temp_c']) for r in temperature]}
    if not streams:
        raise ValueError('Export has no rows with a synchronised clock')
    times = [t for name, stream in streams.items() for t in stream[STREAMS[name][0]]]
    ring = manifest.get('ring', {})
    source = Path(path)
    return parse({
        'version': VERSION,
        'device': {'kind': 'ring', 'vendor': 'Oura', 'hardware': ring.get('hardware') or None, 'firmware': ring.get('firmware') or None},
        'source': {'format': 'oura-research-export', 'formatVersion': 1, 'droppedUnsynchronisedRows': dropped,
                   **({'sha256': hashlib.sha256(source.read_bytes()).hexdigest()} if source.is_file() else {})},
        'recordedFromMs': min(times), 'recordedToMs': max(times),
        'utcOffsetSeconds': round(float(manifest['window']['tz_offset_hours']) * 3600), 'timeZone': time_zone,
        # Beats share one timestamp per packet and are placed by walking the intervals back from it.
        'clock': {'source': 'phone synchronisation', 'uncertaintyMs': 1000},
        'streams': streams})


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('export', help='Oura research export ZIP or folder')
    ap.add_argument('--timezone', help='IANA zone of the recording; must agree with the export\'s fixed offset')
    ap.add_argument('--out', required=True)
    args = ap.parse_args(argv)
    doc = from_oura(cc.data_path(args.export), args.timezone)
    out = cc.data_path(args.out)
    if out.exists():
        raise ValueError('Output already exists')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, allow_nan=False))
    hours = (doc['recordedToMs'] - doc['recordedFromMs']) / 3.6e6
    print(f'{doc["device"]["vendor"]} {doc["device"]["kind"]} · {hours:.1f} h · ' + ', '.join(
        f'{len(stream[STREAMS[name][0]])} {name}' for name, stream in doc['streams'].items()))


if __name__ == '__main__':
    main()
