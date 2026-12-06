import { useEffect, useState } from "react";
import { casePath } from "../model.js";
import { fetchFidelity } from "../api.js";

const metrics = [
  ["l1Recall", "L1 쟁점 재현율", (run) => run.l1.recall],
  ["l1Jsd", "L1 발언 비중 차이 (JSD)", (run) => run.l1.jsd],
  ["l2Recall", "L2 논거 재현율", (run) => run.l2.recall],
  ["l2Precision", "L2 논거 정확도", (run) => run.l2.precision],
  ["stanceAgreement", "L2 입장·조건 일치율", (run) => run.l2.stanceAgreement],
  ["distinctiveness", "L2 발언자 식별률", (run) => run.l2.distinctiveness ? run.l2.distinctiveness.correct / run.l2.distinctiveness.total : null],
];
const relation = { same: "입장·조건 일치", condition_lost: "조건 누락", reversed: "입장 반전", other: "그 밖의 차이" };
const stance = { support: "지지", oppose: "반대", conditional: "조건부", unclear: "판단 어려움" };
const format = (value, key) => value == null ? "—" : key === "l1Jsd" ? value.toFixed(2) : `${(value * 100).toFixed(1)}%`;
const runKey = (row) => `${row.condition}:${row.seed}`;

export function validationPath(id, tab = "validation", params = {}) {
  return `${casePath(id)}?${new URLSearchParams({ tab, ...params })}`;
}

