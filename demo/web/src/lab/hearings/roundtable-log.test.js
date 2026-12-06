import test from "node:test";
import assert from "node:assert/strict";
import { comparisonActors, comparisonRows, missingLogLabel } from "./roundtable-log.js";
import { roundtablePositions } from "../../shared/lib/roundtable.js";

const item = { participants: [
  { id: "a", name: "가", baseline: true }, { id: "b", name: "나", baseline: true },
  { id: "c", name: "다", baseline: true }, { id: "d", name: "라", baseline: false },
] };
const response = (actorId, round = 1) => ({ id: `${actorId}-${round}`, actorId, round, kind: "response", text: `${actorId} 질문`, evidenceIds: [`${actorId}-source`] });
const question = { id: "q", actorId: "moderator", round: 1, kind: "question", text: "질문", evidenceIds: [] };
const run = (roster, events) => ({ roster: roster.map(id => ({ id })), rounds: 1, events, status: "completed" });

test("removal leaves a log gap at that person's turn and never pairs the next person with them", () => {
  const a = run(["a", "b", "c"], [question, response("a"), response("b"), response("c")]);
  const b = run(["a", "c"], [question, response("a"), response("c")]);
  const rows = comparisonRows(item, [a, b]);
  const missing = rows.find(row => row.actorId === "b");
  assert.equal(missing.events[0].actorId, "b"); assert.equal(missing.events[1], undefined);
  assert.equal(missing.rosterDiffers, true);
  assert.ok(missingLogLabel(b, missing).includes("포함되지 않은 자리"));
  const next = rows.find(row => row.actorId === "c");
  assert.deepEqual(next.events.map(event => event.actorId), ["c", "c"]);
});
test("both rooms use the same seat pool, with no unselected extra people", () => {
  const baseline = run(["a", "b", "c"], []), changed = run(["a", "c", "d"], []);
  const actors = comparisonActors(item, [baseline, changed]);
  assert.deepEqual(actors.map(person => person.id), ["moderator", "a", "b", "c", "d"]);
  const seats = roundtablePositions(actors);
  assert.ok(seats.every(person => Number.isFinite(person.x) && Number.isFinite(person.y) && person.x >= 8 && person.x <= 92 && person.y >= 8 && person.y <= 92));
  assert.equal(new Set(seats.map(person => `${person.x}:${person.y}`)).size, seats.length);
  assert.equal(comparisonActors(item, [baseline]).some(person => person.id === "d"), false);
  assert.equal(actors.find(person => person.id === "d").added, true);
});
test("partial logs and absent rounds are not labeled as a participant removal", () => {
  const full = run(["a", "b", "c"], [question, response("a")]);
  const pending = { ...run(["a", "b", "c"], [question]), status: "running" };
  const row = comparisonRows(item, [full, pending]).find(value => value.actorId === "a");
  assert.equal(row.missing, true); assert.equal(row.rosterDiffers, false);
  assert.ok(missingLogLabel(pending, row).includes("아직 생성되지"));
  const twoRounds = { ...full, rounds: 2, events: [...full.events, response("a", 2)] };
  const second = comparisonRows(item, [twoRounds, full]).find(value => value.round === 2);
  assert.ok(missingLogLabel(full, second).includes("해당 라운드가 없습니다"));
});
test("a changed decision is visible even if the conclusion headline stays the same", () => {
  const end = { id: "end", kind: "conclusion", actorId: "synthesizer", text: "같은 제목", evidenceIds: ["a-source"] };
  const a = { ...run(["a"], [question, end]), conclusion: { decisions: [{ issueId: "one", position: "conditional" }] } };
  const b = { ...a, conclusion: { decisions: [{ issueId: "one", position: "defer" }] } };
  assert.equal(comparisonRows(item, [a, b]).find(row => row.kind === "conclusion").wordingDiffers, true);
});
