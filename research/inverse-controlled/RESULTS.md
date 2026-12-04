# INV-02: controlled comparison

Completed 2026-12-04. Four campaigns, 224 distinct executions, 1,612,800 citizen-periods and 40 disjoint seed identifiers in the existing Samfunn 0 V3 simulator. The original hash-pinned society and model-generated STRUCT-02 mechanism were retained. Protocol committed locally before execution at 4116c88. No independently timestamped preregistration.

Three of four campaigns produced two executable alternatives from an initial replicated observation. One generated none and remains an explicit unavailable result. All three eligible inverse menus contained effort and success ablations (ordering differed); the fixed prior menu contained effort and acceptance. Each menu had two candidates and retain; the blind comparator is the exact mean of all three possible two-candidate menus, using shared factorial observations.

## Decision outcomes on new holdout seeds

Means over the three eligible campaigns, relative to retaining the original mechanism under learning. Units are simulator-specific; positive is favorable for each criterion. These are descriptive comparisons, not independent arm samples or statistical significance estimates.

| Criterion | Inverse | Fixed prior | Blind mean |
|---|---:|---:|---:|
| Late output | 44.590991 | 44.590991 | 30.131569 |
| Late treasury | 12.706574 | 12.706574 | 12.051777 |
| Fewer late blocked projects | 0 | 0 | 0 |
| Late coverage | 0.000165617 | -0.000069778 | 0.000087152 |

Output and treasury selected the same effort ablation in all three eligible campaigns. No incremental benefit of information-conditioned selection over the fixed prior was demonstrated for either criterion. Output beat the blind expectation in two of three campaigns, treasury in one of three. One output result was negative (-11.638820). Coverage beat the fixed prior in one campaign and lost in two; the mean difference was small. The unavailable fourth campaign is excluded from conditional inverse means, not imputed; its controls are retained in the archive.

## Mechanism discrimination

The factorial contrast subtracts the learning effect under the original rule from the learning effect under a selected ablation. Direction is fixed on discovery, then evaluated on new seeds. This separates the interaction with learning from the direct effect of removing a hook. Three eligible campaigns:

| Original observable | Inverse directional holdout | Fixed prior | Blind mean |
|---|---:|---:|---:|
| Late treasury | 3.517864 | 3.517864 | 4.626088 |
| Early treasury | 2.614558 | 2.614558 | 1.842175 |
| Early successful projects | 0.150000 | 0.033333 | 0.111111 |

All three selected interactions maintained their predicted direction; inverse equals fixed in two campaigns and exceeds it in one. These measures have different units and are not pooled. No external causality claim.

## Interpretation

INV-01's positive result against unrelated existing options does not isolate the value of inversion. INV-02's same-family control shows that the observed output and treasury improvement can be explained by availability of the effort ablation and ordinary discovery-set selection. The mapping itself has not demonstrated added value against a fixed informed menu. Its output was the same unordered pair in all eligible campaigns, so it did not show diverse adaptation. It also declined to generate alternatives in one campaign. This is useful evidence against claiming general efficacy. The inverse remains an operational way to create testable options, but the next research question is whether observations can generate distinct mechanisms not recoverable from a fixed candidate menu, with stronger controls.

All 224 observation records, event-chain digests, seed separation, initial nominations, inverse alternatives, discovery choices and held-out evaluations were recomputed. Run node research/inverse-controlled/verify.mjs to verify the archived records. Full numeric receipts and summary under results/. Verification replays stored results, not simulator trajectories; the original private source is not published. The protocol uses four campaigns in one synthetic environment, not independent model families or real-world evidence. The fixed prior is an explicit comparator selected before this cohort, informed by earlier work. No calibrated decision utilities, external validation or generalization claim.
