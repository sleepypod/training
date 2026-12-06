'use strict';
const $ = (id) => document.getElementById(id);
const stages = ['Wake', 'Light', 'Deep', 'REM'],
  order = [0, 3, 1, 2],
  levels = [0, 2, 3, 1],
  colors = ['#d9b978', '#77b1d8', '#6f79b7', '#bc9ad9'];
const names = {
  existing_depth8: 'Baseline · depth 8',
  balanced_leaf5: 'Balanced · leaf 5',
  balanced_leaf10: 'Balanced · leaf 10',
  balanced_logistic: 'Logistic regression',
  nested: 'Nested selection',
  rules: 'Rules (replay)',
  always_light: 'Always light',
};
const glossary = {
  stages: [
    'Wake, REM, Light & Deep',
    'These are the four stage labels compared in this experiment. Wake means awake; Light and Deep are non-REM sleep categories; REM means rapid eye movement sleep. Watch combines some clinical stage distinctions into its own categories. Our chart displays estimates, not a clinical sleep study.',
  ],
  training: [
    'How training works',
    'We turn pod readings into numbers describing each five-minute interval, pair them with available Watch sleep stages, and let models learn relationships. We test on whole nights left out of learning, compare with a fixed baseline, then fit a final candidate. Nothing here changes the model on your pod.',
  ],
  macroF1: [
    'Macro F1',
    'A score from 0 to 1; higher is better agreement with the reference across sleep stages. We calculate F1 for Wake, Light, Deep and REM, then average the four equally. This stops the most common stage, usually Light, from dominating the result. A stage with no correct predictions contributes zero under this evaluation convention. It is not a percentage of correct epochs.',
  ],
  f1: [
    'F1, precision & recall',
    'F1 balances precision (when we predict a stage, how often does Watch agree?) and recall (of all Watch intervals in that stage, how many did we find?). F1 = 2 × precision × recall ÷ (precision + recall). A value of 1 means perfect agreement. An absent reference stage has no measurable recall; a zero F1 alone does not prove poor performance on that missing stage.',
  ],
  kappa: [
    'κ / k / Cohen’s kappa',
    'The Greek letter κ is pronounced “kappa”; it is sometimes typed as k. It measures agreement after allowing for the agreement expected from each source’s overall stage frequencies. 1 is perfect agreement, 0 matches that chance expectation, and a negative score is worse. It can be undefined if there is no variation. It is different from k in k-fold cross-validation, where k means the number of splits.',
  ],
  accuracy: [
    'Agreement / accuracy / percentage points',
    'The fraction of labeled intervals where the prediction matches the Watch. It can look high when one stage is very common, so we also show macro F1. A rise from 60% to 65% is +5 percentage points (pp), not a 5% relative increase. Watch agreement is not clinical accuracy.',
  ],
  depth: [
    'Tree depth, leaves, trees & nodes',
    'A decision tree asks a sequence of questions about input features. Depth limits how many question levels it can use: depth 8 permits up to eight splits from root to leaf. A leaf is the final prediction region. Minimum leaf size 5 or 10 requires at least that many training rows per leaf, making rules less specific. A forest combines many trees; nodes count their questions and leaves. More complexity can memorize noise.',
  ],
  forest: [
    'Random forest & balanced models',
    'A random forest combines many decision trees trained with randomness. Our forests use 200 trees and one training worker (n_jobs=1). Balanced candidates give rare stages more weight within each tree’s sampled training set (balanced_subsample). The depth-8 baseline instead repeats minority-class examples through oversampling. These choices can change errors between stages.',
  ],
  logistic: [
    'Logistic regression & standardization',
    'A simpler model that combines weighted inputs to score each sleep stage. It learns weights, rather than trees. The pipeline standardizes each input using the training partition’s mean and spread, then uses class balancing and regularization to limit overly large weights. “Regression” here still produces stage classifications.',
  ],
  fold: [
    'Fold / cross-validation / night groups',
    'A fold is one round of training and testing. We leave one night group out, train on the other nights, and score the left-out night. Sessions from the same local noon-to-noon night stay together so a fragmented night cannot appear on both sides. This repeats for every night group. Adjacent intervals are related, so random interval splits would overstate performance.',
  ],
  heldout: [
    'Held-out / nested selection / inner & outer',
    'Held-out data is excluded from fitting. Outer folds estimate performance on a left-out night. Inner GroupKFold splits only the remaining training nights to choose the candidate, without using the outer night’s labels. The pooled candidate score evaluates this selection procedure, which may choose different models on different nights. These previously inspected nights are still retrospective evidence.',
  ],
  holdout: [
    'Locked holdout',
    'From the night of 14 Nov 2026, every fourth night is locked: 14 Nov, 18 Nov, 22 Nov and so on. Training, tuning, feature selection and these views leave locked nights out, so they stay unseen for an honest final check. Only two reads may score them: a model already running on the pod (the weekly trial) and one final score of a finished candidate. Each read is logged in data/holdout-access.jsonl, and its scores stay in that run’s command-line report rather than here.',
  ],
  final: [
    'Final model / in-sample / overfitting',
    'After evaluation, we select and fit a candidate using all available nights. Its predictions on those same nights are in-sample: useful for inspection, but optimistic as an estimate of future performance. Overfitting means learning the quirks of the training data rather than patterns that carry to new nights. Keep held-out results separate from final-model views.',
  ],
  baseline: [
    'Baseline, candidate & rules replay',
    'The baseline is the fixed existing_depth8 training recipe used as a yardstick. The candidate is the recipe chosen inside each fold. Neither is necessarily the model currently active on the pod. “Pod captured” is the stage output returned by the pod API at acquisition time; “Rules replay” applies the pinned local rule engine retrospectively.',
  ],
  epoch: [
    'Epoch & hypnogram',
    'An epoch is a five-minute interval represented by one feature row. A hypnogram is a stepped sleep-stage chart over time, ordered Wake, REM, Light, Deep. Gaps stay empty when readings or labels are unavailable. Watch and pod outputs are sampled at interval midpoints, so these plots do not reproduce finer stage boundaries.',
  ],
  actions: [
    'Actions · jobs',
    'Actions run this repository’s own training and evaluation scripts on files already in data/, one job at a time, the same way the terminal would. Each job keeps its exact command and log in data/web-jobs and is listed with its status; a job that writes a run adds it to the run list. No action uploads, selects or activates a model, or writes to the pod: those steps stay manual. Closing the workspace interrupts a running job.',
  ],
  archive: [
    'Pod archive',
    'The pod deletes its oldest raw recordings once its disk passes 80%, about 27 days back. The archive keeps a copy on this computer: core’s pull (scripts/install-archive-agent.sh runs it nightly at 12:30, and this workspace runs it when it opens and every 6 hours while open) copies the pod’s database and raw files into data/archive. Each night shows how much of its time in bed has raw piezo here (raw coverage) and where it lives. At risk means the raw is only on the pod and within 3 days of the oldest raw the pod still keeps, so the pruner deletes it next; lost means it is already gone. When the last successful pull is more than 3 days old, the nightly pull has probably stopped. The view reads index.json from scripts/archive_index.py; rebuild it after a pull.',
  ],
  watchTeachers: [
    'Watch teachers',
    'Watch data teaches the pod models but never feeds them. S is Watch sleep stages, H heart rate, B breathing rate, V HRV (SDNN) and M Watch motion. A capital letter means the rows came from the pod’s own copy of the phone’s upload; lower case means a sidecar file imported from an Apple Health export for a night the upload missed; a dot means that teacher is missing for the night.',
  ],
  lineage: [
    'Vitals lineage',
    'Which vitals engine and processing profile produced a night’s heart rate, breathing rate and HRV on the pod. Mixed means the night was processed by more than one version, for example across a deploy; models trained on mixed nights learn from inputs that changed partway through.',
  ],
  search: [
    'Model search',
    'A search scores every combination of vitals profile, movement model and stage model in a spec on one fixed protocol: walk-forward on development nights, paired per-night differences with a night-bootstrap 95% interval and a sign test. Only the primary comparison was named before the run; the winner and every other comparison are exploratory, because the best of many candidates looks better than it is. Locked holdout nights are never scored here: a search reads them once, from the terminal (search.py final), and those scores stay in that run’s final.json, which this workspace never opens.',
  ],
  tasks: [
    'Sleep · Movement · Snore · Search · Wearable',
    'The workspace holds five kinds of research run. Sleep runs train and evaluate sleep-stage models. Movement runs compare a movement classifier with the pod’s own movement score. Snore runs record the piezo bandwidth gate and overnight snore-band energy. Search runs compare model-graph candidates. Wearable runs lay one night from a ring or band beside the pod and the Watch. Each kind keeps its own views; switching task filters the run list. Archive is not a run: it lists the nights copied off the pod.',
  ],
  wearable: [
    'Wearable reference night',
    'A ring or band records its own heartbeats, movement and skin temperature. This view lays one such night beside what the pod stored and what the Watch reported, over the same seconds. Every device here is an estimate: agreement between two of them is not accuracy, and none is an ECG. Heart rate and HRV are computed from each device’s beat intervals with one rule for both. Bias is always the first device minus the second. Nothing in this view is a stage-model input or a stage label.',
  ],
  wearableHrv: [
    'HRV between devices',
    'RMSSD is the root mean square of differences between neighbouring normal beat intervals; SDNN is their standard deviation. Both are taken over 5-minute windows, the standard short-term length, and SDNN from windows of different lengths is not comparable. The ring and the Watch time the pulse at the finger and wrist, the pod the body’s recoil on the mattress, so some difference is expected. The pod index is a window statistic of autocorrelation intervals and is not RMSSD, whatever its size.',
  ],
  cueLabels: [
    'Cue labels',
    'Movement sessions are scripted: the computer says each movement aloud and records when it asked. A window takes the class of a cued movement it half covers, starting one second after the cue, or is still when it is at least three seconds clear of every movement. Windows in between are transitions and are not scored. Cued movements are deliberate and are not the same as natural movements during sleep.',
  ],
  movingRecall: [
    'Moving recall',
    'Of the windows labeled as a movement, the share flagged as moving. Higher is better. It ignores which movement type was predicted.',
  ],
  stillFalseAlarm: [
    'False alarms while still',
    'Of the windows labeled still, the share flagged as moving. Lower is better. A detector that flags everything has perfect moving recall and a 100% false-alarm rate.',
  ],
  balancedAccuracy: [
    'Balanced accuracy',
    'The average of moving recall and the still rate (one minus false alarms). It treats moving and still windows equally, so a run with mostly still windows cannot score well by always answering still.',
  ],
  podScore: [
    'Pod movement score',
    'The pod’s existing movement measure: one value per minute from the capacitance channels, the sum of channel-to-channel changes after noise and pump gating. As the baseline it flags a window as moving when the minute containing it scores at or above a threshold chosen on the training folds. It cannot resolve movements shorter than a minute and cannot say what kind of movement happened.',
  ],
  bandEnergy: [
    'Snore-band energy',
    'Power of the raw 500 Hz piezo signal in the 16–30 Hz and 60–100 Hz bands, in dB of uncalibrated ADC units. Breathing, heartbeat, movement, voice and the pump all add energy here, so a rise is not a detected snore; only differences within one pod and setup are meaningful.',
  ],
  passBar: [
    'Bandwidth pass bar',
    'Fixed before any session: a band passes when humming or imitated snoring raises it at least 6 dB over lying still on the occupant’s channel. Every scored step needs 80% of its samples. Outcome both-bands, low-band-only, high-band-only, neither, or incomplete.',
  ],
  knocks: [
    'Knock check',
    'Each knock step needs at least three transients above 20 Hz on every channel. Knocks are for lining up the phone and pod clocks later; they do not change the band outcome. Body movement while knocking can add extra events on the occupant’s channel.',
  ],
  weeks: [
    'Weeks / weekly averages',
    'The Weeks view stacks each night’s stage minutes and groups nights into ISO weeks (Monday to Sunday) by the local noon-to-noon night date. Each night counts only intervals where every displayed source has a stage, so Watch, pod and model minutes share a denominator. Weekly averages use nights with shared data; nights without it are gaps, never zero. These are descriptive, retrospective summaries of already-inspected nights, not a trend test or a prediction for future weeks.',
  ],
  architecture: [
    'Sleep architecture / sleep cycles',
    'Sleep architecture summarizes time spent in each stage; a hypnogram shows their sequence through the night. These charts help inspect stage changes, but do not identify validated sleep-cycle boundaries or count cycles. For stage-duration comparisons we use only the same intervals available in every displayed source, including Watch. Missing intervals are excluded, never filled as Wake.',
  ],
  labels: [
    'Labels, reference & class balance',
    'A label is the sleep stage used as a reference answer. Here labels come from Apple Watch, which can also be wrong. Class balance describes how many labels belong to each stage. Unlabeled intervals remain as context for smoothing but are not used as training answers or scored. No Watch agreement metric proves clinical validity.',
  ],
  coverage: [
    'Coverage, missing values & time alignment',
    'Coverage is the fraction of feature intervals with an unambiguous Watch label. Missing labels and missing input features are different: a finite feature may contain the feature extractor’s documented fallback, so zero non-finite values does not mean every sensor reading was present. Timezones are validated and midpoint matching is deterministic; this does not prove that device clocks were synchronized.',
  ],
  feature: [
    'Features & feature matrix',
    'A feature is a numerical summary of sensor data or position within the night. Each row represents one interval; columns are features. The matrix is the rectangular collection of these values. Float64 uses eight bytes per number. Matrix size is only data storage, not the memory used by the whole training process.',
  ],
  distribution: [
    'Histogram, mean, standard deviation & skew',
    'A histogram groups values into ranges; taller bars mean more observations in that range. Mean is the average. Standard deviation (σ or std) describes spread. Skew describes asymmetry: positive means a longer high-value tail and negative a longer low-value tail. Constant features have undefined skew. These summaries describe inputs and do not select a model.',
  ],
  drift: [
    'Drift / KS statistic / p-value',
    'Drift means feature distributions differ between groups. We compare each night against the other nights using the two-sample Kolmogorov–Smirnov (KS) test. Its statistic ranges from 0 (similar distributions) to 1 (separated distributions). The p-value measures how surprising that difference would be under the test’s assumptions, not the probability the data is bad. Epochs are correlated and many tests are made, so unadjusted p-values are exploratory and never a release gate.',
  ],
  importance: [
    'Feature importance',
    'Importance describes how a fitted model uses its inputs; it does not prove causation. Forest impurity importance counts how much a feature improves splits in the final training fit. It can favor some inputs and split credit between correlated features. Held-out permutation importance instead measures the score change when an input is shuffled. The method is labeled explicitly; these quantities are not interchangeable. Older runs may not record either.',
  ],
  uncertainty: [
    'Bootstrap confidence interval (CI) & Δ',
    'Δ (delta) means candidate minus baseline. Our 95% bootstrap interval repeatedly resamples the per-night F1 differences and measures their mean. A range crossing zero means the direction of the average improvement is uncertain. This describes mean night differences, not the pooled macro F1 difference. Overlapping cross-validation training sets make this interval approximate; it is not a guarantee for future nights.',
  ],
  confusion: [
    'Confusion matrix / row normalization',
    'Rows are Watch stages, columns are predicted stages. Diagonal cells are matches; other cells show which stages get mixed up. Counts are paired labeled epochs. Each displayed percentage divides by its Watch row total, so a rare stage can be inspected without being hidden by common ones. An empty row has no evidence, not perfect agreement.',
  ],
  readiness: [
    'Readiness for review',
    'These checks summarize evidence to inspect, not permission to ship. Numeric promotion thresholds have not been agreed. We show improvement, uncertainty, nights won, per-stage changes, and data availability, but do not copy mock release gates from the design. A future untouched night, wake-stage evidence, parity, and pod resource measurements are still needed.',
  ],
  eta: [
    'ETA & fit throughput',
    'ETA means estimated time remaining. Here it extrapolates recent measured model-fit durations over remaining fits; it excludes data fetching, prediction, diagnostics and parity work. Different recipes have different costs, so it is approximate. Rows/s is training rows processed per wall-clock second, not the sensor sampling rate.',
  ],
  resources: [
    'CPU, RSS, KiB & MiB',
    'CPU usage for a completed fit is processor time divided by wall time, with 100% equal to one fully used core. Peak RSS is the trainer’s maximum resident memory recorded so far; it is not current memory or total system memory. KiB is 1,024 bytes and MiB is 1,048,576 bytes. Older runs may not contain these measurements.',
  ],
  parity: [
    'Parity / portable model',
    'Parity checks that an exported model makes the same predictions as the Python model when evaluated by the pod-compatible TypeScript code. It detects conversion or implementation mismatches; it does not prove the predictions are correct sleep stages. JSON is the portable text artifact; joblib is the Python-only fitted artifact.',
  ],
  config: [
    'Configuration / hyperparameters / random seed',
    'Hyperparameters are choices such as tree depth, leaf size and number of trees made before a fit. Configuration records the candidate recipes and evaluation protocol. A random seed makes algorithmic randomness reproducible; it does not eliminate uncertainty in the data. Library versions and input hashes help reproduce the experiment.',
  ],
  provenance: [
    'Provenance / hashes / API / JSON',
    'Provenance records where inputs and code came from. A SHA-256 hash is a fingerprint used to detect file changes, not proof that data is correct. API requests fetch data from the pod over your local network. JSON is a structured text format; JSONL stores one structured event on each line. Historical runs preserve the information actually recorded at the time.',
  ],
  retrospective: [
    'Retrospective / prospective / smoothing',
    'Retrospective means analyzing a completed night. Whole-night normalization and centered windows use context from later in that night, so this model is not a real-time sleep-stage detector. Prospective evaluation tests a frozen model on genuinely new nights. Smoothing adjusts isolated predictions and disallowed stage transitions; scoring and plotted predictions use the same order.',
  ],
  hrZ: [
    'hrZ · relative heart rate',
    'Heart rate for an epoch, expressed as a z-score relative to that night. A z-score says how far a value sits above or below the night’s mean in standard-deviation units. Zero is near the mean. Whole-night context makes this retrospective.',
  ],
  hrStdZ: [
    'hrStdZ · heart-rate variation',
    'The variation in heart rate within an epoch, expressed as a z-score across that night. This is different from beat-to-beat HRV.',
  ],
  motionZ: [
    'motionZ · relative movement',
    'The epoch’s transformed movement summary, expressed as a z-score across that night. It describes relative activity, not a calibrated distance traveled.',
  ],
  nightFraction: [
    'nightFraction · position in the night',
    'Elapsed time since entering bed divided by the full recorded time in bed. For example, 0.5 means halfway through the recorded session. It requires the completed session length.',
  ],
  hrvRel: [
    'hrvRel · relative HRV',
    'Mean heart-rate variability (HRV) in the epoch divided by the night’s median HRV. HRV describes variation in timing between heartbeats. A value near 1 is near the nightly reference. The extractor uses zero when no HRV samples are available.',
  ],
  hrv15Rel: [
    'hrv15Rel · surrounding HRV',
    'Mean HRV in a centered 15-minute window, relative to that night’s median HRV. The window includes context before and after the epoch midpoint; it is not purely a past-data measurement.',
  ],
  hr15StdRel: [
    'hr15StdRel · surrounding heart-rate spread',
    'Heart-rate standard deviation within a centered 15-minute window divided by the night’s overall heart-rate standard deviation. It measures local variability relative to the night.',
  ],
  br15Std: [
    'br15Std · breathing-rate spread',
    'Standard deviation of breathing rate in a centered 15-minute window, in the input breathing-rate units. Fewer than two readings use a zero fallback.',
  ],
  motion15: [
    'motion15 · surrounding movement',
    'Movement summed within a centered 15-minute window, then transformed with log(1 + movement). This compresses very large bursts so their numbers are less extreme.',
  ],
  minutesSinceBed: [
    'minutesSinceBed · elapsed time in bed',
    'Minutes from the recorded entry into bed to the current epoch. This can help a model learn patterns that vary across a night, but time in bed alone does not determine a sleep stage.',
  ],
};
let task = 'sleep',
  moveSession = null,
  doc = null,
  runs = [],
  runId = null,
  activeTab = 'overview',
  nightId = null,
  nightPicked = false,
  mode = 'heldOut',
  against = 'watch',
  epoch = 0,
  allEvents = null,
  busy = false,
  lastPayload = '',
  lastRuns = '',
  requestVersion = 0;
const offline = location.protocol === 'file:' || !!embedded.state;
const n = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const fmt = (v, d = 3) =>
  v == null || !Number.isFinite(v) ? '—' : v.toFixed(d);
const delta = (v) =>
  v == null
    ? '—'
    : (v >= 0 ? '+' : '') +
      fmt(v, Math.abs(v) > 0 && Math.abs(v) < 0.0005 ? 5 : 3);
