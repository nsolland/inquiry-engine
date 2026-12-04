# Agent instructions

Start with [the offline quick start](README.md#start-here-offline): from the repository root run `npm test` with Node.js 22+. There are no package dependencies, API keys or live requests in this check. See README for other CLI entry points.

Keep the original question, assumptions, model proposals, simulations and verification separate. Preserve failed runs. Freeze hypotheses before holdout execution; use disjoint seeds. Do not claim real-world validation from synthetic results. Never run model-generated arbitrary code; adapters must be trusted local code and rules must pass the declarative validator. Keep private simulator sources and credentials outside this repository. Preserve open exploration separately from priced decision utility. Before a live model run, confirm the provider and budget, use non-sensitive inputs, and explicitly configure the endpoint. Never transmit inputs as part of onboarding.
