import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const script = readFileSync(
  new URL('./ui/dashboard.js', import.meta.url),
  'utf8',
).split("document.addEventListener('click'")[0];
function element(tag) {
  return { tag, children: [], attrs: {}, dataset: {}, style: {}, append(...items) { this.children.push(...items); },
    prepend(...items) { this.children.unshift(...items); },
    replaceChildren(...items) { this.children = items; },
    setAttribute(k, v) { this.attrs[k] = v; }, textContent: '' };
}
const elements = {};
const context = vm.createContext({
  document: { createElement: element, createElementNS: (_, tag) => element(tag),
    createTextNode: (text) => ({ textContent: String(text), children: [] }),
    getElementById: (id) => (elements[id] ??= element('div')) },
  // Mock elements are plain objects; primitives become text nodes, as in the browser.
  Node: Object,
  location: { protocol: 'http:' },
  embedded: {},
});
vm.runInContext(
  script +
    ';globalThis.testAPI={metrics,sumCM,sharedEpochs,duration,isoWeek,weeklyNights,weeklySummary,tabs,runTask,movementRows,segments,snoreRiseRows,nightRuns,extent,taskOf,phoneTimeline,phoneOverlay,snoreLabelSummary,phoneWindowSummary,renderSnoreNight,lockedNight,folds,score,renderFolds,miniNights,jobRequest,jobParams,tailText,jobIndicator,jobElapsed,vitalsLabel,watchCell,archiveNights,archiveSummary,teacherCoverage,lineageCounts,pullAge,rawSource,nightNote,searchRows,searchSummary,comparisonText,searchMeta,renderSearch,wearableRows,wearableCharts,wearRuns,wearHover,renderWearableNight,setDoc:value=>{doc=value}}',
  context,
);
const {
  metrics,
  sumCM,
  sharedEpochs,
  duration,
  isoWeek,
  weeklyNights,
  weeklySummary,
  tabs,
  runTask,
  movementRows,
  segments,
  snoreRiseRows,
  nightRuns,
  extent,
  taskOf,
} = context.testAPI;
test('pooled macro F1 weights stages equally, including absent stages', () => {
  const result = metrics([
    [0, 0, 0, 0],
    [0, 90, 0, 0],
    [0, 10, 0, 0],
    [0, 0, 0, 0],
  ]);
  assert.equal(result.accuracy, 0.9);
  assert.ok(Math.abs(result.macroF1 - 180 / 190 / 4) < 1e-12);
  assert.equal(result.epochs, 100);
});
test('single-class perfect agreement has undefined kappa', () => {
  assert.equal(
    metrics([
      [0, 0, 0, 0],
      [0, 10, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]).kappa,
    null,
  );
});
test('architecture uses identical matched intervals, preserving wake zero', () => {
  const rows = [
    { watch: 0, pod: 0, heldOut: 1, baseline: 0 },
    { watch: 1, pod: null, heldOut: 1, baseline: 1 },
    { watch: null, pod: 2, heldOut: 2, baseline: 2 },
    { watch: 3, pod: 3, heldOut: 3, baseline: null },
  ];
  const common = sharedEpochs(rows, ['watch', 'pod', 'heldOut', 'baseline']);
  assert.equal(common.length, 1);
  assert.equal(common[0], rows[0]);
  assert.equal(sharedEpochs(rows, ['watch', 'pod', 'heldOut']).length, 2);
});
test('pooled confusion sums counts rather than averaging percentages', () => {
  const result = metrics(
    sumCM([
      [
        [1, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      [
        [0, 0, 0, 0],
        [9, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    ]),
  );
  assert.equal(result.epochs, 10);
  assert.equal(result.accuracy, 0.1);
});
test('elapsed time carries rounded seconds into minutes', () => {
  assert.equal(duration(779.7), '13m 0s');
  assert.equal(duration(null), '—');
});
const plain = (v) => JSON.parse(JSON.stringify(v));
const row = (start, watch, pod, heldOut, baseline) => ({
  start,
  end: start + 300,
  watch,
  pod,
  heldOut,
  baseline,
});
test('ISO weeks follow the night date, including year boundaries', () => {
  assert.deepEqual(plain(isoWeek('2026-10-21')), {
    key: '2026-W43',
    monday: '2026-10-19',
    weekday: 2,
  });
  assert.equal(isoWeek('2026-10-25').key, '2026-W43');
  assert.equal(isoWeek('2026-10-26').key, '2026-W44');
  assert.equal(isoWeek('2026-12-31').key, '2026-W53');
  assert.equal(isoWeek('2027-01-03').key, '2026-W53');
  assert.equal(isoWeek('2027-01-04').key, '2027-W01');
  assert.equal(isoWeek('2024-12-30').key, '2025-W01');
  assert.equal(isoWeek('2026-01-01').monday, '2025-12-29');
});
test('weekly nights merge sessions of one night and share a denominator', () => {
  const keys = ['watch', 'pod', 'heldOut'];
  const nights = weeklyNights(
    [
      {
        group: '2026-10-21',
        rows: [row(0, 1, 1, 2, 1), row(300, 2, null, 2, 2)],
      },
      { group: '2026-10-21', rows: [row(900, 3, 3, 3, 3)] },
      { group: '2026-10-20', rows: [row(5000, 1, 2, 1, null)] },
      { rows: [row(9000, 1, 1, 1, 1)] },
      { group: 'night-3', rows: [row(9300, 1, 1, 1, 1)] },
      { group: '2024-02-31', rows: [row(9600, 1, 1, 1, 1)] },
      { group: '2026-13-01', rows: [row(9900, 1, 1, 1, 1)] },
    ],
    keys,
  );
  assert.deepEqual(plain(nights.map((night) => night.group)), [
    '2026-10-20',
    '2026-10-21',
  ]);
  const [first, second] = nights;
  assert.equal(first.epochs, 1);
  assert.deepEqual(plain(first.minutes.pod), [0, 0, 5, 0]);
  assert.equal(second.epochs, 2);
  assert.deepEqual(plain(second.minutes.watch), [0, 5, 0, 5]);
  assert.deepEqual(plain(second.minutes.heldOut), [0, 0, 5, 5]);
  assert.equal(second.week.key, '2026-W43');
});
test('a night with no shared interval is a gap, never zero minutes', () => {
  const [night] = weeklyNights(
    [
      {
        group: '2026-10-22',
        rows: [row(0, 1, null, 1, 1), row(300, null, 2, 2, 2)],
      },
    ],
    ['watch', 'pod'],
  );
  assert.equal(night.gap, true);
  assert.equal(night.epochs, 0);
  assert.equal(night.minutes, null);
});
test('weekly averages skip gaps and report differences versus Watch', () => {
  const keys = ['watch', 'heldOut'];
  const nights = weeklyNights(
    [
      { group: '2026-10-19', rows: [row(0, 1, null, 1), row(300, 2, null, 1)] },
      { group: '2026-10-20', rows: [row(0, 1, null, 3), row(300, 1, null, 3)] },
      { group: '2026-10-21', rows: [row(0, null, null, 1)] },
      { group: '2026-10-27', rows: [row(0, null, null, 2)] },
    ],
    keys,
  );
  const [w43, w44] = weeklySummary(nights, keys);
  assert.equal(w43.week.key, '2026-W43');
  assert.equal(w43.nightsRecorded, 3);
  assert.equal(w43.nightsWithData, 2);
  assert.deepEqual(plain(w43.average.watch), [0, 7.5, 2.5, 0]);
  assert.deepEqual(plain(w43.average.heldOut), [0, 5, 0, 5]);
  assert.deepEqual(plain(w43.versusWatch.heldOut), [0, -2.5, -2.5, 5]);
  assert.equal(w43.versusWatch.watch, undefined);
  assert.equal(w44.nightsWithData, 0);
  assert.equal(w44.average.watch, null);
  assert.equal(w44.versusWatch.heldOut, null);
});
test('tab order includes Weeks between Nights and Data', () => {
  assert.deepEqual(plain(tabs), ['overview', 'nights', 'weeks', 'data', 'log']);
});
test('runs map to sleep, movement or snore tasks; unknown kinds stay sleep', () => {
  assert.equal(runTask({}), 'sleep');
  assert.equal(runTask({ kind: 'movement' }), 'movement');
  assert.equal(runTask({ kind: 'snore-session' }), 'snore');
  assert.equal(runTask({ kind: 'snore-night' }), 'snore');
  assert.equal(runTask({ kind: 'mystery' }), 'sleep');
  assert.equal(runTask({ kind: 'search' }), 'search');
  assert.equal(runTask({ kind: 'wearable-night' }), 'wearable');
  assert.equal(runTask(null), 'sleep');
  assert.deepEqual(plain(Object.values(taskOf)), [
    'sleep',
    'movement',
    'snore',
    'snore',
    'snore',
    'search',
    'wearable',
  ]);
});
test('movement rows compare the pod score and classifier, including per-class rates', () => {
  const rows = movementRows({
    baseline: {
      movingRecall: 0.5,
      stillFalseAlarm: 0.2,
      balancedAccuracy: 0.65,
      flaggedMovingByClass: { still: 0.2, turn: 0.9 },
    },
    classifier: {
      movingRecall: 0.9,
      stillFalseAlarm: 0.05,
      balancedAccuracy: 0.925,
      flaggedMovingByClass: { still: 0.05, arm: 0.8, turn: 1 },
    },
  });
  assert.deepEqual(plain(rows.slice(0, 3).map((r) => r[3])), [
    'movingRecall',
    'stillFalseAlarm',
    'balancedAccuracy',
  ]);
  assert.deepEqual(plain(rows.slice(3).map((r) => r[0])), [
    'Flagged as moving · still',
    'Flagged as moving · arm',
    'Flagged as moving · turn',
  ]);
  assert.equal(rows[4][1], undefined);
  assert.equal(rows[4][2], 0.8);
  assert.equal(movementRows({}).length, 3);
});
test('segments merge contiguous equal windows and break at gaps and missing values', () => {
  const windows = [
    { t: 3, label: 'arm' },
    { t: 0, label: 'still' },
    { t: 1, label: 'still' },
    { t: 2, label: 'arm' },
    { t: 4, label: null },
    { t: 7, label: 'arm' },
  ];
  assert.deepEqual(plain(segments(windows, 'label', 1)), [
    { start: 0, end: 2, value: 'still' },
    { start: 2, end: 4, value: 'arm' },
    { start: 7, end: 8, value: 'arm' },
  ]);
  assert.deepEqual(plain(segments([], 'label', 1)), []);
});
test('snore rises apply the pass bar per band, step and channel', () => {
  const rows = snoreRiseRows({
    passBar: { minRiseDb: 6 },
    bands: {
      '16-30Hz': {
        risesDb: { 'occupied_hum/left1': 1.6, 'occupied_snore/left1': 9.6 },
      },
      '60-100Hz': { risesDb: { 'occupied_snore/left1': 6 } },
    },
  });
  assert.deepEqual(
    plain(rows.map((r) => [r.band, r.stimulus, r.channel, r.pass])),
    [
      ['16-30Hz', 'occupied_hum', 'left1', false],
      ['16-30Hz', 'occupied_snore', 'left1', true],
      ['60-100Hz', 'occupied_snore', 'left1', true],
    ],
  );
  assert.equal(
    snoreRiseRows({ bands: { x: { risesDb: { 'a/b': 5.9 } } } })[0].pass,
    false,
  );
  assert.deepEqual(plain(snoreRiseRows({})), []);
});
test('night runs split at missing energy and time gaps, never bridging them', () => {
  const w = (t, v) => ({ t, bands: { left1: { '60-100Hz': v } } });
  const runs = nightRuns(
    [w(60, 3), w(0, 1), w(30, 2), w(90, null), w(120, 4), w(300, 5), w(330, 6)],
    'left1',
    '60-100Hz',
    45,
  );
  assert.deepEqual(plain(runs.map((r) => r.map((p) => p.v))), [
    [1, 2, 3],
    [4],
    [5, 6],
  ]);
  assert.deepEqual(plain(nightRuns([w(0, 1)], 'right1', '60-100Hz', 45)), []);
});
test('extent ignores missing values and pads', () => {
  assert.deepEqual(plain(extent([null, 3, 1, NaN, 2], 1)), [0, 4]);
  assert.equal(extent([null, undefined]), null);
});

test('phone labels render coverage, no-detection and gaps separately on the energy timeline', () => {
  const capture = { startMs: 0, endMs: 10000, coverage: [{startMs: 0, endMs: 5000}],
    events: [{ startMs: 1000, endMs: 4000, confidence: .8 }], knocks: [500] };
  assert.equal(runTask({ kind: 'snore-labels' }), 'snore');
  assert.deepEqual(plain(context.testAPI.phoneTimeline(capture)).map(r => r.state),
    ['Recording · no detection', 'Phone snore prediction', 'Recording · no detection', 'Not recording']);
  const svg = element('svg');
  context.testAPI.phoneOverlay(svg, capture, t => t * 10, 150);
  assert.equal(svg.children.length, 5);
  assert.deepEqual(svg.children.filter(r => r.tag === 'rect').map(r => r.attrs.width), [10, 30, 10, 50]);
  assert.equal(svg.children[1].children[0].textContent, 'Phone snore prediction · confidence 0.8');
  assert.equal(svg.children[3].attrs['data-recording-state'], 'Not recording');
  assert.ok(context.testAPI.snoreLabelSummary({ capture, exitTest: { result: 'inconclusive', reason: 'Missing window confidences' }, phoneCoverage: .5 }).includes('Phone coverage: 50.0%'));
  assert.equal(context.testAPI.snoreLabelSummary({ exitTest: { result: 'pass', auc: .8, interval95: [.6,.9] }, clock: {synchronized:true, uncertaintyMs:2} })[0], 'Milestone 2: pass');
});

test('aggregate exit reports omit capture-only status and missing-window warnings', () => {
  const report = {kind:'snore-labels', exitTest:{result:'pass', auc:.8, interval95:[.6,.9], perNight:[{night:'synthetic',bouts:5,auc:.8}]}};
  context.testAPI.setDoc({taskReport:report});
  const host = element('div');
  context.testAPI.renderSnoreNight(host);
  const allText = e => [e.textContent, ...e.children.map(allText)].join(' ');
  const text = allText(host);
  assert.match(text, /Milestone 2: pass/);
  assert.match(text, /synthetic: 5 bouts/);
  assert.doesNotMatch(text, /[Uu]nsynchronized|undefined|[Cc]overage|[Aa]rchive|Rerun|[Cc]hannels/);
});
test('band hit titles retain every overlapping phone state and confidence', () => {
  const capture = {startMs:0,endMs:10000,coverage:[{startMs:0,endMs:6000}], events:[{startMs:2000,endMs:4000,confidence:.8}]};
  const text = context.testAPI.phoneWindowSummary(context.testAPI.phoneTimeline(capture), 1000, 9000);
  assert.match(text, /Recording · no detection/);
  assert.match(text, /Phone snore prediction · confidence 0.8/);
  assert.match(text, /Not recording/);
  assert.equal(context.testAPI.phoneWindowSummary(context.testAPI.phoneTimeline(capture), 10000, 20000), '');
  const svg = element('svg');
  context.testAPI.phoneOverlay(svg,capture,t=>t,20,false);
  assert.ok(svg.children.every(r=>r.attrs['pointer-events']==='none'));
});

const allText = (e) => [e.textContent, ...(e.children || []).map(allText)].join(' ');
test('locked holdout follows the rule in holdout.py', () => {
  const source = readFileSync(new URL('./holdout.py', import.meta.url), 'utf8');
  assert.equal(source.match(/^FREEZE = '(.+)'$/m)[1], '2026-11-14');
  assert.equal(Number(source.match(/^EVERY = (\d+)$/m)[1]), 4);
  const { lockedNight } = context.testAPI;
  assert.deepEqual(
    ['2026-11-13', '2026-11-14', '2026-11-15', '2026-11-18', '2026-11-30', '2026-12-02', 'night-3', undefined].map(lockedNight),
    [false, true, false, true, true, false, false, false],
  );
});
test('weekly views treat a locked night as a gap, never as data', () => {
  const keys = ['watch', 'pod'];
  const nights = weeklyNights(
    [
      { group: '2026-11-13', rows: [row(0, 1, 1)] },
      { group: '2026-11-14', rows: [row(300, 2, 2)] },
    ],
    keys,
  );
  assert.deepEqual(plain(nights.map((n) => [n.group, n.locked ?? false, n.gap, n.minutes])), [
    ['2026-11-13', false, false, { watch: [0, 5, 0, 0], pod: [0, 5, 0, 0] }],
    ['2026-11-14', true, true, null],
  ]);
  const [week] = weeklySummary(nights, keys);
  assert.equal(week.nightsWithData, 1);
  assert.deepEqual(plain(week.average.watch), [0, 5, 0, 0]);
});
const lockedDoc = () => ({
  state: {},
  diagnostics: { sessions: [{ group: '2026-11-13', rows: 10, labeled: 8 }], lockedGroups: ['2026-11-14'] },
  report: {
    scores: { existing_depth8: { confusion: [[0, 0, 0, 0], [0, 9, 0, 0], [0, 0, 9, 0], [0, 0, 0, 0]] } },
    folds: [
      { group: '2026-11-13', selected: 'balanced_leaf5', seconds: 1,
        scores: { balanced_leaf5: { macroF1: 0.5, kappa: 0.4, epochs: 8 },
          existing_depth8: { macroF1: 0.25, confusion: [[0, 0, 0, 0], [0, 4, 0, 0], [0, 4, 0, 0], [0, 0, 0, 0]] } } },
      { group: '2026-11-14', selected: 'balanced_leaf5', seconds: 1,
        scores: { balanced_leaf5: { macroF1: 0.987, kappa: 0.876, epochs: 8 },
          existing_depth8: { macroF1: 0.123, confusion: [[0, 0, 0, 0], [0, 5, 0, 0], [0, 0, 5, 0], [0, 0, 0, 0]] } } },
    ],
  },
});
test('scores and fold views never show a locked night', () => {
  const api = context.testAPI;
  api.setDoc(lockedDoc());
  assert.deepEqual(plain(api.folds().map((f) => f.group)), ['2026-11-13']);
  // The recorded pool includes the locked night, so the score comes from development folds.
  assert.equal(api.score('existing_depth8').epochs, 8);
  api.renderFolds();
  const table = allText(elements['fold-table']),
    pills = allText(elements['fold-pills']);
  assert.match(table, /Locked holdout/);
  assert.match(pills, /locked holdout/);
  assert.doesNotMatch(table + pills, /0\.987|0\.876|0\.123|0\.864/);
  assert.match(table, /0\.500/);
});
test('night cards show a locked night without its hypnogram', () => {
  const api = context.testAPI;
  api.setDoc({ timelines: { timeZone: 'UTC', sessions: [
    { id: '7', group: '2026-11-14', start: 0, end: 600, heldOutModel: 'balanced_leaf5',
      rows: [row(0, 1, 1, 1, 1), row(300, 2, 2, 2, 2)] },
  ] } });
  const panel = api.miniNights(),
    find = (e, tag) => e.tag === tag || (e.children || []).some((c) => find(c, tag));
  assert.match(allText(panel), /Locked holdout/);
  assert.ok(!find(panel, 'svg'));
});
test('job requests carry the launch token, and only POSTs send a JSON body', () => {
  const { jobRequest } = context.testAPI;
  assert.deepEqual(plain(jobRequest('t0k')), { cache: 'no-store', headers: { 'X-Training-Token': 't0k' } });
  const post = plain(jobRequest('t0k', { action: 'train', params: {} }));
  assert.equal(post.method, 'POST');
  assert.equal(post.headers['Content-Type'], 'application/json');
  assert.equal(post.headers['X-Training-Token'], 't0k');
  assert.deepEqual(JSON.parse(post.body), { action: 'train', params: {} });
});
test('job form values become typed parameters; blanks fall back to server defaults', () => {
  const action = { fields: [
    { name: 'features', type: 'file' }, { name: 'out', type: 'out-dir' }, { name: 'workers', type: 'int' },
    { name: 'exports', type: 'exports' }, { name: 'notes', type: 'text' }, { name: 'bad', type: 'int' },
  ] };
  assert.deepEqual(plain(context.testAPI.jobParams(action, {
    features: ' data/features.json ', out: '  ', workers: '4', exports: '1=data/a.tar.gz\n\n 2=data/b.tar.gz ',
    notes: 'why', bad: '2.5',
  })), { features: 'data/features.json', workers: 4, exports: ['1=data/a.tar.gz', '2=data/b.tar.gz'], notes: 'why', bad: '2.5' });
});
test('log tail appends chunks and trims whole lines past the limit', () => {
  const { tailText } = context.testAPI;
  assert.equal(tailText('a\n', 'b\n'), 'a\nb\n');
  assert.equal(tailText('first line\nsecond\n', 'third\n', 12), 'third\n');
  assert.equal(tailText('', 'x'.repeat(20), 5), 'xxxxx');
});
test('job indicator names the running job, else the last status', () => {
  const { jobIndicator, jobElapsed } = context.testAPI;
  const jobs = [{ id: 'b', label: 'Fusion arms', status: 'running', startedAt: 100 }, { id: 'a', label: 'Train', status: 'complete' }];
  assert.equal(jobIndicator({ jobs, active: 'b' }), 'Running · Fusion arms');
  assert.equal(jobIndicator({ jobs: jobs.slice(1), active: null }), 'Last job complete');
  assert.equal(jobIndicator({ jobs: [], active: null }), '');
  assert.equal(jobElapsed(jobs[0], 190), '1m 30s');
  assert.equal(jobElapsed({ startedAt: 100, finishedAt: 105 }, 999), '5s');
  assert.equal(jobElapsed(jobs[1]), '—');
});
test('the workspace script never calls pod model or device routes', () => {
  const source = readFileSync(new URL('./ui/dashboard.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /sleep-stages\/model|watch-upload|\/api\/device|method: '(PUT|DELETE|PATCH)'/);
  const urls = new Set([...source.matchAll(/fetch\(\s*'([^']+)'/g)].map((m) => m[1]).filter((u) => !u.startsWith('/api/runs')));
  assert.deepEqual([...urls].sort(), ['/api/archive', '/api/jobs', '/api/jobs/']);
});
const night = (n, side, extra = {}) => ({
  night: n, side, enteredBedAt: Date.parse(n) / 1000, inBedHours: 8, locked: false, atRisk: false,
  raw: { coverage: 1, source: 'archive' }, watchMissing: [],
  watch: { stages: { source: 'pod' }, heartRate: { source: 'pod' }, breathingRate: { source: 'sidecar' }, hrvSdnn: { source: null }, motion: { source: 'pod' } },
  lineage: { vitals: { identity: 'v1', engine: 'piezo-v12345678', profile: 'live', mixed: false, versions: [{}] } },
  ...extra,
});
test('archive nights list at-risk first, then newest, and count each state', () => {
  const api = context.testAPI;
  const nights = [
    night('2026-11-10', 'left'),
    night('2026-11-12', 'right', { raw: { coverage: 0, source: 'lost' } }),
    night('2026-11-12', 'left', { raw: { coverage: 0.5, source: 'local-export:data/raw/a.tar.gz' }, watchMissing: ['hrvSdnn'] }),
    night('2026-10-20', 'left', { atRisk: true, raw: { coverage: 0, source: 'pod-only' } }),
    night('2026-11-14', 'left', { locked: true, atRisk: null, raw: { coverage: 0, source: 'pod-only?' },
      lineage: { vitals: { identity: 'mixed', versions: [{}, {}], unknownMinutes: 3, mixed: true } } }),
  ];
  assert.deepEqual(plain(api.archiveNights(nights).map((n) => n.night + ' ' + n.side)),
    ['2026-10-20 left', '2026-11-14 left', '2026-11-12 left', '2026-11-12 right', '2026-11-10 left']);
  assert.deepEqual(plain(api.archiveSummary(nights)), { superseded: 0, overlapping: 0, nights: 5, archived: 2, atRisk: 1, lost: 1, locked: 1, missingTeacher: 1, mixed: 1 });
  const edited = [...nights, night('2026-11-10', 'left', { supersededBy: 9, sleepRecordId: 4 })];
  edited[0] = { ...edited[0], overlaps: [4] };
  assert.deepEqual(plain(api.archiveSummary(edited)), { superseded: 1, overlapping: 1, nights: 5, archived: 2, atRisk: 1, lost: 1, locked: 1, missingTeacher: 1, mixed: 1 });
  assert.deepEqual(plain(api.teacherCoverage(edited)), plain(api.teacherCoverage(nights)));
  assert.equal(api.nightNote(edited[5]), 'superseded by record 9');
  assert.equal(api.nightNote(edited[0]), 'overlaps record 4');
  assert.equal(api.nightNote(nights[1]), '');
  assert.deepEqual(plain(api.teacherCoverage(nights))[3], ['HRV (SDNN)', 0, 0, 5]);
  assert.deepEqual(plain(api.teacherCoverage(nights))[2], ['Breathing rate', 0, 5, 0]);
  assert.deepEqual(plain(api.lineageCounts(nights)), [['piezo-v1/live', 4], ['mixed (2 + unrecorded)', 1]]);
});
test('archive cells mirror the CLI table', () => {
  const api = context.testAPI;
  assert.equal(api.watchCell(night('2026-11-10', 'left').watch), 'SHb.M');
  assert.equal(api.watchCell(undefined), '.....');
  assert.equal(api.vitalsLabel(null), 'no vitals');
  assert.equal(api.vitalsLabel({ identity: 'unknown' }), 'unknown');
  assert.equal(api.rawSource('local-export:data/raw/2026-10-18.tar.gz'), 'local export · 2026-10-18.tar.gz');
  assert.equal(api.rawSource(null), '—');
  assert.equal(api.pullAge(null), 'never');
  assert.equal(api.pullAge(0.2), 'under an hour ago');
  assert.equal(api.pullAge(5.4), '5 h ago');
  assert.equal(api.pullAge(80), '3.3 days ago');
});
const searchReport = {
  kind: 'search', status: 'scored', name: 'synthetic', candidates: 2,
  nights: { development: ['2026-11-03', '2026-11-04'], lockedExcluded: 1, excludedSessions: { 12: 'no raw export' } },
  pooled: {
    'a+none+podContext': { macroF1: 0.61, kappa: 0.4, f1: { wake: 0.5, light: 0.7, deep: 0.6, rem: 0.62 }, meanNight: { macroF1: 0.6 } },
    'b+none+podContext': { macroF1: 0.65, kappa: 0.45, f1: { wake: 0.55, light: 0.72, deep: 0.63, rem: 0.66 }, meanNight: { macroF1: 0.64 } },
    pod_live: { macroF1: 0.5, kappa: 0.3, f1: { wake: 0.4, light: 0.6, deep: 0.5, rem: 0.5 }, meanNight: { macroF1: 0.49 } },
  },
  ranking: ['b+none+podContext', 'a+none+podContext'],
  winner: { id: 'b+none+podContext', candidatesCompared: 2, note: 'exploratory' },
  primary: { candidate: 'b+none+podContext', baseline: 'a+none+podContext', metric: 'macroF1', preregistered: true,
    result: { nights: 2, meanDifference: 0.04, bootstrap95Percent: [0.01, 0.07], better: 2, worse: 0, signTestP: 0.5 } },
  exploratory: { pod_live: { macroF1: { meanDifference: -0.11, bootstrap95Percent: [-0.2, -0.02], better: 0, worse: 2, signTestP: 0.5 } } },
  layers: { vitals: {}, movementModel: {} },
  holdout: { rule: 'every fourth', readsSoFar: 3, finalRead: false },
  limitations: ['One participant.'],
};
test('search rows rank candidates, then the pod, with the primary pair marked', () => {
  const rows = plain(context.testAPI.searchRows(searchReport));
  assert.deepEqual(rows.map((r) => [r.id, r.rank, r.primary]), [
    ['b+none+podContext', 1, 'candidate'], ['a+none+podContext', 2, 'baseline'], ['pod_live', null, null]]);
  assert.equal(rows[0].metrics.wakeF1, 0.55);
  assert.equal(rows[2].versus.meanDifference, -0.11);
  assert.equal(context.testAPI.comparisonText(searchReport.primary.result), '+0.040 [+0.010, +0.070] · 2/0 nights better/worse · sign p=0.500');
  assert.equal(context.testAPI.comparisonText(null), 'n/a');
  assert.deepEqual(plain(context.testAPI.searchMeta(searchReport)), ['2 candidates', '2 development nights', '1 locked nights excluded', 'scored']);
  assert.deepEqual(plain(context.testAPI.searchSummary({ name: 'synthetic' }, { status: 'ready', candidates: 4, nights: { development: 10 } })),
    ['synthetic', 'ready', '4', '10', '—', 'not reported yet', '—']);
});
test('the search view renders development scores and holdout counts, never a final score', () => {
  const allText = (e) => [e.textContent, ...(e.children || []).map(allText)].join(' ');
  for (const status of ['scored', 'final', 'ready', 'blocked']) {
    context.testAPI.setDoc({ kind: 'search', taskReport: { ...searchReport, status, final: { pooled: { macroF1: 0.987654 } } } });
    const host = element('div');
    context.testAPI.renderSearch(host);
    const text = allText(host);
    assert.doesNotMatch(text, /0\.98765|undefined|NaN/);
    assert.match(text, /Holdout reads so far, across every run: 3/);
    if (status === 'scored') assert.match(text, /\+0\.040 \[\+0\.010, \+0\.070\]/);
  }
});

const wearableReport = {
  kind: 'wearable-night', night: '2026-12-05', side: 'left', startS: 0, endS: 1200,
  device: { vendor: 'Oura', kind: 'ring' }, coverage: { hours: 0.33, ringBeats: 0.98, podBeats: 0.4 },
  heartRate: { podWindowVsRing: { n: 12, bias: 0.12, mae: 1.74, p90: 3.2, pearson: 0.62, spearman: 0.6 }, podBeatsVsRing: null },
  hrv: { podBeatsRmssdVsRing: { n: 4, bias: -3.04, mae: 5, p90: 9, pearson: null, spearman: 0.2 }, note: 'Not ECG.' },
  movement: { podVsRing: { n: 20, spearman: 0.31 } },
  rules: { nnBoundsMs: [300, 2000], minRateCoverage: 0.5, minHrvCoverage: 0.5 }, limitations: ['One night.'],
};
const wearableSeries = {
  minutes: [
    { t: 0, ringHr: 60, podBeatHr: 61, ringActivity: 0.005, podMovement: 3, watchMoving: null, ringAngle: 10, watchAngle: null, ringTemp: 35 },
    { t: 60, ringHr: 61, podBeatHr: null, ringActivity: 0.05, podMovement: 80, watchMoving: null, ringAngle: 40, watchAngle: null, ringTemp: 35.1 },
    { t: 300, ringHr: 59, podBeatHr: 60, ringActivity: null, podMovement: 0, watchMoving: null, ringAngle: null, watchAngle: null, ringTemp: null },
  ],
  pod: [{ t: 60, podHr: 62, podHrvIndex: 30, ringHr: 60, ringRmssd: 25 }],
  hrv: [{ t: 0, ringRmssd: 25, ringSdnn: 40, podRmssd: 300, podSdnn: 60 }, { t: 300, ringRmssd: 27, ringSdnn: 41, podRmssd: null, podSdnn: null }],
  watch: { heartRate: [{ startMs: 30000, endMs: 30000, watch: 60, ring: 60 }], hrvSdnn: [{ startMs: 0, endMs: 60000, watch: 99, ring: null, scored: false }], respiratoryRate: [] },
  stages: [[0, 600000, 'deep']],
  bedTemp: [[0, 27.1]],
};
test('wearable agreement rows show signed bias and dashes for comparisons without data', () => {
  const rows = plain(context.testAPI.wearableRows(wearableReport));
  assert.deepEqual(rows[0], ['Heart rate', 'Pod window − ring', '12', '+0.1 bpm', '1.7 bpm', '3.2 bpm', '0.62', '0.60']);
  assert.deepEqual(rows[1].slice(2), ['—', '—', '—', '—', '—', '—']);
  assert.deepEqual(rows[3].slice(2, 7), ['4', '-3.0 ms', '5.0 ms', '9.0 ms', '—']);
  assert.deepEqual(rows[7].slice(2), ['20', '—', '—', '—', '—', '0.31']);
});
test('wearable charts keep gaps, drop empty series and never draw a missing reading as zero', () => {
  const charts = context.testAPI.wearableCharts(wearableSeries);
  assert.deepEqual(plain(charts.map((c) => c.title)), ['Heart rate', 'Heart-rate variability, 5-minute windows', 'Movement per minute', 'Hand orientation', 'Temperature']);
  const pod = charts[0].series.find((s) => s.name === 'Pod beats');
  assert.deepEqual(plain(pod.points), [[30, 61], [330, 60]]);
  assert.deepEqual(plain(context.testAPI.wearRuns(pod.points, 60).map((run) => run.length)), [1, 1]);
  assert.deepEqual(plain(context.testAPI.wearRuns([[0, 1], [60, 2], [120, 3], [400, 4]], 60).map((run) => run.length)), [3, 1]);
  assert.equal(charts[2].series.find((s) => s.name.startsWith('Watch')).points.length, 0);
  // A Watch SDNN sample that is not a 5-minute window is not drawn among 5-minute windows.
  assert.equal(charts[1].series.find((s) => s.name === 'Watch SDNN').points.length, 0);
  assert.match(context.testAPI.wearHover(charts[0], 60), /Ring beats 61\.0 bpm · .*Pod beats no data/);
  assert.equal(context.testAPI.wearableCharts({ minutes: [], pod: [], hrv: [], watch: {}, stages: [] }).length, 0);
});
test('wearable night renders the agreement table, one panel per chart and its limits', () => {
  context.testAPI.setDoc({ kind: 'wearable-night', taskReport: wearableReport, series: wearableSeries });
  const host = element('div');
  context.testAPI.renderWearableNight(host);
  const allText = (e) => [e.textContent, ...(e.children || []).map(allText)].join(' ');
  const text = allText(host);
  for (const expected of [/One night, three devices/, /Pod window − ring/, /Heart-rate variability/, /Movement per minute/, /One night\./, /Watch deep/])
    assert.match(text, expected);
  assert.doesNotMatch(text, /undefined|NaN/);
  context.testAPI.setDoc({ kind: 'wearable-night', taskReport: wearableReport, series: null });
  const bare = element('div');
  context.testAPI.renderWearableNight(bare);
  assert.match(allText(bare), /no series\.json/);
  assert.match(allText(bare), /One night\./);
});
