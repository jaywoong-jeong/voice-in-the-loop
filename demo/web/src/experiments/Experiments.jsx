import { useEffect, useState } from "react";
import persona from "../../../experiments/persona-ablation-20261111/summary.json";
import composition from "../../../experiments/ablation-suite-20261104/summary.json";
import { fetchCases, fetchFidelity, fetchPersonaComparisons, fetchSuite } from "../lab/hearings/api.js";
import { casePath, POSITION } from "../lab/hearings/model.js";

const conditionLabel = {
  role: "역할만",
  nemotron: "역할 + 합성 배경",
  notes: "역할 + 자료 요약",
  "notes-nemotron": "역할 + 자료 요약 + 합성 배경",
};
const kindLabel = { baseline: "원 구성", "remove-one": "한 관점 제외", "add-one": "한 관점 추가", preset: "저장된 조합" };

function Answer({ value, citations, issue }) {
  if (!value) return <p>답변 없음</p>;
  return <>
    {value.issueId && <small className="block">{issue(value.issueId)}</small>}
    <strong>{POSITION[value.position] ?? "판단 어려움"}</strong>
    <p>{value.reason}</p>
    {value.sourceIds?.some((id) => citations[id]) && <details><summary>사용한 자료 요약</summary>
      <ul className="demo-validation-list">{value.sourceIds.filter((id) => citations[id]).map((id) => {
        const note = citations[id];
        return <li key={id}>{note.text} {note.url && <a href={note.url} target="_blank" rel="noreferrer">{note.locator}</a>}</li>;
      })}</ul>
    </details>}
  </>;
}

function PersonaAnswers() {
  const [payload, setPayload] = useState(null);
  const [caseId, setCase] = useState("us-ai-2023");
  const [seed, setSeed] = useState(101);
  const [issueId, setIssue] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([fetchCases(), fetchPersonaComparisons()]).then(([catalog, detail]) => {
      setPayload({ cases: catalog.cases, comparisons: detail.comparisons });
    }).catch((failure) => setError(failure.message));
  }, []);
  const item = payload?.cases.find((entry) => entry.id === caseId);
  const entry = payload?.comparisons.find((result) => result.caseId === caseId && result.seed === seed);
  const issue = item?.issues.find((candidate) => candidate.id === issueId) ?? item?.issues[0];
  const issueName = (id) => item.issues.find((candidate) => candidate.id === id)?.title ?? id;
  return <section>
    <h3>같은 쟁점에 대한 네 조건의 답변</h3>
    {error ? <p role="alert">{error}</p> : !payload ? <p role="status">조건별 저장된 답변을 불러오고 있습니다.</p> : <>
      <div className="demo-fields">
        <label>비교할 사례<select value={caseId} onChange={(event) => { setCase(event.target.value); setIssue(""); }}>
          {payload.cases.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.title}</option>)}
        </select></label>
        <label>비교할 쟁점<select value={issue?.id ?? ""} onChange={(event) => setIssue(event.target.value)}>
          {item?.issues.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.title}</option>)}
        </select></label>
        <label>Seed<select value={seed} onChange={(event) => setSeed(Number(event.target.value))}>
          {[101, 202, 303].map((value) => <option key={value} value={value}>{value}</option>)}
        </select></label>
      </div>
      {entry && issue && <>
        <p className="demo-note">{issue.title}</p>
        <div className="demo-persona-grid">{Object.entries(conditionLabel).map(([id, label]) => <article key={id}>
          <h4>{label}</h4><Answer value={entry.results[id]?.decisions[issue.id]} citations={entry.citations} issue={issueName} />
        </article>)}</div>
        <details className="mt-4">
          <summary>발언자별 모델 답변 비교</summary>
          <div className="demo-table-wrap">
            <table className="demo-table">
              <thead><tr><th scope="col">가명 처리한 자리</th>{Object.values(conditionLabel).map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
              <tbody>{entry.participants.map((person, index) => <tr key={person.id}>
                <th scope="row">참여자 {index + 1}<small className="block">{person.role}</small></th>
                {Object.keys(conditionLabel).map((id) => <td key={id}><Answer value={entry.results[id]?.views[person.id]} citations={entry.citations} issue={issueName} /></td>)}
              </tr>)}</tbody>
            </table>
          </div>
        </details>
      </>}
    </>}
  </section>;
}

