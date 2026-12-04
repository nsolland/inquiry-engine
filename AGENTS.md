# Agent instructions

Use Node.js 22 or later; no runtime dependencies. From the repository root run `npm test` before proposing changes. See README for CLI entry points and example configurations.

Keep the original question, assumptions, model proposals, simulations and verification separate. Preserve failed runs. Freeze hypotheses before holdout execution; use disjoint seeds. Do not claim real-world validation from synthetic results. Never run model-generated arbitrary code; adapters must be trusted local code and rules must pass the declarative validator. Keep private simulator sources and credentials outside this repository. Preserve open exploration separately from priced decision utility. Use an explicit model endpoint where required.
