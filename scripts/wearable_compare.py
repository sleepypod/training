"""Compare one wearable-capture-v1 night with what the pod stored, and with the Watch when given.

The wearable is a second device, not ground truth: every figure is agreement between
two estimates. Heart rate and HRV are computed from each device's own beat intervals
with one rule for both, over the same seconds. Nothing here becomes a stage-model
feature or a stage label, and locked holdout nights are refused.

Rules below were fixed before any result was seen. Descriptive, one participant.
"""
import argparse
from bisect import bisect_left
from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
from pathlib import Path
import sqlite3
import sys

import numpy as np
from scipy.stats import spearmanr

sys.path.insert(0, str(Path(__file__).resolve().parent))
import capture_common as cc
from hashing import file_sha256
import holdout
from run_history import register_output
import wearable_capture as wc

VERSION = 'wearable-report-v1'
# Intervals outside this range are not normal beats on either device (the ring export's own `range` rule).
NN_BOUNDS_MS = (300, 2000)
# Short-term HRV is defined on 5-minute recordings (Task Force of the ESC and NASPE 1996).
HRV_WINDOW_S = 300
# A window counts only when valid intervals cover this share of it, on both devices.
MIN_RATE_COVERAGE = .5
MIN_HRV_COVERAGE = .5
# The pod's window heart rate covers the 30 s before its timestamp (core docs/piezo-processor.md, HR_WINDOW_S).
POD_HR_WINDOW_S = 30
# A point Watch heart-rate sample is compared with the wearable's rate over this many seconds around it.
POINT_WINDOW_S = 60
# A beat timed further after the one before it than its own interval plus this is not its neighbour: rows are missing between them.
CHAIN_SLACK_MS = 2000
LAGS_MINUTES = (-2, -1, 0, 1, 2)


def wearable_intervals(beats):
    """(endMs, rrMs, linked) for plausible beats; linked when the beat before it in the stream was plausible and adjacent."""
    out, previous, last = [], False, None
    for t, rr, artifact in zip(beats['tMs'], beats['rrMs'], beats['artifact']):
        ok = artifact is None and NN_BOUNDS_MS[0] <= rr <= NN_BOUNDS_MS[1]
        if ok:
            out.append((t, rr, previous and t - last <= rr + CHAIN_SLACK_MS))
        previous, last = ok, t
    return out


def pod_intervals(rows):
    """(endMs, rrMs, linked) from heartbeats rows (minute start in s, beat offsets in ms, null for a break).

    A missing minute is a break. The pod has already rejected artifacts as breaks; the same
    plausible range as the wearable is applied on top.
    """
    out, last, linked, expected = [], None, False, None
    for timestamp, beats in rows:
        if expected is not None and timestamp != expected:
            last, linked = None, False
        expected = timestamp + 60
        for offset in beats:
            if offset is None:
                last, linked = None, False
                continue
            t = timestamp * 1000 + offset
            if last is not None and NN_BOUNDS_MS[0] <= t - last <= NN_BOUNDS_MS[1]:
                out.append((t, t - last, linked))
                linked = True
            else:
                linked = False
            last = t
    return out


class Intervals:
    def __init__(self, rows):
        self.rows = rows
        self.ends = [r[0] for r in rows]

    def within(self, a, b):
        """Intervals lying wholly inside [a, b) ms."""
        rows = self.rows[bisect_left(self.ends, a):bisect_left(self.ends, b)]
        return [r for r in rows if r[0] - r[1] >= a]

    def rate(self, a, b):
        """Beats per minute over [a, b) ms, or None below the coverage rule."""
        rr = [r[1] for r in self.within(a, b)]
        return 60000 * len(rr) / sum(rr) if sum(rr) >= MIN_RATE_COVERAGE * (b - a) else None

    def hrv(self, a, b):
        """RMSSD over adjacent normal intervals and SDNN over all of them, in ms, or None below the coverage rule."""
        rows = self.within(a, b)
        rr = [r[1] for r in rows]
        # A successive difference needs both intervals inside the window and nothing rejected between them.
        diffs = [rows[i][1] - rows[i - 1][1] for i in range(1, len(rows)) if rows[i][2]]
        if sum(rr) < MIN_HRV_COVERAGE * (b - a) or len(diffs) < 2:
            return None
        return {'rmssd': math.sqrt(sum(d * d for d in diffs) / len(diffs)), 'sdnn': float(np.std(rr, ddof=1)),
                'coverage': sum(rr) / (b - a)}


