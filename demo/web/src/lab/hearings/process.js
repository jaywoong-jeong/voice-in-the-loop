import { comparable } from "./model.js";
import { ablationConditions, matchingRuns, SUITE_SEEDS } from "../../../../shared/hearing-plan.mjs";

export { ablationConditions, SUITE_SEEDS };

// A retry or duplicate click must not count as another independent seed.
export function independentRuns(runs) {
  const bySeed = new Map();
  for (const run of [...runs].filter(run => run.status === "completed" && run.conclusion)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)))
    if (!bySeed.has(run.seed)) bySeed.set(run.seed, run);
  return [...bySeed.values()];
}
export function processSummary(run) {
  const events = run.events || [];
  const questions = events.filter(event => event.kind === "question");
  const responses = events.filter(event => event.kind === "response");
  return {
    questions, responses,
    peerLinks: responses.filter(event => event.respondsTo && event.respondsTo !== "moderator").length,
    evidenceIds: [...new Set(responses.flatMap(event => event.evidenceIds || []))],
    abstentions: events.filter(event => event.kind === "abstention").length,
  };
}
export function conditionGroups(item, runs, anchor) {
  const reference = anchor || runs.find(run => run.status === "completed" && run.caseId === item.id && run.dataHash === item.dataHash);
  return ablationConditions(item).map(condition => {
    const matching = matchingRuns(item, runs, condition, reference);
    const completed = independentRuns(matching);
    return { ...condition, runs: matching, completed,
      plannedCompleted: SUITE_SEEDS.filter(seed => completed.some(run => run.seed === seed)).length,
      running: matching.filter(run => ["queued", "running"].includes(run.status)).length,
      failed: matching.filter(run => run.status === "failed").length };
  });
}
export function pairedChanges(baseline, changed, issues) {
  let pairs = 0, differences = 0;
  for (const a of independentRuns(baseline)) {
    const b = independentRuns(changed).find(run => run.seed === a.seed && comparable(a, run));
    if (!b) continue;
    pairs++;
    for (const issue of issues) {
      const left = a.conclusion.decisions.find(decision => decision.issueId === issue.id);
      const right = b.conclusion.decisions.find(decision => decision.issueId === issue.id);
      if (left && right && left.position !== right.position) differences++;
    }
  }
  return { pairs, differences, decisions: pairs * issues.length };
}
export function decisionCounts(runs, issueId) {
  const values = independentRuns(runs);
  return Object.fromEntries(["adopt", "conditional", "defer"].map(position => [position,
    values.filter(run => run.conclusion.decisions.find(decision => decision.issueId === issueId)?.position === position).length]));
}
