import { useEffect, useState } from "react";
import { casePath } from "../model.js";
import { fetchCases, fetchFidelity } from "../api.js";

const metrics = [
  ["l1Recall", "L1 쟁점 재현율"],
  ["l1Jsd", "L1 발언 비중 차이 (JSD)"],
  ["l2Recall", "L2 논거 재현율"],
  ["l2Precision", "L2 논거 정확도"],
  ["stanceAgreement", "L2 입장·조건 일치율"],
  ["distinctiveness", "L2 발언자 식별률"],
];
const relation = { same: "입장·조건 일치", condition_lost: "조건 누락", reversed: "입장 반전", other: "그 밖의 차이" };
const stance = { support: "지지", oppose: "반대", conditional: "조건부", unclear: "판단 어려움" };
const format = (value, key) => value == null ? "—" : key === "l1Jsd" ? value.toFixed(2) : `${(value * 100).toFixed(1)}%`;

function ValidationReport({ data, result, item }) {
  const [variant, setVariant] = useState(() => result.runs.find((row) => row.condition === "panel") ?? result.runs[0]);
  const [caseTitle, caseHref] = [item.title, casePath(item.id)];
  const reference = new Map(result.reference.units.map((unit) => [unit.id, unit]));
  return <>
    <p className="demo-note">{data.note} 추출·대응 모델은 {data.model}입니다. 자료 기반 패널은 기존 실행을 사용하므로 조건 간 차이에는 실행 모델과 질문 수의 차이도 섞여 있습니다.</p>
    <section aria-labelledby="condition-summary">
      <h2 id="condition-summary">조건별 평균과 반복 범위</h2>
      <ul className="demo-validation-list">{data.conditions.map(({ id, label, note }) => (
        <li key={id}><strong>{label}</strong> · {note}</li>
      ))}</ul>
      <p className="mt-3 mb-4">이름·직함 조건에도 공청회 제목이 들어갑니다. 분모가 없거나 계산할 수 없는 값은 —로 표시합니다.</p>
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
    {variant && <section aria-labelledby="single-run">
      <h2 id="single-run">한 실행의 근거 살펴보기</h2>
      <label className="demo-case-select">조건과 seed
        <select value={`${variant.condition}:${variant.seed}`} onChange={(event) =>
          setVariant(result.runs.find((row) => `${row.condition}:${row.seed}` === event.target.value))}>
          {result.runs.map((row) => <option key={`${row.condition}:${row.seed}`} value={`${row.condition}:${row.seed}`}>{data.conditions.find(({ id }) => id === row.condition)?.label} · seed {row.seed}</option>)}
        </select>
      </label>
      {variant.runId && <p className="demo-links"><a href={`${caseHref}?run=${encodeURIComponent(variant.runId)}`}>{caseTitle} 실행 재생</a></p>}
      <h3>L1 · 실제 기록에서 뽑은 쟁점</h3>
      <ul className="demo-validation-list">{result.reference.issues.map((issue) => <li key={issue.id}>
        <strong>{variant.l1.covered.includes(issue.id) ? "대응" : "미대응"}</strong> · {issue.question}
        {variant.l1.simIssues.filter(({ refId }) => refId === issue.id).map(({ question }, index) => <p key={index}>시뮬레이션 · {question}</p>)}
      </li>)}</ul>
      {variant.l1.simIssues.some(({ refId }) => !refId) && <details className="mt-3">
        <summary>시뮬레이션에서만 추출한 쟁점</summary>
        <ul className="demo-validation-list">{variant.l1.simIssues.filter(({ refId }) => !refId).map(({ question }, index) => <li key={index}>{question}</li>)}</ul>
      </details>}
      <h3>L2 · 발언자별 논거와 입장</h3>
      <p>조건 누락 {variant.l2.conditionLost}건 · 입장 반전 {variant.l2.reversed}건</p>
      <div className="demo-validation-list">
        {variant.l2.speakers.map((person) => <details key={person.id}>
          <summary>{person.name} · 대응 {person.matched}개 / 실제 {person.refUnits}개 / 생성 {person.simUnits}개</summary>
          {person.pairs.length === 0 && <p>대응한 논거가 없습니다.</p>}
          {person.pairs.map((pair) => {
            const unit = reference.get(pair.ref);
            return <div key={pair.ref} className="demo-note">
              <strong>{relation[pair.relation] ?? pair.relation}</strong>
              {unit && <p>실제 기록 요약 · {stance[unit.stance] ?? unit.stance} · {unit.reason}{unit.condition && ` (조건: ${unit.condition})`}</p>}
              <p>시뮬레이션 요약 · {pair.sim}</p>
            </div>;
          })}
        </details>)}
      </div>
    </section>}
    <section>
      <h2>공청회 원문</h2>
      <ul className="demo-validation-list">{item.sources.filter((source) => source.url).map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul>
    </section>
  </>;
}

export default function Validation({ caseId }) {
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([fetchFidelity(), fetchCases()]).then(([data, catalog]) => setPayload({ data, catalog })).catch((failure) => setError(failure.message));
  }, []);
  const item = payload?.catalog.cases.find((entry) => entry.id === caseId);
  const result = payload?.data.cases.find((entry) => entry.caseId === caseId);
  return <main className="demo-page">
    <header className="demo-heading">
      <a href={item ? casePath(item.id) : "/cases"}>← {item ? "공청회 재생" : "공청회 사례"}</a>
      <h1>L1·L2 검증{item && ` · ${item.title}`}</h1>
      <p>실제 기록과 시뮬레이션에서 다룬 쟁점, 발언자별 입장과 논거를 비교합니다.</p>
    </header>
    {error ? <p role="alert">{error}</p> : !payload ? <p role="status">검증 결과를 불러오고 있습니다.</p> :
      result && item ? <ValidationReport data={payload.data} result={result} item={item} /> : <p className="demo-note">이 사례의 L1·L2 추출 결과가 아직 없습니다.</p>}
    {!!payload?.data.cases.length && <section aria-label="검증 사례">
      <h2>검증 결과가 있는 사례</h2>
      <ul className="demo-validation-list">{payload.data.cases.map(({ caseId: id, title }) => (
        <li key={id}>{id === caseId ? title : <a href={`${casePath(id)}/validation`}>{title}</a>}</li>
      ))}</ul>
    </section>}
  </main>;
}
