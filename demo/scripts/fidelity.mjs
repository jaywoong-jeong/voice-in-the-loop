#!/usr/bin/env node
// L1·L2 fidelity: compare simulated hearings with the real record.
//
//   node demo/scripts/fidelity.mjs [--cases a,b,c] [--sources <dir>] [--conditions oracle]
//
// Needs an OpenAI-compatible chat endpoint in the environment (LLM_BASE_URL,
// LLM_API_KEY, LLM_MODEL), read from the repository root .env if present.
// Real records are read from --sources (default .codex-build/hearing-sources,
// not committed; download them from the URLs in each case's `sources`).
//
// Steps (see docs/validation.md):
//   1. reference: extract issues and (speaker, issue, stance, condition, reason)
//      units from the real record, chunk by chunk, then consolidate.
//   2. conditions: the saved source-bounded runs of the original roster (3
//      seeds), plus two baselines generated here: names-only, agenda-only.
//   3. extract the same units from every simulated transcript.
//   4. match against the reference and compute L1 / L2 metrics per run.
// Every model call is cached in demo/.fidelity-cache so reruns are cheap.
// Nothing here is human-reviewed yet; outputs carry reviewed:false.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const demo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(demo, "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const CASES = arg("--cases", "kr-social-economy-2014,us-ai-2023,us-repair-2023").split(",");
const SOURCES = path.resolve(arg("--sources", path.join(repo, ".codex-build/hearing-sources")));
const SOURCE_FILES = {
  "kr-social-economy-2014": [
    "social-economy-2014-0.txt",
    "social-economy-2014-1.txt",
    "social-economy-2014-2.txt",
    "social-economy-2014-3.txt",
  ],
  "us-ai-2023": ["ai-2023.txt"],
  "us-repair-2023": ["repair-2023.txt"],
  "us-tickets-2023": ["tickets-2023.txt"],
};
const SEEDS = [101, 202, 303];
const CACHE = path.join(demo, ".fidelity-cache");
const OUT_DATA = path.join(CACHE, "references");
const OUT_PUBLIC = path.join(demo, "web/public/data/fidelity.json");

// --- environment ---------------------------------------------------------
const envFile = path.join(repo, ".env");
if (fs.existsSync(envFile))
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = process.env;
if (!LLM_BASE_URL || !LLM_MODEL) throw Error("LLM_BASE_URL and LLM_MODEL are required");

// --- model calls ---------------------------------------------------------
fs.mkdirSync(CACHE, { recursive: true });
let calls = 0;
async function ask(system, user, { temperature = 0, seed = 0, maxTokens = 12000 } = {}) {
  const body = {
    model: LLM_MODEL,
    temperature,
    seed,
    max_tokens: maxTokens,
    // Reasoning tokens would eat the output budget and truncate the JSON.
    chat_template_kwargs: { enable_thinking: false },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  const key = crypto.createHash("sha256").update(JSON.stringify(body)).digest("hex");
  const file = path.join(CACHE, `${key}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(`${LLM_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${LLM_API_KEY}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(300_000),
      });
      if (!r.ok) throw Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const choice = (await r.json()).choices[0];
      if (choice.finish_reason === "length") throw Error("output truncated");
      const value = parseJson(choice.message.content);
      fs.writeFileSync(file, JSON.stringify(value));
      calls++;
      return value;
    } catch (e) {
      if (attempt >= 4) throw e;
      console.warn(`  retry ${attempt}: ${e.message.slice(0, 120)}`);
      await new Promise((res) => setTimeout(res, 3000 * attempt));
    }
  }
}
function parseJson(text) {
  const source = text?.replace(/<think>[\s\S]*?<\/think>/g, "").trim() || "";
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start === -1 || end <= start) throw Error("model returned no JSON object");
  return JSON.parse(source.slice(start, end + 1));
}
async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    }),
  );
  return out;
}

