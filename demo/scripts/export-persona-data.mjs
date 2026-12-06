import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const demo = fileURLToPath(new URL("../", import.meta.url));
const runDir = process.argv[2] ?? path.join(demo, "server/.data/persona-ablation-runs");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const manifest = read(path.join(runDir, "manifest.json"));
const summary = read(path.join(demo, "experiments/persona-ablation-20261111/summary.json"));
const { cases } = read(path.join(demo, "web/public/data/cases.json"));
if (manifest.protocol !== summary.protocol || manifest.profileHash !== summary.profileHash ||
    manifest.model.digest !== summary.model.digest || manifest.counts.completed !== summary.completed ||
    manifest.cells.length !== summary.planned || summary.historicalNameFlags.length) {
  throw Error("Persona result provenance does not match the public summary.");
}
const compare = new Map();
const answer = ({ issueId, position, reason, sourceIds }) => ({ issueId, position, reason, sourceIds });
for (const cell of manifest.cells) {
  const item = cases.find((entry) => entry.id === cell.caseId);
  if (!item || cell.status !== "completed" || !/^[a-f\d]{64}\.json$/.test(cell.filename))
    throw Error(`Missing completed persona cell: ${cell.key}`);
  const run = read(path.join(runDir, cell.filename));
  if (run.status !== "completed" || run.protocol !== manifest.protocol || run.caseId !== item.id ||
      run.dataHash !== item.dataHash || run.profileHash !== manifest.profileHash ||
      run.model.digest !== manifest.model.digest || run.seed !== cell.seed || run.conditionId !== cell.conditionId)
    throw Error(`Mismatched persona result: ${cell.key}`);
  const key = `${run.caseId}:${run.seed}`;
  const entry = compare.get(key) ?? { caseId: item.id, seed: run.seed, participants: [], citations: {}, results: {} };
  entry.results[run.conditionId] = {
    views: Object.fromEntries(Object.entries(run.value.views).map(([id, value]) => [id, answer(value)])),
    decisions: Object.fromEntries(Object.entries(run.value.decisions).map(([id, value]) => [id, answer(value)])),
  };
  if (run.conditionId === "role" || run.conditionId === "notes") {
    const participants = run.participantMap.map((mapping) => {
      const person = item.participants.find((entry) => entry.id === mapping.originalId && entry.baseline);
      if (!person) throw Error(`Unrecognized participant: ${cell.key}`);
      if (run.conditionId === "notes") {
        for (const note of mapping.sourceMap) {
          const evidence = person.evidence.find((entry) => entry.id === note.originalId);
          if (!evidence) throw Error(`Unrecognized citation: ${cell.key}`);
          const source = item.sources.find((entry) => entry.id === evidence.sourceId);
          entry.citations[note.noteId] = { text: evidence.text, locator: evidence.locator, url: source?.url ?? null };
        }
      }
      return { id: mapping.participantId, role: person.role };
    });
    if (run.conditionId === "role") entry.participants = participants;
  }
  compare.set(key, entry);
}
if ([...compare.values()].some((entry) => !entry.participants.length || Object.keys(entry.results).length !== manifest.conditions.length))
  throw Error("Expected every seat and condition in each comparison.");
const target = path.join(demo, "web/public/data/persona-comparisons.json");
const temporary = `${target}.${process.pid}.tmp`;
fs.writeFileSync(temporary, `${JSON.stringify({ comparisons: [...compare.values()] })}\n`);
fs.renameSync(temporary, target);
console.log(`Exported ${compare.size} matched persona comparisons.`);
