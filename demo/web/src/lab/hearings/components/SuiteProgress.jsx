export default function SuiteProgress({ suite, caseId }) {
  if (!suite) return null;
  const cells = suite.cells.filter(cell => !caseId || cell.caseId === caseId);
  if (!cells.length) return null;
  const completed = cells.filter(cell => cell.status === "completed").length;
  const failed = cells.filter(cell => cell.status === "failed").length;
  const status = suite.status === "running" ? "실행 중" : suite.status === "completed" ? "완료" : suite.status === "interrupted" ? "중단됨" : "실패 기록 확인";
  return <section className="hp-suite" aria-label="구성별 반복 실행 진행">
    <div><strong>구성별 반복 실행</strong><span>{completed}/{cells.length}회 완료 · {status}</span></div>
    <div className="hp-suite-track" role="progressbar" aria-valuemin={0} aria-valuemax={cells.length} aria-valuenow={completed} aria-label="완료 실행 수"><span style={{ width: `${100 * completed / cells.length}%` }} /></div>
    <p>{new Set(cells.map(cell => `${cell.caseId}:${cell.conditionId}`)).size}개 구성 · 구성마다 seed {suite.seeds.join(", ")} · {suite.model.name}{failed > 0 ? ` · 실패 ${failed}회` : ""}</p>
  </section>;
}