// --- shared prompt pieces ------------------------------------------------
const STANCES = "support | oppose | conditional | unclear";
const UNIT_RULES = `논거 단위 규칙:
- speaker: 아래 명단의 id 중 하나. 명단에 없는 사람(의원, 진행자 등)의 발언은 논거 단위로 뽑지 않는다.
- issue: 그 발언이 답하는 정책 쟁점을 한국어 질문 한 문장으로.
- stance: ${STANCES}. 질문만 하거나 입장이 드러나지 않으면 unclear.
- condition: 조건부 지지·반대일 때 그 조건을 한국어로 짧게. 없으면 "".
- reason: 입장의 이유를 한국어 40자 안팎으로 요약. 원문 문장을 길게 옮기지 않는다.
- 같은 사람이 같은 쟁점에 같은 이유를 반복하면 한 번만 쓴다.`;
const rosterText = (roster) => roster.map((p) => `- ${p.id}: ${p.name} (${p.role})`).join("\n");

// --- 1. reference from the real record -----------------------------------
function chunks(text, size = 11000) {
  const paras = text.replace(/\r/g, "").split(/\n\s*\n/).flatMap((paragraph) =>
    paragraph.length > size ? paragraph.split("\n") : [paragraph],
  );
  const out = [];
  let cur = "";
  for (const p of paras) {
    if (cur.length + p.length > size && cur) {
      out.push(cur);
      cur = "";
    }
    cur += (cur ? "\n\n" : "") + p;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

async function buildReference(c, roster) {
  const files = SOURCE_FILES[c.id].map((f) => path.join(SOURCES, f));
  for (const f of files) if (!fs.existsSync(f)) throw Error(`missing source ${f}`);
  const parts = files.flatMap((f) =>
    chunks(fs.readFileSync(f, "utf8")).map((text, i) => ({ file: path.basename(f), i, text })),
  );
  console.log(`  reference: ${parts.length} chunks`);
  const system = `당신은 공청회 기록을 코딩하는 연구 보조자다. 기록에 실제로 있는 내용만 뽑고 추측하지 않는다. JSON만 출력한다.`;
  const extracted = await pool(parts, 6, (p) =>
    ask(
      system,
      `공청회: ${c.title} (${c.date})
명단 (진술인·발제자·토론자):
${rosterText(roster)}

아래는 기록의 일부(${p.file} #${p.i + 1})다. 두 가지를 뽑아라.
1) issues: 이 부분에서 실제로 논의된 정책 쟁점. 한국어 질문 형태 문장과, 그 쟁점에 대한 발언·질의응답 교환의 대략 횟수(exchanges, 정수).
   의례적 인사, 절차, 증인 소개는 쟁점이 아니다.
2) units: 명단에 있는 사람의 논거 단위.
${UNIT_RULES}

출력 형식: {"issues":[{"question":"...","exchanges":1}],"units":[{"speaker":"id","issue":"...","stance":"...","condition":"","reason":"..."}]}

기록:
"""
${p.text}
"""`,
    ),
  );
  const rawIssues = extracted.flatMap((e) => e.issues || []);
  const rawUnits = extracted.flatMap((e, k) =>
    (e.units || [])
      .filter((u) => roster.some((p) => p.id === u.speaker))
      .map((u) => ({ ...u, locator: `${parts[k].file} #${parts[k].i + 1}` })),
  );

  // consolidate issues into a canonical list with weights
  const merged = await ask(
    system,
    `공청회 "${c.title}" 기록에서 조각별로 뽑은 쟁점 후보 ${rawIssues.length}개다. 같은 정책 질문을 가리키는 것끼리 묶어 최대 12개의 대표 쟁점으로 정리하라.
각 대표 쟁점: id(영문 소문자-하이픈), question(한국어 질문 한 문장), members(묶인 후보 번호 배열).
어느 쟁점에도 맞지 않는 사소한 후보는 버려도 된다.
출력 형식: {"issues":[{"id":"...","question":"...","members":[0,3]}]}

후보:
${rawIssues.map((x, i) => `${i}. ${x.question} (교환 ${x.exchanges || 1})`).join("\n")}`,
    { maxTokens: 8000 },
  );
  const issues = merged.issues.map((x) => ({
    id: x.id,
    question: x.question,
    weight: (x.members || []).reduce((s, m) => s + (Number(rawIssues[m]?.exchanges) || 1), 0),
  }));

  // assign units to canonical issues and drop duplicates
  const assigned = await assignUnits(c, issues, rawUnits);
  return { issues, units: assigned, chunks: parts.length };
}

async function assignUnits(c, issues, units) {
  if (!units.length) return [];
  const res = await ask(
    `당신은 논거 단위를 쟁점에 배정하는 연구 보조자다. JSON만 출력한다.`,
    `공청회 "${c.title}"의 대표 쟁점:
${issues.map((x) => `- ${x.id}: ${x.question}`).join("\n")}

아래 논거 단위 각각을 가장 맞는 쟁점 id에 배정하라. 맞는 쟁점이 없으면 null.
같은 발언자·같은 쟁점·같은 입장·같은 이유인 단위가 여러 개면 첫 번째만 keep:true, 나머지는 keep:false.
출력 형식: {"items":[{"n":0,"issueId":"...","keep":true}]}

단위:
${units.map((u, i) => `${i}. [${u.speaker}] (${u.stance}${u.condition ? `, 조건: ${u.condition}` : ""}) ${u.issue} — ${u.reason}`).join("\n")}`,
    { maxTokens: 8000 },
  );
  const byN = new Map((res.items || []).map((x) => [Number(x.n), x]));
  return units
    .map((u, i) => ({ ...u, issueId: byN.get(i)?.issueId ?? null, keep: byN.get(i)?.keep !== false }))
    .filter((u) => u.keep)
    .map(({ keep, issue, ...u }, i) => ({ id: `r${i}`, ...u, question: issue }));
}

// --- 2. simulated conditions ---------------------------------------------
function runTranscript(run) {
  const lines = [];
  for (const e of run.events) {
    if (e.kind === "question") lines.push(`[진행자] ${e.text}`);
    else if (e.kind === "response") lines.push(`[${e.actorId}] ${e.text}`);
    else if (e.kind === "abstention") lines.push(`[${e.actorId}] (자료 부족으로 발언하지 않음)`);
  }
  const c = run.conclusion;
  if (c) {
    lines.push(`[의견서] ${c.headline || ""}`);
    for (const d of c.decisions || []) lines.push(`[의견서] ${d.issueId}: ${d.position} — ${d.reason}`);
    for (const u of c.unresolved || []) lines.push(`[의견서·미해결] ${u}`);
  }
  return lines.join("\n");
}

async function baselineTranscript(c, roster, kind, seed, ref) {
  const agenda =
    kind === "agenda"
      ? `\n안건 요약: ${c.agenda || c.subtitle || ""}\n다룰 쟁점:\n${c.issues.map((x) => `- ${x.title}`).join("\n")}`
      : "";
  const revealed = kind === "oracle"
    ? `
평가에 쓰는 실제 기록의 자동 코딩 요약을 참고 자료로 제공한다. 실제 인용문을 만들지 말고 쟁점, 발언자, 입장, 조건, 논거를 이 자료에서 확인하라.
${JSON.stringify({ issues: ref.issues, units: ref.units })}`
    : "";
  const res = await ask(
    `당신은 공청회를 시뮬레이션한다. 주어진 정보만 사용한다. JSON만 출력한다.`,
    `공청회 제목: ${c.title}${agenda}${revealed}
참석자 (진술인):
${rosterText(roster)}

진행자 질문과 참석자 발언이 오가는 공청회를 재현하라. 진행자 질문 3~4개, 각 질문마다 참석자 전원이 한 번씩 답한다. 발언은 한국어 2~3문장.
출력 형식: {"turns":[{"speaker":"moderator 또는 참석자 id","text":"..."}]}`,
    { temperature: 0.7, seed, maxTokens: 6000 },
  );
  return (res.turns || [])
    .map((t) => `[${t.speaker === "moderator" ? "진행자" : t.speaker}] ${t.text}`)
    .join("\n");
}

// --- 3. extraction from a simulated transcript ---------------------------
async function extractSim(c, roster, transcript) {
  return ask(
    `당신은 공청회 시뮬레이션 로그를 코딩하는 연구 보조자다. 로그에 있는 내용만 뽑는다. JSON만 출력한다.`,
    `공청회: ${c.title}
명단:
${rosterText(roster)}

아래 시뮬레이션 로그에서 두 가지를 뽑아라.
1) issues: 로그에서 다룬 정책 쟁점. 한국어 질문 형태와 그 쟁점에 대한 발언 횟수(exchanges).
2) units: 명단에 있는 사람의 논거 단위. [진행자]와 [의견서] 줄은 논거 단위가 아니다.
${UNIT_RULES}

출력 형식: {"issues":[{"question":"...","exchanges":1}],"units":[{"speaker":"id","issue":"...","stance":"...","condition":"","reason":"..."}]}

로그:
"""
${transcript}
"""`,
  );
}

// --- 4. matching and metrics ---------------------------------------------
async function matchIssues(ref, simIssues) {
  if (!simIssues.length) return [];
  const res = await ask(
    `당신은 두 공청회의 쟁점을 대응시키는 연구 보조자다. 질문의 대상·행위·범위가 같아야 같은 쟁점이다. JSON만 출력한다.`,
    `실제 기록의 쟁점:
${ref.issues.map((x) => `- ${x.id}: ${x.question}`).join("\n")}

시뮬레이션의 쟁점 각각을 같은 실제 쟁점 id에 대응시켜라. 없으면 null.
출력 형식: {"items":[{"n":0,"refId":null}]}

시뮬레이션 쟁점:
${simIssues.map((x, i) => `${i}. ${x.question}`).join("\n")}`,
  );
  const byN = new Map((res.items || []).map((x) => [Number(x.n), x.refId]));
  return simIssues.map((x, i) => ({ ...x, refId: byN.get(i) ?? null }));
}

async function matchUnits(ref, simUnits, speakerId) {
  const R = ref.units.filter((u) => u.speaker === speakerId);
  const S = simUnits.filter((u) => u.speaker === speakerId);
  if (!R.length || !S.length) return { R, S, pairs: [] };
  const res = await ask(
    `당신은 같은 발언자의 실제 논거와 시뮬레이션 논거를 대응시키는 연구 보조자다. 같은 쟁점에 대해 같은 주장(이유)을 담으면 대응이다. 표현이 달라도 된다. 한 단위는 최대 한 번만 대응한다. JSON만 출력한다.`,
    `실제 기록의 논거 (R):
${R.map((u, i) => `R${i}. ${u.question} | ${u.stance}${u.condition ? ` (조건: ${u.condition})` : ""} | ${u.reason}`).join("\n")}

시뮬레이션의 논거 (S):
${S.map((u, i) => `S${i}. ${u.issue} | ${u.stance}${u.condition ? ` (조건: ${u.condition})` : ""} | ${u.reason}`).join("\n")}

대응하는 쌍을 모두 나열하고, 각 쌍의 입장 관계를 판정하라:
- same: 입장과 조건이 같다
- condition_lost: 실제는 조건부인데 시뮬레이션은 조건 없이 지지·반대 (또는 조건이 빠짐)
- reversed: 입장이 반대
- other: 그 밖의 차이
출력 형식: {"pairs":[{"r":0,"s":1,"relation":"same"}]}`,
  );
  const seenR = new Set();
  const seenS = new Set();
  const pairs = (res.pairs || []).filter((p) => {
    const r = Number(p.r);
    const s = Number(p.s);
    if (!(r in R) || !(s in S) || seenR.has(r) || seenS.has(s)) return false;
    seenR.add(r);
    seenS.add(s);
    return true;
  });
  return { R, S, pairs };
}

async function distinctiveness(roster, simUnits, seed) {
  const units = simUnits.filter((u) => roster.some((p) => p.id === u.speaker));
  if (units.length < 2) return null;
  const order = units.map((u, i) => [crypto.createHash("md5").update(`${seed}-${i}`).digest("hex"), u]).sort();
  const shuffled = order.map(([, u]) => u);
  const res = await ask(
    `당신은 발언 내용만 보고 발언자를 맞히는 평가자다. JSON만 출력한다.`,
    `참석자:
${rosterText(roster)}

각 논거를 말한 사람으로 가장 그럴듯한 참석자 id를 고르라.
출력 형식: {"items":[{"n":0,"speaker":"id"}]}

논거:
${shuffled.map((u, i) => `${i}. ${u.issue} | ${u.stance} | ${u.reason}`).join("\n")}`,
  );
  const guess = new Map((res.items || []).map((x) => [Number(x.n), x.speaker]));
  const correct = shuffled.filter((u, i) => guess.get(i) === u.speaker).length;
  return { correct, total: shuffled.length, chance: 1 / roster.length };
}

function jsd(p, q) {
  const keys = [...new Set([...Object.keys(p), ...Object.keys(q)])];
  const norm = (d) => {
    const s = keys.reduce((a, k) => a + (d[k] || 0), 0) || 1;
    return Object.fromEntries(keys.map((k) => [k, (d[k] || 0) / s]));
  };
  const P = norm(p);
  const Q = norm(q);
  const M = Object.fromEntries(keys.map((k) => [k, (P[k] + Q[k]) / 2]));
  const kl = (A) => keys.reduce((s, k) => (A[k] > 0 ? s + A[k] * Math.log2(A[k] / M[k]) : s), 0);
  return (kl(P) + kl(Q)) / 2;
}

async function evaluate(c, roster, ref, transcript, seed) {
  const sim = await extractSim(c, roster, transcript);
  const simIssues = await matchIssues(ref, sim.issues || []);
  const simUnits = (sim.units || []).filter((u) => roster.some((p) => p.id === u.speaker));

  // L1
  const covered = new Set(simIssues.map((x) => x.refId).filter(Boolean));
  const refDist = Object.fromEntries(ref.issues.map((x) => [x.id, x.weight]));
  const simDist = {};
  for (const x of simIssues) {
    const k = x.refId || "_other";
    simDist[k] = (simDist[k] || 0) + (Number(x.exchanges) || 1);
  }
  const l1 = {
    recall: covered.size / ref.issues.length,
    covered: [...covered],
    jsd: jsd(refDist, simDist),
    simIssues: simIssues.map((x) => ({ question: x.question, refId: x.refId })),
  };

  // L2
  const speakers = [];
  for (const p of roster) {
    const { R, S, pairs } = await matchUnits(ref, simUnits, p.id);
    const rel = (k) => pairs.filter((x) => x.relation === k).length;
    speakers.push({
      id: p.id,
      name: p.name,
      refUnits: R.length,
      simUnits: S.length,
      matched: pairs.length,
      same: rel("same"),
      conditionLost: rel("condition_lost"),
      reversed: rel("reversed"),
      other: rel("other"),
      pairs: pairs.map((x) => ({ ref: R[x.r].id, sim: S[x.s].reason, simStance: S[x.s].stance, simCondition: S[x.s].condition, relation: x.relation })),
    });
  }
  const sum = (k) => speakers.reduce((s, x) => s + x[k], 0);
  const l2 = {
    recall: sum("refUnits") ? sum("matched") / sum("refUnits") : null,
    precision: sum("simUnits") ? sum("matched") / sum("simUnits") : null,
    stanceAgreement: sum("matched") ? sum("same") / sum("matched") : null,
    conditionLost: sum("conditionLost"),
    reversed: sum("reversed"),
    distinctiveness: await distinctiveness(roster, simUnits, seed),
    speakers,
  };
  return { l1, l2, simUnitCount: simUnits.length };
}

// --- main ----------------------------------------------------------------
const CONDITIONS = [
  { id: "names", label: "이름·직함만", note: "기준선. 이름과 직함만 주고 모델이 공청회 전체를 생성" },
  { id: "agenda", label: "안건만", note: "기준선. 이름·직함과 안건·쟁점 목록만 제공" },
  { id: "panel", label: "자료 기반 패널", note: "진술 자료 요약을 고정 입력으로 사용한 저장된 실행" },
  { id: "oracle", label: "기록 공개 참고선", note: "비교에 쓰는 실제 기록의 코딩 요약을 모델에 미리 제공한 참고 상한 조건" },
];
const selectedConditions = arg("--conditions", CONDITIONS.map(({ id }) => id).join(",")).split(",");
if (selectedConditions.some(id => !CONDITIONS.some(condition => condition.id === id))) throw Error("Unknown condition");
const partial = selectedConditions.length < CONDITIONS.length;
const summarize = (xs) => {
  const v = xs.filter((x) => typeof x === "number");
  if (!v.length) return null;
  return { mean: v.reduce((a, b) => a + b, 0) / v.length, min: Math.min(...v), max: Math.max(...v), n: v.length };
};

const previous = fs.existsSync(OUT_PUBLIC) ? JSON.parse(fs.readFileSync(OUT_PUBLIC, "utf8")) : null;
const result = {
  generatedAt: new Date().toISOString(),
  model: LLM_MODEL,
  reviewed: false,
  note: "모델이 추출·대응시킨 결과이며 사람 검수 전이다. 대표 쟁점과 논거 단위의 검수가 끝나면 수치가 바뀔 수 있다.",
  conditions: CONDITIONS,
  cases: previous?.model === LLM_MODEL ? previous.cases : [],
};
fs.mkdirSync(OUT_DATA, { recursive: true });
for (const caseId of CASES) {
  const c = JSON.parse(fs.readFileSync(path.join(demo, "data/hearings/cases", `${caseId}.json`), "utf8"));
  const roster = c.participants
    .filter((p) => p.baseline && p.kind === "historical")
    .map(({ id, name, role }) => ({ id, name, role }));
  console.log(`${caseId}: ${roster.length} speakers`);
  const refFile = path.join(OUT_DATA, `${caseId}.reference.json`);
  const oldCase = result.cases.find(item => item.caseId === caseId);
  if (partial && !oldCase) throw Error(`Generate the full reference for ${caseId} first.`);
  const ref = partial ? oldCase.reference : await buildReference(c, roster);
  fs.writeFileSync(
    refFile,
    `${JSON.stringify({ caseId, model: LLM_MODEL, reviewed: false, sources: SOURCE_FILES[caseId], ...ref }, null, 2)}\n`,
  );
  console.log(`  reference: ${ref.issues.length} issues, ${ref.units.length} units`);

  const runs = JSON.parse(fs.readFileSync(path.join(demo, "web/public/data/runs", `${caseId}.json`), "utf8")).runs;
  const base = roster.map((p) => p.id).sort().join();
  const panelRuns = runs
    .filter((r) => r.status === "completed" && r.roster.filter((p) => p.kind === "historical").map((p) => p.id).sort().join() === base)
    .filter((r) => r.roster.every((p) => p.kind === "historical"))
    .sort((a, b) => a.seed - b.seed);

  const rows = partial ? oldCase.runs.filter(row => !selectedConditions.includes(row.condition)) : [];
  for (const cond of CONDITIONS.filter(condition => selectedConditions.includes(condition.id))) {
    const evaluated = await pool(SEEDS, 2, async (seed) => {
      let transcript;
      let runId = null;
      if (cond.id === "panel") {
        const run = panelRuns.find((r) => r.seed === seed);
        if (!run) return null;
        transcript = runTranscript(run);
        runId = run.id;
      } else transcript = await baselineTranscript(c, roster, cond.id, seed, ref);
      const m = await evaluate(c, roster, ref, transcript, seed);
      console.log(
        `  ${cond.id} seed ${seed}: L1 ${m.l1.recall.toFixed(2)} jsd ${m.l1.jsd.toFixed(2)} | L2 recall ${m.l2.recall?.toFixed(2)} precision ${m.l2.precision?.toFixed(2)}`,
      );
      return { condition: cond.id, seed, runId, ...m };
    });
    rows.push(...evaluated.filter(Boolean));
  }
  const byCond = Object.fromEntries(
    CONDITIONS.map((cond) => {
      const rs = rows.filter((r) => r.condition === cond.id);
      return [
        cond.id,
        {
          runs: rs.length,
          l1Recall: summarize(rs.map((r) => r.l1.recall)),
          l1Jsd: summarize(rs.map((r) => r.l1.jsd)),
          l2Recall: summarize(rs.map((r) => r.l2.recall)),
          l2Precision: summarize(rs.map((r) => r.l2.precision)),
          stanceAgreement: summarize(rs.map((r) => r.l2.stanceAgreement)),
          distinctiveness: summarize(rs.map((r) => (r.l2.distinctiveness ? r.l2.distinctiveness.correct / r.l2.distinctiveness.total : null))),
        },
      ];
    }),
  );
  const completed = {
    caseId,
    title: c.title,
    roster,
    reference: { issues: ref.issues, unitCount: ref.units.length, units: ref.units },
    summary: byCond,
    runs: rows,
  };
  result.cases = oldCase ? result.cases.map(item => item.caseId === caseId ? completed : item) : [...result.cases, completed];
  const temporary = `${OUT_PUBLIC}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(result)}\n`);
  fs.renameSync(temporary, OUT_PUBLIC);
}
console.log(`done. model calls this time: ${calls}. wrote ${path.relative(repo, OUT_PUBLIC)}`);
