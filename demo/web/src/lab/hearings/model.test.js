import test from "node:test";
import assert from "node:assert/strict";
import { casePath, defaultComparison, groupRuns } from "./model.js";
const run = (id, overrides = {}) => ({
  id,
  caseId: "one-case",
  roster: [{ id: "p1" }],
  model: { digest: "weights-v1" },
  dataHash: "source-v1",
  protocolVersion: "v2",
  rounds: 1,
  seed: 101,
  createdAt: `2026-11-03T12:00:0${id}Z`,
  status: "completed",
  intervention: { removed: [], added: [] },
  ...overrides,
});
test("repeat picker never groups different model, source, or round settings together", () => {
  const data = [
    run("1"),
    run("2", { seed: 202 }),
    run("3", { model: { digest: "other-weights" } }),
    run("4", { dataHash: "source-v2" }),
    run("5", { rounds: 2 }),
    run("6", { status: "failed" }),
  ];
  const groups = groupRuns(data);
  assert.equal(groups.length, 4);
  assert.equal(groups[0].runs.length, 2);
  assert.ok(groups.every((g) => g.runs.every((r) => r.status === "completed")));
});
test("case preview keeps a paired seed comparison and does not optimize for changed results", () => {
  const base = run("1"),
    otherSeed = run("2", {
      seed: 202,
      intervention: { removed: ["p2"], added: [] },
    }),
    paired = run("3", { intervention: { removed: ["p2"], added: [] } });
  assert.deepEqual(defaultComparison([otherSeed, base, paired]), ["1", "3"]);
  assert.equal(casePath("us-tickets-2023"), "/cases/us-tickets-2023");
});
