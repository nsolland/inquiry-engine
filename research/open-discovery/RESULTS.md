# OPEN-DISC-01: discovering relationships rather than optimizing a known target

**Completed 2026-12-04.** The existing Samfunn 0 V3 agent society (120 citizens, 60 periods, evolving institutions) was executed without modifying its world rules. Original HTML source SHA-256: `b5d11f6855d7c6c567ef3efb663294e42633cb77a25e140537266968b84249cb`. The original source is not published here. The adapter requires that exact file.

Protocol frozen at `1480771`; four candidate hypotheses and discovery observations committed at `d65f75f` before the holdout began. The initial slow VM run was terminated before a final receipt; the identical trusted source was subsequently evaluated directly after two byte-identical full-output parity checks (recorded in `execution/loader-parity.json`, commit `ce556fe`). No model rules, seeds, thresholds or observable definitions changed. The original source's numerical conservation check remained active.

## Results

Four factors, sixteen cells per seed, four discovery seeds and four disjoint holdout seeds. All 128 completed society runs succeeded (921,600 citizen-periods; 7,680 society periods). We observed 130 numeric features and examined 780 factor-pair/observable combinations without a selected target. Four nominations met the frozen screening criteria; all four met the holdout criterion, with the same interaction direction on all four new seeds. Maximum recorded absolute monetary conservation residual: 2.19e-10.

All four nominations concern the same pair, participation × coordination friction, in periods 1–20. Difference of differences: effect of increasing participation from .30 to .85 at high coordination friction (.40) minus its effect at low friction (.05), averaged over the other two factors. The following are simulator-defined measurements, not measured real-world effects.

| Observable | Discovery interaction | Holdout interaction | Holdout effect at low friction | Holdout effect at high friction |
|---|---:|---:|---:|---:|
| Realized participation share | +0.005625 | +0.004245 | +0.003620 | +0.007865 |
| Blocked projects per period | −0.225000 | −0.171875 | −0.090625 | −0.262500 |
| Projects undertaken per period | +0.225000 | +0.171875 | +0.090625 | +0.262500 |
| Successful projects per period | +0.206250 | +0.153125 | +0.246875 | +0.400000 |

Increasing participation was more consequential under high friction in these simulated early periods. This is a conditional relationship discovered from executed observations, not an optimization target. The successful-project increment was approximately 62% greater under high than low friction in holdout. No sign reversal was nominated. The measurements are related; in particular blocked and undertaken projects are complementary counts under the four-opportunities-per-period model. Treat this as one candidate interaction family, not four independent discoveries. None establishes a newly discovered real-world mechanism or novelty relative to prior scholarship.

## What was actually implemented

The domain-neutral `discovery.mjs` API and `inquiry-discover` CLI accept arbitrary numeric observables from complete, seeded two-level factorial simulations. They scan pairwise interactions, nominate candidates by a frozen descriptive criterion, and seal hypothesis receipts. Validation rejects overlapping seeds, incompatible simulator identity, changed factor order or metric sets, and altered receipts. This separates discovery from attempted falsification. Raw observation receipts, all screened interactions and all nominated/held-out effects are retained under `results/OPEN-DISC-01/`. The public API independently recomputed the same candidate results from those observations, recorded in `api-verification.json`. All 16 local program tests passed. These are software tests, not independent scientific replication.

## Boundaries and further work

This is bounded exploratory discovery inside one existing simulator, not unrestricted exploration of unknown state spaces. Four preselected factors, two levels, observed metrics, pairwise contrasts and a normalized threshold restrict what can be found. The fixed design cannot detect arbitrary new variables, higher-order relationships or unobserved mechanisms. The holdout changes randomness but not the underlying model rules. The simulation's construction, correlated metrics, multiple screening comparisons, and early-window selection preclude causal generalization or a statistical significance claim. There is no direct-analyst baseline for discovery novelty in this cohort. A defensible next experiment should use independently changed environments, mechanism-specific interventions, structural model alternatives, and a prospectively frozen no-simulation comparator. The general API can consume observations from other simulators, but only Samfunn 0 has been empirically exercised here.
