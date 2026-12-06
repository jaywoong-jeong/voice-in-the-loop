#!/usr/bin/env node
// Export hearing cases and completed simulation runs as static JSON for the
// public demo. Saved-run replay reads these files without a server or API key.
//
//   node demo/scripts/export-static-data.mjs [--runs <dir>] [--suite <file>]
//
// Defaults read the local research server's store (demo/server/.data), which
// is not part of the public branch.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROTOCOL_VERSION = "source-bounded-panel-v2";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? path.resolve(process.argv[i + 1]) : fallback;
};
const runDir = arg("--runs", path.join(root, "server/.data/hearing-runs"));
const suiteFile = arg("--suite", path.join(root, "server/.data/hearing-ablation-suite.json"));
const caseDir = path.join(root, "data/hearings/cases");
const out = path.join(root, "web/public/data");

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value)}\n`);
  fs.renameSync(temporary, file);
};

const cases = fs
  .readdirSync(caseDir)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => {
    const raw = fs.readFileSync(path.join(caseDir, name), "utf8");
    return { ...JSON.parse(raw), dataHash: crypto.createHash("sha256").update(raw).digest("hex") };
  });
const hashes = new Map(cases.map((c) => [c.id, c.dataHash]));

// Drop machine-local execution details; keep everything the viewer renders.
const publicRun = ({ execution, ...run }) => ({
  ...run,
  execution: execution && {
    actualModelCalls: execution.actualModelCalls,
    sourceIdsChecked: execution.sourceIdsChecked,
    semanticFidelityVerified: execution.semanticFidelityVerified,
  },
});
const runs = fs
  .readdirSync(runDir)
  .filter((name) => /^[a-f0-9-]+\.json$/.test(name))
  .map((name) => readJson(path.join(runDir, name)))
  .filter(
    (r) =>
      r.status === "completed" &&
      r.protocolVersion === PROTOCOL_VERSION &&
      hashes.get(r.caseId) === r.dataHash,
  )
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  .map(publicRun);

let suite = null;
if (fs.existsSync(suiteFile)) {
  const { ownerPid, ...rest } = readJson(suiteFile);
  suite = rest;
}

write(path.join(out, "cases.json"), {
  cases,
  citizenExamples: readJson(path.join(root, "data/hearings/citizen-examples.json")),
});
write(path.join(out, "suite.json"), { suite });
write(path.join(out, "runs/index.json"), {
  runs: runs.map(({ events, traces, failedAttempts, ...s }) => ({ ...s, eventCount: events.length })),
});
for (const c of cases)
  write(path.join(out, `runs/${c.id}.json`), { runs: runs.filter((r) => r.caseId === c.id) });
const runFiles = new Set(["index.json", ...cases.map((c) => `${c.id}.json`)]);
for (const file of fs.readdirSync(path.join(out, "runs"))) {
  if (file.endsWith(".json") && !runFiles.has(file)) fs.unlinkSync(path.join(out, "runs", file));
}

const counts = Object.fromEntries(cases.map((c) => [c.id, runs.filter((r) => r.caseId === c.id).length]));
console.log(`cases ${cases.length}, runs ${runs.length}`, counts);