function ScoreTable({ data, result, variant, item }) {
  const references = data.conditions.filter(({ id }) => id !== "panel");
  return <>
    <p className="demo-note">{data.note} 추출·대응 모델은 {data.model}입니다. 자료 기반 패널과 기준선은 실행 모델과 질문 수도 다릅니다.</p>
    <section aria-labelledby="condition-summary">
      <h3 id="condition-summary">조건별 평균과 반복 범위</h3>
      <p>이름·직함 조건에도 사례 제목을 제공합니다. 기록 공개 참고선은 실제 기록의 자동 코딩 요약을 미리 보여 준 조건입니다. 분모가 없는 값은 —로 표시합니다.</p>
      <div className="demo-table-wrap">
        <table className="demo-table">
          <thead><tr><th scope="col">지표</th>{data.conditions.map(({ id, label }) => <th scope="col" key={id}>{label} ({result.summary[id]?.runs ?? 0}회)</th>)}</tr></thead>
          <tbody>{metrics.map(([key, label]) => <tr key={key}><th scope="row">{label}</th>{data.conditions.map(({ id }) => {
            const stat = result.summary[id]?.[key];
            return <td key={id}>{format(stat?.mean, key)}{stat?.n > 1 && <small className="block">{format(stat.min, key)}–{format(stat.max, key)}</small>}</td>;
          })}</tr>)}</tbody>
        </table>
      </div>
    </section>
    <section>
      <h3>선택한 실행의 점수와 기준선</h3>
      <div className="demo-table-wrap">
        <table className="demo-table">
          <thead><tr><th scope="col">지표</th><th scope="col">선택한 실행</th>{references.map(({ id, label }) => <th scope="col" key={id}>같은 seed · {label}</th>)}</tr></thead>
          <tbody>{metrics.map(([key, label, read]) => <tr key={key}><th scope="row">{label}</th>
            <td>{format(read(variant), key)}</td>
            {references.map(({ id }) => {
              const baseline = result.runs.find((row) => row.seed === variant.seed && row.condition === id);
              return <td key={id}>{format(baseline ? read(baseline) : null, key)}</td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>
      {variant.runId && <p className="demo-links"><a href={`${casePath(item.id)}?run=${encodeURIComponent(variant.runId)}`}>이 실행의 진행 기록 재생</a></p>}
    </section>
  </>;
}

function Matrix({ item, result, variant }) {
  const units = result.reference.units;
  const issues = result.reference.issues;
  const unassigned = units.some((unit) => !unit.issueId);
  const key = runKey(variant);
  const covered = new Set(variant.l1.covered);
  const allIssues = unassigned ? [...issues, { id: "-", question: "대표 쟁점 미배정" }] : issues;
  return <section>
    <h3>L1 · 쟁점별 대응</h3>
    <ul className="demo-validation-list">{issues.map((issue) => (
      <li key={issue.id}><a href={validationPath(item.id, "record", { evaluation: key, issue: issue.id })}>{issue.question}</a> · {covered.has(issue.id) ? "대응" : "미대응"}</li>
    ))}</ul>
    <h3>L2 · 발언자 × 쟁점 입장 행렬</h3>
    <p>셀을 선택하면 실제 기록과 시뮬레이션의 논거를 나란히 확인할 수 있습니다.</p>
    <div className="demo-table-wrap demo-matrix" tabIndex={0} role="region" aria-label="발언자와 쟁점 대응 행렬">
      <table className="demo-table">
        <thead><tr><th scope="col">쟁점</th>{result.roster.map((person) => <th scope="col" key={person.id}>{person.name}</th>)}</tr></thead>
        <tbody>{allIssues.map((issue) => <tr key={issue.id}>
          <th scope="row">{issue.question}</th>
          {result.roster.map((person) => {
            const relevant = units.filter((unit) => unit.speaker === person.id && (unit.issueId ?? "-") === issue.id);
            const pairs = variant.l2.speakers.find((entry) => entry.id === person.id)?.pairs ?? [];
            const matched = pairs.filter((pair) => relevant.some((unit) => pair.ref === unit.id));
            const labels = [...new Set(relevant.map((unit) => stance[unit.stance] ?? unit.stance))];
            const generated = [...new Set(matched.map((pair) => stance[pair.simStance]).filter(Boolean))];
            return <td key={person.id}>{relevant.length ? <a href={validationPath(item.id, "record", { evaluation: key, issue: issue.id, speaker: person.id })}>
              <span className="block">실제 {labels.join(" · ")}</span>
              <span className="block">생성 {generated.length ? generated.join(" · ") : "대응 없음"}</span>
              <small className="block">대응 {matched.length}/{relevant.length}</small>
            </a> : <span aria-label="기준 논거 없음">—</span>}</td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

function RecordEvidence({ item, result, variant, savedRuns }) {
  const query = new URLSearchParams(location.search);
  const [issue, setIssue] = useState(query.get("issue") ?? "");
  const [speaker, setSpeaker] = useState(query.get("speaker") ?? "");
  const key = runKey(variant);
  const referenceIssues = result.reference.issues;
  const knownIssue = referenceIssues.find((entry) => entry.id === issue);
  const simIssues = variant.l1.simIssues.filter((entry) => !issue || (entry.refId ?? "-") === issue);
  const pairs = new Map(variant.l2.speakers.flatMap((person) => person.pairs).map((pair) => [pair.ref, pair]));
  const units = result.reference.units.filter((unit) => (!speaker || unit.speaker === speaker) && (!issue || (unit.issueId ?? "-") === issue));
  const replay = savedRuns.find((run) => run.id === variant.runId);
  const replayEvents = replay?.events.filter((event) => event.kind === "response" && (!speaker || event.actorId === speaker)) ?? [];
  function selectFilter(field, value, setter) {
    setter(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set(field, value);
    else url.searchParams.delete(field);
    history.replaceState(null, "", url);
  }
  return <>
    <p className="demo-links"><a href={validationPath(item.id, "validation", { evaluation: key })}>← 선택한 실행의 검증으로</a></p>
    <div className="demo-fields">
      <label>쟁점<select value={issue} onChange={(event) => selectFilter("issue", event.target.value, setIssue)}>
        <option value="">전체</option>{referenceIssues.map((entry) => <option key={entry.id} value={entry.id}>{entry.question}</option>)}
        {result.reference.units.some((unit) => !unit.issueId) && <option value="-">대표 쟁점 미배정</option>}
      </select></label>
      <label>발언자<select value={speaker} onChange={(event) => selectFilter("speaker", event.target.value, setSpeaker)}>
        <option value="">전체</option>{result.roster.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select></label>
    </div>
    <section>
      <h3>쟁점 근거</h3>
      <div className="demo-evidence-pair">
        <div><strong>실제 기록의 쟁점</strong><p>{knownIssue?.question ?? (issue === "-" ? "대표 쟁점에 배정되지 않은 논거" : "아래에서 실제 기록의 논거를 확인할 수 있습니다.")}</p></div>
        <div><strong>생성 로그의 쟁점</strong>{simIssues.length ? <ul>{simIssues.map((entry, index) => <li key={index}>{entry.question}</li>)}</ul> : <p>이 쟁점에 대응한 생성 로그가 없습니다.</p>}</div>
      </div>
    </section>
    <section>
      <h3>발언자별 논거 근거</h3>
      <p>아래 문장은 모델이 추출한 요약입니다. 원문은 하단 출처에서 열 수 있습니다.</p>
      {units.length === 0 && <p className="demo-note">선택 범위의 기준 논거가 없습니다.</p>}
      {units.map((unit) => {
        const pair = pairs.get(unit.id);
        const person = result.roster.find((entry) => entry.id === unit.speaker);
        return <article key={unit.id} className="demo-evidence-item">
          <h4>{person?.name} · {pair ? relation[pair.relation] ?? pair.relation : "대응 없음"}</h4>
          <div className="demo-evidence-pair">
            <div><strong>실제 기록 요약</strong><p>{unit.reason}</p><small>{stance[unit.stance] ?? unit.stance}{unit.condition && ` · ${unit.condition}`}{unit.locator && ` · ${unit.locator}`}</small></div>
            <div><strong>생성 로그 요약</strong><p>{pair?.sim ?? "대응한 논거가 없습니다."}</p>{pair?.simStance && <small>{stance[pair.simStance] ?? pair.simStance}{pair.simCondition && ` · ${pair.simCondition}`}</small>}</div>
          </div>
        </article>;
      })}
      {replayEvents.length > 0 && <details>
        <summary>저장된 실행의 발언 로그</summary>
        <p>발언자 기준으로 표시합니다. 개별 논거와 로그의 문장은 일대일로 연결하지 않았습니다.</p>
        <ol className="demo-log">{replayEvents.map((event) => <li key={event.id}><strong>{event.actorName}</strong><p>{event.text}</p></li>)}</ol>
      </details>}
    </section>
    <section>
      <h3>공청회 원문</h3>
      <ul className="demo-validation-list">{item.sources.filter((source) => source.url).map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul>
    </section>
  </>;
}

function CaseValidationContent({ data, result, item, savedRuns, tab }) {
  const [key, setKey] = useState(() => new URLSearchParams(location.search).get("evaluation") ?? "");
  const variant = result.runs.find((row) => runKey(row) === key) ?? result.runs.find((row) => row.condition === "panel") ?? result.runs[0];
  if (!variant) return <p className="demo-note">비교 가능한 실행을 확인하지 못했습니다.</p>;
  function selectRun(event) {
    const value = event.target.value;
    setKey(value);
    const url = new URL(location.href);
    url.searchParams.set("evaluation", value);
    history.replaceState(null, "", url);
  }
  return <>
    <h2>{tab === "record" ? "실제 기록과 생성 로그의 근거" : "L1·L2 검증"}</h2>
    <label className="demo-case-select">조건과 seed
      <select value={runKey(variant)} onChange={selectRun}>
        {result.runs.map((row) => <option key={runKey(row)} value={runKey(row)}>{data.conditions.find(({ id }) => id === row.condition)?.label} · seed {row.seed}</option>)}
      </select>
    </label>
    {tab === "record" ? <RecordEvidence item={item} result={result} variant={variant} savedRuns={savedRuns} /> : <>
      <ScoreTable data={data} result={result} variant={variant} item={item} />
      <Matrix item={item} result={result} variant={variant} />
    </>}
  </>;
}

export default function Validation({ item, savedRuns, tab }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    fetchFidelity().then((result) => { if (current) setData(result); }).catch((failure) => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, []);
  const result = data?.cases.find((entry) => entry.caseId === item.id);
  return <div className="demo-validation-panel" role="tabpanel">
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">검증 결과를 불러오고 있습니다.</p> :
      result ? <CaseValidationContent data={data} result={result} item={item} savedRuns={savedRuns} tab={tab} /> : <p className="demo-note">이 사례에는 자동 L1·L2 평가가 준비되어 있지 않습니다. 사례의 원문과 저장된 실행은 기록 탭에서 열 수 있습니다.</p>}
  </div>;
}
