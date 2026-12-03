import { createHash } from "node:crypto";
function requireText(value, field) {
    if (value.trim().length === 0)
        throw new Error(`${field} is required`);
}
function requireFinite(value, field) {
    if (!Number.isFinite(value))
        throw new Error(`${field} must be finite`);
}
function canonicalize(value) {
    if (value === null || typeof value === "boolean" || typeof value === "number" || typeof value === "string") {
        return JSON.stringify(value);
    }
    if (Array.isArray(value))
        return `[${value.map(canonicalize).join(",")}]`;
    if (typeof value === "object") {
        const record = value;
        return `{${Object.keys(record)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`)
            .join(",")}}`;
    }
    throw new Error(`Unsupported canonical value: ${typeof value}`);
}
function sha256(value) {
    return createHash("sha256").update(canonicalize(value)).digest("hex");
}
function round(value) {
    return Math.round(value * 1_000_000_000) / 1_000_000_000;
}
function freezeState(state) {
    return Object.freeze({ ...state });
}
function mixSeed(seed, branchId) {
    let hash = (seed >>> 0) ^ 0x811c9dc5;
    for (let index = 0; index < branchId.length; index += 1) {
        hash ^= branchId.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0) || 0x9e3779b9;
}
class DeterministicRng {
    state;
    constructor(state) {
        this.state = state;
    }
    nextUint32() {
        let value = this.state >>> 0;
        value ^= value << 13;
        value ^= value >>> 17;
        value ^= value << 5;
        this.state = value >>> 0;
        return this.state;
    }
    signedInt(maxAbsolute) {
        if (maxAbsolute === 0)
            return 0;
        return (this.nextUint32() % (maxAbsolute * 2 + 1)) - maxAbsolute;
    }
}
function validateState(state, field) {
    const keys = Object.keys(state);
    if (keys.length === 0)
        throw new Error(`${field} must contain at least one metric`);
    for (const key of keys) {
        requireText(key, `${field} metric`);
        requireFinite(state[key], `${field}.${key}`);
    }
}
function validateAction(action, branchId, metrics) {
    requireText(action.actionId, `branches.${branchId}.actionId`);
    requireText(action.metric, `branches.${branchId}.${action.actionId}.metric`);
    requireText(action.reason, `branches.${branchId}.${action.actionId}.reason`);
    requireFinite(action.delta, `branches.${branchId}.${action.actionId}.delta`);
    if (!metrics.has(action.metric))
        throw new Error(`Unknown metric: ${action.metric}`);
    const uncertainty = action.uncertainty ?? 0;
    if (!Number.isSafeInteger(uncertainty) || uncertainty < 0) {
        throw new Error(`uncertainty must be a non-negative safe integer: ${action.actionId}`);
    }
}
function validateBranch(branch, metrics) {
    requireText(branch.branchId, "branchId");
    requireText(branch.label, `branches.${branch.branchId}.label`);
    if (branch.actions.length === 0)
        throw new Error(`Branch must contain at least one action: ${branch.branchId}`);
    if (branch.speculative && branch.assumptions.length === 0) {
        throw new Error(`Speculative branch must state assumptions: ${branch.branchId}`);
    }
    branch.assumptions.forEach((assumption, index) => requireText(assumption, `branches.${branch.branchId}.assumptions[${index}]`));
    const actionIds = new Set();
    for (const action of branch.actions) {
        if (actionIds.has(action.actionId))
            throw new Error(`Duplicate actionId in ${branch.branchId}: ${action.actionId}`);
        actionIds.add(action.actionId);
        validateAction(action, branch.branchId, metrics);
    }
}
function validateScenario(scenario) {
    if (scenario.schemaVersion !== "parallel-futures.v1")
        throw new Error("Unsupported scenario schemaVersion");
    requireText(scenario.scenarioId, "scenarioId");
    if (!Number.isSafeInteger(scenario.seed))
        throw new Error("seed must be a safe integer");
    if (scenario.assumptions.length === 0)
        throw new Error("Scenario must state at least one assumption");
    scenario.assumptions.forEach((assumption, index) => requireText(assumption, `assumptions[${index}]`));
    validateState(scenario.initialState, "initialState");
    validateState(scenario.scoreWeights, "scoreWeights");
    if (scenario.branches.length < 2)
        throw new Error("At least two branches are required");
    const metrics = new Set(Object.keys(scenario.initialState));
    for (const metric of Object.keys(scenario.scoreWeights)) {
        if (!metrics.has(metric))
            throw new Error(`scoreWeights contains unknown metric: ${metric}`);
    }
    const branchIds = new Set();
    for (const branch of scenario.branches) {
        if (branchIds.has(branch.branchId))
            throw new Error(`Duplicate branchId: ${branch.branchId}`);
        branchIds.add(branch.branchId);
        validateBranch(branch, metrics);
    }
}
function calculateScore(state, weights) {
    return round(Object.entries(weights).reduce((total, [metric, weight]) => total + state[metric] * weight, 0));
}
function simulateBranch(scenario, branch) {
    const state = { ...scenario.initialState };
    const rng = new DeterministicRng(mixSeed(scenario.seed, branch.branchId));
    const trace = [];
    for (const action of branch.actions) {
        const before = state[action.metric];
        const uncertaintyDelta = rng.signedInt(action.uncertainty ?? 0);
        const after = round(before + action.delta + uncertaintyDelta);
        state[action.metric] = after;
        trace.push(Object.freeze({
            actionId: action.actionId,
            metric: action.metric,
            before,
            nominalDelta: action.delta,
            uncertaintyDelta,
            after,
            reason: action.reason,
        }));
    }
    const finalState = freezeState(state);
    return Object.freeze({
        branchId: branch.branchId,
        label: branch.label,
        speculative: branch.speculative,
        assumptions: Object.freeze([...branch.assumptions]),
        finalState,
        score: calculateScore(finalState, scenario.scoreWeights),
        trace: Object.freeze(trace),
    });
}
export function runParallelFutures(scenario) {
    validateScenario(scenario);
    const branches = Object.freeze(scenario.branches.map((branch) => simulateBranch(scenario, branch)));
    const comparison = Object.freeze([...branches]
        .sort((left, right) => right.score - left.score || left.branchId.localeCompare(right.branchId))
        .map((branch, index) => Object.freeze({ rank: index + 1, branchId: branch.branchId, score: branch.score })));
    const assumptions = Object.freeze([...scenario.assumptions]);
    const runId = sha256(scenario).slice(0, 24);
    const payload = Object.freeze({
        schemaVersion: "parallel-futures-receipt.v1",
        runId,
        scenarioId: scenario.scenarioId,
        seed: scenario.seed,
        assumptions,
        branches,
        comparison,
    });
    return Object.freeze({ ...payload, receiptHash: sha256(payload) });
}
export function renderComparisonReceipt(receipt) {
    const lines = [
        `# Parallel Futures Receipt: ${receipt.scenarioId}`,
        "",
        `- Run ID: \`${receipt.runId}\``,
        `- Seed: ${receipt.seed}`,
        `- Receipt SHA-256: \`${receipt.receiptHash}\``,
        "",
        "## Assumptions",
        ...receipt.assumptions.map((assumption) => `- ${assumption}`),
        "",
        "## Comparison",
        "",
        "| Rank | Branch | Score | Status |",
        "|---:|---|---:|---|",
        ...receipt.comparison.map((entry) => {
            const branch = receipt.branches.find((candidate) => candidate.branchId === entry.branchId);
            if (!branch)
                throw new Error(`Receipt comparison references unknown branch: ${entry.branchId}`);
            return `| ${entry.rank} | ${branch.label} (\`${entry.branchId}\`) | ${entry.score} | ${branch.speculative ? "SPECULATIVE" : "BOUNDED"} |`;
        }),
    ];
    for (const branch of receipt.branches) {
        lines.push("", `## ${branch.label}`, "", `Status: ${branch.speculative ? "SPECULATIVE" : "BOUNDED"}`, "", "Final state:");
        for (const metric of Object.keys(branch.finalState).sort())
            lines.push(`- ${metric}: ${branch.finalState[metric]}`);
        if (branch.assumptions.length > 0) {
            lines.push("", "Branch assumptions:", ...branch.assumptions.map((assumption) => `- ${assumption}`));
        }
    }
    return `${lines.join("\n")}\n`;
}
