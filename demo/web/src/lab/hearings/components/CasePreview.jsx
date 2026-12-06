import { ArrowRight } from "lucide-react";
import {
  casePath,
  defaultComparison,
  differences,
  POSITION,
  rosterLabel,
} from "../model.js";

export default function CasePreview({ item, runs }) {
  const current = runs.filter(
    (r) => r.caseId === item.id && r.dataHash === item.dataHash,
  );
  const selected = defaultComparison(current)
    .map((id) => current.find((r) => r.id === id))
    .filter((r) => r?.status === "completed");
  const [base, changed] = selected;
  const delta = differences(base, changed, item.issues);
  const people = item.participants.filter((p) => p.baseline);
  return (
    <section className="case-preview" aria-label={`${item.title} 미리보기`}>
      <div className="case-preview-top">
        <span>저장된 실행 미리보기</span>
        <span>
          {item.date.slice(0, 4)} / {item.country}
        </span>
      </div>
      <h2>{item.title}</h2>
      <p className="case-preview-agenda">{item.agenda}</p>
      {base && changed ? (
        <>
          <div className="case-preview-config">
            <span>
              A<span>{rosterLabel(base)}</span>
            </span>
            <span>
              B<span>{rosterLabel(changed)}</span>
            </span>
          </div>
          <table className="case-preview-table">
            <thead>
              <tr>
                <th>쟁점</th>
                <th>A</th>
                <th>B</th>
              </tr>
            </thead>
            <tbody>
              {item.issues.map((issue) => {
                const a = base.conclusion.decisions.find(
                    (d) => d.issueId === issue.id,
                  ),
                  b = changed.conclusion.decisions.find(
                    (d) => d.issueId === issue.id,
                  );
                return (
                  <tr key={issue.id}>
                    <th>{issue.title}</th>
                    <td>{POSITION[a?.position] || "—"}</td>
                    <td
                      className={a?.position !== b?.position ? "changed" : ""}
                    >
                      {POSITION[b?.position] || "—"}
                      {a?.position !== b?.position && (
                        <span
                          className="case-change-mark"
                          aria-label="분류 변경"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="case-preview-result">
            {delta === null
              ? "서로 다른 실행 조건의 결과입니다."
              : delta === 0
                ? "이 두 실행에서는 의견서 분류가 유지됐습니다."
                : `${item.issues.length}개 쟁점 중 ${delta}개의 의견서 분류가 달라졌습니다.`}
          </p>
          <p className="case-preview-note">
            실제 표결이 아닌 모델의 검토의견입니다. 반복 실행과 근거는 사례
            안에서 확인할 수 있습니다.
          </p>
        </>
      ) : (
        <div className="case-preview-unrun">
          <h3>이 기록에서 비교할 쟁점</h3>
          <ul>
            {item.issues.map((i) => (
              <li key={i.id}>{i.title}</li>
            ))}
          </ul>
          <p>
            {current.some((r) => ["queued", "running"].includes(r.status))
              ? "실행 결과를 생성하고 있습니다."
              : "아직 비교할 완료 실행이 없습니다."}
          </p>
        </div>
      )}
      <div className="case-preview-people">
        <span>{item.category === "citizen" ? "가정한 관점" : "당시 진술인"}</span>
        <p>{people.map((p) => p.name).join(", ")}</p>
      </div>
      <a className="case-open" href={casePath(item.id)}>
        이 사례 열기 <ArrowRight size={16} />
      </a>
    </section>
  );
}
