---
type: "Experimental finding"
title: "Ring reference, first night: 2026-12-06"
description: "On one night, pod heart rate matched a ring's beats within about 1.5 bpm, but the pod kept beats for only 38% of the night and RMSSD from them ran 48 ms above the ring's."
status: "draft"
generated: {"by": "claude/fable-5", "at": "2026-12-06T21:47:42.935969+00:00"}
sources: [{"resource": "Local run wearable-oura-20261205: report.json under ignored data/runs/, from scripts/wearable_compare.py", "title": "Wearable comparison report"}, {"resource": "/data/wearable-capture-v1.md", "title": "Wearable capture contract"}, {"resource": "Kinnunen et al. 2020, Physiol Meas 41(4):04NT01; Schäfer & Vagedes 2013, Int J Cardiol 166(1):15–29; Brüser et al. 2011, IEEE TITB 15(5):778–786", "title": "Published reference points"}]
---

# Ring reference, first night: 2026-12-06

One development night (night group 2026-12-05, left side, 7.7 hours) with an Oura ring's raw beats, an Apple Watch and the pod. Measured, descriptive, one participant. Every figure is agreement between two estimates; none of the devices is an ECG. Bias is the first device minus the second.

## Heart rate

| Comparison | Pairs | Bias | Mean abs. error | Pearson r |
| --- | --- | --- | --- | --- |
| Pod window rate − ring | 308 | +0.1 bpm | 1.7 bpm | 0.62 |
| Pod beats − ring, per minute | 182 | −0.1 bpm | 1.3 bpm | 0.80 |
| Watch − ring | 136 | −0.1 bpm | 0.8 bpm | 0.93 |

Mean differences were near zero on this night's pairs; one night does not establish that the devices are unbiased. The ring's valid beats covered 98% of the night.

## Heart-rate variability, 5-minute windows

| Comparison | Pairs | Bias | Mean abs. error | Pearson r |
| --- | --- | --- | --- | --- |
| Pod beats RMSSD − ring RMSSD | 35 | +48.1 ms | 48.4 ms | 0.17 |
| Pod beats SDNN − ring SDNN | 35 | +13.7 ms | 20.1 ms | 0.44 |
| Watch SDNN − ring SDNN | 72 | −20.9 ms | 21.7 ms | 0.48 |
| Pod index − ring RMSSD | 367 | +7.3 ms | 12.4 ms | 0.41 |

- The pod's stored beats covered 38% of the night, and only 35 of about 90 windows had enough of them to score.
- RMSSD from pod beats is far above the ring's and does not track it. Beat timing jitter inflates successive differences much more than it moves the mean rate, which fits accurate heart rate beside unusable RMSSD. For scale, a laboratory bed sensor reached 1.79% interval error (Brüser 2011).
- The pod index is not RMSSD, yet it sits closer to ring RMSSD than the RMSSD computed from pod beats does.
- Two wearables disagree on SDNN by about 21 ms. The ring's own 5-minute windows are noisy (r² 0.765 against ECG, Kinnunen 2020), so these differences are not all the pod's or the Watch's error.

## Movement

Per-minute rank agreement was weak everywhere: pod and ring ρ 0.12, Watch and ring 0.22, pod and Watch 0.28 (460 minutes each). Most minutes are still on all three, so ranks are mostly ties. Shifting the ring by whole minutes gave a second peak about two minutes later against both the pod and the Watch; one night cannot say whether the ring's movement rows are delayed.

## Limits

- One night. No conclusion about the pod's beats in general.
- Clocks are each device's network time with no shared physical event.
- Nothing here changes a model or a feature contract. No model activation.
