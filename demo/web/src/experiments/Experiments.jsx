import { useEffect, useState } from "react";
import persona from "../../../experiments/persona-ablation-20261111/summary.json";
import composition from "../../../experiments/ablation-suite-20261104/summary.json";
import { fetchSuite } from "../lab/hearings/api.js";
import { casePath } from "../lab/hearings/model.js";

const conditionLabel = {
  role: "역할만",
  nemotron: "역할 + 합성 배경",
  notes: "역할 + 자료 요약",
  "notes-nemotron": "역할 + 자료 요약 + 합성 배경",
};
const kindLabel = { baseline: "원 구성", "remove-one": "한 관점 제외", "add-one": "한 관점 추가", preset: "저장된 조합" };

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
    <h2>비교 가능한 쟁점과 시뮬레이션</h2>
    <p>동일 사례·모델·seed에서 참여 구성을 바꾼 뒤 쟁점별 의견 분류를 비교했습니다. 이미 완료된 구성 비교 실행은 {composition.completed}개입니다.</p>
    <div className="demo-table-wrap">
      <table className="demo-table">
        <thead><tr>{["사례", "구성 수", "완료한 실행", "판단이 달라진 비교 쌍"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{composition.cases.map((item) =>
          <tr key={item.caseId}><th scope="row"><a href={casePath(item.caseId)}>{item.title}</a></th><td>{item.conditions}</td><td>{item.completed}</td><td>{item.changedPairs} / {item.comparedPairs}</td></tr>)}</tbody>
      </table>
    </div>
    <p className="demo-links"><a href="/cases/us-ai-2023/validation">실제 발언과 비교한 쟁점·논거 보기</a></p>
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

export default function Experiments() {
  return <main className="demo-page">
    <header className="demo-heading"><h1>실험</h1><p>페르소나 입력 조건과 공청회 참여 구성에 따라 모델의 판단이 어떻게 달라지는지 비교했습니다.</p>
      <nav className="demo-links" aria-label="실험 목차"><a href="#persona">페르소나 조건</a><a href="#runs">쟁점과 실행 목록</a></nav>
    </header>
    <Persona />
    <Simulations />
  </main>;
}
