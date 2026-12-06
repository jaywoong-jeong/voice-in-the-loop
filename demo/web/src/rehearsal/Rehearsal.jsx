import { useEffect, useMemo, useRef, useState } from "react";
import { createRun, executeRun } from "../../../shared/hearing-engine.mjs";
import { fetchCases, fetchRuns } from "../lab/hearings/api.js";
import { comparable, downloadRun, evidenceIndex, differences } from "../lab/hearings/model.js";
import { independentRuns, processSummary } from "../lab/hearings/process.js";
import Conclusions from "../lab/hearings/components/Conclusions.jsx";
import EvidenceDrawer from "../lab/hearings/components/EvidenceDrawer.jsx";
import RepeatSummary from "../lab/hearings/components/RepeatSummary.jsx";
import DiscussionRoundtable from "../shared/ui/DiscussionRoundtable.jsx";
import { openRouterClient } from "./byok.js";
import { personaSource, syntheticPerspectives } from "./perspectives.js";
import "../lab/hearings/hearing-lab.css";

const directions = {
  neutral: "중립적으로 조건과 이견을 확인",
  inclusion: "선택한 관점에 미치는 영향 확인",
  implementation: "실행 조건과 예상 부작용 확인",
};
const moderators = {
  neutral: "중립 진행자",
  evidence: "근거 확인 진행자",
};
const moderator = { id: "moderator", name: "진행자", kind: "moderator" };
const baseline = (item) => item.participants.filter((person) => person.baseline).map((person) => person.id);
const rosterKey = (ids) => [...ids].sort().join("|");
const runRoster = (run) => rosterKey(run.roster.map((person) => person.id));
const repeatKey = (run) => `${runRoster(run)}::${run.facilitation ?? ""}`;
const isOriginal = (run) => !run.intervention.added.length && !run.intervention.removed.length;
const stageFromUrl = () => location.pathname.split("/")[3] || "config";
const caseUrl = (id, stage = "config") => `/rehearsal/${encodeURIComponent(id)}${stage === "config" ? "" : `/${stage}`}`;

function savedPair(saved, requested) {
  const changed = requested ?? saved.find((run) => !isOriginal(run) && saved.some((other) =>
    isOriginal(other) && other.seed === run.seed && comparable(run, other)));
  if (!changed) return [];
  if (isOriginal(changed)) return [changed];
  const original = saved.find((run) => isOriginal(run) && run.seed === changed.seed && comparable(changed, run));
  return original ? [original, changed] : [];
}

