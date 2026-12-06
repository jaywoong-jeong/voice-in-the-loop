import { ArrowRight, ChevronRight } from "lucide-react";
import { comparable, POSITION, rosterLabel, sameRoster } from "../model.js";
import { conditionGroups, decisionCounts, pairedChanges, processSummary, SUITE_SEEDS } from "../process.js";
import "../process-comparison.css";

function Distribution({ runs, issue }) {
  const counts = decisionCounts(runs, issue.id);
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return <div className="hp-distribution">
    <span>{issue.title}</span>
    <div className="hp-frequency-bar" role="img" aria-label={Object.entries(counts).map(([key, n]) => `${POSITION[key]} ${n}회`).join(", ")}>
      {Object.entries(counts).filter(([, n]) => n).map(([key, n]) => <span key={key} className={key} style={{ width: `${100 * n / total}%` }} title={`${POSITION[key]} ${n}/${total}회`} />)}
    </div>
    <small>{total ? Object.entries(counts).filter(([, n]) => n).map(([key, n]) => `${POSITION[key]} ${n}/${total}`).join(" · ") : "완료 실행 없음"}</small>
  </div>;
}

export default function ProcessComparison({ item, selected, runs, inspect, suite, onChoose, onRepeat }) {
  const anchor = selected[0];
  const groups = conditionGroups(item, runs, anchor);
  const baseline = groups[0];
  const active = selected.map(run => ({ run, summary: processSummary(run), group: groups.find(group => group.participantIds.join() === run.roster.map(person => person.id).join()) }));
  const cells = suite?.cells.filter(cell => cell.caseId === item.id && cell.dataHash === item.dataHash) || [];
  const stage = (title, render) => <section className="hp-stage-row"><h4>{title}</h4><div className="hp-stage-cells" style={{ "--comparisons": Math.max(1, active.length) }}>{active.map(({ run, summary, group }, index) => <article key={run.id}><span className="hp-mobile-run">{String.fromCharCode(65 + index)} · {rosterLabel(run)}</span>{render(run, summary, group)}</article>)}</div></section>;

  return <div className="hp-comparison" role="tabpanel">
    <div className="hp-heading"><div><h3>과정과 반복 결과</h3><p>질문이 향한 쟁점, 누구에게 확인했는지, 어떤 근거로 판단했는지 비교합니다.</p></div><div className="hp-view-controls">
      <span>{cells.length ? `${cells.filter(cell => cell.status === "completed").length}/${cells.length}회 완료` : `${groups.length}개 비교 조건`}</span>
      {anchor && selected.every(run => run.seed === anchor.seed) && <label>과정 보기<select aria-label="비교할 반복 실행" value={anchor.seed} onChange={event => onRepeat(Number(event.target.value))}>
        {!SUITE_SEEDS.includes(anchor.seed) && <option value={anchor.seed}>선택한 실행</option>}
        {SUITE_SEEDS.map((seed, index) => {
          const ready = selected.every(current => runs.some(run => run.status === "completed" && run.seed === seed && comparable(current, run) && sameRoster(current, run)));
          return <option key={seed} value={seed} disabled={!ready}>반복 {index + 1}{ready ? "" : " · 생성 대기"}</option>;
        })}
      </select></label>}
    </div></div>
    {active.length ? <>
      <div className="hp-run-headings" style={{ "--comparisons": active.length }}>{active.map(({ run }, index) => <div key={run.id}><span>{String.fromCharCode(65 + index)}</span><h4>{rosterLabel(run)}</h4><small>seed {run.seed}</small></div>)}</div>
      {stage("입력 관점", run => <div className="hp-roster">{run.roster.map(person => <span key={person.id}>{person.name}</span>)}{item.participants.filter(person => person.baseline && !run.roster.some(p => p.id === person.id)).map(person => <del key={person.id}>{person.name}</del>)}</div>)}
      {stage("진행 질의", (run, summary) => summary.questions.length ? summary.questions.map(question => <button key={question.id} className="hp-question" onClick={() => inspect({ ...question, title: "이 실행의 진행 질의" })}><strong>{item.issues.find(issue => issue.id === question.issueId)?.title || "질의"}</strong><p>{question.text}</p><small>질문과 근거 열기 <ChevronRight size={12} /></small></button>) : <p className="hp-muted">{run.status === "running" ? "진행 질문 생성 중" : "아직 질문이 없습니다."}</p>)}
      {stage("질의 연결", (run, summary) => <><p className="hp-link-count">참여자 간 확인 {summary.peerLinks}건 · 근거 선택 {summary.evidenceIds.length}개</p><div className="hp-links">{summary.responses.map(response => <button key={response.id} onClick={() => inspect({ ...response, title: `${response.actorName}의 확인 질문`, text: response.generatedQuestion })}><span>{response.actorName}</span><ArrowRight size={12} /><span>{response.respondsTo === "moderator" ? "진행자" : run.roster.find(person => person.id === response.respondsTo)?.name || "확인 대상"}</span></button>)}</div>{summary.abstentions > 0 && <small>자료 부족으로 {summary.abstentions}명 기권</small>}</>)}
      {stage("검토 판단", run => <div className="hp-decisions">{item.issues.map(issue => {
        const decision = run.conclusion?.decisions.find(value => value.issueId === issue.id);
        return <button key={issue.id} disabled={!decision} onClick={() => inspect({ title: issue.title, text: decision.reason, evidenceIds: decision.evidenceIds })}><span>{issue.title}</span><b className={decision?.position}>{decision ? POSITION[decision.position] : "생성 대기"}</b></button>;
      })}</div>)}
      {stage("반복 결과", (run, summary, group) => <><p className="hp-repeat-count">완료 {group?.completed.length || 0}회 · {SUITE_SEEDS.length}개 계획 seed 중 {group?.plannedCompleted || 0}개</p>{item.issues.map(issue => <Distribution key={issue.id} runs={group?.completed || []} issue={issue} />)}</>)}
      <p className="hp-reading-note">막대는 완료된 모델 실행의 분류 빈도입니다. 시민 지지율이나 실제 토론 재현 정확도를 뜻하지 않습니다. 선호 변화는 측정하지 않았으며, 확인 질문의 연결을 표시합니다.</p>
    </> : <p className="hp-empty">실행이 완료되면 진행 질의와 확인 질문, 판단을 같은 위치에서 비교할 수 있습니다.</p>}

    <section className="hp-ablation"><div className="hp-ablation-heading"><h3>모든 구성 조건</h3><span>원 구성 · 한 명씩 제외 · 한 관점씩 추가 · 등록 시나리오</span></div>
      <div className="hp-ablation-scroll"><table><thead><tr><th>참여자 구성</th><th>반복 완료</th><th>질의 교환 과정</th><th>원 구성과 판단 차이</th></tr></thead><tbody>{groups.map(group => {
        const changes = pairedChanges(baseline.completed, group.completed, item.issues);
        const summaries = group.completed.map(processSummary);
        const links = summaries.map(summary => summary.peerLinks);
        const evidence = summaries.map(summary => summary.evidenceIds.length);
        const range = values => Math.min(...values) === Math.max(...values) ? String(values[0]) : `${Math.min(...values)}–${Math.max(...values)}`;
        return <tr key={group.id} className={active.some(value => value.group?.id === group.id) ? "is-selected" : ""}>
          <th><button onClick={() => onChoose(group)}>{group.label}<ChevronRight size={12} /></button></th>
          <td>{group.plannedCompleted}/{SUITE_SEEDS.length}{group.running > 0 && <small>생성 중</small>}{group.failed > 0 && !group.plannedCompleted && <small>실패 기록 {group.failed}회</small>}</td>
          <td>{summaries.length ? <>참여자 간 확인 {range(links)}건<br /><small>선택 근거 {range(evidence)}개</small></> : "생성 대기"}</td>
          <td>{group.id === "original" ? "기준 구성" : changes.pairs ? <>{changes.differences}/{changes.decisions}건 분류 차이<br /><small>{item.issues.length}개 쟁점 × 동일 seed {changes.pairs}쌍</small></> : "대응 실행 대기"}</td>
        </tr>;
      })}</tbody></table></div>
      <p className="hp-reading-note">각 반복은 seed {SUITE_SEEDS.join(", ")}를 사용합니다. 모델·자료·규칙이 같은 실행만 집계하며, 같은 seed의 중복 실행은 한 번만 셉니다. 모든 참여자 조합의 전수 탐색은 포함하지 않습니다.</p>
    </section>
  </div>;
}