function Persona() {
  return <section id="persona">
    <h2>페르소나 조건 비교</h2>
    <p>{persona.perCase.length}개 사례에서 역할·합성 배경·자료 요약의 조합을 바꾸고, {persona.completed}개 실행을 완료했습니다. 실행 모델은 {persona.model.name}입니다.</p>
    <div className="demo-table-wrap">
      <table className="demo-table">
        <thead><tr>{["입력 조건", "완료 실행", "입장이 드러난 발언", "근거가 연결된 발언", "판단이 드러난 의견"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{Object.entries(persona.totals).map(([id, total]) =>
          <tr key={id}><th scope="row">{conditionLabel[id]}</th><td>{total.completed}</td><td>{total.knownViews} / {total.views}</td><td>{total.citedViews} / {total.views}</td><td>{total.knownDecisions} / {total.decisions}</td></tr>)}</tbody>
      </table>
    </div>
    <PersonaAnswers />
    <h3>같은 사례·seed를 짝지어 비교</h3>
    <div className="demo-table-wrap">
      <table className="demo-table">
        <thead><tr>{["조건 대비", "비교 쌍", "발언 쟁점 변경", "발언 입장 변경", "의견 분류 변경"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{Object.entries(persona.pairTotals).map(([id, row]) =>
          <tr key={id}><th scope="row">{id.split("→").map((key) => conditionLabel[key]).join(" → ")}</th><td>{row.pairs}</td><td>{row.viewIssueChanges}</td><td>{row.viewPositionChanges}</td><td>{row.decisionChanges}</td></tr>)}</tbody>
      </table>
    </div>
    <p className="demo-note">여기서 센 값은 모델 출력에서 입장과 근거가 얼마나 자주 나타나거나 달라졌는지를 보여줍니다. 실제 인물의 입장을 재현하는 정확도는 L1·L2 검증에서 별도로 살펴봅니다.</p>
  </section>;
}

function Simulations() {
  const [suite, setSuite] = useState(null);
  const [filter, setFilter] = useState("us-ai-2023");
  const [error, setError] = useState("");
  useEffect(() => { fetchSuite().then(({ suite }) => setSuite(suite)).catch((failure) => setError(failure.message)); }, []);
  const runs = suite?.cells.filter((cell) => cell.caseId === filter) ?? [];
  return <section id="runs">
    <h2>돌려 본 시뮬레이션</h2>
    <p>동일 사례·모델·seed에서 참여 구성을 바꾼 뒤 쟁점별 의견 분류를 비교했습니다. 이미 완료된 구성 비교 실행은 {composition.completed}개입니다.</p>
    <div className="demo-table-wrap">
      <table className="demo-table">
        <thead><tr>{["사례", "구성 수", "완료한 실행", "판단이 달라진 비교 쌍"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{composition.cases.map((item) =>
          <tr key={item.caseId}><th scope="row"><a href={casePath(item.caseId)}>{item.title}</a></th><td>{item.conditions}</td><td>{item.completed}</td><td>{item.changedPairs} / {item.comparedPairs}</td></tr>)}</tbody>
      </table>
    </div>
    <p className="demo-links"><a href="/experiments/topics">사례별 비교 가능한 쟁점 보기</a></p>
    <h3>실행 목록</h3>
    <label className="demo-case-select"><span id="run-case-label">사례</span><select aria-labelledby="run-case-label" value={filter} onChange={(event) => setFilter(event.target.value)}>
      {composition.cases.map((item) => <option key={item.caseId} value={item.caseId}>{item.title}</option>)}
    </select></label>
    {error ? <p role="alert">{error}</p> : !suite ? <p role="status">실행 목록을 불러오고 있습니다.</p> :
      <div className="demo-table-wrap mt-3">
        <table className="demo-table">
          <thead><tr><th scope="col">구성</th><th scope="col">Seed</th><th scope="col">기록</th></tr></thead>
          <tbody>{runs.map((run) => <tr key={`${run.conditionId}:${run.seed}`}>
            <th scope="row">{run.label} <small className="block">{kindLabel[run.kind]}</small></th><td>{run.seed}</td>
            <td>{run.runId ? <a href={`${casePath(run.caseId)}?run=${encodeURIComponent(run.runId)}`}>재생</a> : run.status}</td>
          </tr>)}</tbody>
        </table>
      </div>}
  </section>;
}

const recordNames = {
  official_full_transcript: "공식 전체 녹취",
  organizer_partial_transcript: "부분 종합토론 녹취",
  parliamentary_booklet_mirror: "국회 진술 자료집",
  public_aggregate_record: "공개 집계 결과",
};
const level = (ready, possible) => ready ? "결과 있음" : possible ? "자료 있음 · 미평가" : "비교 자료 부족";

function Topics() {
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([fetchCases(), fetchFidelity()]).then(([catalog, fidelity]) => {
      setPayload({ cases: catalog.cases, verified: new Set(fidelity.cases.map((entry) => entry.caseId)) });
    }).catch((failure) => setError(failure.message));
  }, []);
  return <section>
    <h2>쟁점 비교 가능성</h2>
    <p>한국 사회적경제 공청회는 발제·지정토론과 일부 종합토론을 함께 볼 수 있습니다. 미국 AI 감독과 수리권 청문회는 공식 전체 녹취에서 실제 발언자의 쟁점과 논거를 추출할 수 있어 세 사례를 우선 평가했습니다.</p>
    <p className="demo-note">L1은 쟁점, L2는 발언자별 입장·조건·논거, L3는 발언 간 상호작용을 봅니다. 진술서만 있는 사례는 서면 내용의 비교가 가능하고, 당일 발언의 재현을 확인하려면 녹취가 필요합니다. L3의 수치 평가는 제공하지 않습니다.</p>
    {error ? <p role="alert">{error}</p> : !payload ? <p role="status">사례의 기록 범위를 불러오고 있습니다.</p> : <>
      <div className="demo-table-wrap">
        <table className="demo-table">
          <thead><tr>{["사례", "확보한 기록", "실제 발언자", "L1 · 쟁점", "L2 · 논거", "L3 · 상호작용"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{[...payload.cases].sort((a, b) => Number(payload.verified.has(b.id)) - Number(payload.verified.has(a.id))).map((item) => {
            const kinds = new Set(item.sources.map((source) => source.kind));
            const transcript = kinds.has("official_full_transcript") || kinds.has("organizer_partial_transcript");
            const actual = item.participants.filter((person) => person.baseline && person.kind === "historical");
            const evaluated = payload.verified.has(item.id);
            return <tr key={item.id}>
              <th scope="row"><a href={`${casePath(item.id)}${evaluated ? "?tab=validation" : ""}`}>{item.title}</a></th>
              <td>{Object.entries(recordNames).filter(([key]) => kinds.has(key)).map(([, name]) => name).join(" · ")}</td>
              <td>{actual.length ? `${actual.length}명 (입장 자료 ${actual.filter((person) => person.supported).length}명)` : "개인별 기록 없음"}</td>
              <td>{level(evaluated, actual.length > 0)}</td><td>{level(evaluated, actual.some((person) => person.supported))}</td>
              <td>{level(false, transcript)}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className="demo-links"><a href="/experiments/runs">구성·seed별 실행 목록 열기 →</a></p>
    </>}
  </section>;
}

export default function Experiments() {
  const tab = location.pathname.split("/")[2] || (location.hash === "#runs" ? "runs" : "persona");
  const tabs = [["persona", "페르소나 조건"], ["topics", "쟁점 비교 가능성"], ["runs", "실행 목록"]];
  return <main className="demo-page">
    <header className="demo-heading"><h1>실험</h1><p>페르소나 조건별 답변과 구성별 실행을 확인합니다.</p>
      <nav className="demo-stage-nav demo-experiment-tabs" aria-label="실험 보기">
        {tabs.map(([key, label]) => <a key={key} aria-current={tab === key ? "page" : undefined} href={`/experiments/${key}`}>{label}</a>)}
      </nav>
    </header>
    {tab === "topics" ? <Topics /> : tab === "runs" ? <Simulations /> : <Persona />}
  </main>;
}