const pct = (v) => (v == null ? '—' : (v * 100).toFixed(1) + '%');
const duration = (s) =>
  s == null
    ? '—'
    : s < 1
      ? s.toFixed(3) + 's'
      : s < 60
        ? Math.round(s) + 's'
        : Math.floor(Math.round(s) / 60) + 'm ' + (Math.round(s) % 60) + 's';
const bytes = (v) =>
  v == null
    ? 'Not recorded'
    : v >= 1048576
      ? (v / 1048576).toFixed(1) + ' MiB'
      : (v / 1024).toFixed(1) + ' KiB';
const modelName = (k) => names[k] || k || 'Pending';
function help(key, label) {
  const b = n('button', label || '?', 'help');
  b.dataset.help = key;
  b.setAttribute('aria-label', 'Explain ' + (glossary[key]?.[0] || key));
  return b;
}
function term(key, label) {
  const b = n('button', label || key, 'inline-term');
  b.dataset.help = key;
  return b;
}
function heading(title, key) {
  const h = n('h2', title);
  if (key) h.append(help(key));
  return h;
}
function panel(title, key) {
  const p = n('div', null, 'panel'),
    h = n('div', null, 'panel-heading');
  h.append(heading(title, key));
  p.append(h);
  return p;
}
function empty(text) {
  return n('div', text, 'empty-note');
}
function cell(tag, value) {
  const e = n(tag);
  e.append(
    value instanceof Node ? value : document.createTextNode(value ?? '—'),
  );
  return e;
}
function table(id, headers, rows) {
  const t = typeof id === 'string' ? $(id) : id;
  t.replaceChildren();
  const head = n('thead'),
    tr = n('tr');
  headers.forEach((h) => tr.append(cell('th', h)));
  head.append(tr);
  t.append(head);
  const body = n('tbody');
  rows.forEach((row) => {
    const tr = n('tr');
    row.forEach((v) => tr.append(cell('td', v)));
    body.append(tr);
  });
  t.append(body);
}
function setOptions(select, options, previous = select.value) {
  select.replaceChildren(
    ...options.map(([value, label]) => new Option(label, value)),
  );
  if (options.some((o) => o[0] === previous)) select.value = previous;
}
function svgEl(tag, attrs = {}, text) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  if (text != null) e.textContent = text;
  return e;
}
function time(s, date = false) {
  try {
    return new Intl.DateTimeFormat('en', {
      timeZone: doc?.timelines?.timeZone || doc?.diagnostics?.timeZone || 'UTC',
      ...(date ? { month: 'short', day: 'numeric' } : {}),
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(s * 1000));
  } catch {
    return 'Unknown time';
  }
}
function sumCM(cms) {
  const out = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (const cm of cms)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) out[i][j] += cm[i][j];
  return out;
}
function metrics(cm) {
  if (!cm) return null;
  const total = cm.flat().reduce((a, b) => a + b, 0);
  if (!total) return null;
  const rows = cm.map((r) => r.reduce((a, b) => a + b, 0)),
    cols = cm.map((_, i) => cm.reduce((a, r) => a + r[i], 0)),
    correct = cm.reduce((a, r, i) => a + r[i], 0),
    chance = rows.reduce((a, r, i) => a + r * cols[i], 0) / (total * total),
    f1 = cm.map((r, i) =>
      rows[i] + cols[i] ? (2 * r[i]) / (rows[i] + cols[i]) : 0,
    );
  return {
    epochs: total,
    macroF1: f1.reduce((a, b) => a + b, 0) / 4,
    kappa: chance === 1 ? null : (correct / total - chance) / (1 - chance),
    accuracy: correct / total,
    confusion: cm,
    f1,
    rows,
    cols,
  };
}
// Mirrors scripts/holdout.py: from the freeze night on, every fourth night group is locked.
const HOLDOUT_FREEZE = '2026-11-14',
  HOLDOUT_EVERY = 4;