def finite(value):
    return float(value) if np.isfinite(value) else None


def rank(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    return None if len(a) < 3 or a.std() == 0 or b.std() == 0 else finite(spearmanr(a, b).statistic)


def agreement(pairs):
    """pairs of (value, reference): bias is value − reference."""
    if len(pairs) < 3:
        return None
    value, reference = np.asarray(pairs, float).T
    error = value - reference
    constant = value.std() == 0 or reference.std() == 0
    return {'n': len(pairs), 'bias': float(error.mean()), 'mae': float(np.abs(error).mean()),
            'p90': float(np.sort(np.abs(error))[math.ceil(.9 * len(error)) - 1]),
            'pearson': None if constant else finite(np.corrcoef(value, reference)[0, 1]), 'spearman': rank(value, reference)}


def rank_only(pairs):
    return {'n': len(pairs), 'spearman': rank(*zip(*pairs))} if len(pairs) >= 3 else None


def window_mean(times, values, a, b):
    """Mean of readings timed in [a, b), ignoring nulls; None when there are none."""
    inside = [v for v in values[bisect_left(times, a):bisect_left(times, b)] if v is not None]
    return float(np.mean(inside)) if inside else None


def lag_check(rows, key_a, key_b):
    """Spearman of two per-minute series with the second shifted by whole minutes: a clock or epoch-edge check."""
    by_minute = {r['t']: r for r in rows}
    out = {}
    for lag in LAGS_MINUTES:
        pairs = [(r[key_a], by_minute[r['t'] + 60 * lag][key_b]) for r in rows
                 if r[key_a] is not None and r['t'] + 60 * lag in by_minute and by_minute[r['t'] + 60 * lag][key_b] is not None]
        out[str(lag)] = rank(*zip(*pairs)) if len(pairs) >= 3 else None
    return out


def angle(x, y, z):
    """Angle of the device z-axis to the horizontal plane, degrees (van Hees et al. 2015)."""
    return math.degrees(math.atan2(z, math.hypot(x, y)))


def compare(capture, db, side, zone, watch_vitals=None, watch_stages=None, watch_motion=None):
    capture = wc.parse(capture)
    # The night's name decides the holdout, so the zone must be the capture's own.
    if capture.get('timeZone') not in (None, zone) or datetime.fromtimestamp(
            capture['recordedFromMs'] / 1000, cc.zone(zone)).utcoffset().total_seconds() != capture['utcOffsetSeconds']:
        raise ValueError('Time zone disagrees with the capture')
    streams = capture['streams']
    if 'beats' not in streams:
        raise ValueError('Capture has no beats to compare')
    ring = Intervals(wearable_intervals(streams['beats']))
    if not ring.rows:
        raise ValueError('Capture has no plausible beats')
    record = db.execute(
        'select id, entered_bed_at, left_bed_at from sleep_records where side=? and entered_bed_at<? and left_bed_at>? '
        'order by min(left_bed_at, ?) - max(entered_bed_at, ?) desc limit 1',
        (side, ring.ends[-1] / 1000, ring.ends[0] / 1000, ring.ends[-1] / 1000, ring.ends[0] / 1000)).fetchone()
    if not record:
        raise ValueError('No pod sleep record on this side overlaps the capture')
    start, end = max(record[1], math.ceil(ring.ends[0] / 1000)), min(record[2], ring.ends[-1] // 1000)
    # Noon-to-noon local night of the compared sleep, not of the capture's first row: a ring also records by day.
    night = (datetime.fromtimestamp(start, cc.zone(zone)) - timedelta(hours=12)).date().isoformat()
    if holdout.locked(night):
        raise ValueError(f'{night} is a locked holdout night; no comparison may read it')
    vitals = db.execute('select timestamp, heart_rate, hrv, breathing_rate from vitals where side=? and timestamp>=? and timestamp<=? order by timestamp',
                        (side, start, end)).fetchall()
    pod = Intervals(pod_intervals([(t, json.loads(beats)) for t, beats in db.execute(
        'select timestamp, beats from heartbeats where side=? and timestamp>=? and timestamp<? order by timestamp', (side, start - 60, end))]))
    pod_movement = db.execute('select timestamp, total_movement from movement where side=? and timestamp>=? and timestamp<=? order by timestamp',
                              (side, start, end)).fetchall()
    bed = db.execute(f'select timestamp, {side}_center_temp from bed_temp where timestamp>=? and timestamp<=? order by timestamp', (start, end)).fetchall()

    movement = streams.get('movement')
    move_t = movement and [t - movement['windowSeconds'] * 500 for t in movement['endMs']]  # window midpoints
    orientation = streams.get('orientation')
    orient_t = orientation and [t - orientation['windowSeconds'] * 500 for t in orientation['endMs']]
    orient_angle = orientation and [angle(*v) for v in zip(orientation['xG'], orientation['yG'], orientation['zG'])]
    temperature = streams.get('temperature')
    labels = sorted((r for doc in watch_motion or [] for r in doc['labels'] if start * 1000 <= r['startMs'] < end * 1000),
                    key=lambda r: r['startMs'])
    label_t = [r['startMs'] for r in labels]
    label_moving, label_angle = [r['movingFraction'] for r in labels], [r.get('angleDeg') for r in labels]

    # One row per Unix minute inside both the sleep record and the capture's beats.
    minutes = []
    for t in range(-(-start // 60) * 60, end - 59, 60):
        a, b = t * 1000, (t + 60) * 1000
        minutes.append({
            't': t, 'ringHr': ring.rate(a, b), 'podBeatHr': pod.rate(a, b),
            'ringActivity': window_mean(move_t, movement['activity'], a, b) if movement else None,
            'ringAngle': window_mean(orient_t, orient_angle, a, b) if orientation else None,
            'ringTemp': float(np.median(temperature['tempC'][bisect_left(temperature['tMs'], a):bisect_left(temperature['tMs'], b)] or [np.nan])) if temperature else None,
            'watchMoving': window_mean(label_t, label_moving, a, b), 'watchAngle': window_mean(label_t, label_angle, a, b)})
    for row in minutes:
        if row['ringTemp'] is not None and not math.isfinite(row['ringTemp']):
            row['ringTemp'] = None
    by_minute = {r['t']: r for r in minutes}
    # A pod movement row sums the 60 s before its timestamp; it is shown on the minute holding most of that epoch.
    for t, value in pod_movement:
        row = by_minute.get((t - 30) // 60 * 60)
        if row is not None:
            row['podMovement'] = value
    for row in minutes:
        row.setdefault('podMovement', None)

    pod_rows = []
    for t, hr, index, br in vitals:
        window = ring.hrv((t - HRV_WINDOW_S) * 1000, t * 1000)
        pod_rows.append({'t': t, 'podHr': hr, 'podHrvIndex': index, 'podBr': br,
                         'ringHr': ring.rate((t - POD_HR_WINDOW_S) * 1000, t * 1000), 'ringRmssd': window and window['rmssd']})
    hrv = []
    for t in range(-(-start // HRV_WINDOW_S) * HRV_WINDOW_S, end - HRV_WINDOW_S + 1, HRV_WINDOW_S):
        a, b = ring.hrv(t * 1000, (t + HRV_WINDOW_S) * 1000), pod.hrv(t * 1000, (t + HRV_WINDOW_S) * 1000)
        hrv.append({'t': t, 'ringRmssd': a and a['rmssd'], 'ringSdnn': a and a['sdnn'], 'ringCoverage': a and a['coverage'],
                    'podRmssd': b and b['rmssd'], 'podSdnn': b and b['sdnn'], 'podCoverage': b and b['coverage']})

    watch = {'heartRate': [], 'hrvSdnn': [], 'respiratoryRate': []}
    for key in watch:
        for a, b, value in (watch_vitals or {}).get(key, []):
            if a < start * 1000 or b > end * 1000:
                continue
            row = {'startMs': a, 'endMs': b, 'watch': value}
            if key == 'heartRate':
                mid = (a + b) / 2
                row['ring'] = ring.rate(a, b) if b - a >= POINT_WINDOW_S * 500 else ring.rate(mid - POINT_WINDOW_S * 500, mid + POINT_WINDOW_S * 500)
            elif key == 'hrvSdnn':
                window = ring.hrv(a, b) if b > a else None
                row['ring'] = window and window['sdnn']
                # SDNN grows with recording length (Task Force 1996), so only 5-minute Watch windows are scored.
                row['scored'] = b - a == HRV_WINDOW_S * 1000
            watch[key].append(row)
    stages = [[a, b, s] for a, b, s in (watch_stages or {}).get('stages', []) if b > start * 1000 and a < end * 1000]

    def both(rows, a, b):
        return [(r[a], r[b]) for r in rows if r.get(a) is not None and r.get(b) is not None]

    seconds = end - start
    report = {
        'version': VERSION, 'kind': 'wearable-night', 'generatedAt': datetime.now(timezone.utc).isoformat(),
        'night': night, 'side': side, 'timeZone': zone, 'device': capture['device'], 'clock': capture['clock'],
        'startS': start, 'endS': end, 'sleepRecord': record[0],
        'coverage': {
            'hours': seconds / 3600,
            'ringBeats': sum(r[1] for r in ring.within(start * 1000, end * 1000)) / (seconds * 1000),
            'podBeats': sum(r[1] for r in pod.within(start * 1000, end * 1000)) / (seconds * 1000),
            'podVitalsRows': len(vitals), 'watchHeartRate': len(watch['heartRate']), 'watchSdnn': len(watch['hrvSdnn']),
            'ringMovementMinutes': sum(r['ringActivity'] is not None for r in minutes),
            'watchMotionMinutes': sum(r['watchMoving'] is not None for r in minutes)},
        # Bias is always the first device minus the second.
        'heartRate': {
            'podWindowVsRing': agreement(both(pod_rows, 'podHr', 'ringHr')),
            'podBeatsVsRing': agreement(both(minutes, 'podBeatHr', 'ringHr')),
            'watchVsRing': agreement(both(watch['heartRate'], 'watch', 'ring'))},
        'hrv': {
            'podBeatsRmssdVsRing': agreement(both(hrv, 'podRmssd', 'ringRmssd')),
            'podBeatsSdnnVsRing': agreement(both(hrv, 'podSdnn', 'ringSdnn')),
            'podIndexVsRingRmssd': agreement(both(pod_rows, 'podHrvIndex', 'ringRmssd')),
            'watchSdnnVsRing': agreement(both([r for r in watch['hrvSdnn'] if r['scored']], 'watch', 'ring')),
            'note': 'The ring and the Watch measure pulse intervals at the finger and wrist, the pod the body\'s recoil on the '
                    'mattress; none is ECG. The pod index is a window statistic of autocorrelation intervals, not RMSSD.'},
        'movement': {
            'podVsRing': rank_only(both(minutes, 'podMovement', 'ringActivity')),
            'watchVsRing': rank_only(both(minutes, 'watchMoving', 'ringActivity')),
            'podVsWatch': rank_only(both(minutes, 'podMovement', 'watchMoving')),
            'lagMinutes': {'ringAfterPod': lag_check(minutes, 'podMovement', 'ringActivity'),
                           'watchAfterPod': lag_check(minutes, 'podMovement', 'watchMoving'),
                           'ringAfterWatch': lag_check(minutes, 'watchMoving', 'ringActivity')},
            'note': 'Rank agreement per minute only: the three devices measure movement in unrelated units.'},
        'rules': {'nnBoundsMs': NN_BOUNDS_MS, 'hrvWindowSeconds': HRV_WINDOW_S, 'minRateCoverage': MIN_RATE_COVERAGE,
                  'minHrvCoverage': MIN_HRV_COVERAGE, 'chainSlackMs': CHAIN_SLACK_MS, 'podHrWindowSeconds': POD_HR_WINDOW_S, 'pointWindowSeconds': POINT_WINDOW_S,
                  'holdout': holdout.RULE},
        'limitations': [
            'One night, one participant. Agreement between consumer devices, not accuracy against ECG or polysomnography.',
            'Clocks are each device\'s network time; no physical event ties them together. The ring places a beat within about 1 s, '
            'so beats are never paired one to one, only compared over shared windows.',
            'Ring movement windows are 30 s and sleep-only; their time is assumed to end the window.',
            'The ring and the Watch may be on different hands, and wrist side does not imply bed side.',
            'Reference only: nothing here is a stage-model feature or a stage label.']}
    series = {'minutes': minutes, 'pod': pod_rows, 'hrv': hrv, 'watch': watch, 'stages': stages,
              'bedTemp': [[t, v / 100] for t, v in bed if v is not None]}
    return report, series


def fmt(a, unit=''):
    if not a:
        return 'n/a'
    if 'bias' not in a:
        return f"n={a['n']} ρ {a['spearman']:.2f}" if a['spearman'] is not None else f"n={a['n']} ρ n/a"
    return f"n={a['n']} bias {a['bias']:+.1f}{unit} MAE {a['mae']:.1f}{unit} r " + ('n/a' if a['pearson'] is None else f"{a['pearson']:.2f}")


def summary_lines(report):
    c, hr, hrv, mv = report['coverage'], report['heartRate'], report['hrv'], report['movement']
    return [f"{report['night']} {report['side']} · {c['hours']:.1f} h · beats cover ring {c['ringBeats']:.0%}, pod {c['podBeats']:.0%}",
            'HR  pod window − ring  ' + fmt(hr['podWindowVsRing'], ' bpm'), 'HR  pod beats − ring   ' + fmt(hr['podBeatsVsRing'], ' bpm'),
            'HR  Watch − ring       ' + fmt(hr['watchVsRing'], ' bpm'), 'RMSSD pod beats − ring ' + fmt(hrv['podBeatsRmssdVsRing'], ' ms'),
            'SDNN  pod beats − ring ' + fmt(hrv['podBeatsSdnnVsRing'], ' ms'), 'pod index − ring RMSSD ' + fmt(hrv['podIndexVsRingRmssd'], ' ms'),
            'SDNN  Watch − ring     ' + fmt(hrv['watchSdnnVsRing'], ' ms'),
            'Movement pod~ring ' + fmt(mv['podVsRing']) + ' · Watch~ring ' + fmt(mv['watchVsRing']) + ' · pod~Watch ' + fmt(mv['podVsWatch'])]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('capture', help='wearable-capture-v1 JSON from wearable_capture.py')
    ap.add_argument('--snapshot', type=Path, required=True, help='Pod biometrics database (a snapshot or the archive copy)')
    ap.add_argument('--side', required=True, choices=('left', 'right'), help='Bed side the wearer slept on')
    ap.add_argument('--timezone', required=True)
    ap.add_argument('--watch-vitals', help='parse-watch-export.py --vitals output')
    ap.add_argument('--watch-stages', help='parse-watch-export.py output, drawn for context only')
    ap.add_argument('--watch-motion', help='watch_motion.py labels')
    ap.add_argument('--out', required=True)
    args = ap.parse_args(argv)
    out = cc.data_path(args.out)
    if out.exists():
        raise ValueError('Output already exists')
    load = lambda path: json.loads(cc.data_path(path).read_text()) if path else None
    capture_path = cc.data_path(args.capture)
    snapshot_sha256 = file_sha256(args.snapshot)
    with sqlite3.connect(f'file:{args.snapshot.resolve()}?mode=ro', uri=True) as db:
        report, series = compare(json.loads(capture_path.read_text()), db, args.side, args.timezone,
                                 load(args.watch_vitals), load(args.watch_stages), load(args.watch_motion))
    # An archive pull rewrites the database; a report must name the bytes it read.
    if file_sha256(args.snapshot) != snapshot_sha256:
        raise ValueError('The snapshot changed during the comparison; copy it and rerun')
    report['protocol'] = {'scriptSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                          'captureSha256': file_sha256(capture_path), 'snapshotSha256': snapshot_sha256,
                          **{key: file_sha256(cc.data_path(path)) for key, path in [
                              ('watchVitalsSha256', args.watch_vitals), ('watchStagesSha256', args.watch_stages),
                              ('watchMotionSha256', args.watch_motion)] if path}}
    out.mkdir(parents=True)
    (out / 'report.json').write_text(json.dumps(report, indent=2, allow_nan=False))
    (out / 'series.json').write_text(json.dumps(series, allow_nan=False))
    register_output(out)
    for line in summary_lines(report):
        print(line)
    print(f'Report: {out / "report.json"}')


if __name__ == '__main__':
    main()
