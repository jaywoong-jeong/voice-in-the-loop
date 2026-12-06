import { useEffect, useRef, useState } from "react";
import { createRun, executeRun } from "../../../shared/hearing-engine.mjs";
import { fetchCases } from "../lab/hearings/api.js";
import { downloadRun, evidenceIndex, differences } from "../lab/hearings/model.js";
import Conclusions from "../lab/hearings/components/Conclusions.jsx";
import EvidenceDrawer from "../lab/hearings/components/EvidenceDrawer.jsx";
import { openRouterClient } from "./byok.js";
import "../lab/hearings/hearing-lab.css";

const facilitationOptions = {
  neutral: "중립적으로 조건과 이견을 확인",
  inclusion: "선택한 관점에 미치는 영향 확인",
  implementation: "실행 조건과 예상 부작용 확인",
};
const baseline = (item) => item.participants.filter((person) => person.baseline).map((person) => person.id);

function RehearsalForm({ source }) {
  const [extras, setExtras] = useState([]);
  const [selected, setSelected] = useState(() => baseline(source));
  const [assumption, setAssumption] = useState({ title: "", text: "" });
  const [facilitation, setFacilitation] = useState("neutral");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [rounds, setRounds] = useState(1);
  const [seed, setSeed] = useState(101);
  const [runs, setRuns] = useState([]);
  const [compare, setCompare] = useState(true);
  const [busy, setBusy] = useState(false);
  const [inspect, setInspect] = useState(null);
  const [error, setError] = useState("");
  const active = useRef(null);
  const item = { ...source, participants: [...source.participants, ...extras] };
  const original = baseline(source);
  const changed = selected.length !== original.length || selected.some((id) => !original.includes(id));
  const pair = compare && (changed || facilitation !== "neutral");
  const participants = item.participants.filter((person) => selected.includes(person.id));
  const calls = rounds * (participants.filter((person) => person.supported).length + 1) + 1;
  const originalCalls = rounds * (source.participants.filter((person) => person.baseline && person.supported).length + 1) + 1;
  useEffect(() => () => active.current?.abort(), []);

  function addPerspective() {
    const id = `assumption-${crypto.randomUUID()}`;
    const person = {
      id, name: assumption.title.trim(), role: "사용자 가정", kind: "hypothetical", supported: true, baseline: false,
      evidence: [{ id: `${id}-note`, locator: "사용자가 입력한 상황", text: assumption.text.trim() }],
    };
    setExtras((current) => [...current, person]);
    setSelected((current) => [...current, id]);
    setAssumption({ title: "", text: "" });
  }

  async function start(event) {
    event.preventDefault();
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setRuns([]);
    const update = (run) => {
      setRuns((current) => [...current.filter((entry) => entry.id !== run.id), { ...run, events: [...run.events] }]);
    };
    try {
      const provider = { provider: "openrouter", model: model.trim(), digest: model.trim(), fingerprintKind: "model-id" };
      const configs = pair
        ? [{ ids: original, mode: "neutral", label: "원 구성" }, { ids: selected, mode: facilitation, label: "변경 구성" }]
        : [{ ids: selected, mode: facilitation, label: changed || facilitation !== "neutral" ? "변경 구성" : "원 구성" }];
      const queue = configs.map(({ ids, mode, label }) => ({
        ...createRun(item, { participantIds: ids, rounds, seed, facilitation: facilitationOptions[mode] }, provider),
        label,
      }));
      const generate = openRouterClient(apiKey.trim());
      for (const run of queue) {
        const result = await executeRun(item, run, { generate, signal: controller.signal, onUpdate: update });
        if (result.status !== "completed") break;
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  const completed = runs.filter((run) => run.status === "completed");
  const decisionChanges = differences(completed[0], completed[1], item.issues);
  return <>
    <p className="demo-note">{item.agenda}</p>
    <form className="demo-form" onSubmit={start}>
      <fieldset disabled={busy}>
        <legend>1. 참여자 구성</legend>
        <div className="demo-options">{item.participants.map((person) =>
          <label key={person.id}>
            <input type="checkbox" checked={selected.includes(person.id)} onChange={(event) =>
              setSelected((current) => event.target.checked ? [...current, person.id] : current.filter((id) => id !== person.id))} />
            <span>{person.name} <small>{person.kind === "hypothetical" ? "가상 관점" : person.role}{!person.supported && " · 입장 자료 없음"}</small></span>
          </label>,
        )}</div>
        <details>
          <summary>가상 관점 직접 추가</summary>
          <p>가상의 역할과 관점을 입력하세요. 실행할 때 입력 내용이 OpenRouter에 전송됩니다.</p>
          <label>역할<input value={assumption.title} maxLength={60} onChange={(e) => setAssumption({ ...assumption, title: e.target.value })} /></label>
          <label>관점과 조건<textarea value={assumption.text} maxLength={450} onChange={(e) => setAssumption({ ...assumption, text: e.target.value })} /></label>
          <button type="button" disabled={!assumption.title.trim() || !assumption.text.trim() || selected.length >= 12} onClick={addPerspective}>관점 추가</button>
        </details>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>2. 진행 설정</legend>
        <div className="demo-fields">
          <label>진행자 질문 방향<select value={facilitation} onChange={(event) => setFacilitation(event.target.value)}>
            {Object.entries(facilitationOptions).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </select></label>
          <label>라운드<select value={rounds} onChange={(event) => setRounds(Number(event.target.value))}><option value={1}>1회</option><option value={2}>2회</option></select></label>
          <label>Seed<input type="number" value={seed} min={0} max={2147483000} required onChange={(event) => setSeed(event.target.value)} /></label>
        </div>
        <label className="demo-inline"><input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} /> 원 구성과 변경 구성을 같은 모델·seed로 실행</label>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>3. API 키로 실행</legend>
        <div className="demo-fields">
          <label>OpenRouter API 키<input type="password" autoComplete="off" spellCheck="false" value={apiKey} onChange={(event) => setApiKey(event.target.value)} required /></label>
          <label>모델 ID<input placeholder="제공자/모델" autoComplete="off" spellCheck="false" value={model} onChange={(event) => setModel(event.target.value)} required /></label>
        </div>
        <p>키는 브라우저 메모리에만 두며, 실행 시 OpenRouter에 직접 전송합니다. 기본 {calls + (pair ? originalCalls : 0)}회 호출하며 응답 형식 오류가 나면 재시도할 수 있습니다.</p>
        {selected.length > 12 && <p role="alert">참여자를 12명 이하로 줄여 주세요.</p>}
        <button className="demo-primary" disabled={busy || !apiKey.trim() || !model.trim() || selected.length > 12 || !participants.some((person) => person.supported)}>공청회 실행</button>
      </fieldset>
      {busy && <button type="button" onClick={() => active.current?.abort()}>실행 취소</button>}
    </form>
    {error && <p role="alert" className="demo-note">{error}</p>}
    <section className="demo-results" aria-label="실행 결과">
      {runs.map((run) => (
        <article key={run.id}>
          <h2>{run.label}</h2>
          <p role="status">{run.status === "running" ? `진행 중 · ${run.progress}%` : run.status === "completed" ? `완료 · seed ${run.seed}` : run.error}</p>
          <details open={run.status === "running" ? true : undefined}>
            <summary>진행 기록 ({run.events.length})</summary>
            <ol className="demo-log">{run.events.map((event) => (
              <li key={event.id}>
                <button type="button" className="demo-text" onClick={() => setInspect({ ...event, title: `${event.actorName} · ${event.phase}` })}>{event.actorName} · {event.phase}</button>
                <p>{event.text || "제시할 입장 자료가 없습니다."}</p>
              </li>
            ))}</ol>
          </details>
          {run.status === "completed" && <button type="button" onClick={() => downloadRun(run)}>실행 JSON 저장</button>}
        </article>
      ))}
    </section>
    {!!completed.length && <section className="hl demo-conclusions">
      <h2>{decisionChanges == null ? "쟁점별 검토의견" : `쟁점별 검토의견 · ${decisionChanges}개 판단 변경`}</h2>
      <Conclusions item={item} selected={completed} inspect={setInspect} />
    </section>}
    {inspect && <EvidenceDrawer item={item} evidence={evidenceIndex(item)} value={inspect} onClose={() => setInspect(null)} />}
  </>;
}

export default function Rehearsal() {
  const [cases, setCases] = useState(null);
  const [caseId, setCaseId] = useState(() => new URLSearchParams(location.search).get("case") || "us-ai-2023");
  const [error, setError] = useState("");
  useEffect(() => {
    fetchCases().then(({ cases }) => setCases(cases.filter((item) => item.category !== "citizen"))).catch((failure) => setError(failure.message));
  }, []);
  const item = cases?.find((entry) => entry.id === caseId) ?? cases?.[0];
  return <main className="demo-page">
    <header className="demo-heading">
      <h1>새 공청회</h1>
      <p>참여자와 진행 방식을 바꾸고, 어떤 쟁점과 검토의견이 달라지는지 확인합니다.</p>
    </header>
    {error ? <p role="alert">{error}</p> : !item ? <p role="status">사례를 불러오고 있습니다.</p> : <>
      <label className="demo-case-select">공청회 사례<select value={item.id} onChange={(event) => setCaseId(event.target.value)}>
        {cases.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
      </select></label>
      <RehearsalForm key={item.id} source={item} />
    </>}
  </main>;
}