function Playback({ item, runs, mode, liveBusy, watching, setWatching, inspect, cancel, onCompare }) {
  const [activeId, setActiveId] = useState(runs[0]?.id);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const run = runs.find((entry) => entry.id === activeId) ?? runs.at(-1);
  const events = run?.events ?? [];
  const cursor = Math.max(0, (liveBusy ? events.length - 1 : Math.min(index, events.length - 1)));
  const event = events[cursor];
  useEffect(() => {
    if (!playing || liveBusy || cursor >= events.length - 1) return;
    const timer = setTimeout(() => setIndex(cursor + 1), 1800);
    return () => clearTimeout(timer);
  }, [playing, liveBusy, cursor, events.length]);
  const people = [moderator, ...(run?.roster ?? [])];
  const atEnd = cursor >= events.length - 1;
  const showPlaying = playing && !atEnd;
  function seek(value) { setIndex(value); setPlaying(false); }
  return <section className="demo-stage" aria-label="공청회 진행">
    <h2>공청회 진행</h2>
    <p role="status">{run?.status === "failed" || run?.status === "cancelled" ? run.error :
      liveBusy ? `${run?.label ?? "준비 중"} · ${run?.progress ?? 0}%` :
      mode === "live" ? "라이브 실행 완료" : "저장된 실행을 재생합니다."}</p>
    {runs.length > 1 && !liveBusy && <label className="demo-case-select">재생할 구성<select value={run?.id} onChange={(entry) => {
      setActiveId(entry.target.value); seek(0);
    }}>{runs.map((entry) => <option key={entry.id} value={entry.id}>{entry.label} · seed {entry.seed}</option>)}</select></label>}
    {run && <>
      <DiscussionRoundtable people={people} activeSpeaker={event?.kind === "conclusion" ? null : event?.actorId}
        highlightedIds={watching ? new Set([watching]) : undefined} targetId={event?.respondsTo}
        playing={liveBusy || showPlaying} title={item.theme} label={event?.phase || "공청회"} subtitle={event?.actorName}
        onSelect={(person) => {
          if (liveBusy) return;
          const next = events.findIndex((entry, position) => position >= cursor && entry.actorId === person.id);
          const first = events.findIndex((entry) => entry.actorId === person.id);
          if (first >= 0) seek(next < 0 ? first : next);
          setWatching(person.id);
        }} />
      <div className="demo-playback">
        {!liveBusy && <>
          <button type="button" onClick={() => seek(Math.max(0, cursor - 1))} disabled={cursor === 0}>이전 발언</button>
          <button type="button" disabled={events.length < 2} onClick={() => {
            if (atEnd) setIndex(0);
            setPlaying(!showPlaying);
          }}>{showPlaying ? "일시정지" : "재생"}</button>
          <button type="button" onClick={() => seek(cursor + 1)} disabled={atEnd}>다음 발언</button>
          <input aria-label="발언 단계" type="range" min="0" max={Math.max(0, events.length - 1)} value={cursor} onChange={(entry) => seek(Number(entry.target.value))} />
        </>}
        <span aria-live="polite">{events.length ? cursor + 1 : 0}/{events.length}</span>
      </div>
      {event && <article className="demo-note">
        <h3>{event.actorName} · {event.phase}</h3>
        <p className="whitespace-pre-line">{event.text || "제시할 입장 자료가 없습니다."}</p>
        {!!event.evidenceIds.length && <button type="button" className="demo-text" onClick={() => inspect({ ...event, title: `${event.actorName} · ${event.phase}` })}>발언 근거 열기</button>}
      </article>}
      <details>
        <summary>진행 기록 ({events.length})</summary>
        <ol className="demo-log">{events.map((entry, i) => <li key={entry.id}>
          <button type="button" className="demo-text" onClick={() => seek(i)} disabled={liveBusy}>{entry.actorName} · {entry.phase}</button><p>{entry.text}</p>
        </li>)}</ol>
      </details>
    </>}
    <div className="demo-links">
      {liveBusy ? <button type="button" onClick={cancel}>실행 취소</button> :
        runs.some((entry) => entry.status === "completed") && <button type="button" className="demo-primary" onClick={onCompare}>비교 결과 보기</button>}
    </div>
  </section>;
}

function Comparison({ item, runs, saved, live, previous, inspect, onReconfigure }) {
  const completed = runs.filter((run) => run.status === "completed");
  const [first, second] = completed;
  const changed = differences(first, second, item.issues);
  const pool = live ? [...previous, ...completed] : saved;
  const compatible = completed.length ? pool.filter((run) => comparable(first, run) && completed.some((item) =>
    repeatKey(run) === repeatKey(item))) : [];
  const repeat = [...new Set(compatible.map(repeatKey))].flatMap((key) => independentRuns(compatible.filter((run) => repeatKey(run) === key)));
  return <section className="demo-stage">
    <h2>{changed == null ? "쟁점별 검토의견" : `원 구성과 비교 · ${changed}개 판단 변경`}</h2>
    {completed.length < 2 && <p className="demo-note">완료한 실행이 한 개입니다. 참여자나 질문 방향을 바꿔 원 구성과 함께 실행하면 두 결과를 비교할 수 있습니다.</p>}
    {completed.length > 0 && <>
      <div className="hl demo-conclusions"><Conclusions item={item} selected={completed} inspect={inspect} /></div>
      <div className="demo-evidence-pair">{completed.map((run) => {
        const { questions, responses, peerLinks } = processSummary(run);
        const names = new Map(run.roster.map((person) => [person.id, person.name]));
        return <div key={run.id}>
          <h3>{run.label} · 질의 연결</h3>
          <p>진행 질문 {questions.length}개 · 참여자 응답 {responses.length}개 · 참여자 간 연결 {peerLinks}개</p>
          <ul className="demo-validation-list">{responses.map((event) => <li key={event.id}>
            {event.actorName} → {names.get(event.respondsTo) ?? "진행자"}{event.generatedQuestion && ` · ${event.generatedQuestion}`}
          </li>)}</ul>
          <button type="button" className="demo-text" onClick={() => downloadRun(run)}>실행 JSON 저장</button>
        </div>;
      })}</div>
      {repeat.length > 0 && <RepeatSummary runs={repeat} anchor={first} issues={item.issues} />}
    </>}
    <button type="button" className="demo-primary" onClick={onReconfigure}>관점을 넣거나 빼고 다시 구성</button>
  </section>;
}

