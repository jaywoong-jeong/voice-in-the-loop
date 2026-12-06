import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, Pause, Play, RotateCcw } from "lucide-react";
import { comparable, POSITION, rosterLabel } from "../model.js";
import { conditionGroups } from "../process.js";
import { comparisonActors, comparisonRows, missingLogLabel } from "../roundtable-log.js";
import Trajectory from "./Trajectory.jsx";
import RepeatSelector from "./RepeatSelector.jsx";
import "../roundtable-comparison.css";

function LogCell({ item, run, row, event, index, onSelect, onInspect }) {
  if (!event) return <div className="rcl-log-missing"><span className="rcl-mobile-label">{String.fromCharCode(65 + index)} · {rosterLabel(run)}</span><p>{missingLogLabel(run, row)}</p></div>;
  const kind = event.kind === "question" ? "모델 진행 질문" : event.kind === "abstention" ? "자료 부족 · 생성 안 함" : event.kind === "conclusion" ? "모델 검토의견" : "모델 확인 질문";
  const inspect = () => {
    onSelect();
    onInspect({ ...event, title: `${event.actorName} · ${event.phase}`,
      text: event.kind === "conclusion" ? [event.text, ...run.conclusion.decisions.map(decision => `${item.issues.find(issue => issue.id === decision.issueId)?.title}: ${POSITION[decision.position]}\n${decision.reason}`)].join("\n\n") : event.generatedQuestion || event.text,
    });
  };
  return <article className={`rcl-log-message ${event.kind}`} data-actor-id={event.actorId}>
    <span className="rcl-mobile-label">{String.fromCharCode(65 + index)} · {rosterLabel(run)}</span>
    <button className="rcl-message-select" onClick={onSelect} aria-label={`${event.actorName} ${event.phase} 로그 선택`}>
      <span className="rcl-message-meta"><strong>{event.actorName}</strong><span>{kind}</span></span>
      <span className="rcl-message-text">{event.generatedQuestion || event.text}</span>
      {event.kind === "conclusion" && <span className="rcl-log-decisions">{run.conclusion.decisions.map(decision => <span key={decision.issueId}><span>{item.issues.find(issue => issue.id === decision.issueId)?.title}</span><b>{POSITION[decision.position]}</b></span>)}</span>}
    </button>
    <button className="rcl-evidence-button" onClick={inspect}><FileText size={12} />{event.sourceText ? "입장 요약과 근거" : "내용과 근거"} {event.evidenceIds.length}개</button>
  </article>;
}

