# Simulation ablation: exploratory pilot results

**2026-12-03 — REHT Research Group.** Results are exploratory and synthetic, not confirmatory evidence of equivalence or effectiveness.

## Design and results

We asked whether an explicit counterfactual simulation stage improves diagnostic probe selection relative to a direct analytical stage. The scoring oracle is a deterministic entropy calculation over four stipulated mechanisms per fictional task. It is not an LLM judge. Protocols were committed before their respective executions: SIM-ABL-01 (`67b4057d`), SIM-ABL-02 (`8cca6efd`), SIM-MICRO-01 (`0faf7508`). The cohorts are reported separately and not pooled.

| Cohort | Model | Completed simulation | Completed direct | Complete pairs | Mean first-probe delta (bits) | Mean joint delta (bits) |
|---|---|---:|---:|---:|---:|---:|
| SIM-ABL-01 | DeepSeek V4 Flash | 1/4 | 2/4 | 1/4 | 0 | 0 |
| SIM-ABL-02 | DeepSeek V4 Flash | 1/2 | 2/2 | 1/2 | 0 | 0 |
| SIM-MICRO-01 | Tencent HY4 Flash | 4/4 | 4/4 | 4/4 | 0 | 0 |

The two full-pipeline cohorts each yielded only one complete pair (the learning case, same task). Both reached 2 bits. SIM-MICRO-01 is a two-call mechanism-level prompt contrast, not a full-engine evaluation. All eight micro arms reached the first-probe ceiling; joint information gain was 2 bits for every selection. Pump, learning and thermal first-probe gain was 2 bits; inventory was 0.811278 bits.

| Cohort | Simulation calls / tokens | Direct calls / tokens | Simulation / direct reported cost (USD) |
|---|---:|---:|---:|
| SIM-ABL-01 | 24 / 39,491 | 34 / 52,837 | 0.009865 / 0.012028 |
| SIM-ABL-02 | 17 / 25,510 | 22 / 34,305 | 0.005447 / 0.007429 |
| SIM-MICRO-01 | 8 / 32,795 | 8 / 23,524 | 0.008705 / 0.006141 |

All 113 calls returned usage metadata. Costs are provider-reported estimates (including reported pricing-floor adjustments), not reconciled invoices. Full-pipeline arm totals are confounded by early termination. In the fully completed micro cohort, simulation consumed 39.4% more reported tokens and 41.7% higher reported cost, despite identical diagnostic scores. Calls and max-token caps were matched within cohorts; realized compute was not.

## Failures and limitations

SIM-ABL-01: five arms failed (three truncations, one invalid assumptions field, one fixed-allocation violation). SIM-ABL-02: one simulation arm failed through truncation. No failed arm was assigned a zero score or silently omitted: all raw outcomes remain available. The reduced 4,096-token full-pipeline study cap differs from the production engine's 8,192-token default. The protocol's cardinality requirements introduced additional brittleness. A separate allocation-normalized cohort was registered after observing the initial cardinality failure; no earlier outcomes were altered. Some provider usage details report reasoning tokens greater than completion tokens; total usage is retained as reported, not independently reconciled.

**The benchmark has a ceiling effect.** Its synthetic equal-cost assumption favors composite probes that often distinguish all mechanisms in one step. In completed arms the best first probe was always selected. Consequently, the data cannot distinguish a useful simulation method from a null effect on more difficult problems. The full-pipeline treatment uses model-generated hypothetical reasoning, not a calibrated external world simulator. The direct arm may still reason implicitly about counterfactuals; the manipulation is an instruction difference, not verified absence of simulation-like internal reasoning. The same model and provider route are not independent replications. Four cases, two models used in different cohorts, and repeated use of the same tasks do not support a generalization or equivalence claim.

## Interpretation and next discriminating test

Under these specific conditions, explicit simulation added no observed diagnostic-selection gain. For the easier fully completed micro task set, it consumed more reported resources. The appropriate next experiment is not another repetition of these tasks: freeze held-out multi-step, noisy and cost-constrained worlds without a dominant composite probe. Compare direct analysis, model-based counterfactual reasoning, and explicit executable simulator access, using identical observable inputs and a separately budgeted accounting of simulator calls and model tokens. Evaluate decision regret or information gain per total cost, calibration on held-out outcomes, failures and sensitivity to simulator misspecification. Do not treat qualitative novelty or commercial success as measured by this pilot.

## Reproducibility

- `PROTOCOL.md`, `PROTOCOL-v2.md`, `PROTOCOL-micro.md`: prospective protocols.
- `cases.json`: constructed questions and oracle partitions.
- `score.mjs`: deterministic information-gain scorer.
- `results/`: per-arm prompts, responses, usage, failure traces and summary receipts, including unsuccessful runs. Only fictional public examples were sent; credentials and endpoint configuration are not included.

Summary digests and every successful arm's score were independently recomputed from the stored selections and frozen oracle before publication. Local unit tests exercise the scorer, not the scientific claim. No independent human replication has yet occurred.
