# Dynamic simulation: exploratory sequential experiments

2026-12-03 — REHT Research Group. Synthetic benchmark only; not validation of real utility systems or the complete Inquiry Engine.

## Design

Four designed worlds, four decisions of twelve steps each, 48 realized steps, eight possible two-action plans. State includes health, storage, backlog, budget and pending repairs. Latent regimes differ in wear, leakage, demand and repair delays; weather, renewable supply, demand shocks and measurement noise introduce interacting uncertainty. The executable policy uses only publicly observed state and an ensemble of 16 hypothetical particles, not the true seed or hidden regime. Each forecast evaluates eight plans, followed by a balanced continuation when the horizon allows. A separate hindsight control enumerates 4,096 sequences per world with privileged knowledge; its minimum is within the specified menu, not a globally achievable online optimum.

Prospective commits: SIM-DYN-01 `c731a41c`; SIM-DYN-02 `7a21bfe2`; SIM-DYN-03 `bbed0016`; SIM-DYN-04 `839d62e7`. Cohorts are reported separately. The initial four worlds were development-designed and reused, not a representative holdout sample. SIM-DYN-02 uses 64 additional seeds in two paired regimes.

## SIM-DYN-04: complete three-way comparison

Mistral Small 3.2 24B Instruct; all 12 arms completed, 16 calls per method. Lower objective is better; values are synthetic loss units.

| World | Direct | Verbal counterfactuals | Executable + model | Executable alone | Hindsight |
|---|---:|---:|---:|---:|---:|
| w1 | 1753.729 | 1425.155 | 730.771 | 730.771 | 603.397 |
| w2 | 574.419 | 487.559 | 307.940 | 424.638 | 243.628 |
| w3 | 1439.261 | 1475.931 | 1364.769 | 1364.769 | 1100.392 |
| w4 | 2230.858 | 2483.642 | 1477.500 | 1477.500 | 1453.435 |
| Mean | 1499.567 | 1468.072 | 970.245 | 999.420 | 850.213 |

Executable + model reduces mean loss by 35.30% vs direct and 33.91% vs verbal, winning all four paired worlds against each. Verbal reduces mean loss by 2.10% vs direct, winning two and losing two. The mean paired E−D difference is −529.322 units, V−D −31.495, E−V −497.827. Executable alone achieves nearly all the benefit: E+model improves its mean by 2.92%, with one win and three ties. This control is crucial: the result supports the value of the executable forecast information in this benchmark, not a requirement for an LLM to select plans.

| Arm | Model calls | Reported tokens | Reported USD | Forecast transitions |
|---|---:|---:|---:|---:|
| Direct | 16 | 17,974 | 0.001640 | 0 |
| Verbal | 16 | 18,066 | 0.001596 | 0 |
| Executable + model | 16 | 23,428 | 0.002021 | 43,008 |
| Executable alone | 0 | 0 | 0 model fees | 43,008 |

Executable + model used 30.34% more reported tokens than direct, plus simulation compute. Model fees are provider estimates; local simulator time, hardware costs and opportunity costs are not included. The three treatments do not have matched total compute. No significance test or generalization claim is warranted with four designed worlds. Verbal/direct difference is an instruction manipulation, not proof of different internal mechanisms.

## SIM-DYN-02: deterministic stress test

64 seeds each evaluated in matched and misspecified worlds; same seeds across regimes, not 128 independent samples. Three policies, 384 trajectories, 18,432 realized transitions and 1,376,256 forecast transitions. Misspecification increases actual wear 35%, leakage 50%, demand offset by two and repair delay by two; forecasts keep the original parameters.

| Regime | Balanced mean | Heuristic mean | Forecast mean | Median paired reduction vs heuristic | Wins / ties / losses vs heuristic |
|---|---:|---:|---:|---:|---:|
| Matched | 1867.480 | 1291.750 | 1017.747 | 17.56% | 56 / 0 / 8 |
| Misspecified | 2442.323 | 2009.505 | 1738.034 | 12.52% | 56 / 1 / 7 |

Forecast also beats fixed balanced in 64/64 matched and 63/64 misspecified worlds. This demonstrates a reproducible advantage over the specified heuristic inside the synthetic family, including a controlled perturbation. The heuristic is not the strongest possible non-simulation comparator; the simulator shares transition equations with the evaluation environment. The fixed seed and initial-state formulas are designed, not sampled from a real population. Parameter changes are limited to four coupled factors; arbitrary model misspecification remains untested.

## SIM-DYN-01 and SIM-DYN-03: execution failures retained

Tencent HY4 Flash, original cap and bounded-reasoning repeat respectively. Direct and verbal completed 0/4 in both cohorts. Executable completed 3/4 in SIM-DYN-01 and 2/4 in SIM-DYN-03. All completed executable trajectories tied the greedy forecast policy. There are no complete direct–verbal–executable comparisons in either cohort, so no comparative outcome estimate. The failures were output truncation and timeouts; the requested reasoning limit did not eliminate truncation. Model and output-interface changes in SIM-DYN-04 apply to all three arms and were frozen before its runs; cross-cohort comparisons are not causal estimates. No failed arm is imputed or omitted from the record.

## Verification and limits

Receipt digests, raw/summary choices and all realized objective scores have been recomputed from the stored sequences and frozen transition code. All 384 stress trajectories were replayed. All model arms including partial/failed runs are retained. No independent scientific replication, real observations or calibrated external model are claimed. The next discriminating tests should compare stronger non-simulation baselines, vary simulator fidelity and horizons, vary the amount of compute, and test genuinely held-out task families. The design cannot separate the numerical forecast information from its additional computation.