function lockedNight(group) {
  if (!isNightDate(group)) return false;
  const days = (Date.parse(group) - Date.parse(HOLDOUT_FREEZE)) / 86400000;
  return days >= 0 && days % HOLDOUT_EVERY === 0;
}
function lockedNote(text) {
  const e = empty(text || 'Locked holdout');
  e.append(help('holdout'));
  return e;
}
function allFolds() {
  return doc?.report?.folds || doc?.state?.folds || [];
}
function folds() {
  return allFolds().filter((f) => !lockedNight(f.group));
}
function score(key) {
  const recorded = doc?.report?.scores?.[key];
  // Pooled scores recorded over a locked night cannot be split; rebuild them from development folds.
  if (recorded && !allFolds().some((f) => lockedNight(f.group)))
    return { ...metrics(recorded.confusion), ...recorded };
  const fs = folds();
  if (!fs.length) return null;
  const cms = fs
    .map((f) => f.scores?.[key === 'nested' ? f.selected : key]?.confusion)
    .filter(Boolean);
  return cms.length ? metrics(sumCM(cms)) : null;
}
function diff(a, b, key) {
  return a?.[key] != null && b?.[key] != null ? a[key] - b[key] : null;
}
const tabs = ['overview', 'nights', 'weeks', 'data', 'log'];
function showTab(tab, focus = false) {
  activeTab = tab;
  for (const name of tabs) {
    $(name).hidden = !isSleep() || name !== tab;
    const b = $('tab-' + name);
    b.setAttribute('aria-selected', String(name === tab));
    b.tabIndex = name === tab ? 0 : -1;
    if (focus && name === tab) b.focus();
  }
  if (tab === 'log') drawLog();
}
function showHelp(key) {
  const dialog = $('help-dialog');
  $('glossary-search').value = '';
  renderGlossary(key);
  if (!dialog.open) dialog.showModal();
}
function renderGlossary(key) {
  const root = $('help-content');
  root.replaceChildren();
  const query = $('glossary-search').value.toLowerCase();
  for (const [id, [title, text]] of Object.entries(glossary)) {
    if (key && id !== key) continue;
    if (query && !`${title} ${text}`.toLowerCase().includes(query)) continue;
    const e = n('section', null, 'term');
    e.append(n('h3', title), n('p', text));
    root.append(e);
  }
  if (!root.children.length) root.append(empty('No matching terms.'));
  if (key) {
    const b = n('button', 'See all explanations');
    b.onclick = () => renderGlossary();
    root.append(b);
  }
}
function renderRuns() {
  const query = $('run-search').value.toLowerCase(),
    filter = $('run-filter').value;
  renderTaskSwitch();
  const own = runs.filter((r) => runTask(r) === task),
    filtered = own.filter(
      (r) =>
        (r.name + ' ' + r.notes + ' ' + (r.candidate || ''))
          .toLowerCase()
          .includes(query) &&
        (filter === 'all' ||
          (filter === 'failed'
            ? ['failed', 'interrupted', 'cancelled'].includes(r.status)
            : r.status === filter)),
    );
  $('run-count').textContent = own.length;
  $('run-list').replaceChildren(
    ...filtered.map((r) => {
      const b = n('button', null, 'run ' + (r.id === runId ? 'selected' : ''));
      b.setAttribute('aria-current', r.id === runId ? 'true' : 'false');
      b.append(
        n('strong', r.name),
        n(
          'small',
          r.status +
            ' · ' +
            new Date(r.startedAt * 1000).toLocaleDateString() +
            ' · ' +
            r.id.slice(0, 6),
        ),
      );
      if (r.macroF1 != null)
        b.append(n('span', fmt(r.macroF1) + ' F1', 'run-score'));
      else if (r.summary) b.append(n('span', r.summary, 'run-score'));
      b.disabled = !r.available;
      b.onclick = () => selectRun(r.id);
      return b;
    }),
  );
  setOptions(
    $('run-select'),
    own.map((r) => [r.id, r.name + ' · ' + r.status]),
    runId,
  );
}
async function selectRun(id) {
  if (offline) return;
  runId = id;
  const picked = runs.find((r) => r.id === id);
  if (picked) task = runTask(picked);
  else if (task === 'archive') task = 'sleep';
  requestVersion++;
  lastPayload = '';
  allEvents = null;
  nightId = null;
  nightPicked = false;
  epoch = 0;
  mode = 'heldOut';
  renderRuns();
  doc = null;
  $('run-title').textContent = 'Loading run…';
  $('connection').textContent = '';
  document
    .querySelectorAll('[role=tabpanel]')
    .forEach((e) => (e.hidden = true));
  $('task-view').hidden = true;
  try {
    const version = requestVersion,
      response = await fetch('/api/runs/' + id, { cache: 'no-store' });
    if (!response.ok) throw Error('Run unavailable');
    const text = await response.text();
    if (version !== requestVersion) return;
    doc = JSON.parse(text);
    lastPayload = text;
    render();
    showTab(activeTab);
    history.replaceState(null, '', '#task=' + task + '&run=' + id);
  } catch (e) {
    $('connection').textContent =
      'Could not load this run. Its folder may have moved.';
  }
}
async function poll() {
  if (offline || busy || document.hidden) return;
  busy = true;
  try {
    const r = await fetch('/api/runs', { cache: 'no-store' });
    if (!r.ok) throw Error();
    const text = await r.text();
    if (text !== lastRuns) {
      runs = JSON.parse(text);
      lastRuns = text;
      renderRuns();
    }
    $('empty').classList.toggle('hidden', runs.length > 0 || task === 'archive');
    if (!runId && runs.length && task !== 'archive') {
      const hash = new URLSearchParams(location.hash.slice(1)),
        wanted = hash.get('run') || embedded.initialRun,
        asked = ['sleep', 'movement', 'snore', 'search', 'wearable'].includes(
          hash.get('task'),
        );
      if (asked) task = hash.get('task');
      const first =
        runs.find((r) => runTask(r) === task) || (!asked && runs[0]);
      if (wanted && runs.some((r) => r.id === wanted)) await selectRun(wanted);
      else if (first) await selectRun(first.id);
      else taskEmpty();
    } else if (runId && (!doc || doc.state?.status === 'running')) {
      const version = requestVersion,
        r = await fetch('/api/runs/' + runId, { cache: 'no-store' });
      if (!r.ok) throw Error();
      const text = await r.text();
      if (version === requestVersion && text !== lastPayload) {
        doc = JSON.parse(text);
        lastPayload = text;
        render();
        if (allEvents) loadLog();
      }
    }
    $('connection').textContent = '';
  } catch {
    $('connection').textContent =
      'Connection lost · showing last received results';
  } finally {
    busy = false;
  }
}
function render() {
  if (!doc) return;
  document.body.classList.toggle('task-view', !isSleep());
  if (!isSleep()) {
    tabs.forEach((name) => ($(name).hidden = true));
    renderTaskHeader();
    renderTask();
    renderDownloads();
    return;
  }
  $('task-view').hidden = true;
  $('experiment-label').textContent = taskTitle.sleep;
  renderHeader();
  renderOverview();
  if (!document.activeElement?.closest('#overview-timeline, #nights-timeline'))
    renderTimelines();
  if (!document.activeElement?.closest('#weeks-view')) renderWeeks();
  if (document.activeElement !== $('drift-night')) renderData();
  renderConfig();
  drawLog();
  renderDownloads();
}
function renderHeader() {
  const s = doc.state || {},
    d = doc.diagnostics || {},
    r = doc.report;
  $('run-title').textContent = doc.config?.name || doc.name || 'Saved run';
  $('status').textContent = s.status || 'Archived';
  $('status').className = 'badge ' + s.status;
  const count =
    r?.groups ||
    s.totalFolds ||
    new Set((d.sessions || []).map((n) => n.group)).size;
  $('run-meta').textContent = [
    `${count || '—'} night groups`,
    `${d.rows ?? s.dataset?.rows ?? '—'} epochs`,
    `${d.features ?? s.dataset?.features ?? '—'} features`,
    d.side || doc.config?.side,
    d.timeZone || doc.config?.timezone,
    s.startedAt
      ? 'started ' + new Date(s.startedAt * 1000).toLocaleString()
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
  $('header-score').textContent = fmt(score('nested')?.macroF1);
  $('detail').textContent =
    s.detail || 'Historical artifacts · no active training process';
  $('elapsed').textContent = duration(s.elapsedSeconds);
  updateClock();
  const phases = ['Fetching', 'Features', 'Training', 'Parity', 'Complete'],
    map = { Preparing: 0, Labels: 1, Export: 3, Stopped: -1 },
    phaseName = s.phase === 'Stopped' ? s.stoppedFrom : s.phase,
    phase = map[phaseName] ?? phases.indexOf(phaseName);
  $('pipeline').replaceChildren(
    ...phases.map((name, i) => {
      const e = n(
        'div',
        name +
          (name === 'Training' && s.totalFits
            ? ' ' + (s.completedFits || 0) + '/' + s.totalFits + ' fits'
            : ''),
        'pipeline-step',
      );
      if (s.status === 'complete' || i < phase) e.classList.add('done');
      if (i === phase) e.classList.add('active');
      e.append(
        help(
          name === 'Parity'
            ? 'parity'
            : name === 'Features'
              ? 'feature'
              : name === 'Fetching'
                ? 'provenance'
                : name === 'Training'
                  ? 'training'
                  : 'readiness',
        ),
      );
      if (['failed', 'cancelled'].includes(s.status) && i === phase)
        e.classList.add('failed');
      return e;
    }),
  );
}
function updateClock() {
  if (!doc) return;
  const s = doc.state || {};
  const elapsed =
    !offline && s.status === 'running' && s.startedAt
      ? Date.now() / 1000 - s.startedAt
      : s.elapsedSeconds;
  $('elapsed').textContent = duration(elapsed);
  const fits = s.fitHistory || [];
  const mean = fits.length
    ? fits.reduce((a, f) => a + f.seconds, 0) / fits.length
    : null;
  $('eta').textContent =
    s.status === 'running' && s.phase === 'Training' && mean != null
      ? '~' + duration(Math.max(0, (s.totalFits - s.completedFits) * mean))
      : s.status === 'complete'
        ? 'Done'
        : '—';
}
function card(label, value, sub, key) {
  const e = n('div', null, 'scorecard'),
    l = n('div', label, 'label');
  if (key) l.append(help(key));
  e.append(l, n('strong', value), n('small', sub));
  return e;
}
function check(label, value, status, key) {
  const e = n('div', null, 'check');
  e.append(
    n(
      'span',
      status === 'good' ? '✓' : status === 'bad' ? '!' : '○',
      'check-icon ' + status,
    ),
  );
  const text = n('span', label);
  if (key) text.append(help(key));
  e.append(text, n('span', value, 'check-value'));
  return e;
}
function renderOverview() {
  const s = doc.state || {},
    r = doc.report,
    a = score('nested'),
    b = score('existing_depth8'),
    fs = folds(),
    complete = s.status === 'complete';
  const wins = fs.filter(
      (f) => f.scores[f.selected].macroF1 > f.scores.existing_depth8.macroF1,
    ).length,
    // Recorded over every fold, a locked one included, so it cannot be shown.
    ci = allFolds().some((f) => lockedNight(f.group))
      ? null
      : r?.uncertainty?.nightBootstrap95Percent;
  const ds = doc.diagnostics;
  const stageDiff = a && b ? a.f1.map((v, i) => v - b.f1[i]) : [];
  const worst = stageDiff.length ? Math.min(...stageDiff) : null;
  $('verdict').textContent = complete
    ? 'Needs review'
    : ['failed', 'cancelled', 'interrupted'].includes(s.status)
      ? 'Incomplete'
      : 'Provisional';
  $('decision-summary').textContent =
    `${fs.length} of ${r?.groups || s.totalFolds || '—'} night groups evaluated. ${complete ? 'Training and parity finished. Future-night validation is still outstanding.' : 'Results remain partial until evaluation and parity finish.'}`;
  $('checks').replaceChildren(
    check(
      'Macro F1 vs baseline',
      a && b ? fmt(a.macroF1) + ' vs ' + fmt(b.macroF1) : 'Awaiting scores',
      a && b ? (a.macroF1 > b.macroF1 ? 'good' : 'bad') : 'pending',
      'macroF1',
    ),
    check(
      '95% interval of mean night improvement',
      ci ? `[${delta(ci[0])}, ${delta(ci[1])}]` : 'Available after evaluation',
      ci ? (ci[0] > 0 ? 'good' : 'pending') : 'pending',
      'uncertainty',
    ),
    check(
      'Nights with higher F1',
      `${wins} / ${fs.length} · no release threshold`,
      'pending',
      'fold',
    ),
    check(
      'Largest per-stage change',
      worst == null
        ? 'Awaiting scores'
        : stages[stageDiff.indexOf(worst)] + ' ' + delta(worst),
      worst != null && worst < 0 ? 'bad' : 'pending',
      'f1',
    ),
    check(
      'Input validity & label coverage',
      ds && !ds.error
        ? `${ds.nonfinite} non-finite · ${pct(ds.labeled / ds.rows)} labeled`
        : 'Not recorded',
      ds && !ds.error && !ds.nonfinite ? 'good' : 'pending',
      'coverage',
    ),
  );
  $('performance-note').textContent =
    (complete ? 'Complete' : 'Provisional') +
    ' · ' +
    fs.length +
    ' night groups';
  $('scorecards').replaceChildren(
    card(
      'Macro F1',
      fmt(a?.macroF1),
      'Baseline ' + fmt(b?.macroF1) + ' · Δ ' + delta(diff(a, b, 'macroF1')),
      'macroF1',
    ),
    card(
      'Cohen’s κ',
      fmt(a?.kappa),
      'Baseline ' + fmt(b?.kappa) + ' · Δ ' + delta(diff(a, b, 'kappa')),
      'kappa',
    ),
    card(
      'Agreement vs Watch',
      pct(a?.accuracy),
      'Baseline ' +
        pct(b?.accuracy) +
        (a && b
          ? ' · ' + (diff(a, b, 'accuracy') * 100).toFixed(1) + ' pp'
          : ''),
      'accuracy',
    ),
    card(
      'Nights won',
      wins + ' / ' + fs.length,
      'Strictly higher F1; ties are not wins',
      'fold',
    ),
  );
  renderFolds();
  renderMatrix();
  $('stage-scores').replaceChildren();
  if (a && b) {
    for (const i of order) {
      const row = n('div', null, 'stage-row');
      row.append(n('span', stages[i]));
      const tracks = n('div');
      for (const [v, cls] of [
        [a.f1[i], 'bar'],
        [b.f1[i], 'bar baseline-bar'],
      ]) {
        const t = n('div', null, 'track'),
          bar = n('div', null, cls);
        bar.style.width = v * 100 + '%';
        t.append(bar);
        tracks.append(t);
      }
      row.append(
        tracks,
        n(
          'span',
          fmt(a.f1[i], 2) +
            ' / ' +
            fmt(b.f1[i], 2) +
            '\n' +
            delta(a.f1[i] - b.f1[i]),
          a.f1[i] >= b.f1[i] ? 'positive' : 'negative',
        ),
      );
      $('stage-scores').append(row);
    }
  } else
    $('stage-scores').append(
      empty('Stage scores appear after the first complete fold.'),
    );
  $('importance').replaceChildren();
  const imp = r?.featureImportance;
  if (imp?.values) {
    $('importance').append(n('p', imp.method, 'footnote'));
    const max = Math.max(...Object.values(imp.values).map(Math.abs), 0.001);
    for (const [key, v] of Object.entries(imp.values).sort(
      (a, b) => b[1] - a[1],
    )) {
      const row = n('div', null, 'barrow'),
        track = n('div', null, 'track'),
        bar = n('div', null, 'bar');
      bar.style.width = (Math.abs(v) / Math.max(max, Math.abs(v))) * 100 + '%';
      track.append(bar);
      row.append(
        term(key),
        track,
        n(
          'span',
          fmt(v) + (imp.std?.[key] != null ? ' ± ' + fmt(imp.std[key]) : ''),
        ),
      );
      if (v < 0) {
        row.classList.add('negative');
        bar.style.background = 'var(--red)';
      }
      $('importance').append(row);
    }
    $('importance').append(n('p', imp.note, 'footnote'));
  } else
    $('importance').append(
      empty(
        r
          ? 'Not recorded for this run or model type.'
          : 'Available after held-out sensitivity measurements finish.',
      ),
    );
  const fit = s.fitResult || {},
    d = s.dataset || {};
  $('health-state').textContent = s.status || 'Archived';
  $('health').replaceChildren(
    ...[
      ['Fits', `${s.completedFits ?? '—'} / ${s.totalFits ?? '—'}`],
      ['Last fit', duration(fit.seconds)],
      [
        'Fit rows / second',
        fit.rowsPerSecond == null
          ? '—'
          : Math.round(fit.rowsPerSecond).toLocaleString(),
      ],
      [
        'CPU / last fit',
        fit.cpuPercent == null
          ? 'Not recorded'
          : Math.round(fit.cpuPercent) + '%',
      ],
      ['Peak RSS', bytes(fit.peakRssBytes)],
      ['Feature matrix', bytes(d.matrixBytes ?? ds?.matrixBytes)],
    ].map(([label, value]) => {
      const e = n('div');
      const title = n('small', label);
      title.append(
        help(
          label === 'Fits'
            ? 'fold'
            : label.includes('rows')
              ? 'eta'
              : label === 'Last fit'
                ? 'eta'
                : 'resources',
        ),
      );
      e.append(title, n('strong', value));
      return e;
    }),
  );
  fitChart(s.fitHistory || []);
  renderComparisons();
}
function renderFolds() {
  const fs = folds(),
    sessions = doc.diagnostics?.sessions || [],
    groups = [
      ...new Set([
        ...sessions.map((n) => n.group),
        ...(doc.diagnostics?.lockedGroups || []),
      ]),
    ].sort();
  if (!groups.length) groups.push(...allFolds().map((f) => f.group));
  $('fold-pills').replaceChildren(
    ...groups.map((g, i) => {
      const f = fs.find((f) => f.group === g),
        b = n(
          'button',
          'Night ' +
            (i + 1) +
            ' · ' +
            (lockedNight(g)
              ? 'locked holdout'
              : f
                ? delta(
                    f.scores[f.selected].macroF1 -
                      f.scores.existing_depth8.macroF1,
                  )
                : 'pending'),
        );
      b.onclick = () => openGroup(g);
      return b;
    }),
  );
  table(
    'fold-table',
    [
      term('fold', 'Fold'),
      'Night group',
      term('epoch', 'Epochs'),
      term('labels', 'Labeled'),
      term('heldout', 'Selected (inner)'),
      term('macroF1', 'F1'),
      'Base F1',
      'Δ',
      term('kappa', 'κ'),
      'Time',
      'Status',
    ],
    groups.map((g, i) => {
      const f = fs.find((f) => f.group === g),
        ns = sessions.filter((n) => n.group === g),
        a = f?.scores[f.selected],
        b = f?.scores.existing_depth8,
        link = n('button', g);
      link.onclick = () => openGroup(g);
      if (lockedNight(g))
        return [
          i + 1,
          g,
          '—',
          '—',
          '—',
          term('holdout', 'Locked holdout'),
          '—',
          '—',
          '—',
          '—',
          'locked holdout',
        ];
      return [
        i + 1,
        link,
        ns.length ? ns.reduce((a, n) => a + n.rows, 0) : '—',
        a?.epochs ?? ns.reduce((a, n) => a + n.labeled, 0),
        f
          ? term(
              f.selected === 'balanced_logistic' ? 'logistic' : 'depth',
              modelName(f.selected),
            )
          : '—',
        fmt(a?.macroF1),
        fmt(b?.macroF1),
        delta(diff(a, b, 'macroF1')),
        fmt(a?.kappa),
        duration(f?.seconds),
        f
          ? 'evaluated'
          : doc.state?.status === 'running'
            ? 'pending'
            : 'not evaluated',
      ];
    }),
  );
}
function renderMatrix() {
  const s = score($('matrix-model').value);
  if (!s) {
    $('matrix').replaceChildren();
    return;
  }
  table(
    'matrix',
    ['Watch ↓ / Model →', ...order.map((i) => stages[i])],
    order.map((i) => [
      stages[i],
      ...order.map((j) => {
        const e = n(
          'div',
          s.rows[i] ? pct(s.confusion[i][j] / s.rows[i]) : '—',
        );
        e.append(n('small', s.confusion[i][j] + ' epochs'));
        e.style.background = `rgba(195,226,90,${s.rows[i] ? 0.08 + (0.35 * s.confusion[i][j]) / s.rows[i] : 0.03})`;
        e.style.padding = '8px';
        return e;
      }),
    ]),
  );
}
function renderComparisons() {
  const metric = $('comparison-metric').value;
  $('model-comparisons').replaceChildren();
  for (const [key, name] of Object.entries(names)) {
    const s = score(key);
    if (!s) continue;
    const row = n('div', null, 'barrow'),
      track = n('div', null, 'track'),
      bar = n('div', null, 'bar');
    bar.style.width = Math.max(0, s[metric] || 0) * 100 + '%';
    track.append(bar);
    const label = term(
      key === 'balanced_logistic'
        ? 'logistic'
        : key === 'nested'
          ? 'heldout'
          : 'baseline',
      name,
    );
    row.append(label, track, n('span', fmt(s[metric])));
    row.title = s.epochs + ' labeled epochs';
    $('model-comparisons').append(row);
  }
}
function fitChart(history) {
  const svg = $('fit-chart');
  svg.replaceChildren();
  if (!history.length) {
    svg.append(
      svgEl(
        'text',
        { x: 15, y: 70, fill: '#96988b', 'font-size': 12 },
        'No fit timing recorded yet',
      ),
    );
    return;
  }
  const max = Math.max(...history.map((f) => f.seconds), 0.001);
  [0, 0.5, 1].forEach((r) => {
    svg.append(
      svgEl('line', {
        x1: 40,
        x2: 490,
        y1: 115 - r * 95,
        y2: 115 - r * 95,
        stroke: '#2c2d26',
      }),
      svgEl(
        'text',
        { x: 0, y: 119 - r * 95, fill: '#96988b', 'font-size': 10 },
        (max * r).toFixed(1) + 's',
      ),
    );
  });
  svg.append(
    svgEl('polyline', {
      points: history
        .map(
          (f, i) =>
            `${40 + (i / Math.max(1, history.length - 1)) * 450},${115 - (f.seconds / max) * 95}`,
        )
        .join(' '),
      fill: 'none',
      stroke: '#c3e25a',
      'stroke-width': 2,
    }),
  );
}
function openGroup(group) {
  const night = doc.timelines?.sessions.find((n) => n.group === group);
  if (night) {
    nightId = night.id;
    nightPicked = true;
    epoch = 0;
    renderTimelines();
    showTab('nights');
    $('content').scrollIntoView({ block: 'start' });
  }
}
function legend() {
  const e = n('div', null, 'legend');
  order.forEach((i) => {
    const s = n('span'),
      dot = n('i');
    s.append(term('stages', stages[i]));
    dot.style.background = colors[i];
    s.prepend(dot);
    e.append(s);
  });
  const s = n('span', 'Disagreement'),
    dot = n('i');
  dot.style.background = '#d39862';
  s.prepend(dot);
  e.append(s);
  return e;
}
function selectedNight() {
  return doc.timelines?.sessions.find((n) => n.id === nightId);
}
function renderTimelines() {
  const sessions = doc.timelines?.sessions || [];
  const evaluated = sessions.filter(
    (n) => n.heldOutModel && !lockedNight(n.group),
  );
  if (!nightPicked && evaluated.length)
    nightId = evaluated[evaluated.length - 1].id;
  else if (!sessions.some((n) => n.id === nightId)) nightId = sessions[0]?.id;
  for (const target of ['overview-timeline', 'nights-timeline']) {
    $(target).replaceChildren();
    if (!sessions.length) {
      const p = panel('The same night, side by side', 'epoch');
      p.append(
        empty(
          doc.report
            ? 'Sleep timelines were not recorded in this historical run.'
            : 'Sleep timelines appear after feature extraction.',
        ),
      );
      $(target).append(p);
      continue;
    }
    $(target).append(timelinePanel(target === 'overview-timeline'));
  }
  if (sessions.length) {
    $('overview-timeline').append(
      miniNights(),
      architecture(
        sessions.filter((n) => !lockedNight(n.group)).flatMap((n) => n.rows),
        'Sleep architecture · evaluated intervals',
        'heldOut',
      ),
    );
    const locked = lockedNight(selectedNight().group),
      balance = locked
        ? panel('Sleep architecture · this night', 'architecture')
        : architecture(
            selectedNight().rows,
            'Sleep architecture · this night',
            mode,
          );
    if (locked) balance.append(lockedNote());
    $('nights-timeline').append(balance);
    const host = $('nights-timeline'),
      content = n('div');
    content.append(...Array.from(host.children));
    const nav = n('aside', null, 'night-nav');
    nav.setAttribute('aria-label', 'Sleep sessions');
    nav.append(n('h3', 'Nights'));
    for (const night of sessions) {
      const b = n(
        'button',
        time(night.start, true) + ' · ' + night.id,
        night.id === nightId ? 'selected' : '',
      );
      b.append(
        n(
          'small',
          lockedNight(night.group)
            ? 'Locked holdout'
            : night.heldOutModel
              ? 'Evaluated'
              : 'Pending',
        ),
      );
      b.onclick = () => {
        nightId = night.id;
        nightPicked = true;
        epoch = 0;
        renderTimelines();
      };
      nav.append(b);
    }
    const layout = n('div', null, 'nights-layout');
    layout.append(content, nav);
    host.append(layout);
  }
}
function timelinePanel(overview) {
  const night = selectedNight(),
    p = panel('The same night, side by side', 'epoch'),
    ph = p.querySelector('.panel-heading');
  if (overview) {
    const open = n('button', 'Open in Nights →');
    open.onclick = () => showTab('nights');
    ph.append(open);
  }
  const controls = n('div', null, 'timeline-controls'),
    label = n('label', 'Sleep session '),
    select = n('select');
  select.setAttribute(
    'aria-label',
    overview ? 'Overview sleep session' : 'Sleep session',
  );
  setOptions(
    select,
    doc.timelines.sessions.map((n) => [
      n.id,
      time(n.start, true) + ' – ' + time(n.end) + ' · ' + n.id,
    ]),
    nightId,
  );
  select.onchange = () => {
    nightId = select.value;
    nightPicked = true;
    epoch = 0;
    renderTimelines();
  };
  label.append(select);
  controls.append(label);
  const ml = n('label', 'Predictions '),
    ms = n('select');
  ms.setAttribute(
    'aria-label',
    overview ? 'Overview prediction mode' : 'Prediction mode',
  );
  setOptions(
    ms,
    [
      ['heldOut', 'Held-out · validation'],
      ['final', 'Final fit · in-sample'],
    ],
    mode,
  );
  ms.onchange = () => {
    mode = ms.value;
    epoch = 0;
    renderTimelines();
  };
  ml.append(ms, help('final'));
  controls.append(ml);
  const dl = n('label', 'Disagreement '),
    ds = n('select');
  ds.setAttribute(
    'aria-label',
    overview ? 'Overview disagreement reference' : 'Disagreement reference',
  );
  setOptions(
    ds,
    [
      ['watch', 'Candidate vs Watch'],
      ['pod', 'Candidate vs Pod'],
    ],
    against,
  );
  ds.onchange = () => {
    against = ds.value;
    renderTimelines();
  };
  dl.append(ds);
  controls.append(dl);
  p.append(controls);
  if (lockedNight(night.group)) {
    p.append(
      lockedNote(
        'Locked holdout · stages and agreement for this night stay hidden until its final read.',
      ),
    );
    return p;
  }
  const note =
    mode === 'final'
      ? 'Final-model predictions are fitted on these nights. Baseline remains held out; this is not a like-for-like validation comparison.'
      : night.heldOutModel
        ? 'Candidate: ' +
          modelName(night.heldOutModel) +
          ' · this night group was excluded from fitting and candidate selection.'
        : 'Not evaluated yet. Pod and Watch data remain visible.';
  p.append(n('p', note, 'notice'), legend());
  const scroll = n('div', null, 'timeline-scroll'),
    svg = svgEl('svg', {
      viewBox: '0 0 1000 540',
      class: 'hypnogram',
      role: 'img',
      'aria-label': 'Aligned Pod, candidate, baseline and Watch hypnograms',
    });
  scroll.append(svg);
  p.append(scroll);
  const lanes = [
    [
      'pod',
      doc.timelines.podSource === 'pod-api'
        ? 'Pod · captured'
        : 'Pod · rules replay',
    ],
    [mode, 'Candidate · ' + (mode === 'final' ? 'in-sample' : 'held out')],
    ['baseline', 'Baseline · held out'],
    ['watch', 'Apple Watch · reference'],
  ];
  drawHypnogram(svg, night, lanes, false);
  const stats = n('div', null, 'timeline-stats');
  for (const [key, label] of [
    [mode, 'Candidate vs Watch'],
    ['baseline', 'Baseline vs Watch'],
    ['pod', 'Pod vs Watch'],
  ]) {
    const rows = night.rows.filter((r) => r[key] != null && r.watch != null),
      e = n('div', label);
    e.append(
      n(
        'strong',
        rows.length
          ? pct(rows.filter((r) => r[key] === r.watch).length / rows.length)
          : 'Not recorded',
      ),
      n('span', rows.length + ' matched epochs', 'muted'),
    );
    stats.append(e);
  }
  const paired = night.rows.filter((r) => r[mode] != null && r.pod != null),
    dis = n('div', 'Pod vs candidate');
  dis.append(
    n(
      'strong',
      paired.filter((r) => r[mode] !== r.pod).length + ' / ' + paired.length,
    ),
    n('span', 'matched epochs disagree', 'muted'),
  );
  stats.append(dis);
  p.append(stats);
  const nav = n('div', null, 'controls'),
    prev = n('button', '← Previous disagreement'),
    next = n('button', 'Next disagreement →'),
    disagreements = night.rows
      .map((r, i) =>
        r[mode] != null && r[against] != null && r[mode] !== r[against]
          ? i
          : -1,
      )
      .filter((i) => i >= 0);
  prev.disabled = next.disabled = !disagreements.length;
  const step = (direction) => {
    const found =
      direction > 0
        ? disagreements.find((i) => i > epoch)
        : [...disagreements].reverse().find((i) => i < epoch);
    epoch =
      found ??
      (direction > 0
        ? disagreements[0]
        : disagreements[disagreements.length - 1]);
    renderTimelines();
  };
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  nav.append(
    prev,
    n('span', disagreements.length + ' disagreements', 'muted'),
    next,
  );
  p.append(nav);
  const detail = n('div', null, 'epoch-detail');
  p.append(detail);
  const drawDetail = () => {
    const row = night.rows[epoch];
    detail.replaceChildren();
    if (!row) return;
    detail.append(n('strong', time(row.start) + ' – ' + time(row.end)));
    const labels = lanes.map(
      ([key, name]) =>
        name.split(' · ')[0] +
        ': ' +
        (row[key] == null ? 'Not recorded' : stages[row[key]]),
    );
    detail.append(n('div', labels.join(' · ')));
    if (row.x) {
      const inputs = n('div', null, 'inputs-grid');
      (doc.timelines.features || []).forEach((key, i) => {
        const e = n('span');
        e.append(term(key), document.createTextNode(' ' + fmt(row.x[i])));
        inputs.append(e);
      });
      detail.append(inputs);
    }
    svg.querySelectorAll('.selection-line').forEach((e) => e.remove());
    const x =
      172 + ((row.start - night.start) / (night.end - night.start)) * 810;
    svg.append(
      svgEl('line', {
        x1: x,
        x2: x,
        y1: 6,
        y2: 490,
        stroke: '#e7e8df',
        'stroke-width': 1,
        class: 'selection-line',
      }),
    );
  };
  drawDetail();
  svg.addEventListener('pointermove', (event) => {
    const bounds = svg.getBoundingClientRect(),
      x = ((event.clientX - bounds.left) / bounds.width) * 1000,
      seconds = night.start + ((x - 172) / 810) * (night.end - night.start);
    const index = night.rows.findIndex(
      (r) => r.start <= seconds && seconds < r.end,
    );
    if (index >= 0) {
      epoch = index;
      drawDetail();
    }
  });
  svg.addEventListener('click', () => drawDetail());
  const exact = n('details'),
    summary = n('summary', 'Exact aligned epochs'),
    tableWrap = n('div', null, 'table-scroll'),
    t = n('table');
  t.setAttribute('aria-label', 'Exact aligned epochs');
  table(
    t,
    ['Interval', 'Pod', 'Candidate', 'Baseline', 'Watch'],
    night.rows.map((r) => [
      time(r.start),
      ...['pod', mode, 'baseline', 'watch'].map((k) =>
        r[k] == null ? '—' : stages[r[k]],
      ),
    ]),
  );
  tableWrap.append(t);
  exact.append(summary, tableWrap);
  p.append(
    exact,
    n(
      'p',
      `Shared five-minute epochs · ${doc.timelines.timeZone}. Pod and Watch sampled at interval midpoints. Missing and ambiguous values stay empty; no interpolation across gaps. Disagreement does not establish which prediction is correct.`,
      'footnote',
    ),
  );
  return p;
}
function drawHypnogram(svg, night, lanes, mini) {
  const left = mini ? 46 : 172,
    width = mini ? 340 : 810,
    height = mini ? 48 : 116,
    top = mini ? 5 : 15,
    step = mini ? 9 : 20;
  lanes.forEach(([key, label], lane) => {
    const y = top + lane * height;
    svg.append(
      svgEl(
        'text',
        {
          x: mini ? 0 : 8,
          y: y + 12,
          fill: '#e7e8df',
          'font-size': mini ? 9 : 12,
        },
        mini ? label : label.split(' · ')[0],
      ),
    );
    if (!mini && label.includes(' · '))
      svg.append(
        svgEl(
          'text',
          { x: 8, y: y + 28, fill: '#96988b', 'font-size': 9 },
          label.split(' · ')[1],
        ),
      );
    if (!mini)
      order.forEach((stage, k) => {
        svg.append(
          svgEl(
            'text',
            {
              x: 158,
              y: y + 15 + k * step,
              fill: '#96988b',
              'font-size': 9,
              'text-anchor': 'end',
            },
            stages[stage],
          ),
          svgEl('line', {
            x1: left,
            x2: left + width,
            y1: y + 12 + k * step,
            y2: y + 12 + k * step,
            stroke: '#25271f',
            'stroke-width': 0.6,
          }),
        );
      });
    let previous = null;
    let has = false;
    for (const row of night.rows) {
      const value = row[key];
      if (value == null) {
        previous = null;
        continue;
      }
      has = true;
      const x =
          left +
          ((row.start - night.start) / (night.end - night.start)) * width,
        w = Math.max(
          0.6,
          ((row.end - row.start) / (night.end - night.start)) * width,
        ),
        sy = y + 12 + levels[value] * step;
      if (mini && key !== 'watch' && row.watch != null && row.watch !== value)
        svg.append(
          svgEl('rect', {
            x,
            y,
            width: w + 0.15,
            height: height - 4,
            fill: '#d39862',
            opacity: 0.16,
          }),
        );
      svg.append(
        svgEl('rect', {
          x,
          y: sy - 3,
          width: w + 0.15,
          height: mini ? 3 : 7,
          rx: 1,
          fill: colors[value],
        }),
      );
      if (previous && previous.end === row.start && previous.value !== value)
        svg.append(
          svgEl('line', {
            x1: x,
            x2: x,
            y1: previous.y,
            y2: sy,
            stroke: colors[value],
            opacity: 0.65,
            'stroke-width': 1,
          }),
        );
      previous = { end: row.end, value, y: sy };
    }
    if (!has)
      svg.append(
        svgEl(
          'text',
          {
            x: left + 12,
            y: y + 25,
            fill: '#96988b',
            'font-size': mini ? 9 : 12,
          },
          'Not evaluated / not recorded',
        ),
      );
  });
  if (!mini) {
    const y = 480;
    svg.append(
      svgEl(
        'text',
        { x: 8, y: y + 10, fill: '#96988b', 'font-size': 11 },
        'Δ vs ' + (against === 'watch' ? 'Watch' : 'Pod'),
      ),
    );
    for (const r of night.rows)
      if (r[mode] != null && r[against] != null && r[mode] !== r[against])
        svg.append(
          svgEl('rect', {
            x:
              left +
              ((r.start - night.start) / (night.end - night.start)) * width,
            y,
            width: Math.max(
              1,
              ((r.end - r.start) / (night.end - night.start)) * width,
            ),
            height: 10,
            fill: '#d39862',
          }),
        );
    for (let i = 0; i <= 6; i++)
      svg.append(
        svgEl(
          'text',
          {
            x: left + (i / 6) * width,
            y: 522,
            fill: '#96988b',
            'font-size': 10,
            'text-anchor': i === 0 ? 'start' : i === 6 ? 'end' : 'middle',
          },
          time(night.start + (i / 6) * (night.end - night.start)),
        ),
      );
  }
}
function miniNights() {
  const p = panel('Hypnograms · all nights', 'epoch');
  p.append(legend());
  const grid = n('div', null, 'mini-nights');
  for (const night of doc.timelines.sessions) {
    const b = n('button', null, 'mini-night');
    b.setAttribute('aria-label', 'Inspect night ' + night.id);
    b.append(
      n('strong', time(night.start, true) + ' · ' + night.id),
      n(
        'span',
        lockedNight(night.group)
          ? 'Locked holdout'
          : night.heldOutModel
            ? 'Held out'
            : 'Not evaluated',
        'muted',
      ),
    );
    b.onclick = () => {
      nightId = night.id;
      nightPicked = true;
      epoch = 0;
      renderTimelines();
      showTab('nights');
      $('content').scrollIntoView({ block: 'start' });
    };
    grid.append(b);
    if (lockedNight(night.group)) continue;
    const svg = svgEl('svg', {
      viewBox: '0 0 390 156',
      role: 'img',
      'aria-label': 'Watch, candidate and baseline stage sequences',
    });
    drawHypnogram(
      svg,
      night,
      [
        ['watch', 'Watch'],
        ['heldOut', 'Cand'],
        ['baseline', 'Base'],
      ],
      true,
    );
    b.append(svg);
  }
  p.append(
    grid,
    n(
      'p',
      'Each line runs Wake, REM, Light, Deep from top to bottom. Orange bands mark disagreements with Watch. Select a night to inspect it.',
      'footnote',
    ),
  );
  return p;
}
function sharedEpochs(rows, keys) {
  return rows.filter((r) => keys.every((key) => r[key] != null));
}
function architecture(rows, title, prediction) {
  const p = panel(title, 'architecture');
  const sources = [
    ['watch', 'Apple Watch'],
    [
      'pod',
      doc.timelines.podSource === 'pod-api'
        ? 'Pod · captured'
        : 'Pod · rules replay',
    ],
    [
      prediction,
      'Candidate' + (prediction === 'final' ? ' · in-sample' : ' · held out'),
    ],
    ['baseline', 'Baseline · held out'],
  ];
  const available = sources.filter(([key]) => rows.some((r) => r[key] != null)),
    missing = sources.filter(([key]) => !rows.some((r) => r[key] != null));
  const common = sharedEpochs(
    rows,
    available.map(([key]) => key),
  );
  if (!common.length || available.length < 2) {
    p.append(empty('Waiting for paired stage predictions.'));
    return p;
  }
  const totals = available.map(([key, label]) => ({
    label,
    minutes: stages.map((_, i) =>
      common
        .filter((r) => r[key] === i)
        .reduce((a, r) => a + (r.end - r.start) / 60, 0),
    ),
  }));
  const total = totals[0].minutes.reduce((a, b) => a + b, 0);
  for (const source of totals) {
    const row = n('div', null, 'architecture-row');
    row.append(n('span', source.label));
    const bar = n('div', null, 'balance-bar');
    for (const i of order) {
      const part = n(
        'span',
        source.minutes[i] / total > 0.08
          ? Math.round((source.minutes[i] / total) * 100) + '%'
          : '',
      );
      part.style.width = (source.minutes[i] / total) * 100 + '%';
      part.style.background = colors[i];
      part.title = stages[i] + ': ' + source.minutes[i].toFixed(1) + ' min';
      bar.append(part);
    }
    row.append(bar, n('span', total.toFixed(0) + ' min', 'muted'));
    p.append(row);
  }
  const wrap = n('div', null, 'table-scroll'),
    t = n('table');
  t.setAttribute('aria-label', title + ' minutes');
  table(
    t,
    ['Minutes', ...order.map((i) => stages[i])],
    totals.map((s, index) => [
      s.label,
      ...order.map((i) => {
        const difference = s.minutes[i] - totals[0].minutes[i],
          e = n('span', s.minutes[i].toFixed(1));
        if (index) {
          e.append(
            n(
              'small',
              ' (' + (difference >= 0 ? '+' : '') + difference.toFixed(1) + ')',
              Math.abs(difference) > totals[0].minutes[i] * 0.15
                ? 'architecture-warning'
                : 'muted',
            ),
          );
        }
        return e;
      }),
    ]),
  );
  wrap.append(t);
  p.append(
    wrap,
    n(
      'p',
      `${common.length} common labeled epochs, ${total.toFixed(1)} minutes shared by every displayed source. ${missing.length ? 'Not recorded: ' + missing.map((s) => s[1]).join(', ') + '. ' : ''}Differences are minutes versus Watch; amber marks a relative difference above 15% (a visual cue, not a release criterion). These charts do not infer sleep-cycle boundaries.`,
      'footnote',
    ),
  );
  return p;
}
// Night groups are the exporter's local noon-to-noon dates (YYYY-MM-DD); weeks
// are ISO weeks of that date, computed on the calendar date alone.
function isNightDate(group) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(group ?? '')) return false;
  const [y, m, d] = group.split('-').map(Number),
    date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}
