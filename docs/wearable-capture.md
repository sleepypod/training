# Wearable capture contract: `wearable-capture-v1`

Status: implemented in this repository on 2026-12-06 (`scripts/wearable_capture.py`,
`scripts/wearable_compare.py`). The pod does not accept this file yet; see
[What the pod needs](#what-the-pod-needs).

A capture is one night of what a ring or band recorded itself: heartbeats, movement
windows, orientation and skin temperature. It is a reference to compare the pod with.
It is never a stage-model input, because a pod model has to run on nights with no
wearable, and it is never a stage label: the file carries no sleep stages.

It complements the two existing wearable inputs:

| Input | Carries | Used as |
| --- | --- | --- |
| Apple Health export | Watch stages, sparse heart rate, SDNN, breathing | Stage labels; vitals reference |
| `watch-motion-v1`/`v2` | 2 s wrist movement bins | Movement labels |
| `wearable-capture-v1` | Every beat, 30 s movement, temperature | Beat-level reference for pod heart rate and HRV; movement and orientation at window level |

## File

One JSON object per night. Times are Unix milliseconds. Columns in a stream are arrays
of equal length, ordered by time. An optional cell may be `null`; a missing reading is
never zero.

```json
{
  "version": "wearable-capture-v1",
  "device": { "kind": "ring", "vendor": "Oura", "hardware": null, "firmware": "1.5.1" },
  "source": { "format": "oura-research-export", "formatVersion": 1 },
  "recordedFromMs": 1767333600000,
  "recordedToMs": 1767362400000,
  "utcOffsetSeconds": -28800,
  "timeZone": "America/Los_Angeles",
  "clock": { "source": "phone synchronisation", "uncertaintyMs": 1000 },
  "streams": {
    "beats": { "tMs": [], "rrMs": [], "artifact": [], "amplitude": [] },
    "movement": { "windowSeconds": 30, "endMs": [], "activity": [], "activityUnit": "g, mean amplitude deviation" },
    "orientation": { "windowSeconds": 30, "endMs": [], "xG": [], "yG": [], "zG": [] },
    "temperature": { "tMs": [], "sensor": [], "tempC": [] }
  }
}
```

- `device.kind` and `device.vendor` are required. Keep `hardware` and `firmware` when the
  device reports them: the same metric changes between versions. No serial number.
- `timeZone` is optional; when present it must agree with `utcOffsetSeconds` at the start.
- `clock.uncertaintyMs` is how far a reading's time can be from real time. Rows the
  device cannot date that well are left out and counted under `source`.
- Every stream is optional; at least one is required. Unknown streams are refused.

| Stream | Time | Required columns | Meaning |
| --- | --- | --- | --- |
| `beats` | `tMs`, when the beat ended | `rrMs`, `artifact` | Interval since the previous beat. `artifact` is `null` for a plausible beat, else `range`, `jump` or `device`. Nothing is removed. |
| `movement` | `endMs`, end of the window | `activity` | One value per `windowSeconds` window, unit in `activityUnit`. |
| `orientation` | `endMs` | `xG`, `yG`, `zG` | Mean acceleration per axis in g, including gravity. |
| `temperature` | `tMs` | `sensor`, `tempC` | Absolute degrees Celsius per sensor. A deviation from baseline does not belong here. |

Extra numeric columns are allowed in any stream (the ring's `activityMax`,
`angleChangeMean`, `movingSeconds`), so a converter keeps everything the device recorded.

## Convert and compare

```sh
uv run --locked python scripts/wearable_capture.py data/imports/oura/export.zip \
  --timezone America/Los_Angeles --out data/wearable/night.json
uv run --locked python scripts/wearable_compare.py data/wearable/night.json \
  --snapshot data/archive/<podId>/biometrics.db --side left --timezone America/Los_Angeles \
  --watch-vitals data/watch-vitals.json --watch-stages data/watch.json \
  --watch-motion data/watch/labels.json --out data/runs/wearable-night
```

`wearable_capture.py` reads an Oura research export (format version 1) from the ZIP
without extracting it. `wearable_compare.py` writes `report.json` (aggregates) and a
private `series.json`, and the run appears under **Wearable** in the training workspace
with every device on one time axis. It refuses a locked holdout night, named from the compared sleep in the capture's own
time zone, and a snapshot that changes while it is read.

Rules, fixed before any result was seen:

- A beat interval counts when the device did not flag it and it lies in 300–2000 ms,
  on the wearable and the pod alike. A flagged or missing beat breaks the chain: no
  successive difference spans it. So does a beat timed more than its own interval
  plus 2 s after the one before, which means rows are missing between them.
- Heart rate over a window is beats per minute from the intervals lying wholly inside
  it, when they cover at least half of it. The pod's window rate is compared with the
  wearable over the 30 s before the pod's timestamp.
- HRV uses 5-minute windows on the Unix 300 s grid: RMSSD over adjacent normal
  intervals, SDNN over all of them (sample standard deviation), when valid intervals
  cover at least half the window. Watch SDNN is scored only for 5-minute Watch windows.
- The pod's stored `hrv` is an index, not RMSSD; it is compared with ring RMSSD over
  the 5 minutes before its timestamp and reported separately.
- Movement is compared by rank per minute only. The devices use unrelated units.
- Orientation angle is `atan2(z, hypot(x, y))`, as for Watch motion.

## What the published papers say

Checked against the sources on 2026-12-06; quotes are from the papers.

| Choice here | Source | What it supports |
| --- | --- | --- |
| RMSSD and SDNN definitions | Task Force of the ESC and NASPE 1996, Circulation 93(5):1043–1065 | SDNN is the "standard deviation of all NN intervals"; RMSSD "the square root of the mean of the sum of the squares of differences between adjacent NN intervals". |
| 5-minute windows; no SDNN across window lengths | Same | "5 min recordings of a stationary system are preferred"; "it is inappropriate to compare SDNN measures obtained from recordings of different durations". |
| RMSSD as the short-term measure | Laborde, Mosley & Thayer 2017, Front Psychol 8:213 | RMSSD "is relatively free of respiratory influences". They recommend RMSSD, peak-valley or HF, not RMSSD alone. |
| Orientation angle | van Hees et al. 2015, PLoS ONE 10(11):e0142533 | Angle = arctan(az / sqrt(ax² + ay²)) · 180/π on 5 s medians; inactivity is no change above 5° for 5 minutes. A 30 s mean is coarser than their 5 s epoch. |
| Ring `activity` is mean amplitude deviation | Vähä-Ypyä et al. 2015, PLoS ONE 10(8):e0134813; Altini & Kinnunen 2021, Sensors 21(13):4302 | MAD is the mean absolute deviation of acceleration magnitude from its epoch mean. Oura computes MAD and arm-angle difference in 5 s epochs and aggregates them to 30 s, which matches this export's mean, maximum and IQR columns. |
| A ring as heart-rate and HRV reference | Kinnunen et al. 2020, Physiol Meas 41(4):04NT01 | Against ECG over 49 nights: nightly r² 0.996 (heart rate) and 0.980 (RMSSD), bias −0.63 bpm and −1.2 ms. In 5-minute segments r² falls to 0.869 and 0.765, so a single 5-minute ring window is itself noisy. |
| Pulse intervals are not ECG intervals | Schäfer & Vagedes 2013, Int J Cardiol 166(1):15–29 | Pulse rate variability is a sufficient surrogate at rest; short-term variability tends to be overestimated and movement degrades agreement. |
| What a bed sensor can reach | Brüser et al. 2011, IEEE TITB 15(5):778–786 | Beat-to-beat interval error 1.79% at 95.94% coverage, 16 healthy subjects in a laboratory. |
| Watch stages as context only | Schyvens et al. 2025, SLEEP Advances 6(2):zpaf021 | Apple Watch Series 8 wake specificity 52.15%, κ 0.53 against polysomnography. |

Not supported by a source we could find: a percentage rule for rejecting beat
intervals. The ring export's `jump` flag (25% from the median of 10 beats each side)
and the pod's 20% rule are both conventions; Kubios documents absolute thresholds
(0.05–0.45 s from a local median). The flags are used as given and not re-derived.

## What the pod needs

Nothing has to change for training to use a capture: the file is converted and compared
here. The pod needs a change only to store captures and draw them:

1. A per-night file route like Watch motion: `POST /api/biometrics/wearable-capture?side=`
   storing the file as-is, one per side, device and `recordedFromMs`, with
   `GET` list and `GET /{id}`. A night is about 1 MB, so the 2 MiB / 2000-row
   normalized import cannot carry beats.
2. `fetch_pod.py` here then pulls captures (and Watch motion) from the pod instead of
   from files dropped in `data/`.
3. Derived 5-minute RMSSD, SDNN and heart rate can already go through the existing
   normalized import (`/api/biometric-tuning/references/preview` and `/commit`) with
   its own `source`, `device` and `algorithm`, for the pod's own charts.

The phone app should post to those REST routes. MCP tool calls are the wrong transport
for megabytes; the existing `import_apple_watch_data` tool already points at REST for
full files.

## Open questions for the exporter

- Whether a 30 s row's time starts or ends its window. This repository assumes the end.
- The `rr_quality.csv` flag: its README says 1 is good, the data runs 0–3 and is mostly
  2. The stream is not imported until the scale is defined.
- `hardware` is empty and local time uses a fixed offset with no IANA zone.
- Sleep stages are not in the export, so a ring cannot label nights through this file.