export default function RoundtableComparison({ item, selected, runs, onChoose, onRepeat, onInspect }) {
  const [rowId, setRowId] = useState(null), [playing, setPlaying] = useState(false), [mobileView, setMobileView] = useState(0);
  const feed = useRef(null), following = useRef(false);
  const selectionKey = selected.map(run => run.id).join("|");
  const actors = useMemo(() => comparisonActors(item, selected), [item, selected]);
  const rows = useMemo(() => comparisonRows(item, selected), [item, selected]);
  const step = Math.max(0, rows.findIndex(row => row.id === rowId)), current = rows[step];
  const groups = conditionGroups(item, runs, selected[0]);
  const sameConditions = selected.every(run => comparable(selected[0], run));
  const sameSeed = selected.every(run => run.seed === selected[0].seed);
  const comparison = selected.find(run => run.intervention.added.length || run.intervention.removed.length);
  const groupId = groups.find(group => group.participantIds.join() === comparison?.roster.map(person => person.id).join())?.id || "original";
  useEffect(() => { setPlaying(false); setMobileView(index => Math.min(index, Math.max(0, selected.length - 1))); }, [selectionKey]);
  useEffect(() => {
    if (!playing || !rows.length) return;
    if (step >= rows.length - 1) { setPlaying(false); return; }
    const timer = setTimeout(() => { following.current = true; setRowId(rows[step + 1].id); }, 3500);
    return () => clearTimeout(timer);
  }, [playing, step, rows.length]);
  useEffect(() => {
    if (!following.current || !feed.current || !current) return;
    const element = feed.current.querySelector(`[data-log-row="${step}"]`);
    if (!element) return;
    const top = element.offsetTop, bottom = top + element.offsetHeight;
    if (top < feed.current.scrollTop || bottom > feed.current.scrollTop + feed.current.clientHeight)
      feed.current.scrollTo({ top: Math.max(0, top - 8), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [current?.id, step, selectionKey]);

  function selectStep(index) {
    const row = rows[Math.max(0, Math.min(rows.length - 1, index))];
    if (!row) return;
    setPlaying(false); following.current = true; setRowId(row.id);
  }
  function selectPerson(person) {
    let index = rows.findIndex(row => row.actorId === person.id && row.round === current?.round);
    if (index < 0) index = rows.findIndex(row => row.actorId === person.id);
    if (index >= 0) selectStep(index);
    else if (person.evidence?.length) onInspect({ title: person.name, evidenceIds: person.evidence.map(note => note.id) });
  }
  function play() {
    if (step === rows.length - 1) setRowId(rows[0].id);
    following.current = true; setPlaying(value => !value);
  }

  return <section className="rcl" role="tabpanel" aria-label="원탁과 로그 비교">
    <div className="rcl-toolbar"><div><h3>원탁과 로그 비교</h3><p>자리나 로그를 선택하면 같은 사람의 같은 단계가 함께 표시됩니다.</p></div><div className="rcl-comparison-controls">
      <label>비교 구성<select aria-label="원탁에서 비교할 구성" value={groupId} onChange={event => { following.current = true; onChoose(groups.find(group => group.id === event.target.value)); }}>
        {groups.map(group => <option key={group.id} value={group.id} disabled={!group.completed.length}>{group.label}{group.completed.length ? "" : " · 생성 대기"}</option>)}
      </select></label>
      <RepeatSelector selected={selected} runs={runs} onChange={value => { following.current = true; onRepeat(value); }} />
    </div></div>
    {selected.length > 1 && (!sameConditions || !sameSeed) && <p className="rcl-scope">{!sameConditions ? "모델·자료·진행 규칙이 다른 실행입니다." : "서로 다른 반복 실행의 로그입니다."} 구성 변화의 효과를 비교하려면 같은 조건과 반복을 선택하세요.</p>}
    {selected.length ? <>
      <div className="rcl-mobile-views" role="group" aria-label="볼 원탁 선택">{selected.map((run, index) => <button key={run.id} aria-pressed={mobileView === index} onClick={() => setMobileView(index)}>{String.fromCharCode(65 + index)} · {rosterLabel(run)}</button>)}</div>
      <div className="rcl-rooms" style={{ "--rooms": selected.length }}>{selected.map((run, index) => <Trajectory key={run.id} run={run} item={item} index={index} actors={actors} event={current?.events[index]} playing={playing} onPerson={selectPerson} onInspect={onInspect} mobileActive={mobileView === index} />)}</div>
      <div className="rcl-playback"><div><button onClick={() => selectStep(0)} aria-label="처음 로그로" disabled={!rows.length}><RotateCcw size={14} /></button><button onClick={() => selectStep(step - 1)} aria-label="이전 로그" disabled={!rows.length || step === 0}><ChevronLeft size={17} /></button><button onClick={play} aria-label={playing ? "로그 재생 일시정지" : "로그 단계별 재생"} disabled={!rows.length}>{playing ? <Pause size={16} /> : <Play size={16} />}</button><button onClick={() => selectStep(step + 1)} aria-label="다음 로그" disabled={!rows.length || step === rows.length - 1}><ChevronRight size={17} /></button></div>
        <input type="range" min="0" max={Math.max(0, rows.length - 1)} value={step} disabled={!rows.length} aria-label="비교할 로그 단계" onChange={event => selectStep(Number(event.target.value))} />
        <span aria-live="polite">{rows.length ? step + 1 : 0}/{rows.length} 단계</span>
      </div>
      <div className="rcl-log-title"><h3>나란히 읽는 로그</h3><span>라운드·발언자 기준 정렬</span></div>
      <div className="rcl-log-columns" style={{ "--rooms": selected.length }}>{selected.map((run, index) => <div key={run.id}><span>{String.fromCharCode(65 + index)}</span>{rosterLabel(run)}</div>)}</div>
      <div className="rcl-log-feed" ref={feed} onWheel={() => setPlaying(false)} onTouchStart={() => setPlaying(false)} role="region" aria-label="같은 단계로 맞춘 비교 로그">
        {rows.map((row, index) => {
          const actor = actors.find(person => person.id === row.actorId);
          return <section key={row.id} data-log-row={index} data-row-id={row.id} className={`rcl-log-row ${index === step ? "is-current" : ""}`}>
            <button className="rcl-log-step" onClick={() => selectStep(index)} aria-current={index === step ? "step" : undefined}><span>{index + 1}</span>{row.kind === "conclusion" ? "검토의견" : `${row.round}라운드 · ${actor?.name || "기록"}`}{row.rosterDiffers ? <small>구성 차이</small> : row.missing ? <small>로그 없음</small> : row.wordingDiffers ? <small>문구 차이</small> : row.evidenceDiffers ? <small>근거 차이</small> : null}</button>
            <div className="rcl-log-pair" style={{ "--rooms": selected.length }}>{selected.map((run, column) => <LogCell key={run.id} item={item} run={run} row={row} event={row.events[column]} index={column} onSelect={() => selectStep(index)} onInspect={onInspect} />)}</div>
          </section>;
        })}
        {!rows.length && <p className="rcl-empty">아직 생성된 로그가 없습니다.</p>}
      </div>
      <p className="rcl-note">저장된 모델 실행을 재생합니다. 확인 질문은 모델이 생성했으며, 입장 요약과 가정은 ‘근거’에서 확인할 수 있습니다. 문구 차이는 의미 변화의 판정이 아닙니다.</p>
    </> : <p className="rcl-empty">참여자 구성을 선택하고 실행하면 원탁과 로그를 비교할 수 있습니다.</p>}
  </section>;
}