function isoWeek(group) {
  const [y, m, d] = group.split('-').map(Number),
    date = new Date(Date.UTC(y, m - 1, d)),
    weekday = (date.getUTCDay() + 6) % 7,
    thursday = new Date(date.getTime() + (3 - weekday) * 86400000),
    year = thursday.getUTCFullYear(),
    week = 1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / 604800000),
    monday = new Date(date.getTime() - weekday * 86400000);
  return {
    key: year + '-W' + String(week).padStart(2, '0'),
    monday: monday.toISOString().slice(0, 10),
    weekday,
  };
}
// One entry per night group. Every source shares the same intervals (those
// where all displayed sources have a stage); a night without any shared
// interval is a gap, never zero minutes. A locked holdout night is a gap too.
function weeklyNights(sessions, keys) {
  const groups = new Map();
  for (const session of sessions) {
    // Older saved runs can lack a night group; they cannot be placed in a week.
    if (!isNightDate(session.group)) continue;
    if (!groups.has(session.group)) groups.set(session.group, []);
    groups.get(session.group).push(...session.rows);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, rows]) => {
      if (lockedNight(group))
        return {
          group,
          week: isoWeek(group),
          epochs: 0,
          gap: true,
          locked: true,
          minutes: null,
        };
      const common = sharedEpochs(rows, keys),
        minutes = Object.fromEntries(
          keys.map((key) => [
            key,
            stages.map((_, i) =>
              common
                .filter((r) => r[key] === i)
                .reduce((a, r) => a + (r.end - r.start) / 60, 0),
            ),
          ]),
        );
      return {
        group,
        week: isoWeek(group),
        epochs: common.length,
        gap: !common.length,
        minutes: common.length ? minutes : null,
      };
    });
}
// Weekly averages over nights with shared data only; Δ is source minus Watch.
function weeklySummary(nights, keys) {
  const weeks = new Map();
  for (const night of nights) {
    if (!weeks.has(night.week.key))
      weeks.set(night.week.key, { week: night.week, nights: [] });
    weeks.get(night.week.key).nights.push(night);
  }
  return [...weeks.values()].map(({ week, nights: all }) => {
    const data = all.filter((night) => !night.gap),
      average = Object.fromEntries(
        keys.map((key) => [
          key,
          data.length
            ? stages.map(
                (_, i) =>
                  data.reduce((a, night) => a + night.minutes[key][i], 0) /
                  data.length,
              )
            : null,
        ]),
      );
    return {
      week,
      nightsRecorded: all.length,
      nightsWithData: data.length,
      average,
      versusWatch: Object.fromEntries(
        keys
          .filter((key) => key !== 'watch')
          .map((key) => [
            key,
            average[key] && average.watch
              ? average[key].map((v, i) => v - average.watch[i])
              : null,
          ]),
      ),
    };
  });
}
let weekSource = 'watch';
function renderWeeks() {
  const host = $('weeks-view');
  host.replaceChildren();
  const sessions = doc.timelines?.sessions || [],
    p = panel('Weeks · stage minutes per night', 'weeks');
  host.append(p);
  if (!sessions.length) {
    p.append(
      empty(
        doc.report
          ? 'Sleep timelines were not recorded in this historical run.'
          : 'Weekly views appear after feature extraction.',
      ),
    );
    return;
  }
  const sources = [
      ['watch', 'Apple Watch · reference'],
      [
        'pod',
        doc.timelines.podSource === 'pod-api'
          ? 'Pod · captured'
          : 'Pod · rules replay',
      ],
      [mode, 'Candidate · ' + (mode === 'final' ? 'in-sample' : 'held out')],
      ['baseline', 'Baseline · held out'],
    ],
    rows = sessions.flatMap((s) => s.rows),
    available = sources.filter(([key]) => rows.some((r) => r[key] != null)),
    keys = available.map(([key]) => key),
    label = Object.fromEntries(available);
  if (!keys.includes('watch') || keys.length < 2) {
    p.append(empty('Waiting for paired stage predictions.'));
    return;
  }
  if (!keys.includes(weekSource)) weekSource = 'watch';
  const controls = n('div', null, 'timeline-controls'),
    sl = n('label', 'Show '),
    ss = n('select');
  ss.setAttribute('aria-label', 'Weekly chart source');
  setOptions(
    ss,
    available.map(([key, name]) => [key, name]),
    weekSource,
  );
  ss.onchange = () => {
    weekSource = ss.value;
    renderWeeks();
  };
  sl.append(ss);
  const ml = n('label', 'Predictions '),
    ms = n('select');
  ms.setAttribute('aria-label', 'Weekly prediction mode');
  setOptions(
    ms,
    [
      ['heldOut', 'Held-out · validation'],
      ['final', 'Final fit · in-sample'],
    ],
    mode,
  );
  ms.onchange = () => {
    mode = ms.value;
    renderWeeks();
    renderTimelines();
  };
  ml.append(ms, help('final'));
  controls.append(sl, ml);
  p.append(controls);
  if (mode === 'final')
    p.append(
      n(
        'p',
        'Final-model predictions are fitted on these nights. Baseline remains held out; this is not a like-for-like validation comparison.',
        'notice',
      ),
    );
  const legendRow = n('div', null, 'legend');
  order.forEach((i) => {
    const s = n('span'),
      dot = n('i');
    s.append(term('stages', stages[i]));
    dot.style.background = colors[i];
    s.prepend(dot);
    legendRow.append(s);
  });
  const gapKey = n('span', 'No shared data'),
    gapDot = n('i', null, 'week-gap-key');
  gapKey.prepend(gapDot);
  legendRow.append(gapKey);
  p.append(legendRow);
  const nights = weeklyNights(sessions, keys),
    summary = weeklySummary(nights, keys),
    byWeek = new Map(summary.map((w) => [w.week.key, []]));
  nights.forEach((night) => byWeek.get(night.week.key).push(night));
  const hours = Math.ceil(
      Math.max(
        60,
        ...nights
          .filter((night) => !night.gap)
          .map((night) => night.minutes[weekSource].reduce((a, b) => a + b, 0)),
      ) / 60,
    ),
    tickHours = hours > 8 ? 2 : 1,
    tallest = Math.ceil(hours / tickHours) * tickHours * 60,
    slot = 22,
    weekWidth = slot * 7 + 26,
    left = 44,
    top = 18,
    plot = 190,
    width = left + summary.length * weekWidth,
    svg = svgEl('svg', {
      viewBox: `0 0 ${width} ${top + plot + 48}`,
      width: Math.round(width * 1.6),
      height: Math.round((top + plot + 48) * 1.6),
      class: 'weeks-chart',
      role: 'img',
      'aria-label':
        'Stage minutes per night for ' +
        label[weekSource] +
        ', grouped by week',
    });
  for (let k = 0; k <= tallest / 60 / tickHours; k++) {
    const value = k * tickHours * 60,
      y = top + plot - (value / tallest) * plot;
    svg.append(
      svgEl('line', {
        x1: left - 4,
        x2: width,
        y1: y,
        y2: y,
        stroke: '#25271f',
        'stroke-width': 0.6,
      }),
      svgEl(
        'text',
        {
          x: left - 8,
          y: y + 3,
          fill: '#96988b',
          'font-size': 9,
          'text-anchor': 'end',
        },
        Math.round(value / 60) + 'h',
      ),
    );
  }
  summary.forEach((week, w) => {
    const x0 = left + w * weekWidth;
    svg.append(
      svgEl(
        'text',
        { x: x0, y: top + plot + 30, fill: '#e7e8df', 'font-size': 10 },
        week.week.key,
      ),
      svgEl(
        'text',
        { x: x0, y: top + plot + 42, fill: '#96988b', 'font-size': 9 },
        'from ' + week.week.monday,
      ),
    );
    const nightsByDay = new Map(
      byWeek.get(week.week.key).map((night) => [night.week.weekday, night]),
    );
    for (let day = 0; day < 7; day++) {
      const x = x0 + day * slot,
        night = nightsByDay.get(day);
      svg.append(
        svgEl(
          'text',
          {
            x: x + (slot - 4) / 2,
            y: top + plot + 14,
            fill: '#96988b',
            'font-size': 8,
            'text-anchor': 'middle',
          },
          'MTWTFSS'[day],
        ),
      );
      if (!night) continue;
      if (night.gap) {
        const r = svgEl('rect', {
          x,
          y: top + plot - 24,
          width: slot - 4,
          height: 24,
          fill: 'none',
          stroke: '#96988b',
          'stroke-dasharray': '3 2',
          rx: 2,
        });
        r.append(
          svgEl(
            'title',
            {},
            night.group +
              (night.locked
                ? ': locked holdout'
                : ': no interval shared by every displayed source'),
          ),
        );
        svg.append(r);
        continue;
      }
      let y = top + plot;
      for (const i of [...order].reverse()) {
        const minutes = night.minutes[weekSource][i],
          h = (minutes / tallest) * plot;
        if (!h) continue;
        y -= h;
        const r = svgEl('rect', {
          x,
          y,
          width: slot - 4,
          height: Math.max(h - 1, 0.5),
          rx: 1,
          fill: colors[i],
        });
        r.append(
          svgEl(
            'title',
            {},
            `${night.group} · ${label[weekSource]}\n${order.map((s) => stages[s] + ' ' + night.minutes[weekSource][s].toFixed(0) + ' min').join(' · ')}\n${night.epochs} shared epochs`,
          ),
        );
        svg.append(r);
      }
    }
  });
  const scroll = n('div', null, 'timeline-scroll');
  scroll.append(svg);
  p.append(scroll);
  const columns = [
      'Week',
      'Nights with data',
      'Source',
      ...order.map((i) => stages[i] + ' (avg min)'),
    ],
    body = [];
  for (const week of summary)
    for (const [key, name] of available) {
      const avg = week.average[key];
      body.push([
        week.week.key,
        week.nightsWithData + ' of ' + week.nightsRecorded,
        name,
        ...order.map((i) => {
          if (!avg) return '—';
          const e = n('span', avg[i].toFixed(1)),
            d = week.versusWatch[key]?.[i];
          if (d != null)
            e.append(
              n(
                'small',
                ' (' + (d >= 0 ? '+' : '') + d.toFixed(1) + ')',
                Math.abs(d) > week.average.watch[i] * 0.15
                  ? 'architecture-warning'
                  : 'muted',
              ),
            );
          return e;
        }),
      ]);
    }
  const wrap = n('div', null, 'table-scroll'),
    t = n('table');
  t.setAttribute('aria-label', 'Weekly average stage minutes');
  table(t, columns, body);
  wrap.append(t);
  const exact = n('details'),
    nightsWrap = n('div', null, 'table-scroll'),
    nt = n('table');
  nt.setAttribute('aria-label', 'Stage minutes per night');
  table(
    nt,
    [
      'Night',
      'Week',
      'Shared epochs',
      ...available.map(([, name]) => name.split(' · ')[0] + ' W/R/L/D'),
    ],
    nights.map((night) => [
      night.group,
      night.week.key,
      night.locked
        ? 'Locked holdout'
        : night.gap
          ? 'None (gap)'
          : String(night.epochs),
      ...keys.map((key) =>
        night.gap
          ? '—'
          : order.map((i) => night.minutes[key][i].toFixed(0)).join(' / '),
      ),
    ]),
  );
  nightsWrap.append(nt);
  exact.append(n('summary', 'Minutes per night'), nightsWrap);
  p.append(
    wrap,
    exact,
    n(
      'p',
      `Nights are local noon-to-noon groups (${doc.timelines.timeZone}); weeks are ISO weeks starting Monday. Each night counts only intervals where every displayed source has a stage, so sources share a denominator. Averages use nights with shared data; days without a recording are blank and nights without shared data or in the locked holdout are dashed, never counted as zero. Δ is minutes versus Watch; amber marks a difference above 15% (a visual cue, not a release criterion).`,
      'footnote',
    ),
  );
}
function renderData() {
  const d = doc.diagnostics,
    s = doc.state || {},
    transfer = s.transfer;
  $('intake').replaceChildren(
    card(
      'Downloaded',
      transfer ? bytes(transfer.bytes) : 'Not recorded',
      transfer
        ? transfer.requests + ' API requests'
        : 'Snapshot or historical run',
      'provenance',
    ),
    card(
      'Transfer average',
      transfer ? bytes(transfer.bytesPerSecond) + '/s' : '—',
      'Response bodies; includes repeated requests',
      'eta',
    ),
    card(
      'Feature epochs',
      String(d?.rows ?? s.dataset?.rows ?? '—'),
      'Five-minute rows after filtering',
      'epoch',
    ),
    card(
      'Watch coverage',
      d && !d.error ? pct(d.labeled / d.rows) : '—',
      'Unambiguous labels / feature epochs',
      'coverage',
    ),
  );
  $('data-checks').replaceChildren();
  if (!d || d.error) {
    $('data-checks').append(
      empty(d?.error || 'Feature diagnostics not recorded.'),
    );
    $('night-balance').replaceChildren();
    $('features').replaceChildren();
    return;
  }
  $('data-checks').append(
    check(
      'Finite input values',
      d.nonfinite + ' non-finite',
      d.nonfinite ? 'bad' : 'good',
      'coverage',
    ),
    check(
      'Watch coverage',
      `${d.labeled} / ${d.rows} epochs`,
      d.labeled < d.rows ? 'pending' : 'good',
      'labels',
    ),
    check(
      'Time alignment',
      d.timeZone
        ? 'Midpoint matching · ' + d.timeZone
        : 'Timezone not recorded',
      'pending',
      'coverage',
    ),
    check(
      'Feature time gaps',
      d.sessions.reduce((a, n) => a + n.gaps, 0) +
        ' gaps longer than five minutes',
      'pending',
      'epoch',
    ),
    check(
      'Distribution comparisons',
      'Exploratory · not a pass/fail test',
      'pending',
      'drift',
    ),
  );
  $('night-balance').replaceChildren(
    ...d.sessions.map((s) => {
      const row = n('div', null, 'night-balance-row'),
        button = n('button', s.id);
      button.onclick = () => openGroup(s.group);
      const bar = n('div', null, 'balance-bar');
      for (const i of order) {
        const count = s.classes[stages[i].toLowerCase()],
          part = n('span');
        part.style.width = (count / s.rows) * 100 + '%';
        part.style.background = colors[i];
        part.title = stages[i] + ': ' + count;
        bar.append(part);
      }
      row.append(button, bar, n('span', pct(s.labeled / s.rows)));
      return row;
    }),
  );
  $('balance-legend').replaceChildren(
    legend(),
    n('span', 'Empty remainder = no Watch label', 'footnote'),
  );
  setOptions(
    $('drift-night'),
    [...new Set(d.sessions.map((n) => n.group))].map((g) => [g, g]),
  );
  renderFeatures();
}
function renderFeatures() {
  const d = doc?.diagnostics;
  if (!d || d.error) return;
  const group = $('drift-night').value;
  table(
    'features',
    [
      term('feature', 'Feature'),
      term('distribution', 'Distribution'),
      'Min',
      'Mean',
      'Max',
      term('distribution', 'σ'),
      term('distribution', 'Skew'),
      'Non-finite',
      term('drift', 'KS / p'),
      term('importance', 'Importance'),
    ],
    d.columns.map((c) => {
      const svg = svgEl('svg', {
          viewBox: '0 0 120 35',
          class: 'histogram',
          role: 'img',
          'aria-label': c.name + ' histogram',
        }),
        counts = c.histogram.counts,
        max = Math.max(...counts, 1);
      counts.forEach((v, i) => {
        const bar = svgEl('rect', {
          x: i * 10,
          y: 33 - (v / max) * 30,
          width: 8,
          height: (v / max) * 30,
          fill: '#969f78',
        });
        bar.append(
          svgEl(
            'title',
            {},
            `${fmt(c.histogram.edges[i])} to ${fmt(c.histogram.edges[i + 1])}: ${v} epochs`,
          ),
        );
        svg.append(bar);
      });
      const drift = c.drift.find((v) => v.group === group);
      return [
        term(glossary[c.name] ? c.name : 'feature', c.name),
        svg,
        fmt(c.min, 2),
        fmt(c.mean, 2),
        fmt(c.max, 2),
        fmt(c.std, 2),
        fmt(c.skew, 2),
        c.missing,
        drift
          ? fmt(drift.statistic) +
            ' / ' +
            (drift.pValue == null
              ? '—'
              : drift.pValue < 0.001
                ? drift.pValue.toExponential(1)
                : fmt(drift.pValue))
          : '—',
        fmt(doc.report?.featureImportance?.values?.[c.name]),
      ];
    }),
  );
  $('drift-note').textContent = d.driftNote;
}
function renderConfig() {
  const r = doc.report,
    c = doc.config || {},
    p = doc.protocol || r?.protocol || {};
  const entries = [
    [
      'Candidates',
      (p.candidates || []).map(modelName).join(' · ') || 'Not recorded',
    ],
    ['Outer CV', p.outer || 'Not recorded'],
    ['Inner CV', p.inner || 'Not recorded'],
    ['Objective', p.objective || 'Not recorded'],
    ['Final candidate', r ? modelName(r.finalSelected) : 'Pending'],
    [
      'Environment',
      c.environment
        ? Object.entries(c.environment)
            .map(([k, v]) => k + ' ' + v)
            .join(' · ')
        : 'Not recorded',
    ],
    [
      'Data source',
      c.pod
        ? 'Pod HTTP · ' + c.side
        : c.snapshot
          ? 'SQLite snapshot · ' + c.side
          : 'Not recorded',
    ],
  ];
  $('config-summary').replaceChildren(
    ...entries.map(([k, v]) => {
      const row = n('div', null, 'config-row');
      row.append(n('span', k), n('span', v));
      return row;
    }),
  );
  $('notes').textContent =
    c.notes || 'No experiment notes were recorded for this run.';
  $('limitations').replaceChildren(
    ...(
      r?.limitations || [
        'Same-person retrospective evaluation. Watch labels are a reference; a future untouched night is required.',
      ]
    ).map((t) => n('p', t, 'footnote')),
  );
  $('configuration').textContent = JSON.stringify(
    { run: c, protocol: p, artifact: r?.artifact, uncertainty: r?.uncertainty },
    null,
    2,
  );
  $('retry-note').textContent = c.command
    ? 'Original command (choose a fresh --out directory when rerunning): ' +
      c.command
    : 'Original command was not recorded.';
  const failed = ['failed', 'cancelled', 'interrupted'].includes(
    doc.state?.status,
  );
  $('failure').classList.toggle('hidden', !failed);
  $('error').textContent =
    doc.error || doc.state?.detail || 'No traceback was recorded.';
}
function drawLog() {
  if (!doc) return;
  const s = doc.state || {},
    events = allEvents || s.events || [],
    filter = $('log-search').value.toLowerCase(),
    phase = $('log-phase').value;
  setOptions(
    $('log-phase'),
    [
      ['', 'All phases'],
      ...[...new Set(events.map((e) => e.phase))]
        .filter(Boolean)
        .map((p) => [p, p]),
    ],
    phase,
  );
  const selected = events.filter(
    (e) =>
      (!phase || e.phase === phase) &&
      JSON.stringify(e).toLowerCase().includes(filter),
  );
  const log = $('event-log'),
    scroll = log.scrollTop;
  log.replaceChildren(
    ...selected.map((e) => {
      const row = n(
        'div',
        null,
        'log-row ' + (e.status === 'failed' ? 'error' : ''),
      );
      row.append(
        n('span', duration(e.elapsedSeconds), 'log-time'),
        n('span', e.phase, 'log-phase'),
        n('span', e.detail, 'log-detail'),
      );
      return row;
    }),
  );
  log.scrollTop = $('follow').checked ? log.scrollHeight : scroll;
  $('log-note').textContent =
    `${selected.length} events shown. ${allEvents ? 'Full recorded history loaded.' : 'Recent 120 events; full history remains in events.jsonl.'}`;
  $('load-log').disabled = offline || !!allEvents;
}
async function loadLog() {
  if (!runId || offline) return;
  const id = runId;
  try {
    const response = await fetch('/api/runs/' + id + '/events');
    if (!response.ok) throw Error();
    const text = await response.text();
    if (id !== runId) return;
    allEvents = text
      .trim()
      .split('\n')
      .filter(Boolean)
      .flatMap((line) => {
        try {
          return [JSON.parse(line)];
        } catch {
          return [];
        }
      });
    drawLog();
  } catch {
    $('log-note').textContent = 'Full log is not available for this run.';
  }
}
function renderDownloads() {
  for (const [id, suffix, available] of [
    ['download-report', 'report', true],
    ['download-log', 'events', !!doc.state?.events],
    ['download-model', 'candidate', !!doc.report?.artifact],
  ]) {
    const a = $(id);
    a.classList.toggle('hidden', offline || !available);
    if (!offline) a.href = '/api/runs/' + runId + '/' + suffix;
  }
}
// ---- Movement and snore research runs ----
const taskOf = {
    sleep: 'sleep',
    movement: 'movement',
    'snore-session': 'snore',
    'snore-night': 'snore',
    'snore-labels': 'snore',
    search: 'search',
    'wearable-night': 'wearable',
  },
  taskTitle = {
    sleep: 'SLEEP STAGE EXPERIMENT',
    movement: 'MOVEMENT EXPERIMENT',
    snore: 'SNORE RESEARCH',
    search: 'MODEL SEARCH',
    wearable: 'WEARABLE REFERENCE',
    archive: 'POD ARCHIVE',
  },
  moveClasses = ['still', 'arm', 'leg', 'turn', 'sit', 'light', 'vigorous'],
  moveColors = {
    still: '#55574c',
    arm: '#c3e25a',
    leg: '#6bc1e7',
    turn: '#bc9ad9',
    sit: '#d9b978',
    light: '#6bc1e7',
    vigorous: '#eb8376',
  },
  channelColors = {
    left1: '#6bc1e7',
    right1: '#eb8376',
    left2: '#c3e25a',
    right2: '#d9b978',
  },
  snoreBands = ['60-100Hz', '16-30Hz'];