function RehearsalForm({ source, saved }) {
  const [requested] = useState(() => saved.find((run) => run.id === new URLSearchParams(location.search).get("saved")));
  const [stage, setStage] = useState(stageFromUrl);
  const [runs, setRuns] = useState(() => stageFromUrl() === "config" ? [] : savedPair(saved, requested).map((run, i) => ({ ...run, label: i ? "변경 구성" : "원 구성" })));
  const [mode, setMode] = useState("saved");
  const [extras, setExtras] = useState([]);
  const [selected, setSelected] = useState(() => requested?.roster.map((person) => person.id) ?? baseline(source));
  const [assumption, setAssumption] = useState({ title: "", text: "" });
  const [direction, setDirection] = useState("neutral");
  const [host, setHost] = useState("neutral");
  const [watching, setWatching] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [rounds, setRounds] = useState(requested?.rounds ?? 1);
  const [seed, setSeed] = useState(requested?.seed ?? 101);
  const [liveHistory, setLiveHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [inspect, setInspect] = useState(null);
  const [error, setError] = useState("");
  const active = useRef(null);
  const item = useMemo(() => ({ ...source, participants: [...source.participants, ...syntheticPerspectives, ...extras],
    sources: [...source.sources, { id: "nemotron-background", url: personaSource, title: "Nemotron-Personas-Korea" }],
  }), [source, extras]);
  const original = baseline(source);
  const changed = rosterKey(selected) !== rosterKey(original) || direction !== "neutral" || host !== "neutral";
  const participants = item.participants.filter((person) => selected.includes(person.id));
  const calls = rounds * (participants.filter((person) => person.supported).length + 1) + 1;
  const originalCalls = rounds * (source.participants.filter((person) => person.baseline && person.supported).length + 1) + 1;
  const valid = selected.length <= 12 && participants.some((person) => person.supported);
  const findSaved = () => direction === "neutral" && host === "neutral" && saved.find((run) =>
    run.seed === Number(seed) && run.rounds === rounds && runRoster(run) === rosterKey(selected) && savedPair(saved, run).length);
  const example = savedPair(saved).at(-1);
  useEffect(() => {
    const back = () => {
      const next = stageFromUrl();
      const savedId = new URLSearchParams(location.search).get("saved");
      const restored = next !== "config" && saved.find((run) => run.id === savedId);
      if (restored && !active.current) {
        setMode("saved");
        setRuns(savedPair(saved, restored).map((run, index) => ({ ...run, label: index ? "변경 구성" : "원 구성" })));
      }
      setStage(next);
    };
    window.addEventListener("popstate", back);
    return () => { active.current?.abort(); window.removeEventListener("popstate", back); };
  }, [saved]);

  function go(next, savedId) {
    const path = caseUrl(source.id, next);
    const lastSaved = savedId === false ? null : savedId ?? (mode === "saved" && next !== "config" ? runs.at(-1)?.id : null);
    const search = lastSaved ? `?saved=${encodeURIComponent(lastSaved)}` : "";
    if (location.pathname + location.search !== path + search) history.pushState(null, "", path + search);
    setStage(next);
    window.scrollTo(0, 0);
  }
  function toggle(id, checked) {
    setSelected((current) => checked ? [...current, id] : current.filter((value) => value !== id));
    if (!checked && watching === id) setWatching("");
  }
  function addPerspective() {
    const id = `assumption-${crypto.randomUUID()}`;
    const entry = {
      id, name: assumption.title.trim(), role: "사용자 가정", kind: "hypothetical", supported: true, baseline: false,
      evidence: [{ id: `${id}-note`, locator: "사용자가 입력한 상황", text: assumption.text.trim() }],
    };
    setExtras((current) => [...current, entry]);
    toggle(id, true);
    setAssumption({ title: "", text: "" });
  }
  function loadExample() {
    setSelected(example.roster.map((person) => person.id));
    setRounds(example.rounds);
    setSeed(example.seed);
    setDirection("neutral");
    setHost("neutral");
    setWatching("");
    setError("");
  }
  function startReplay() {
    const candidate = findSaved();
    if (!candidate) {
      setError("이 구성·진행 설정·seed의 저장된 실행이 없습니다. 저장된 예시 구성을 불러오거나 개인 API 키로 실행하세요.");
      return;
    }
    setError("");
    setMode("saved");
    setRuns(savedPair(saved, candidate).map((run, index) => ({ ...run, label: index ? "변경 구성" : "원 구성" })));
    go("run", candidate.id);
  }
  async function start(event) {
    event.preventDefault();
    if (active.current || !valid) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setMode("live");
    setRuns([]);
    go("run", false);
    const update = (run) => {
      setRuns((current) => {
        const snapshot = { ...run, events: [...run.events] };
        return current.some((entry) => entry.id === run.id)
          ? current.map((entry) => entry.id === run.id ? snapshot : entry)
          : [...current, snapshot];
      });
    };
    try {
      const provider = { provider: "openrouter", model: model.trim(), digest: model.trim(), fingerprintKind: "model-id" };
      const configs = changed
        ? [{ ids: original, host: "neutral", direction: "neutral", label: "원 구성" }, { ids: selected, host, direction, label: "변경 구성" }]
        : [{ ids: selected, host, direction, label: "원 구성" }];
      const queue = configs.map((config) => ({
        ...createRun(item, { participantIds: config.ids, rounds, seed,
          facilitation: `${moderators[config.host]} · ${directions[config.direction]}` }, provider),
        label: config.label,
      }));
      const generate = openRouterClient(apiKey.trim());
      for (const run of queue) {
        const result = await executeRun(item, run, { generate, signal: controller.signal, onUpdate: update });
        if (result.status !== "completed") return;
        setLiveHistory((current) => [...current, result]);
      }
      if (stageFromUrl() === "run") go("compare", false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      active.current = null;
      setBusy(false);
    }
  }
  const rosterOptions = (entries) => <div className="demo-options">{entries.map((person) =>
    <label key={person.id}>
      <input type="checkbox" checked={selected.includes(person.id)} onChange={(event) => toggle(person.id, event.target.checked)} />
      <span>{person.name} <small>{person.role}{!person.supported && " · 입장 자료 없음"}</small></span>
    </label>)}</div>;
  return <>
    <nav className="demo-stage-nav" aria-label="새 공청회 단계">
      <button type="button" aria-current={stage === "config" ? "step" : undefined} onClick={() => go("config")} disabled={busy}>1. 구성</button>
      <button type="button" aria-current={stage === "run" ? "step" : undefined} onClick={() => go("run")} disabled={!runs.length}>2. 진행</button>
      <button type="button" aria-current={stage === "compare" ? "step" : undefined} onClick={() => go("compare")} disabled={!runs.some((run) => run.status === "completed") || busy}>3. 비교</button>
    </nav>
    {error && <p role="alert" className="demo-note">{error}</p>}
    {stage === "config" ? <>
      <p className="demo-note">{item.agenda}</p>
      <form className="demo-form" onSubmit={start}>
        <fieldset disabled={busy}>
          <legend>참여자 구성</legend>
          <h3>기록 속 발언자</h3>{rosterOptions(source.participants.filter((person) => person.kind === "historical"))}
          <h3>추가할 가상 관점</h3>{rosterOptions([...source.participants.filter((person) => person.kind !== "historical"), ...extras])}
          <details><summary>합성 인물 배경 추가</summary>
            <p>익명 합성 프로필입니다. 정책 입장을 부여하지 않습니다. <a href={personaSource} target="_blank" rel="noreferrer">프로필 출처</a></p>
            {rosterOptions(syntheticPerspectives)}
          </details>
          <details>
            <summary>가상 관점을 직접 작성</summary>
            <p>가상의 역할과 관점을 입력하세요. 라이브 실행 시 OpenRouter에 전송됩니다.</p>
            <label>역할<input value={assumption.title} maxLength={60} onChange={(e) => setAssumption({ ...assumption, title: e.target.value })} /></label>
            <label>관점과 조건<textarea value={assumption.text} maxLength={450} onChange={(e) => setAssumption({ ...assumption, text: e.target.value })} /></label>
            <button type="button" disabled={!assumption.title.trim() || !assumption.text.trim() || selected.length >= 12} onClick={addPerspective}>관점 추가</button>
          </details>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>진행 설정</legend>
          <div className="demo-fields">
            <label>진행자<select value={host} onChange={(entry) => setHost(entry.target.value)}>{Object.entries(moderators).map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></label>
            <label>진행자 질문 방향<select value={direction} onChange={(entry) => setDirection(entry.target.value)}>{Object.entries(directions).map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></label>
            <label>내 자리<select value={watching} onChange={(entry) => setWatching(entry.target.value)}><option value="">관찰자</option>
              {[moderator, ...participants].map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
            <label>라운드<select value={rounds} onChange={(entry) => setRounds(Number(entry.target.value))}><option value={1}>1회</option><option value={2}>2회</option></select></label>
            <label>Seed<input type="number" value={seed} min={0} max={2147483000} required onChange={(entry) => setSeed(entry.target.value)} /></label>
          </div>
          <p>내 자리는 진행 화면에서 강조해 볼 자리입니다.</p>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>저장된 실행 재생</legend>
          <div className="demo-links">
            {example && <button type="button" onClick={loadExample}>저장된 예시 구성 불러오기</button>}
            <button type="button" className="demo-primary" disabled={!valid} onClick={startReplay}>저장된 실행으로 진행</button>
          </div>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>개인 API 키로 새로 실행</legend>
          <div className="demo-fields">
            <label>OpenRouter API 키<input type="password" autoComplete="off" spellCheck="false" value={apiKey} onChange={(entry) => setApiKey(entry.target.value)} required /></label>
            <label>모델 ID<input placeholder="제공자/모델" autoComplete="off" spellCheck="false" value={model} onChange={(entry) => setModel(entry.target.value)} required /></label>
          </div>
          <p>키는 브라우저 메모리에 보관하고 실행 시 OpenRouter에 직접 전송합니다. 기본 {calls + (changed ? originalCalls : 0)}회 호출합니다.</p>
          {selected.length > 12 && <p role="alert">참여자를 12명 이하로 줄여 주세요.</p>}
          <button className="demo-primary" disabled={!apiKey.trim() || !model.trim() || !valid}>공청회 실행</button>
        </fieldset>
      </form>
    </> : !runs.length && !busy ? <>
      <p className="demo-note">이 페이지에 표시할 실행이 없습니다. 구성 화면에서 저장된 예시를 불러올 수 있습니다.</p>
      <button type="button" className="demo-primary" onClick={() => go("config")}>구성으로 이동</button>
    </> : stage === "run" ? <Playback key={mode} item={item} runs={runs} mode={mode} liveBusy={busy} watching={watching}
      setWatching={setWatching} inspect={setInspect} cancel={() => active.current?.abort()} onCompare={() => go("compare")} /> :
      <Comparison item={item} runs={runs} saved={saved} live={mode === "live"} previous={liveHistory} inspect={setInspect} onReconfigure={() => {
        if (mode === "saved") {
          const last = runs.at(-1);
          setSelected(last.roster.map((person) => person.id)); setSeed(last.seed); setRounds(last.rounds);
        }
        setError(""); go("config");
      }} />}
    {inspect && <EvidenceDrawer item={item} evidence={evidenceIndex(item)} value={inspect} onClose={() => setInspect(null)} />}
  </>;
}

export default function Rehearsal() {
  const [cases, setCases] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState("");
  const slug = location.pathname.split("/")[2] || new URLSearchParams(location.search).get("case") || "us-ai-2023";
  useEffect(() => {
    fetchCases().then(({ cases }) => setCases(cases.filter((item) => item.category !== "citizen"))).catch((failure) => setError(failure.message));
  }, []);
  const item = cases?.find((entry) => entry.id === slug);
  useEffect(() => {
    if (!item) return;
    if (location.pathname === "/rehearsal") history.replaceState(null, "", caseUrl(item.id));
    fetchRuns(item.id).then(({ runs }) => setSaved(runs.filter((run) => run.status === "completed" && run.conclusion)))
      .catch((failure) => setError(failure.message));
  }, [item]);
  return <main className="demo-page">
    <header className="demo-heading"><h1>새 공청회</h1>
      <p>참여자와 진행 방식을 바꾸고, 어떤 쟁점과 검토의견이 달라지는지 확인합니다.</p>
    </header>
    {error ? <p role="alert">{error}</p> : cases && !item ? <p role="alert">공청회 사례를 찾을 수 없습니다. <a href="/rehearsal">사례 선택으로 이동</a></p>
      : !saved ? <p role="status">사례를 불러오고 있습니다.</p> : <>
      <label className="demo-case-select">공청회 사례<select value={item.id} onChange={(entry) => location.assign(caseUrl(entry.target.value))}>
        {cases.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
      </select></label>
      <RehearsalForm source={item} saved={saved} />
    </>}
  </main>;
}
