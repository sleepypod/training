import io
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
import zipfile

import wearable_capture as wc
import wearable_compare as cmp

T0 = 1_796_558_400  # 2026-12-06T12:00:00Z, night group 2026-12-05 in Los Angeles: a development night


def csv_text(header, rows):
    return '\n'.join([header, *(','.join(str(v) for v in row) for row in rows)]) + '\n'


def oura_zip(path, beats, clock='anchor', version=1):
    """A synthetic research export: `beats` are (unix_s, rr_ms, artifact)."""
    t = lambda s: f'x,x,{s:.3f}'
    files = {
        'manifest.json': json.dumps({'export_version': version, 'ring': {'firmware': '1.5.1', 'hardware': '', 'serial': 'SECRET'},
                                     'window': {'tz_offset_hours': -8.0}}),
        'rr_intervals.csv': csv_text('utc_time,local_time,unix_s,rr_ms,hr_bpm,amplitude,artifact,packet_unix_s,beat_in_packet,clock_source',
                                     [(t(s), rr, 60, 100, artifact, s, 0, clock) for s, rr, artifact in beats]),
        'sleep_movement_30s.csv': csv_text('utc_time,local_time,unix_s,mad_mean_g,mad_max_g,mad_iqr_g,finger_angle_mean,finger_angle_max,finger_angle_iqr,clock_source',
                                           [(t(T0 + 30), .005, .01, .001, .1, .2, .1, 'anchor'), (t(T0 + 60), .05, .1, .01, 5, 9, 2, 'anchor')]),
        'motion_30s.csv': csv_text('utc_time,local_time,unix_s,avg_x,avg_y,avg_z,motion_seconds,low_intensity,high_intensity,orientation,clock_source',
                                   [(t(T0 + 30), 0, 0, 1000, 2, 1, '', 3, 'anchor')]),
        'skin_temperature.csv': csv_text('utc_time,local_time,unix_s,source,sample_in_packet,temp_c,clock_source',
                                         [(t(T0 + 10), 'temp_event', 0, 34.5, 'anchor'), (t(T0 + 10), 'temp_event', 1, 35, 'download_time')]),
    }
    with zipfile.ZipFile(path, 'w') as archive:
        for name, text in files.items():
            archive.writestr('oura-research/' + name, text)


def steady(start, seconds, rr):
    """Beats every `rr` ms from `start` (Unix s), as (unix_s, rr_ms, artifact)."""
    return [(start + i * rr / 1000, rr, '') for i in range(1, int(seconds * 1000 / rr) + 1)]