function runTask(run) {
  return taskOf[run?.kind || 'sleep'] || 'sleep';
}
function isSleep() {
  return !doc || runTask(doc) === 'sleep';
}
// Metric rows comparing the pod movement score with the classifier.
function movementRows(report) {
  const b = report.baseline || {},
    c = report.classifier || {},
    rows = [
      ['Moving recall', b.movingRecall, c.movingRecall, 'movingRecall'],
      [
        'False alarms while still',
        b.stillFalseAlarm,
        c.stillFalseAlarm,
        'stillFalseAlarm',
      ],
      [
        'Balanced accuracy',
        b.balancedAccuracy,
        c.balancedAccuracy,
        'balancedAccuracy',
      ],
    ];
  for (const name of moveClasses) {
    const base = b.flaggedMovingByClass?.[name],
      model = c.flaggedMovingByClass?.[name];
    if (base != null || model != null)
      rows.push(['Flagged as moving · ' + name, base, model, null]);
  }
  return rows;
}
// Contiguous segments of one value per session; a gap in window times breaks a segment.
function segments(windows, field, hop) {
  const out = [];
  for (const w of [...windows].sort((a, b) => a.t - b.t)) {
    const value = w[field];
    if (value == null) continue;
    const last = out[out.length - 1];
    if (last && last.value === value && w.t - last.end <= 1e-6)
      last.end = w.t + hop;
    else out.push({ start: w.t, end: w.t + hop, value });
  }
  return out;
}
// Rises over lying still for each scored band, with the pass bar applied.
function snoreRiseRows(report) {
  const bar = report.passBar?.minRiseDb ?? 6,
    rows = [];
  for (const [band, result] of Object.entries(report.bands || {}))
    for (const [key, rise] of Object.entries(result.risesDb || {})) {
      const [stimulus, channel] = key.split('/');
      rows.push({ band, stimulus, channel, rise, pass: rise >= bar });
    }
  return rows;
}
// One band's night series for a channel, split into runs at missing values or time gaps.
function nightRuns(windows, channel, band, step) {
  const runs = [];
  let current = null,
    previous = null;
  for (const w of [...windows].sort((a, b) => a.t - b.t)) {
    const v = w.bands?.[channel]?.[band];
    if (v == null || (previous != null && w.t - previous > step)) {
      if (current) runs.push(current);
      current = null;
    }
    if (v != null) {
      current = current || [];
      current.push({ t: w.t, v });
    }
    previous = w.t;
  }
  if (current) runs.push(current);
  return runs;
}
function extent(values, pad = 0) {
  const finite = values.filter((v) => v != null && Number.isFinite(v));
  if (!finite.length) return null;
  return [Math.min(...finite) - pad, Math.max(...finite) + pad];
}
function clock(seconds) {
  return new Date(seconds * 1000).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}
