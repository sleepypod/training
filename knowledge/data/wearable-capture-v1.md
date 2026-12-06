---
type: "Data contract"
title: "Wearable capture contract wearable-capture-v1"
description: "One night of a ring's or band's own beats, movement windows, orientation and skin temperature, used only as a reference for the pod."
status: "draft"
generated: {"by": "claude/fable-5", "at": "2026-12-06T21:47:42.935969+00:00"}
sources: [{"resource": "docs/wearable-capture.md, scripts/wearable_capture.py and scripts/wearable_compare.py", "title": "Contract, converter and comparison"}, {"resource": "Task Force of the ESC and NASPE 1996, Circulation 93(5):1043–1065; Laborde et al. 2017, Front Psychol 8:213; van Hees et al. 2015, PLoS ONE 10(11):e0142533; Vähä-Ypyä et al. 2015, PLoS ONE 10(8):e0134813; Altini & Kinnunen 2021, Sensors 21(13):4302; Kinnunen et al. 2020, Physiol Meas 41(4):04NT01; Schäfer & Vagedes 2013, Int J Cardiol 166(1):15–29; Brüser et al. 2011, IEEE TITB 15(5):778–786", "title": "Papers the rules follow, checked 2026-12-06"}, {"resource": "/data/reference-devices.md", "title": "Reference devices"}]
---

# Wearable capture contract wearable-capture-v1

A capture holds what a wearable recorded itself for one night: every heartbeat interval with the device's artifact flag, movement per window, mean acceleration per axis and absolute skin temperature. Each stream is optional and a missing reading stays missing. The file format is in the repository's `docs/wearable-capture.md`.

It is a [reference device](reference-devices.md) input. It never becomes a [stage-model feature](feature-contracts.md) and it carries no sleep stages, so it cannot label nights. Comparisons refuse [locked holdout](../evaluation/locked-holdout.md) nights.

## Comparison rules

Fixed before the first result was seen:

- A beat interval counts when unflagged and within 300–2000 ms, on both devices. A flagged or missing beat, or a gap in the rows, breaks the chain of successive differences.
- Heart rate and HRV come from each device's own intervals with one rule, over the same seconds. HRV uses 5-minute windows with at least half the window covered: RMSSD over adjacent normal intervals, SDNN over all of them (Task Force 1996).
- SDNN is compared only between windows of the same length, because it grows with recording length (Task Force 1996).
- The pod's stored HRV is a window index, not RMSSD, and is reported apart from the like-for-like comparisons.
- Movement is compared by rank only; the devices' units are unrelated.

## Limits

- A ring is not ground truth. Against ECG, ring RMSSD agreed closely per night but only moderately per 5-minute segment (r² 0.765, Kinnunen 2020), and pulse intervals tend to overestimate short-term variability (Schäfer & Vagedes 2013).
- No published source was found for a percentage beat-rejection rule; device flags are used as given.
- The pod has no route for this file yet. Captures reach training as local files.