class CaptureTests(unittest.TestCase):
    def convert(self, beats, **kwargs):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / 'export.zip'
            oura_zip(path, beats, **kwargs)
            doc = wc.from_oura(path, 'America/Los_Angeles')
            self.assertEqual([p.name for p in Path(d).iterdir()], ['export.zip'])
            return doc

    def test_oura_export_keeps_every_reading_and_drops_the_serial(self):
        doc = self.convert([(T0 + 1, 1000, ''), (T0 + 3, 2000, 'range'), (T0 + 4, 1000, 'jump')])
        self.assertNotIn('SECRET', json.dumps(doc))
        self.assertEqual(doc['streams']['beats']['artifact'], [None, 'range', 'jump'])
        self.assertEqual(doc['streams']['beats']['tMs'][0], (T0 + 1) * 1000)
        self.assertEqual(doc['streams']['movement']['activity'], [.005, .05])
        self.assertEqual(doc['streams']['orientation']['zG'], [1.0])
        self.assertEqual([doc['streams']['orientation'][k] for k in ('lowIntensity', 'highIntensity', 'orientationCode')], [[1.0], [None], [3.0]])
        self.assertEqual((doc['recordedFromMs'], doc['recordedToMs']), ((T0 + 1) * 1000, (T0 + 60) * 1000))
        self.assertEqual(doc['utcOffsetSeconds'], -28800)

    def test_rows_without_a_synchronised_clock_are_dropped_and_counted(self):
        doc = self.convert([(T0 + 1, 1000, '')])
        self.assertEqual(doc['streams']['temperature']['tempC'], [34.5])
        self.assertEqual(doc['source']['droppedUnsynchronisedRows']['skin_temperature'], 1)

    def test_refuses_other_export_versions_and_a_zone_that_disagrees_with_the_offset(self):
        with self.assertRaises(ValueError):
            self.convert([(T0 + 1, 1000, '')], version=2)
        with tempfile.TemporaryDirectory() as d:
            oura_zip(Path(d) / 'e.zip', [(T0 + 1, 1000, '')])
            with self.assertRaises(ValueError):
                wc.from_oura(Path(d) / 'e.zip', 'UTC')

    def test_parse_rejects_malformed_captures(self):
        good = self.convert([(T0 + 1, 1000, ''), (T0 + 2, 1000, '')])
        def broken(change):
            doc = json.loads(json.dumps(good)); change(doc); return doc
        for change in [
            lambda d: d.update(version='wearable-capture-v0'),
            lambda d: d['streams']['beats']['rrMs'].pop(),
            lambda d: d['streams']['beats']['tMs'].reverse(),
            lambda d: d['streams']['beats']['artifact'].__setitem__(0, 'noise'),
            lambda d: d['streams']['beats']['rrMs'].__setitem__(0, 5),
            lambda d: d['streams']['movement'].pop('windowSeconds'),
            lambda d: d['streams']['movement']['activity'].__setitem__(0, None),
            lambda d: d['streams']['temperature']['tempC'].__setitem__(0, 307.6),
            lambda d: d['streams'].update(spo2={}),
            lambda d: d.update(recordedToMs=d['recordedFromMs']),
        ]:
            with self.assertRaises(ValueError):
                wc.parse(broken(change))
        self.assertIs(wc.parse(good), good)


class IntervalTests(unittest.TestCase):
    def test_flagged_and_implausible_beats_break_the_chain(self):
        beats = {'tMs': [1000, 2000, 3000, 5000, 6000, 7000], 'rrMs': [1000, 1000, 1000, 2000.5, 1000, 1000],
                 'artifact': [None, None, 'jump', None, None, None]}
        self.assertEqual(cmp.wearable_intervals(beats), [(1000, 1000, False), (2000, 1000, True), (6000, 1000, False), (7000, 1000, True)])

    def test_missing_rows_between_plausible_beats_break_the_chain(self):
        beats = {'tMs': [1000, 2000, 60000, 61000], 'rrMs': [1000, 1000, 1000, 1000], 'artifact': [None] * 4}
        self.assertEqual([r[2] for r in cmp.wearable_intervals(beats)], [False, True, False, True])

    def test_pod_beats_break_on_null_on_a_missing_minute_and_carry_across_minutes(self):
        rows = [(60, [None, 58000, 59000]), (120, [0, 1000, None, 3000, 4000]), (240, [0, 1000])]
        self.assertEqual(cmp.pod_intervals(rows), [
            (119000, 1000, False), (120000, 1000, True), (121000, 1000, True), (124000, 1000, False), (241000, 1000, False)])

    def test_rate_and_hrv_follow_their_definitions(self):
        # Alternating 900/1100 ms: mean 1000 ms, every successive difference 200 ms.
        rows, t = [], 0
        for i in range(300):
            rr = 900 if i % 2 else 1100
            t += rr
            rows.append((t, rr, i > 0))
        series = cmp.Intervals(rows)
        # Windows are half-open, so the beat ending exactly at 300 s needs one more millisecond.
        self.assertAlmostEqual(series.rate(0, 300_001), 60.0)
        window = series.hrv(0, 300_001)
        self.assertAlmostEqual(window['rmssd'], 200.0)
        self.assertAlmostEqual(window['sdnn'], 100.0, delta=.2)
        self.assertAlmostEqual(window['coverage'], 1.0, places=4)

    def test_sparse_windows_report_nothing_rather_than_a_guess(self):
        series = cmp.Intervals([(1000, 1000, False), (2000, 1000, True)])
        self.assertIsNone(series.rate(0, 60_000))
        self.assertIsNone(series.hrv(0, 300_000))
        # An interval that began before the window is not counted in it.
        self.assertEqual(cmp.Intervals([(500, 1000, False)]).within(0, 60_000), [])

    def test_agreement_is_first_minus_second(self):
        result = cmp.agreement([(62, 60), (63, 61), (64, 62), (67, 63)])
        self.assertEqual((result['n'], result['bias'], result['mae'], result['p90']), (4, 2.5, 2.5, 4.0))
        self.assertIsNone(cmp.agreement([(1, 1), (2, 2)]))
        self.assertIsNone(cmp.agreement([(1, 1), (1, 2), (1, 3)])['pearson'])

    def test_angle_is_the_z_axis_against_the_horizontal(self):
        self.assertAlmostEqual(cmp.angle(0, 0, 1), 90)
        self.assertAlmostEqual(cmp.angle(1, 0, 0), 0)
        self.assertAlmostEqual(cmp.angle(1, 0, -1), -45)