function renderTaskHeader() {
  const kind = doc.kind,
    r = doc.taskReport || {};
  $('experiment-label').textContent = taskTitle[runTask(doc)];
  $('run-title').textContent = doc.config?.name || doc.name || 'Saved run';
  $('status').textContent = 'complete';
  $('status').className = 'badge complete';
  $('detail').textContent = '';
  const generated = r.generatedAt
      ? new Date(r.generatedAt).toLocaleString()
      : null,
    meta =
      kind === 'search'
        ? searchMeta(r)
        : kind === 'wearable-night'
          ? wearableMeta(r)
          : kind === 'movement'
          ? [
              `${r.windows ?? '—'} windows`,
              `${(r.sessions || []).length} session${(r.sessions || []).length === 1 ? '' : 's'}`,
              r.validation,
            ]
          : kind === 'snore-session'
            ? [
                'Bandwidth gate session',
                'occupant ' + (r.occupantChannels || []).join(', '),
                (r.channels || []).length + ' channels',
              ]
            : [
                'Overnight snore-band energy',
                r.windowSeconds != null
                  ? (r.windowSeconds / 3600).toFixed(1) + ' h'
                  : null,
                (r.channels || []).join(', '),
              ];
  $('run-meta').textContent = [...meta, generated && 'generated ' + generated]
    .filter(Boolean)
    .join(' · ');
}
function renderTask() {
  const host = $('task-view');
  host.replaceChildren();
  host.hidden = false;
  if (!doc.taskReport) {
    host.append(empty('This run has no report.json yet.'));
    return;
  }
  if (doc.kind === 'movement') renderMovement(host);
  else if (doc.kind === 'search') renderSearch(host);
  else if (doc.kind === 'snore-session') renderSnoreSession(host);
  else if (doc.kind === 'wearable-night') renderWearableNight(host);
  else renderSnoreNight(host);
}
function rate(v) {
  return v == null ? '—' : pct(v);
}
function renderMovement(host) {
  const r = doc.taskReport,
    c = r.classifier || {},
    b = r.baseline || {};
  const cards = n('div', null, 'scorecards');
  cards.append(
    card(
      'Windows',
      String(r.windows ?? '—'),
      `${r.windowSeconds ?? 2} s, ${r.hopSeconds ?? 1} s hop`,
      'cueLabels',
    ),
    card(
      'Pod score',
      rate(b.balancedAccuracy),
      'balanced accuracy',
      'podScore',
    ),
    card(
      'Classifier',
      rate(c.balancedAccuracy),
      'balanced accuracy · macro F1 ' + fmt(c.macroF1, 2),
      'balancedAccuracy',
    ),
    card(
      'Validation',
      (r.sessions || []).length > 1 ? 'By session' : 'Within one',
      r.validation || '—',
    ),
  );
  const summary = panel('Pod movement score vs classifier', 'tasks');
  summary.append(cards);
  if ((r.sessions || []).length < 2)
    summary.append(
      n(
        'p',
        'Only one session: folds share a person, night and setup, so these numbers are optimistic. Add sessions to hold each one out.',
        'notice',
      ),
    );
  const metricTable = n('table');
  metricTable.setAttribute('aria-label', 'Pod score and classifier metrics');
  table(
    metricTable,
    ['Measure', 'Pod movement score', 'Classifier'],
    movementRows(r).map(([label, base, model, key]) => {
      const name = n('span', label);
      if (key) name.append(help(key));
      return [name, rate(base), rate(model)];
    }),
  );
  const wrap = n('div', null, 'table-scroll');
  wrap.append(metricTable);
  summary.append(
    wrap,
    n(
      'p',
      'The pod score is one value per minute, so it is scored on the minute around each 2 s window and cannot tell movement types apart. Its threshold is chosen on the training folds' +
        (b.thresholds?.length ? ' (' + b.thresholds.join(', ') + ').' : '.'),
      'footnote',
    ),
  );
  host.append(summary);
  const confusion = panel('Classifier · movement types', 'cueLabels'),
    classes = c.classes || [],
    ct = n('table');
  ct.setAttribute('aria-label', 'Classifier confusion matrix');
  table(
    ct,
    ['Labeled ↓ / predicted →', ...classes, 'Recall'],
    classes.map((name, i) => [
      name,
      ...(c.confusion?.[i] || []).map(String),
      rate(c.recall?.[name]),
    ]),
  );
  const cw = n('div', null, 'table-scroll');
  cw.append(ct);
  confusion.append(
    cw,
    n(
      'p',
      'Out-of-fold predictions: every window is scored by a model that did not train on its movement' +
        ((r.sessions || []).length > 1 ? ' or its session.' : '.'),
      'footnote',
    ),
  );
  host.append(confusion);
  host.append(movementTimeline(r));
}
function movementTimeline(r) {
  const p = panel('Session timeline', 'cueLabels'),
    windows = doc.windows || [];
  if (!windows.some((w) => w.predicted != null)) {
    p.append(
      empty(
        'This run did not save per-window predictions. Retrain to see the timeline.',
      ),
    );
    return p;
  }
  const sessions = [...new Set(windows.map((w) => w.session))];
  if (!sessions.includes(moveSession)) moveSession = sessions[0];
  const controls = n('div', null, 'timeline-controls'),
    label = n('label', 'Session '),
    select = n('select');
  select.setAttribute('aria-label', 'Movement session');
  setOptions(
    select,
    sessions.map((s) => [s, s]),
    moveSession,
  );
  select.onchange = () => {
    moveSession = select.value;
    renderTask();
  };
  label.append(select);
  controls.append(label);
  const legendRow = n('div', null, 'legend');
  for (const name of moveClasses) {
    const s = n('span', name),
      dot = n('i');
    dot.style.background = moveColors[name];
    s.prepend(dot);
    legendRow.append(s);
  }
  const movingKey = n('span', 'pod score: moving'),
    movingDot = n('i');
  movingDot.style.background = '#eb8376';
  movingKey.prepend(movingDot);
  legendRow.append(movingKey);
  p.append(controls, legendRow);
  const own = windows.filter((w) => w.session === moveSession),
    hop = r.hopSeconds || 1,
    start = Math.min(...own.map((w) => w.t)),
    end = Math.max(...own.map((w) => w.t)) + hop,
    perSecond = 3,
    left = 92,
    lane = 22,
    width = left + (end - start) * perSecond + 10,
    lanes = [
      ['Label', segments(own, 'label', hop), (v) => moveColors[v]],
      ['Classifier', segments(own, 'predicted', hop), (v) => moveColors[v]],
      [
        'Pod score',
        segments(
          own.map((w) => ({
            ...w,
            moving:
              w.baselineMoving == null
                ? null
                : w.baselineMoving
                  ? 'moving'
                  : 'still',
          })),
          'moving',
          hop,
        ),
        (v) => (v === 'moving' ? '#eb8376' : moveColors.still),
      ],
    ],
    height = 20 + lanes.length * (lane + 8) + 24,
    svg = svgEl('svg', {
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      class: 'task-chart',
      role: 'img',
      'aria-label':
        'Labels, classifier predictions and pod-score flags over the session',
    });
  lanes.forEach(([name, segs, color], i) => {
    const y = 14 + i * (lane + 8);
    svg.append(
      svgEl(
        'text',
        { x: 0, y: y + 15, fill: '#96988b', 'font-size': 11 },
        name,
      ),
    );
    for (const s of segs) {
      const rect = svgEl('rect', {
        x: left + (s.start - start) * perSecond,
        y,
        width: Math.max((s.end - s.start) * perSecond - 0.5, 0.5),
        height: lane,
        fill: color(s.value),
        rx: 2,
      });
      rect.append(
        svgEl(
          'title',
          {},
          `${name}: ${s.value} · ${Math.round(s.start - start)}–${Math.round(s.end - start)} s`,
        ),
      );
      svg.append(rect);
    }
  });
  const axisY = 14 + lanes.length * (lane + 8) + 10;
  for (let t = 0; t <= end - start; t += 30)
    svg.append(
      svgEl(
        'text',
        {
          x: left + t * perSecond,
          y: axisY,
          fill: '#96988b',
          'font-size': 9,
          'text-anchor': 'middle',
        },
        t + ' s',
      ),
    );
  const scroll = n('div', null, 'timeline-scroll');
  scroll.append(svg);
  p.append(
    scroll,
    n(
      'p',
      'Blank stretches are transitions or windows with missing data; they are not scored and are never drawn as still.',
      'footnote',
    ),
  );
  return p;
}
function renderSnoreSession(host) {
  const r = doc.taskReport,
    p = panel('Piezo bandwidth gate', 'passBar'),
    badge = n(
      'span',
      r.outcome || '—',
      'badge ' +
        (r.outcome === 'both-bands'
          ? 'complete'
          : r.outcome === 'incomplete'
            ? 'running'
            : 'failed'),
    );
  p.querySelector('.panel-heading').append(badge);
  const rises = n('table');
  rises.setAttribute('aria-label', 'Band rises over lying still');
  table(
    rises,
    [
      'Band',
      'Step',
      'Channel',
      'Rise over lying still',
      'Pass bar ' + (r.passBar?.minRiseDb ?? 6) + ' dB',
    ],
    snoreRiseRows(r).map((row) => [
      row.band,
      row.stimulus.replace('occupied_', ''),
      row.channel,
      (row.rise >= 0 ? '+' : '') + row.rise.toFixed(1) + ' dB',
      row.pass ? 'pass' : 'below',
    ]),
  );
  const rw = n('div', null, 'table-scroll');
  rw.append(rises);
  p.append(
    rw,
    n(
      'p',
      'Energy rises during deliberate humming and imitated snoring. This shows the sensor can carry these bands; it does not detect real snoring.',
      'footnote',
    ),
  );
  host.append(p);
  const knocks = panel('Knocks', 'knocks'),
    kt = n('table'),
    channels = r.channels || [];
  kt.setAttribute('aria-label', 'Knock events by step and channel');
  table(
    kt,
    ['Step', ...channels],
    Object.entries(r.knockEvents || {}).map(([step, counts]) => [
      step,
      ...channels.map((ch) =>
        counts?.[ch] == null ? '—' : String(counts[ch]),
      ),
    ]),
  );
  const kw = n('div', null, 'table-scroll');
  kw.append(kt);
  knocks.append(
    kw,
    n(
      'p',
      (r.knockPassed ? 'Knock check passed. ' : 'Knock check did not pass. ') +
        'Knocks gate the clock sync for later capture, not the band outcome.',
      'footnote',
    ),
  );
  host.append(knocks);
  const steps = panel('Steps', 'bandEnergy'),
    st = n('table'),
    bandsShown = ['16-30Hz', '60-100Hz', '1-10Hz'];
  st.setAttribute('aria-label', 'Band energy per step and channel');
  table(
    st,
    [
      'Step',
      'Pump max rpm',
      ...channels.flatMap((ch) => [
        ch + ' coverage',
        ...bandsShown.map((b) => ch + ' ' + b),
      ]),
    ],
    Object.entries(r.steps || {}).map(([name, step]) => [
      name,
      step.pump?.maxRpm == null ? '—' : String(step.pump.maxRpm),
      ...channels.flatMap((ch) => {
        const c = step.channels?.[ch] || {};
        return [
          c.coverage == null ? '—' : pct(c.coverage),
          ...bandsShown.map((b) =>
            c.bandDb?.[b] == null ? '—' : c.bandDb[b].toFixed(1),
          ),
        ];
      }),
    ]),
  );
  const sw = n('div', null, 'table-scroll');
  sw.append(st);
  steps.append(sw);
  for (const w of r.warnings || []) steps.append(n('p', w, 'notice'));
  host.append(steps);
}
// Separate recording coverage from predicted events: silence outside coverage is unknown.
function phoneTimeline(capture) {
  if (!capture) return [];
  const cuts = [...new Set([capture.startMs, capture.endMs,
    ...(capture.coverage || []).flatMap(r => [r.startMs, r.endMs]),
    ...(capture.events || []).flatMap(r => [r.startMs, r.endMs])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((startMs, i) => {
    const endMs = cuts[i + 1], mid = (startMs + endMs) / 2;
    const recording = (capture.coverage || []).some(r => r.startMs <= mid && mid < r.endMs);
    const event = (capture.events || []).find(r => r.startMs <= mid && mid < r.endMs);
    return { startMs, endMs, state: !recording ? 'Not recording' : event ? 'Phone snore prediction' : 'Recording · no detection', confidence: event?.confidence };
  });
}
function phoneOverlay(svg, capture, x, plot, interactive = true) {
  for (const row of phoneTimeline(capture)) {
    const rect = svgEl('rect', { x: x(row.startMs / 1000), y: 12,
      width: Math.max(0.5, x(row.endMs / 1000) - x(row.startMs / 1000)), height: plot,
      fill: row.state === 'Not recording' ? '#777' : row.state === 'Phone snore prediction' ? '#d8a75c' : '#65a99b',
      opacity: row.state === 'Phone snore prediction' ? .3 : .1,
      'data-recording-state': row.state, 'pointer-events': interactive ? 'auto' : 'none' });
    rect.append(svgEl('title', {}, row.state + (row.confidence == null ? '' : ' · confidence ' + row.confidence)));
    svg.append(rect);
  }
  for (const ms of capture?.knocks || []) {
    svg.append(svgEl('line', { x1: x(ms / 1000), x2: x(ms / 1000), y1: 12, y2: 12 + plot, stroke: '#d8a75c', 'stroke-dasharray': '2 3' }));
  }
}
function phoneWindowSummary(rows, startMs, endMs) {
  return rows.filter(row => row.startMs < endMs && startMs < row.endMs)
    .map(row => ' · ' + row.state + (row.confidence == null ? '' : ' · confidence ' + row.confidence)).join('');
}
function snoreLabelSummary(r) {
  const exit = r.exitTest || {};
  const lines = [
    'Milestone 2: ' + (exit.result || 'inconclusive'),
    exit.reason || ('AUC ' + (exit.auc ?? '—') + ' · 95% interval ' + (exit.interval95 || []).join('–')),
  ];
  if (r.capture) lines.push(
    'Phone coverage: ' + (r.phoneCoverage == null ? '—' : pct(r.phoneCoverage)),
    r.clock?.synchronized ? 'Physical-event alignment · uncertainty ' + r.clock.uncertaintyMs.toFixed(1) + ' ms' : 'Unsynchronized · excluded from event-level comparison',
    'Gold: phone snore prediction. Green: recording, no detection. Gray: not recording. Dashed: knocks.',
  );
  return lines;
}
function appendSnoreResult(parent, r) {
  for (const line of snoreLabelSummary(r)) parent.append(n('p', line, 'notice'));
  for (const night of r.exitTest?.perNight || []) parent.append(n('p', `${night.night}: ${night.bouts} bouts · AUC ${night.auc ?? '—'} · ${night.reason || ''}`));
}
function renderSnoreNight(host) {
  const r = doc.taskReport,
    windows = doc.windows || [],
    s = r.storage || {},
    p = panel('Overnight snore-band energy', 'bandEnergy'),
    cards = n('div', null, 'scorecards');
  if (r.kind === 'snore-labels' && !r.capture) {
    const summary = panel('Snore exit test');
    appendSnoreResult(summary, r);
    host.append(summary);
    return;
  }
  cards.append(
    card(
      'Coverage',
      r.coverage == null ? '—' : pct(r.coverage),
      `${r.piezoSeconds ?? '—'} of ${r.windowSeconds ?? '—'} s`,
    ),
    card(
      'Channels',
      (r.channels || []).join(', ') || '—',
      (r.freq || []).join(', ') + ' Hz',
    ),
    card(
      'Archive gzip',
      s.archiveGzipRatio == null ? '—' : s.archiveGzipRatio.toFixed(2),
      s.archivedFiles == null ? '—' : s.archivedFiles + ' archived files',
    ),
    card(
      'Pod writes',
      s.exportRawBytes != null && r.windowSeconds
        ? (
            (s.exportRawBytes * (s.archiveGzipRatio ?? 1)) /
            1e6 /
            (r.windowSeconds / 3600)
          ).toFixed(1) + ' MB/h'
        : '—',
      'RAW stream after gzip, approximate',
    ),
  );
  p.append(
    cards,
    n(
      'p',
      'Vibration energy per ' +
        (r.windowSecondsEach || 30) +
        ' s window, not detected snoring: movement, voice, heartbeat and the pump also raise these bands. Times are shown in this browser’s time zone.',
      'notice',
    ),
  );
  for (const w of r.warnings || []) p.append(n('p', w, 'notice'));
  if (r.kind === 'snore-labels') {
    appendSnoreResult(p, r);
    if (r.capture && r.capture.endMs > r.capture.startMs) {
      const phone = svgEl('svg', {viewBox: '0 0 900 45', role: 'img', 'aria-label': 'Phone recording coverage and predicted snore events', class: 'task-chart'});
      phoneOverlay(phone, r.capture, t => (t * 1000 - r.capture.startMs) / (r.capture.endMs - r.capture.startMs) * 900, 24);
      p.append(phone);
    }
  }
  host.append(p);
  if (!windows.length) {
    host.append(
      empty(
        'This night was analyzed before per-window energy was saved. Rerun `night` to see the timeline.',
      ),
    );
    return;
  }
  const ref = doc.reference,
    phoneRows = phoneTimeline(r.capture),
    step = (r.windowSecondsEach || 30) * 1.5,
    channels = r.channels || [],
    t0 = Math.min(...windows.map((w) => w.t)),
    t1 = Math.max(...windows.map((w) => w.t)) + (r.windowSecondsEach || 30),
    left = 48,
    right = 150,
    plot = 150,
    width = left + 900 + right,
    x = (t) => left + ((t - t0) / (t1 - t0)) * (width - left - right);
  for (const band of snoreBands) {
    const chart = panel(band.replace('Hz', ' Hz') + ' band', 'bandEnergy'),
      values = windows.flatMap((w) =>
        channels.map((ch) => w.bands?.[ch]?.[band]),
      ),
      refs = ref ? [ref.still?.[band], ref.snore?.[band]] : [],
      range = extent([...values, ...refs], 3);
    if (!range) {
      chart.append(empty('No energy recorded in this band.'));
      host.append(chart);
      continue;
    }
    const y = (v) =>
        12 + plot - ((v - range[0]) / (range[1] - range[0])) * plot,
      svg = svgEl('svg', {
        viewBox: `0 0 ${width} ${plot + 40}`,
        width,
        height: plot + 40,
        class: 'task-chart',
        role: 'img',
        'aria-label':
          band + ' band energy over the night for ' + channels.join(' and '),
      });
    phoneOverlay(svg, r.capture, x, plot, false);
    for (let k = 0; k <= 4; k++) {
      const v = range[0] + ((range[1] - range[0]) * k) / 4;
      svg.append(
        svgEl('line', {
          x1: left,
          x2: width - right,
          y1: y(v),
          y2: y(v),
          stroke: '#25271f',
          'stroke-width': 0.6,
        }),
        svgEl(
          'text',
          {
            x: left - 6,
            y: y(v) + 3,
            fill: '#96988b',
            'font-size': 11,
            'text-anchor': 'end',
          },
          v.toFixed(0),
        ),
      );
    }
    for (let h = Math.ceil(t0 / 3600) * 3600; h <= t1; h += 3600)
      svg.append(
        svgEl(
          'text',
          {
            x: x(h),
            y: plot + 30,
            fill: '#96988b',
            'font-size': 11,
            'text-anchor': 'middle',
          },
          clock(h),
        ),
      );
    if (ref)
      for (const [key, name] of [
        ['still', 'lying still'],
        ['snore', 'imitated snore'],
      ]) {
        const v = ref[key]?.[band];
        if (v == null) continue;
        svg.append(
          svgEl('line', {
            x1: left,
            x2: width - right,
            y1: y(v),
            y2: y(v),
            stroke: '#96988b',
            'stroke-dasharray': '4 3',
          }),
          // Short labels fit the right margin; the caption names the session and channel.
          svgEl(
            'text',
            {
              x: width - right + 6,
              y: y(v) + 3,
              fill: '#96988b',
              'font-size': 11,
            },
            name,
          ),
        );
      }
    for (const ch of channels)
      for (const run of nightRuns(windows, ch, band, step))
        svg.append(
          svgEl('path', {
            d: run
              .map(
                (pt, i) =>
                  (i ? 'L' : 'M') +
                  x(pt.t).toFixed(1) +
                  ' ' +
                  y(pt.v).toFixed(1),
              )
              .join(' '),
            fill: 'none',
            stroke: channelColors[ch] || '#e7e8df',
            'stroke-width': 1.2,
            'stroke-linejoin': 'round',
          }),
        );
    for (const w of windows) {
      const hit = svgEl('rect', {
        x: x(w.t),
        y: 12,
        width: Math.max(x(w.t + (r.windowSecondsEach || 30)) - x(w.t), 1),
        height: plot,
        fill: 'transparent',
      });
      hit.append(
        svgEl(
          'title',
          {},
          clock(w.t) +
            ' · ' +
            channels
              .map(
                (ch) =>
                  ch +
                  ' ' +
                  (w.bands?.[ch]?.[band] == null
                    ? 'no data'
                    : w.bands[ch][band].toFixed(1) + ' dB'),
              )
              .join(' · ') +
            (w.pump == null ? '' : ' · pump ' + w.pump + ' rpm') +
            phoneWindowSummary(phoneRows, w.t * 1000, (w.t + (r.windowSecondsEach || 30)) * 1000),
        ),
      );
      svg.append(hit);
    }
    const legendRow = n('div', null, 'legend');
    for (const ch of channels) {
      const s2 = n('span', ch),
        dot = n('i');
      dot.style.background = channelColors[ch] || '#e7e8df';
      s2.prepend(dot);
      legendRow.append(s2);
    }
    const scroll = n('div', null, 'timeline-scroll');
    scroll.append(svg);
    chart.append(legendRow, scroll);
    if (ref)
      chart.append(
        n(
          'p',
          `Reference lines: the occupant channel’s lying-still and imitated-snore levels from bandwidth session “${ref.run}” on the same pod (${ref.outcome}).`,
          'footnote',
        ),
      );
    host.append(chart);
  }
  const pump = panel('Pump speed', 'bandEnergy'),
    maxRpm = Math.max(1, ...windows.map((w) => w.pump || 0)),
    psvg = svgEl('svg', {
      viewBox: `0 0 ${width} 60`,
      width,
      height: 60,
      class: 'task-chart',
      role: 'img',
      'aria-label': 'Pump speed over the night',
    });
  for (const w of windows) {
    if (w.pump == null) continue;
    const h = (w.pump / maxRpm) * 40,
      rect = svgEl('rect', {
        x: x(w.t),
        y: 44 - h,
        width: Math.max(x(w.t + (r.windowSecondsEach || 30)) - x(w.t), 1),
        height: h,
        fill: '#8a8b80',
      });
    rect.append(svgEl('title', {}, clock(w.t) + ' · pump ' + w.pump + ' rpm'));
    psvg.append(rect);
  }
  const pscroll = n('div', null, 'timeline-scroll');
  pscroll.append(psvg);
  pump.append(
    pscroll,
    n(
      'p',
      'Maximum pump speed of either side per window; blank means no pump reading.',
      'footnote',
    ),
  );
  host.append(pump);
  const hours = panel('Hourly band energy', 'bandEnergy'),
    ht = n('table');
  ht.setAttribute('aria-label', 'Hourly median band energy');
  table(
    ht,
    [
      'Hour',
      'Seconds',
      'Pump max rpm',
      ...channels.flatMap((ch) =>
        snoreBands.map((b) => ch + ' ' + b + ' median'),
      ),
    ],
    (r.hours || []).map((h) => [
      clock(h.startS),
      String(h.piezoSeconds),
      h.pump?.maxRpm == null ? '—' : String(h.pump.maxRpm),
      ...channels.flatMap((ch) =>
        snoreBands.map((b) => {
          const q = h.channels?.[ch]?.bandDbPercentiles?.[b];
          return q ? q[1].toFixed(1) : '—';
        }),
      ),
    ]),
  );
  const hw = n('div', null, 'table-scroll');
  hw.append(ht);
  hours.append(hw);
  host.append(hours);
}
// ---- Wearable reference night: a ring or band beside the pod and the Watch ----
const wearColors = {
    ring: '#c3e25a',
    ringAlt: '#7f9a2e',
    pod: '#6bc1e7',
    podBeats: '#bc9ad9',
    watch: '#d9b978',
    bed: '#8a8b80',
  },
  wearStages = { wake: 0, light: 1, deep: 2, rem: 3 },
  wearComparisons = [
    ['Heart rate', 'heartRate', 'podWindowVsRing', 'Pod window − ring', 'bpm'],
    ['Heart rate', 'heartRate', 'podBeatsVsRing', 'Pod beats − ring', 'bpm'],
    ['Heart rate', 'heartRate', 'watchVsRing', 'Watch − ring', 'bpm'],
    ['RMSSD', 'hrv', 'podBeatsRmssdVsRing', 'Pod beats − ring', 'ms'],
    ['SDNN', 'hrv', 'podBeatsSdnnVsRing', 'Pod beats − ring', 'ms'],
    ['SDNN', 'hrv', 'watchSdnnVsRing', 'Watch − ring', 'ms'],
    ['Pod index vs RMSSD', 'hrv', 'podIndexVsRingRmssd', 'Pod index − ring', 'ms'],
    ['Movement', 'movement', 'podVsRing', 'Pod ~ ring', null],
    ['Movement', 'movement', 'watchVsRing', 'Watch ~ ring', null],
    ['Movement', 'movement', 'podVsWatch', 'Pod ~ Watch', null],
  ];
function wearableMeta(r) {
  const d = r.device || {};
  return [
    [d.vendor, d.kind].filter(Boolean).join(' ') || 'Wearable',
    r.night && 'night of ' + r.night,
    r.side && r.side + ' side',
    r.coverage?.hours != null ? r.coverage.hours.toFixed(1) + ' h' : null,
  ];
}
// One table row per comparison; a comparison without enough pairs shows dashes, never zeros.
function wearableRows(r) {
  return wearComparisons.map(([metric, group, key, label, unit]) => {
    const a = r[group]?.[key],
      signed = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(1));
    return [
      metric,
      label,
      a ? String(a.n) : '—',
      a?.bias == null ? '—' : signed(a.bias) + ' ' + unit,
      a?.mae == null ? '—' : a.mae.toFixed(1) + ' ' + unit,
      a?.p90 == null ? '—' : a.p90.toFixed(1) + ' ' + unit,
      fmt(a?.pearson, 2),
      fmt(a?.spearman, 2),
    ];
  });
}
function wearPoints(rows, key, time = (row) => row.t) {
  return (rows || [])
    .filter((row) => row[key] != null)
    .map((row) => [time(row), row[key]]);
}
// What each chart draws. `step` is the series' spacing in seconds: lines break across longer gaps.
function wearableCharts(s) {
  const mid = (row) => (row.startMs + row.endMs) / 2000,
    minute = (row) => row.t + 30,
    window5 = (row) => row.t + 150,
    trailing5 = (row) => row.t - 150;
  return [
    {
      title: 'Heart rate',
      key: 'wearable',
      unit: 'bpm',
      digits: 1,
      series: [
        { name: 'Ring beats', color: wearColors.ring, step: 60, points: wearPoints(s.minutes, 'ringHr', minute) },
        { name: 'Pod window rate', color: wearColors.pod, step: 60, points: wearPoints(s.pod, 'podHr', (row) => row.t - 15) },
        { name: 'Pod beats', color: wearColors.podBeats, step: 60, points: wearPoints(s.minutes, 'podBeatHr', minute) },
        { name: 'Watch', color: wearColors.watch, step: 60, dots: true, points: wearPoints(s.watch?.heartRate, 'watch', mid) },
      ],
    },
    {
      title: 'Heart-rate variability, 5-minute windows',
      key: 'wearableHrv',
      unit: 'ms',
      digits: 0,
      clip: 0.98,
      series: [
        { name: 'Ring RMSSD', color: wearColors.ring, step: 300, points: wearPoints(s.hrv, 'ringRmssd', window5) },
        { name: 'Ring SDNN', color: wearColors.ringAlt, step: 300, points: wearPoints(s.hrv, 'ringSdnn', window5) },
        { name: 'Pod beats RMSSD', color: wearColors.podBeats, step: 300, points: wearPoints(s.hrv, 'podRmssd', window5) },
        { name: 'Pod index (not RMSSD)', color: wearColors.pod, step: 60, points: wearPoints(s.pod, 'podHrvIndex', trailing5) },
        { name: 'Watch SDNN', color: wearColors.watch, step: 300, dots: true, points: wearPoints((s.watch?.hrvSdnn || []).filter((row) => row.scored !== false), 'watch', mid) },
      ],
    },
    {
      title: 'Movement per minute',
      key: 'podScore',
      lanes: true,
      series: [
        { name: 'Ring (mean amplitude deviation, g)', color: wearColors.ring, step: 60, digits: 4, points: wearPoints(s.minutes, 'ringActivity', minute) },
        { name: 'Pod movement score', color: wearColors.pod, step: 60, digits: 0, points: wearPoints(s.minutes, 'podMovement', minute) },
        { name: 'Watch (share of samples moving)', color: wearColors.watch, step: 60, digits: 3, points: wearPoints(s.minutes, 'watchMoving', minute) },
      ],
    },
    {
      title: 'Hand orientation',
      key: 'wearable',
      unit: '°',
      digits: 0,
      range: [-90, 90],
      series: [
        { name: 'Ring finger angle', color: wearColors.ring, step: 60, points: wearPoints(s.minutes, 'ringAngle', minute) },
        { name: 'Watch arm angle', color: wearColors.watch, step: 60, points: wearPoints(s.minutes, 'watchAngle', minute) },
      ],
    },
    {
      title: 'Temperature',
      key: 'wearable',
      unit: '°C',
      digits: 1,
      series: [
        { name: 'Ring skin', color: wearColors.ring, step: 60, points: wearPoints(s.minutes, 'ringTemp', minute) },
        { name: 'Bed surface (pod)', color: wearColors.bed, step: 60, points: (s.bedTemp || []).map(([t, v]) => [t, v]) },
      ],
    },
  ].filter((chart) => chart.series.some((series) => series.points.length));
}
function quantile(values, q) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length
    ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
    : null;
}
// Runs of points no further apart than 1.5 steps; a gap in the data stays a gap in the line.
function wearRuns(points, step) {
  const runs = [];
  let last = null;
  for (const point of points) {
    if (last == null || point[0] - last > step * 1.5) runs.push([]);
    runs.at(-1).push(point);
    last = point[0];
  }
  return runs;
}
function wearHover(chart, t, step = 60) {
  return (
    clock(t) +
    chart.series
      .map((series) => {
        const hit = series.points.find(
          ([at]) => Math.abs(at - (t + step / 2)) <= Math.max(series.step, step) / 2,
        );
        return (
          ' · ' +
          series.name +
          ' ' +
          (hit ? hit[1].toFixed(series.digits ?? chart.digits ?? 1) + (chart.unit ? ' ' + chart.unit : '') : 'no data')
        );
      })
      .join('')
  );
}
function wearableLimits(r) {
  const notes = panel('Rules and limits', 'wearable'),
    rules = r.rules || {},
    list = n('ul');
  for (const line of [
    rules.nnBoundsMs && `Beat intervals outside ${rules.nnBoundsMs[0]}–${rules.nnBoundsMs[1]} ms, and those the device flagged, are left out on both devices.`,
    rules.minRateCoverage != null && `A heart-rate window counts when valid intervals cover at least ${pct(rules.minRateCoverage)} of it; an HRV window at least ${pct(rules.minHrvCoverage)}.`,
    ...(r.limitations || []),
  ])
    if (line) list.append(n('li', line));
  notes.append(list);
  return notes;
}
function renderWearableNight(host) {
  const r = doc.taskReport,
    s = doc.series,
    c = r.coverage || {},
    head = panel('One night, three devices', 'wearable'),
    cards = n('div', null, 'scorecards'),
    hr = r.heartRate || {},
    one = (a, unit) =>
      a ? `${a.bias > 0 ? '+' : ''}${a.bias.toFixed(1)} ${unit}` : '—',
    sub = (a, unit) =>
      a ? `MAE ${a.mae.toFixed(1)} ${unit} · n ${a.n}` : 'not enough shared data';
  cards.append(
    card('Ring beat coverage', c.ringBeats == null ? '—' : pct(c.ringBeats), 'of the shared night'),
    card('Pod beat coverage', c.podBeats == null ? '—' : pct(c.podBeats), 'beats the pod kept'),
    card('Pod window − ring', one(hr.podWindowVsRing, 'bpm'), sub(hr.podWindowVsRing, 'bpm')),
    card('Pod beats − ring', one(hr.podBeatsVsRing, 'bpm'), sub(hr.podBeatsVsRing, 'bpm')),
    card('Watch − ring', one(hr.watchVsRing, 'bpm'), sub(hr.watchVsRing, 'bpm')),
    card('Pod beats RMSSD − ring', one(r.hrv?.podBeatsRmssdVsRing, 'ms'), sub(r.hrv?.podBeatsRmssdVsRing, 'ms'), 'wearableHrv'),
  );
  head.append(
    cards,
    n(
      'p',
      'Agreement between consumer devices on one night, not accuracy: none of them is an ECG. Reference only; nothing here feeds a stage model. Times are shown in this browser’s time zone.',
      'notice',
    ),
  );
  host.append(head);
  const tablePanel = panel('Agreement', 'wearable'),
    t = n('table');
  t.setAttribute('aria-label', 'Agreement between devices');
  table(t, ['Metric', 'Comparison', 'Pairs', 'Bias', 'Mean abs. error', '90th pct. error', 'Pearson r', 'Spearman ρ'], wearableRows(r));
  const wrap = n('div', null, 'table-scroll');
  wrap.append(t);
  tablePanel.append(wrap);
  for (const note of [r.hrv?.note, r.movement?.note]) if (note) tablePanel.append(n('p', note, 'footnote'));
  host.append(tablePanel);
  if (!s?.minutes?.length) {
    host.append(empty('This run has no series.json, so there is nothing to draw.'), wearableLimits(r));
    return;
  }
  const t0 = r.startS,
    t1 = r.endS,
    left = 48,
    right = 24,
    plot = 170,
    width = left + Math.max(900, Math.round((t1 - t0) / 30)) + right,
    x = (at) => left + ((at - t0) / (t1 - t0)) * (width - left - right),
    stageStrip = (svg) => {
      for (const [a, b, stage] of s.stages || []) {
        const from = Math.max(a / 1000, t0),
          to = Math.min(b / 1000, t1);
        if (to <= from) continue;
        const rect = svgEl('rect', {
          x: x(from),
          y: 2,
          width: Math.max(x(to) - x(from), 1),
          height: 6,
          fill: colors[wearStages[stage]] || '#55574c',
        });
        rect.append(svgEl('title', {}, 'Watch ' + stage + ' · ' + clock(from) + '–' + clock(to)));
        svg.append(rect);
      }
    },
    hours = (svg, y) => {
      for (let h = Math.ceil(t0 / 3600) * 3600; h <= t1; h += 3600)
        svg.append(svgEl('text', { x: x(h), y, fill: '#96988b', 'font-size': 11, 'text-anchor': 'middle' }, clock(h)));
    },
    legend = (items) => {
      const row = n('div', null, 'legend');
      for (const [name, color] of items) {
        const item = n('span', name),
          dot = n('i');
        dot.style.background = color;
        item.prepend(dot);
        row.append(item);
      }
      return row;
    };
  if (s.stages?.length)
    head.append(
      legend(stages.map((name, i) => ['Watch ' + name.toLowerCase(), colors[i]])),
      n('p', 'The strip along the top of each chart is the Watch’s sleep stage, for context only.', 'footnote'),
    );
  for (const chart of wearableCharts(s)) {
    const p = panel(chart.title, chart.key),
      shown = chart.series.filter((series) => series.points.length),
      scroll = n('div', null, 'timeline-scroll');
    p.append(legend(shown.map((series) => [series.name, series.color])));
    if (chart.lanes) {
      const lane = 46,
        svg = svgEl('svg', {
          viewBox: `0 0 ${width} ${shown.length * lane + 34}`,
          width,
          height: shown.length * lane + 34,
          class: 'task-chart',
          role: 'img',
          'aria-label': chart.title + ' for ' + shown.map((series) => series.name).join(', '),
        });
      stageStrip(svg);
      shown.forEach((series, i) => {
        // Each device has its own unit, so each lane is scaled to its own 99th percentile.
        const top = quantile(series.points.map((point) => point[1]), 0.99) || 1,
          base = 12 + (i + 1) * lane - 6;
        svg.append(
          svgEl('line', { x1: left, x2: width - right, y1: base, y2: base, stroke: '#25271f', 'stroke-width': 0.6 }),
        );
        for (const [at, value] of series.points) {
          // A recorded zero keeps a hairline, so it reads as still and not as a missing minute.
          const h = Math.max(Math.min(value / top, 1) * (lane - 12), 1);
          svg.append(
            svgEl('rect', {
              x: x(at - 30),
              y: base - h,
              width: Math.max(x(at + 30) - x(at - 30), 1),
              height: h,
              fill: series.color,
            }),
          );
        }
      });
      for (const row of s.minutes) {
        const hit = svgEl('rect', { x: x(row.t), y: 10, width: Math.max(x(row.t + 60) - x(row.t), 1), height: shown.length * lane, fill: 'transparent' });
        hit.append(svgEl('title', {}, wearHover({ ...chart, series: shown }, row.t)));
        svg.append(hit);
      }
      hours(svg, shown.length * lane + 28);
      scroll.append(svg);
      p.append(scroll, n('p', 'Each lane is scaled to that device’s own 99th percentile; heights are not comparable between lanes. A hairline is a still minute; a blank one has no reading.', 'footnote'));
      host.append(p);
      continue;
    }
    const values = shown.flatMap((series) => series.points.map((point) => point[1])),
      cap = chart.clip ? quantile(values, chart.clip) : null,
      range = chart.range || extent(cap == null ? values : values.map((v) => Math.min(v, cap)), 2),
      y = (v) => 12 + plot - ((Math.min(Math.max(v, range[0]), range[1]) - range[0]) / (range[1] - range[0])) * plot,
      svg = svgEl('svg', {
        viewBox: `0 0 ${width} ${plot + 40}`,
        width,
        height: plot + 40,
        class: 'task-chart',
        role: 'img',
        'aria-label': chart.title + ' for ' + shown.map((series) => series.name).join(', '),
      });
    stageStrip(svg);
    for (let k = 0; k <= 4; k++) {
      const v = range[0] + ((range[1] - range[0]) * k) / 4;
      svg.append(
        svgEl('line', { x1: left, x2: width - right, y1: y(v), y2: y(v), stroke: '#25271f', 'stroke-width': 0.6 }),
        svgEl('text', { x: left - 6, y: y(v) + 3, fill: '#96988b', 'font-size': 11, 'text-anchor': 'end' }, v.toFixed(chart.digits)),
      );
    }
    hours(svg, plot + 30);
    for (const series of shown) {
      if (series.dots) {
        for (const [at, value] of series.points)
          svg.append(svgEl('circle', { cx: x(at).toFixed(1), cy: y(value).toFixed(1), r: 2.4, fill: series.color }));
        continue;
      }
      for (const run of wearRuns(series.points, series.step)) {
        if (run.length === 1)
          svg.append(svgEl('circle', { cx: x(run[0][0]).toFixed(1), cy: y(run[0][1]).toFixed(1), r: 1.4, fill: series.color }));
        else
          svg.append(
            svgEl('path', {
              d: run.map(([at, value], i) => (i ? 'L' : 'M') + x(at).toFixed(1) + ' ' + y(value).toFixed(1)).join(' '),
              fill: 'none',
              stroke: series.color,
              'stroke-width': 1.3,
              'stroke-linejoin': 'round',
            }),
          );
      }
    }
    for (const row of s.minutes) {
      const hit = svgEl('rect', { x: x(row.t), y: 10, width: Math.max(x(row.t + 60) - x(row.t), 1), height: plot, fill: 'transparent' });
      hit.append(svgEl('title', {}, wearHover({ ...chart, series: shown }, row.t)));
      svg.append(hit);
    }
    scroll.append(svg);
    p.append(scroll);
    if (cap != null && values.some((v) => v > range[1]))
      p.append(n('p', `Values above ${range[1].toFixed(chart.digits)} ${chart.unit} are drawn at the top edge; hover for the reading.`, 'footnote'));
    host.append(p);
  }
  host.append(wearableLimits(r));
}
function renderTaskSwitch() {
  document.querySelectorAll('[data-task]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.task === task));
    b.disabled = offline;
  });
  document.body.classList.toggle('archive-view', task === 'archive');
}
// Both the task buttons and a #task= link with no matching runs land here.
function taskEmpty() {
  tabs.forEach((name) => ($(name).hidden = true));
  document.body.classList.toggle('task-view', task !== 'sleep');
  $('experiment-label').textContent = taskTitle[task];
  $('run-title').textContent = 'Training workspace';
  $('run-meta').textContent = 'No runs of this kind yet.';
  $('detail').textContent = '';
  history.replaceState(null, '', '#task=' + task);
  const host = $('task-view'),
    p = panel(
      task === 'movement'
        ? 'No movement runs yet'
        : task === 'snore'
          ? 'No snore runs yet'
          : task === 'search'
            ? 'No model searches yet'
            : task === 'wearable'
              ? 'No wearable nights yet'
              : 'No sleep runs yet',
      'tasks',
    ),
    command = {
      movement:
        'uv run --locked python scripts/movement.py session --side left --out data/movement/session-1.json',
      snore:
        'uv run --locked python scripts/piezo_bandwidth.py session --side left --out data/bandwidth/steps.json',
      search:
        'uv run --locked python scripts/search.py plan SPEC.json --out data/runs/search-NAME',
      wearable:
        'uv run --locked python scripts/wearable_compare.py data/wearable/NIGHT.json --snapshot data/biometrics.db --side left --timezone America/Los_Angeles --out data/runs/wearable-NIGHT',
      sleep: 'scripts/quickstart.sh',
    }[task];
  host.replaceChildren(p);
  host.hidden = false;
  p.append(
    n(
      'p',
      'Start one from the terminal; it appears here when its report is written.',
    ),
    n('code', command),
  );
}
// ---- Model search (plan B5): report.json only; final.json holds holdout scores and is never read ----
const searchMetrics = [
  ['macroF1', 'Macro F1'],
  ['kappa', 'κ'],
  ['wakeF1', 'Wake F1'],
  ['lightF1', 'Light F1'],
  ['deepF1', 'Deep F1'],
  ['remF1', 'REM F1'],
];
let searchSummaries = {};
function searchMeta(r) {
  return [
    `${r.candidates ?? '—'} candidates`,
    `${searchDevNights(r)} development nights`,
    `${r.nights?.lockedExcluded ?? '—'} locked nights excluded`,
    r.status,
  ];
}
function searchDevNights(r) {
  const d = r.nights?.development;
  return Array.isArray(d) ? d.length : (d ?? '—');
}
function pooledMetric(p, metric) {
  if (!p) return null;
  return metric === 'macroF1' || metric === 'kappa'
    ? p[metric]
    : p.f1?.[metric.slice(0, -2)];
}
function comparisonText(c) {
  if (!c) return 'n/a';
  const [lo, hi] = c.bootstrap95Percent || [];
  return `${delta(c.meanDifference)} [${delta(lo)}, ${delta(hi)}] · ${c.better}/${c.worse} nights better/worse · sign p=${fmt(c.signTestP)}`;
}
// Ranked candidates first, then the pod's live stages; each row is pooled walk-forward scores on development nights.
function searchRows(r) {
  const ids = [
    ...(r.ranking || []),
    ...Object.keys(r.pooled || {}).filter(
      (id) => !(r.ranking || []).includes(id),
    ),
  ];
  return ids
    .filter((id) => r.pooled?.[id])
    .map((id) => ({
      id,
      rank: (r.ranking || []).indexOf(id) + 1 || null,
      primary:
        id === r.primary?.candidate
          ? 'candidate'
          : id === r.primary?.baseline
            ? 'baseline'
            : null,
      metrics: Object.fromEntries(
        searchMetrics.map(([m]) => [m, pooledMetric(r.pooled[id], m)]),
      ),
      meanNightMacroF1: r.pooled[id].meanNight?.macroF1 ?? null,
      versus: r.exploratory?.[id]?.macroF1 ?? null,
    }));
}
// One row per search run for the cross-search comparison.
function searchSummary(run, r) {
  return [
    run.name,
    r.status || '—',
    String(r.candidates ?? '—'),
    String(searchDevNights(r)),
    r.primary
      ? `${r.primary.candidate} vs ${r.primary.baseline} · ${r.primary.metric || 'macroF1'}`
      : '—',
    r.primary ? comparisonText(r.primary.result) : 'not reported yet',
    r.winner ? `${r.winner.id} (of ${r.winner.candidatesCompared})` : '—',
  ];
}
function searchButtons(runPath) {
  const row = n('div', null, 'job-submit');
  if (!jobToken || !runPath) return row;
  for (const [label, action, params] of [
    ['Run search', 'search-run', { run: runPath }],
    ['Report', 'search-report', { run: runPath }],
  ]) {
    const b = n('button', label);
    b.disabled = !!jobState.active;
    b.onclick = () => searchJob(action, params, row);
    row.append(b);
  }
  return row;
}
async function searchJob(action, params, row) {
  const r = await fetch('/api/jobs', jobRequest(jobToken, { action, params })),
    body = await r.json().catch(() => ({}));
  if (!r.ok) {
    row.append(n('span', body.error || 'Could not start the job.', 'negative'));
    return;
  }
  jobId = body.id;
  $('actions-dialog').showModal();
  await pollJobs();
}
function renderSearch(host) {
  const r = doc.taskReport,
    out = [],
    scored = r.status === 'scored' || r.status === 'final';
  const head = panel(r.name || 'Model search', 'search');
  head.append(
    n(
      'p',
      scored
        ? `${r.candidates} candidates scored walk-forward on ${searchDevNights(r)} development nights; ${r.nights?.lockedExcluded ?? 0} locked holdout nights excluded.`
        : r.status === 'blocked'
          ? 'Planned, but blocked: a node needs inputs or a cache first. The plan output lists the commands; plan again into a new folder afterwards.'
          : `Planned: ${r.candidates ?? '—'} candidates on ${searchDevNights(r)} development nights. Run it, then report.`,
    ),
    searchButtons(doc.runPath),
  );
  out.push(head);
  if (scored) {
    const q = r.primary || {},
      primary = panel('Primary comparison · pre-registered', 'search');
    primary.append(
      n(
        'p',
        `${q.candidate} vs ${q.baseline}, ${q.metric || 'macroF1'}, paired per night (candidate − baseline):`,
      ),
      n('strong', comparisonText(q.result), 'mono'),
      n(
        'p',
        `Exploratory winner: ${r.winner?.id} of ${r.winner?.candidatesCompared} candidates compared. ${r.winner?.note || ''}`,
        'footnote',
      ),
    );
    out.push(primary);
    const ranking = panel('Candidates', 'macroF1'),
      t = n('table'),
      rows = searchRows(r);
    table(
      t,
      [
        '#',
        'Candidate',
        ...searchMetrics.map(([, label]) => label),
        'Mean night F1',
        'vs baseline · macro F1 (exploratory)',
      ],
      rows.map((row) => [
        row.rank ? String(row.rank) : '—',
        row.id + (row.primary ? ` (${row.primary})` : ''),
        ...searchMetrics.map(([m]) => fmt(row.metrics[m])),
        fmt(row.meanNightMacroF1),
        row.primary ? '—' : comparisonText(row.versus),
      ]),
    );
    const scroll = n('div', null, 'table-scroll');
    scroll.append(t);
    ranking.append(
      scroll,
      n(
        'p',
        'Pooled walk-forward scores on development nights. Locked holdout nights are never in these numbers.',
        'footnote',
      ),
    );
    out.push(ranking);
    const vitals = Object.entries(r.layers?.vitals || {}),
      movement = Object.entries(r.layers?.movementModel || {});
    if (vitals.length || movement.length) {
      const layers = panel('Layer scores', 'search');
      if (vitals.length) {
        const tv = n('table');
        table(
          tv,
          [
            'Vitals',
            'Kind',
            'HR MAE',
            'BR MAE',
            'HRV ρ',
            'HR MAE reduction',
            'BR MAE reduction',
          ],
          vitals.map(([id, v]) => [
            id,
            v.kind,
            fmt(v.heartRate?.mae, 2),
            fmt(v.breathingRate?.mae, 2),
            fmt(v.hrv?.spearman, 2),
            comparisonText(v.versus?.hrMaeReduction),
            comparisonText(v.versus?.brMaeReduction),
          ]),
        );
        const sv = n('div', null, 'table-scroll');
        sv.append(tv);
        layers.append(sv);
      }
      if (movement.length) {
        const tm = n('table');
        table(
          tm,
          [
            'Movement model',
            'Strict moving recall',
            'Still false alarms',
            'Pod score recall',
            'Locked teaching nights',
          ],
          movement.map(([id, m]) => [
            id,
            fmt(m.modelStrict?.movingRecall, 2),
            fmt(m.modelStrict?.stillFalseAlarm, 3),
            fmt(m.podScore?.movingRecall, 2),
            String((m.lockedTeachingNights || []).length),
          ]),
        );
        const sm = n('div', null, 'table-scroll');
        sm.append(tm);
        layers.append(sm);
      }
      out.push(layers);
    }
  }
  const holdout = panel('Locked holdout', 'holdout');
  holdout.append(
    n(
      'p',
      `Holdout reads so far, across every run: ${r.holdout?.readsSoFar ?? '—'}. ${r.holdout?.finalRead ? 'This search has had its one final read; its scores stay in the terminal and final.json, not here.' : 'This search has not read the holdout. The final read is a deliberate terminal step (search.py final), not an action here.'}`,
    ),
  );
  out.push(holdout);
  const excluded = Object.entries(r.nights?.excludedSessions || {});
  if (excluded.length || (r.limitations || []).length) {
    const notes = panel('Exclusions and limitations', 'search');
    if (excluded.length) {
      const te = n('table');
      table(te, ['Excluded session', 'Reason'], excluded);
      const se = n('div', null, 'table-scroll');
      se.append(te);
      notes.append(se);
    }
    for (const line of r.limitations || [])
      notes.append(n('p', line, 'footnote'));
    out.push(notes);
  }
  const others = runs.filter((run) => run.kind === 'search');
  if (others.length > 1) {
    const compare = panel('All searches', 'search'),
      tc = n('table');
    compare.append(tc);
    out.push(compare);
    loadSearchSummaries(others).then(() =>
      table(
        tc,
        [
          'Search',
          'Status',
          'Candidates',
          'Dev nights',
          'Primary',
          'Primary result',
          'Winner (exploratory)',
        ],
        others.map((run) =>
          searchSummaries[run.id]
            ? searchSummary(run, searchSummaries[run.id])
            : [run.name, '—', '—', '—', '—', 'unavailable', '—'],
        ),
      ),
    );
  }
  host.append(...out);
}
async function loadSearchSummaries(list) {
  await Promise.all(
    list.map(async (run) => {
      try {
        const r = await fetch('/api/runs/' + run.id, { cache: 'no-store' });
        if (r.ok) searchSummaries[run.id] = (await r.json()).taskReport || {};
      } catch {}
    }),
  );
}
// ---- Pod archive (plan B2): nights in data/archive/<podId>/index.json ----
const teachers = ['stages', 'heartRate', 'breathingRate', 'hrvSdnn', 'motion'],
  teacherNames = {
    stages: 'Sleep stages',
    heartRate: 'Heart rate',
    breathingRate: 'Breathing rate',
    hrvSdnn: 'HRV (SDNN)',
    motion: 'Watch motion',
  },
  teacherLetters = {
    stages: 'S',
    heartRate: 'H',
    breathingRate: 'B',
    hrvSdnn: 'V',
    motion: 'M',
  };
