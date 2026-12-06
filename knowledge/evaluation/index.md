# Evaluation

- [Ring reference, first night: 2026-12-06](ring-reference-2026-12-06.md) — On one night, pod heart rate matched a ring's beats within about 1.5 bpm, but the pod kept beats for only 38% of the night and RMSSD from them ran 48 ms above the ring's.
- [Replayed vs live vitals for staging (E2): 2026-11-16](e2-replayed-vitals-2026-11-16.md) — One pinned engine and profile ties the mixed-version live rows (macro F1 0.524 both, +0.000 [−0.036, +0.037]); replayed breathing is closer to the Watch (MAE 1.11 vs 1.80).
- [Locked holdout](locked-holdout.md) — From the night of 2026-11-14, every fourth night group is locked: only a deployed model's trial and one final read of a finished candidate may score it, and every read is logged.
- [Cross-fitted fusion rerun: 2026-11-15](fusion-cross-fitted-2026-11-15.md) — With the movement-teacher leak removed, podContext ties the live pod model on 9 unseen nights (0.545 vs 0.533 macro F1); wake-first is best (+0.030, exploratory); movement-model features add nothing.
- [Literature feature ablation: 2026-11-03](feature-ablation-2026-11-03.md) — On 23 night groups, temporal-context and arousal features from pod data raised light F1 from 0.68 to 0.75–0.78 and κ from 0.38 to 0.46–0.48; a chronological backtest kept the gain, with the flat forest the balanced choice. Wake stayed at zero recall.
- [Piezo bandwidth gate: 2026-10-22](piezo-bandwidth-2026-10-22.md) — In one scripted session on one pod, imitated snoring raised raw piezo energy in both snore bands well above the pass bar; a 10-hour night had full coverage at about 13 MB/hour archived. Real snoring is untested.
- [Sequence decoding: 2026-10-21](sequence-decoding-2026-10-21.md) — On 10 nights, dropping smoothing or Viterbi decoding gained about 0.02 macro F1; on 13 nights neither gain held, and no decoder showed a statistically supported improvement over production smoothing.
- [Light-sleep confusion: 2026-10-21](light-sleep-confusion-2026-10-21.md) — In this one-participant evaluation, light is the hub stage that REM and deep collapse into; current features barely separate light from REM.
- [Retraining findings: 2026-10-20](findings-2026-10-20.md) — Promising regularization results without evidence sufficient for promotion.
- [Validation protocol](validation-protocol.md) — Separate exploratory tuning from honest held-out evaluation.
- [Interpreting model metrics](metrics.md) — Accuracy, κ, and macro F1 answer different questions.