def pod_db(start, seconds, rr=1000):
    db = sqlite3.connect(':memory:')
    db.executescript('''
        create table sleep_records (id integer primary key, side text, entered_bed_at integer, left_bed_at integer);
        create table vitals (side text, timestamp integer, heart_rate real, hrv real, breathing_rate real);
        create table heartbeats (side text, timestamp integer, beats text);
        create table movement (side text, timestamp integer, total_movement integer);
        create table bed_temp (timestamp integer, left_center_temp integer, right_center_temp integer);''')
    db.execute('insert into sleep_records values (1, ?, ?, ?)', ('left', start, start + seconds))
    for minute in range(start, start + seconds, 60):
        db.execute('insert into heartbeats values (?, ?, ?)', ('left', minute, json.dumps(list(range(0, 60000, rr)))))
        db.execute('insert into vitals values (?, ?, ?, ?, ?)', ('left', minute + 60, 60000 / rr + 2, 30, 14))
        db.execute('insert into movement values (?, ?, ?)', ('left', minute + 60, (minute // 60) % 7))
        db.execute('insert into bed_temp values (?, ?, ?)', (minute, 2700, 2600))
    return db


class CompareTests(unittest.TestCase):
    def capture(self, seconds=1800):
        with tempfile.TemporaryDirectory() as d:
            oura_zip(Path(d) / 'e.zip', steady(T0, seconds, 1000))
            return wc.from_oura(Path(d) / 'e.zip', 'America/Los_Angeles')

    def test_identical_rhythms_agree_and_the_pod_window_bias_is_pod_minus_ring(self):
        watch = {'heartRate': [[(T0 + 600) * 1000, (T0 + 600) * 1000, 61.0], [(T0 + 660) * 1000, (T0 + 960) * 1000, 61.0], [(T0 + 1300) * 1000, (T0 + 1300) * 1000, 61.0]],
                 'hrvSdnn': [[(T0 + 600) * 1000, (T0 + 900) * 1000, 40.0], [(T0 + 900) * 1000, (T0 + 960) * 1000, 40.0]], 'respiratoryRate': []}
        report, series = cmp.compare(self.capture(), pod_db(T0, 1800), 'left', 'America/Los_Angeles', watch,
                                     {'stages': [[(T0 + 300) * 1000, (T0 + 600) * 1000, 'deep'], [(T0 - 900) * 1000, (T0 - 600) * 1000, 'wake']]})
        self.assertEqual((report['kind'], report['night'], report['version']), ('wearable-night', '2026-12-05', 'wearable-report-v1'))
        self.assertAlmostEqual(report['heartRate']['podBeatsVsRing']['bias'], 0)
        self.assertAlmostEqual(report['heartRate']['podWindowVsRing']['bias'], 2)
        self.assertAlmostEqual(report['heartRate']['watchVsRing']['bias'], 1)
        self.assertGreater(report['coverage']['ringBeats'], .99)
        # Constant intervals: both RMSSD are zero, so they agree exactly and correlation is undefined, not NaN.
        self.assertEqual(report['hrv']['podBeatsRmssdVsRing']['mae'], 0)
        self.assertIsNone(report['hrv']['podBeatsRmssdVsRing']['pearson'])
        # Only the 5-minute Watch SDNN window is scored; the 60 s one is drawn but not compared.
        self.assertEqual([r['scored'] for r in series['watch']['hrvSdnn']], [True, False])
        self.assertIsNone(report['hrv']['watchSdnnVsRing'])
        self.assertEqual(series['stages'], [[(T0 + 300) * 1000, (T0 + 600) * 1000, 'deep']])
        self.assertEqual(series['bedTemp'][0][1], 27.0)
        self.assertTrue(all(r['ringHr'] == 60 for r in series['minutes']))
        json.dumps([report, series], allow_nan=False)

    def test_refuses_a_locked_night_the_wrong_side_and_a_capture_without_beats(self):
        capture = self.capture()
        with self.assertRaises(ValueError):
            cmp.compare(capture, pod_db(T0, 1800), 'right', 'America/Los_Angeles')
        beatless = json.loads(json.dumps(capture)); del beatless['streams']['beats']
        with self.assertRaises(ValueError):
            cmp.compare(beatless, pod_db(T0, 1800), 'left', 'America/Los_Angeles')
        # One day earlier is 2026-12-04, a locked holdout night.
        with tempfile.TemporaryDirectory() as d:
            oura_zip(Path(d) / 'e.zip', steady(T0 - 86400, 1800, 1000))
            locked = wc.from_oura(Path(d) / 'e.zip', 'America/Los_Angeles')
        locked['streams'] = {'beats': locked['streams']['beats']}
        locked['recordedFromMs'], locked['recordedToMs'] = locked['streams']['beats']['tMs'][0], locked['streams']['beats']['tMs'][-1]
        with self.assertRaisesRegex(ValueError, 'locked holdout'):
            cmp.compare(locked, pod_db(T0 - 86400, 1800), 'left', 'America/Los_Angeles')
        # Another zone would rename the night and unlock it.
        with self.assertRaisesRegex(ValueError, 'Time zone'):
            cmp.compare(locked, pod_db(T0 - 86400, 1800), 'left', 'UTC')

    def test_the_night_is_named_from_the_compared_sleep_not_the_first_row(self):
        # The ring was already recording the morning before, on the locked night 2026-12-04; the sleep itself is 2026-12-05.
        capture = self.capture()
        capture['streams']['temperature'] = {'tMs': [(T0 - 60000) * 1000], 'sensor': [0], 'tempC': [33.0]}
        capture['recordedFromMs'] = (T0 - 60000) * 1000
        self.assertEqual(cmp.compare(capture, pod_db(T0, 1800), 'left', 'America/Los_Angeles')[0]['night'], '2026-12-05')

    def test_windows_starting_on_the_grid_are_kept(self):
        _, series = cmp.compare(self.capture(), pod_db(T0 + 300, 900), 'left', 'America/Los_Angeles')
        self.assertEqual([r['t'] for r in series['hrv']], [T0 + 300, T0 + 600, T0 + 900])
        self.assertEqual(series['minutes'][0]['t'], T0 + 300)

    def test_missing_pod_beats_leave_gaps_not_zeros(self):
        db = pod_db(T0, 1800)
        db.execute('delete from heartbeats where timestamp >= ?', (T0 + 600,))
        report, series = cmp.compare(self.capture(), db, 'left', 'America/Los_Angeles')
        self.assertLess(report['coverage']['podBeats'], .4)
        self.assertTrue(any(r['podBeatHr'] is None for r in series['minutes']))
        self.assertEqual(report['movement']['watchVsRing'], None)


if __name__ == '__main__':
    unittest.main()