let archiveDoc = null,
  archiveText = '',
  archivePod = null,
  archiveMessage = '';
// Mirrors scripts/lineage.py vitals_label.
function vitalsLabel(v) {
  const short = (x) => (x == null ? '-' : String(x).slice(0, 8));
  if (!v || v.identity == null) return 'no vitals';
  if (v.identity === 'mixed')
    return `mixed (${(v.versions || []).length}${v.unknownMinutes ? ' + unrecorded' : ''})`;
  if (v.identity === 'unknown') return 'unknown';
  return short(v.engine) + '/' + short(v.profile);
}
// Mirrors scripts/archive_index.py watch_cell: capital = pod rows, lower case = sidecar, . = missing.
function watchCell(watch) {
  return teachers
    .map((t) =>
      watch?.[t]?.source === 'pod'
        ? teacherLetters[t]
        : watch?.[t]?.source === 'sidecar'
          ? teacherLetters[t].toLowerCase()
          : '.',
    )
    .join('');
}
// At-risk nights first, then the newest night.
function archiveNights(nights) {
  return [...nights].sort(
    (a, b) =>
      (b.atRisk === true) - (a.atRisk === true) ||
      b.enteredBedAt - a.enteredBedAt ||
      a.side.localeCompare(b.side),
  );
}
// An old copy of an edited sleep record (supersededBy) is listed but never counted or trained on.
function archiveSummary(all) {
  const source = (n) => n.raw?.source || '',
    nights = all.filter((n) => n.supersededBy == null);
  return {
    superseded: all.length - nights.length,
    overlapping: nights.filter((n) => (n.overlaps || []).length).length,
    nights: nights.length,
    archived: nights.filter(
      (n) => source(n) === 'archive' || source(n).startsWith('local-export:'),
    ).length,
    atRisk: nights.filter((n) => n.atRisk === true).length,
    lost: nights.filter((n) => source(n) === 'lost').length,
    locked: nights.filter((n) => n.locked).length,
    missingTeacher: nights.filter((n) => (n.watchMissing || []).length).length,
    mixed: nights.filter((n) => n.lineage?.vitals?.mixed).length,
  };
}
function teacherCoverage(all) {
  const nights = all.filter((n) => n.supersededBy == null);
  return teachers.map((t) => {
    const count = (source) =>
      nights.filter((n) => (n.watch?.[t]?.source ?? null) === source).length;
    return [teacherNames[t], count('pod'), count('sidecar'), count(null)];
  });
}
function lineageCounts(nights) {
  const counts = new Map();
  for (const n of nights.filter((n) => n.supersededBy == null)) {
    const label = vitalsLabel(n.lineage?.vitals);
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}
function pullAge(hours) {
  if (hours == null) return 'never';
  if (hours < 1) return 'under an hour ago';
  return hours < 48
    ? Math.round(hours) + ' h ago'
    : (hours / 24).toFixed(1) + ' days ago';
}
function nightNote(night) {
  return [
    night.supersededBy != null
      ? 'superseded by record ' + night.supersededBy
      : null,
    (night.overlaps || []).length
      ? 'overlaps record ' + night.overlaps.join(', ')
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
function rawSource(source) {
  if (!source) return '—';
  return source.startsWith('local-export:')
    ? 'local export · ' + source.split('/').pop()
    : source;
}
async function showArchive() {
  if (offline || task !== 'archive') return;
  history.replaceState(null, '', '#task=archive');
  if (!archiveDoc) renderArchive();
  try {
    const r = await fetch('/api/archive', { cache: 'no-store' });
    if (!r.ok) throw Error();
    const text = await r.text();
    if (task !== 'archive' || text === archiveText) return;
    archiveText = text;
    archiveDoc = JSON.parse(text);
    renderArchive();
  } catch {
    $('connection').textContent = 'Could not read the archive.';
  }
}
async function archiveJob(action, params) {
  const r = await fetch('/api/jobs', jobRequest(jobToken, { action, params })),
    body = await r.json().catch(() => ({}));
  if (!r.ok) {
    archiveMessage = body.error || 'Could not start the job.';
    renderArchive();
    return;
  }
  archiveMessage = '';
  jobId = body.id;
  $('actions-dialog').showModal();
  await pollJobs();
}
function renderArchive() {
  tabs.forEach((name) => ($(name).hidden = true));
  document.body.classList.add('task-view');
  $('experiment-label').textContent = taskTitle.archive;
  $('run-title').textContent = 'Pod archive';
  $('detail').textContent = '';
  const host = $('task-view');
  host.hidden = false;
  if (!archiveDoc) {
    $('run-meta').textContent = 'Reading data/archive…';
    host.replaceChildren();
    return;
  }
  const pods = archiveDoc.pods || [];
  if (!pods.some((p) => p.podId === archivePod)) archivePod = pods[0]?.podId;
  const pod = pods.find((p) => p.podId === archivePod);
  $('status').textContent = !pod
    ? 'no archive'
    : pod.pullOverdue
      ? 'pull overdue'
      : 'current';
  $('status').className =
    'badge ' + (!pod || pod.pullOverdue ? 'failed' : 'complete');
  if (!pod) {
    $('run-meta').textContent = 'No archive in data/archive yet.';
    const p = panel('No pod archive yet', 'archive');
    p.append(
      n(
        'p',
        'Every export holds both sides of the bed, so ask the other sleeper before the first pull (decision Q2). Then install the nightly pull, or run it once from Actions:',
      ),
      n('code', 'scripts/install-archive-agent.sh'),
    );
    host.replaceChildren(p);
    return;
  }
  const index = pod.index,
    nights = index?.nights || [],
    sum = archiveSummary(nights);
  $('run-meta').textContent = [
    pod.podId,
    index ? index.timezone : null,
    index
      ? 'index generated ' + new Date(index.generatedAt).toLocaleString()
      : 'no index',
  ]
    .filter(Boolean)
    .join(' · ');
  const out = [];
  if (pods.length > 1) {
    const select = n('select');
    select.setAttribute('aria-label', 'Pod');
    setOptions(
      select,
      pods.map((p) => [p.podId, p.podId]),
      archivePod,
    );
    select.onchange = () => {
      archivePod = select.value;
      renderArchive();
    };
    out.push(select);
  }
  if (pod.pullOverdue) {
    const alert = panel('Archive pull overdue', 'archive');
    alert.classList.add('archive-alert');
    alert.append(
      n(
        'p',
        pod.lastPull
          ? `The last successful pull was ${pullAge(pod.pullAgeHours)}, more than ${Math.round(archiveDoc.staleAfterHours / 24)} days. The nightly pull has probably stopped (laptop asleep at 12:30, agent unloaded, or a core checkout older than the pod). The pod prunes raw it still holds after about 27 days.`
          : 'No pull has completed into this archive yet.',
        'negative',
      ),
    );
    out.push(alert);
  }
  const cards = n('div', null, 'scorecards');
  cards.append(
    card(
      'Last successful pull',
      pullAge(pod.pullAgeHours),
      pod.lastPull
        ? new Date(pod.lastPull.pulledAt).toLocaleString() +
            (pod.lastPull.raw ? ` · ${pod.lastPull.raw.new ?? 0} new raw` : '')
        : 'pulls/*.json',
      'archive',
    ),
    card(
      'Nights archived',
      `${sum.archived} / ${sum.nights}`,
      'raw on this computer' +
        (sum.superseded ? ` · ${sum.superseded} superseded copies` : ''),
    ),
    card('At risk', String(sum.atRisk), 'raw only on the pod, pruned next'),
    card('Lost', String(sum.lost), 'raw pruned before archiving'),
    card('Locked holdout', String(sum.locked), 'nights kept unseen', 'holdout'),
    card(
      'Missing a teacher',
      String(sum.missingTeacher),
      'nights without every Watch teacher',
      'watchTeachers',
    ),
  );
  const status = panel('Sync', 'archive');
  status.append(cards);
  const sync = archiveDoc.sync,
    lines = [];
  if (archiveDoc.lock)
    lines.push(
      'A pull is running now' +
        (archiveDoc.lock.host ? ' on ' + archiveDoc.lock.host : '') +
        (archiveDoc.lock.startedAt
          ? ' since ' + new Date(archiveDoc.lock.startedAt).toLocaleTimeString()
          : '') +
        '.',
    );
  if (sync) {
    lines.push(
      `This workspace pulls when it opens and every ${sync.intervalHours} h while open; next check ${new Date(sync.nextAt * 1000).toLocaleTimeString()}.`,
    );
    if (sync.last)
      lines.push(
        `Last check ${new Date(sync.last.at * 1000).toLocaleTimeString()}: ${sync.last.outcome}${sync.last.outcome === 'started' ? ' job ' : ' · '}${sync.last.detail}.`,
      );
  } else lines.push('Pull on open is off (--no-sync) or unavailable.');
  if (pod.indexBehind)
    lines.push(
      'The index is older than the last pull; rebuild it to see new nights.',
    );
  if (pod.indexProblem)
    lines.push(
      pod.indexProblem === 'missing'
        ? 'No index.json yet: rebuild the index to list nights.'
        : 'index.json has an unsupported version; rebuild it.',
    );
  for (const line of lines) status.append(n('p', line));
  if (jobToken) {
    const row = n('div', null, 'job-submit'),
      pull = n('button', 'Pull now'),
      rebuild = n('button', 'Rebuild index');
    pull.onclick = () => archiveJob('archive-pull', {});
    rebuild.onclick = () =>
      archiveJob('archive-index', {
        archive: pod.path,
        timezone: index?.timezone,
      });
    pull.disabled = rebuild.disabled = !!jobState.active || !!archiveDoc.lock;
    rebuild.disabled ||= !index?.timezone;
    if (!index?.timezone)
      rebuild.title = 'The first index needs a timezone: use Actions';
    row.append(pull, rebuild, n('span', archiveMessage, 'negative'));
    status.append(row);
  }
  out.push(status);
  if (nights.length) {
    const coverage = panel('Watch coverage per teacher', 'watchTeachers'),
      t1 = n('table');
    table(
      t1,
      ['Teacher', 'Pod rows', 'Sidecar', 'Missing'],
      teacherCoverage(nights),
    );
    const scroll1 = n('div', null, 'table-scroll');
    scroll1.append(t1);
    coverage.append(scroll1);
    const lineage = panel('Vitals lineage', 'lineage'),
      t2 = n('table');
    table(t2, ['Engine / profile', 'Nights'], lineageCounts(nights));
    const scroll2 = n('div', null, 'table-scroll');
    scroll2.append(t2);
    lineage.append(
      scroll2,
      n(
        'p',
        `${sum.mixed} night${sum.mixed === 1 ? '' : 's'} processed by more than one version.`,
        'footnote',
      ),
    );
    const grid = n('div', null, 'grid');
    grid.append(coverage, lineage);
    out.push(grid);
    const list = panel('Nights', 'archive'),
      t3 = n('table');
    table(
      t3,
      [
        'Night',
        'Side',
        'In bed',
        'Raw',
        'Raw source',
        'Watch',
        'Vitals',
        'Holdout',
        'Risk',
        'Record',
      ],
      archiveNights(nights).map((night) => [
        night.night,
        night.side,
        fmt(night.inBedHours, 1) + ' h',
        pct(night.raw?.coverage),
        rawSource(night.raw?.source),
        watchCell(night.watch),
        vitalsLabel(night.lineage?.vitals),
        night.locked ? 'locked' : '',
        night.atRisk === true ? 'AT RISK' : night.atRisk == null ? '?' : '',
        nightNote(night),
      ]),
    );
    const scroll3 = n('div', null, 'table-scroll');
    scroll3.append(t3);
    list.append(
      scroll3,
      n(
        'p',
        'Watch: S stages, H heart rate, B breathing, V HRV, M motion; capital = pod rows, lower case = sidecar, . = missing. Locked nights stay listed so they get archived; no scores are shown here. A superseded record is the old copy of an edited night: listed, never counted or trained on.',
        'footnote',
      ),
    );
    out.push(list);
  }
  host.replaceChildren(...out);
}
// ---- Actions: allow-listed jobs run by the live workspace ----
const jobToken = embedded.jobToken || null;
let jobState = { actions: [], jobs: [], active: null },
  jobId = null,
  jobLog = { id: null, offset: null, text: '', done: false },
  jobForm = null,
  jobBusy = false;
// Every jobs request carries this launch's token; the server refuses requests without it.
function jobRequest(token, body) {
  const init = { cache: 'no-store', headers: { 'X-Training-Token': token } };
  if (body !== undefined) {
    init.method = 'POST';
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  return init;
}
// Form strings to typed parameters; empty fields are left to the server's defaults.
function jobParams(action, values) {
  const params = {};
  for (const f of action.fields) {
    const raw = String(values[f.name] ?? '').trim();
    if (!raw) continue;
    if (f.type === 'files' || f.type === 'exports')
      params[f.name] = raw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    else if (f.type === 'int')
      params[f.name] = /^-?\d+$/.test(raw) ? Number(raw) : raw;
    else params[f.name] = raw;
  }
  return params;
}
// Appends a log chunk, keeping about the last `limit` characters from a line start.
function tailText(text, chunk, limit = 200000) {
  const all = text + chunk;
  if (all.length <= limit) return all;
  const cut = all.indexOf('\n', all.length - limit);
  return cut < 0 ? all.slice(-limit) : all.slice(cut + 1);
}
function jobElapsed(job, now = Date.now() / 1000) {
  return job.startedAt == null
    ? '—'
    : duration((job.finishedAt ?? now) - job.startedAt);
}
function jobIndicator(state) {
  const active = state.jobs.find((j) => j.id === state.active),
    last = state.jobs[0];
  return active
    ? 'Running · ' + active.label
    : last
      ? 'Last job ' + last.status
      : '';
}
function renderJobFields() {
  const action = jobState.actions.find((a) => a.id === $('job-action').value);
  jobForm = action?.id ?? null;
  $('job-error').textContent = '';
  $('job-description').replaceChildren();
  $('job-fields').replaceChildren();
  if (!action) return;
  // Inside the form, a help button must not submit it.
  const explain = help('action:' + action.id);
  explain.type = 'button';
  $('job-description').append(action.description + ' ', explain);
  for (const f of action.fields) {
    const either = action.oneOf.some((group) => group.includes(f.name)),
      label = n(
        'label',
        f.label + (f.required ? '' : either ? ' · one of two' : ' · optional'),
        'job-field',
      );
    let input;
    if (f.type === 'choice') {
      input = n('select');
      const options = f.options.map((o) => [o, o]);
      setOptions(
        input,
        f.default ? options : [['', 'Choose…'], ...options],
        f.default ?? '',
      );
    } else if (f.multiline || f.type === 'files' || f.type === 'exports') {
      input = n('textarea');
      input.rows = 3;
    } else {
      input = n('input');
      input.type = f.type === 'int' ? 'number' : 'text';
      if (f.type === 'int') {
        input.min = f.min;
        input.max = f.max;
        input.value = f.default ?? '';
      }
    }
    if (f.placeholder) input.placeholder = f.placeholder;
    if (f.maxLength) input.maxLength = f.maxLength;
    input.name = f.name;
    input.spellcheck = false;
    label.append(input);
    $('job-fields').append(label);
  }
}
function renderActions() {
  $('job-indicator').textContent = jobIndicator(jobState);
  if (!$('actions-dialog').open) return;
  if (!jobState.actions.some((a) => a.id === jobForm)) {
    setOptions(
      $('job-action'),
      jobState.actions.map((a) => [a.id, a.label]),
    );
    renderJobFields();
  }
  $('start-job').disabled = !!jobState.active;
  $('start-job').title = jobState.active ? 'One job runs at a time' : '';
  const rows = jobState.jobs.slice(0, 20).map((job) => {
    const b = n('button', new Date(job.createdAt * 1000).toLocaleString());
    b.onclick = () => {
      jobId = job.id;
      renderActions();
      loadJobLog();
    };
    return [b, job.label, job.status, jobElapsed(job)];
  });
  table($('job-table'), ['Started', 'Action', 'Status', 'Time'], rows);
  $('job-table')
    .querySelectorAll('tbody tr')
    .forEach((tr, i) =>
      tr.setAttribute('aria-current', String(jobState.jobs[i].id === jobId)),
    );
  $('job-empty').hidden = jobState.jobs.length > 0;
  const job = jobState.jobs.find((j) => j.id === jobId);
  $('job-detail').hidden = !job;
  if (!job) return;
  $('job-title').textContent = job.label;
  $('job-status').textContent = job.status;
  $('job-status').className = 'badge ' + job.status;
  $('job-command').textContent = 'cd ' + job.cwd + '\n' + job.command;
  $('cancel-job').hidden = job.id !== jobState.active;
  $('open-job-run').hidden = !job.run;
}
async function loadJobLog() {
  const id = jobId;
  if (!id) return;
  if (jobLog.id !== id) jobLog = { id, offset: null, text: '', done: false };
  if (jobLog.done) return;
  const job = jobState.jobs.find((j) => j.id === id),
    finished = job && job.status !== 'running',
    r = await fetch(
      '/api/jobs/' +
        id +
        '/log' +
        (jobLog.offset == null ? '' : '?offset=' + jobLog.offset),
      jobRequest(jobToken),
    );
  if (!r.ok || jobLog.id !== id) return;
  const chunk = await r.json(),
    pre = $('job-log'),
    atEnd = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 4;
  jobLog.text =
    jobLog.offset == null
      ? (chunk.start > 0 ? '…\n' : '') + chunk.text
      : tailText(jobLog.text, chunk.text);
  jobLog.offset = chunk.offset;
  jobLog.done = finished && chunk.offset >= chunk.size;
  pre.textContent = jobLog.text || 'No output yet.';
  if (atEnd) pre.scrollTop = pre.scrollHeight;
}
async function pollJobs() {
  if (!jobToken || jobBusy || document.hidden) return;
  jobBusy = true;
  try {
    const r = await fetch('/api/jobs', jobRequest(jobToken));
    if (!r.ok) throw Error();
    const wasActive = jobState.active;
    jobState = await r.json();
    if (task === 'archive' && wasActive !== jobState.active) {
      archiveText = '';
      showArchive();
    }
    for (const a of jobState.actions)
      glossary['action:' + a.id] = [a.label, a.description];
    if (!jobId && jobState.jobs.length) jobId = jobState.jobs[0].id;
    renderActions();
    if ($('actions-dialog').open) await loadJobLog();
  } catch {
    $('job-indicator').textContent = 'Jobs unavailable';
  } finally {
    jobBusy = false;
  }
}
async function startJob(event) {
  event.preventDefault();
  const action = jobState.actions.find((a) => a.id === jobForm);
  if (!action) return;
  const values = Object.fromEntries(
      [...$('job-fields').querySelectorAll('[name]')].map((e) => [
        e.name,
        e.value,
      ]),
    ),
    r = await fetch(
      '/api/jobs',
      jobRequest(jobToken, {
        action: action.id,
        params: jobParams(action, values),
      }),
    ),
    body = await r.json().catch(() => ({}));
  if (!r.ok) {
    $('job-error').textContent = body.error || 'Could not start the job.';
    return;
  }
  $('job-error').textContent = '';
  jobId = body.id;
  await pollJobs();
}
async function cancelJob() {
  if (!jobId) return;
  const r = await fetch(
    '/api/jobs/' + jobId + '/cancel',
    jobRequest(jobToken, {}),
  );
  if (!r.ok)
    $('job-error').textContent =
      (await r.json().catch(() => ({}))).error || 'Could not cancel the job.';
  await pollJobs();
}
document.addEventListener('click', (e) => {
  const h = e.target.closest('[data-help]');
  if (h) showHelp(h.dataset.help);
  const t = e.target.closest('[data-open-tab]');
  if (t) showTab(t.dataset.openTab);
});
$('learn').onclick = () => showHelp();
$('close-help').onclick = () => $('help-dialog').close();
$('glossary-search').oninput = () => renderGlossary();
$('open-actions').onclick = () => {
  $('actions-dialog').showModal();
  renderActions();
  loadJobLog();
};
$('close-actions').onclick = () => $('actions-dialog').close();
$('job-action').onchange = renderJobFields;
$('job-form').onsubmit = startJob;
$('cancel-job').onclick = cancelJob;
$('open-job-run').onclick = () => {
  const job = jobState.jobs.find((j) => j.id === jobId);
  $('actions-dialog').close();
  if (job?.run) selectRun(job.run);
};
$('help-dialog').addEventListener('click', (e) => {
  if (e.target === $('help-dialog')) {
    const r = e.target.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      e.target.close();
  }
});
document.querySelectorAll('[data-tab]').forEach((b, i) => {
  b.onclick = () => showTab(b.dataset.tab);
  b.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      showTab(
        tabs[
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? tabs.length - 1
              : (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) %
                tabs.length
        ],
        true,
      );
    }
  };
});
$('matrix-model').onchange = renderMatrix;
$('comparison-metric').onchange = renderComparisons;
$('drift-night').onchange = renderFeatures;
$('log-search').oninput = drawLog;
$('log-phase').onchange = drawLog;
$('load-log').onclick = loadLog;
document.querySelectorAll('[data-task]').forEach((b) => {
  b.onclick = () => {
    if (task === b.dataset.task) return;
    task = b.dataset.task;
    if (task === 'archive') {
      runId = null;
      doc = null;
      renderRuns();
      $('empty').classList.add('hidden');
      showArchive();
      return;
    }
    renderRuns();
    const first = runs.find((r) => runTask(r) === task);
    if (first) selectRun(first.id);
    else {
      runId = null;
      doc = null;
      taskEmpty();
    }
  };
});
$('run-search').oninput = renderRuns;
$('run-filter').onchange = renderRuns;
$('run-select').onchange = (e) => selectRun(e.target.value);
$('layout').onchange = () => {
  document.body.className = 'layout-' + $('layout').value;
  try {
    localStorage.setItem('training-layout', $('layout').value);
  } catch {}
};
try {
  const layout = localStorage.getItem('training-layout');
  if (['sidebar', 'header', 'inspector'].includes(layout)) {
    $('layout').value = layout;
    document.body.className = 'layout-' + layout;
  }
} catch {}
if (offline) {
  doc = embedded;
  task = runTask(doc);
  renderTaskSwitch();
  render();
  $('run-list').append(n('p', 'Offline report · this run only', 'footnote'));
  $('run-select').replaceChildren(
    new Option(doc.config?.name || doc.name || 'Saved run', ''),
  );
  $('run-search').disabled =
    $('run-filter').disabled =
    $('run-select').disabled =
      true;
  $('run-count').textContent = '1';
} else {
  if (new URLSearchParams(location.hash.slice(1)).get('task') === 'archive') {
    task = 'archive';
    renderTaskSwitch();
    showArchive();
  }
  poll();
  setInterval(poll, 2000);
  setInterval(showArchive, 30000);
  if (jobToken) {
    $('open-actions').hidden = false;
    pollJobs();
    setInterval(pollJobs, 2000);
  }
}
setInterval(updateClock, 1000);
