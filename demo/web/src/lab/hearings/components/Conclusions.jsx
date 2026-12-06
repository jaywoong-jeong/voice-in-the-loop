import { ChevronRight } from "lucide-react";
import { POSITION, rosterLabel, STATUS } from "../model.js";

export default function Conclusions({ item, selected, inspect }) {
  return (
    <div className="hl-tab-content" role="tabpanel">
      <p className="hl-outcome-note">
        각 실행에서 모델이 작성한 검토의견을 비교합니다. 분류는 실제 참여자의
        투표나 역사적 결론을 뜻하지 않습니다.
      </p>
      <div className="hl-matrix-scroll">
        <table className="hl-matrix">
          <thead>
            <tr>
              <th>검토할 쟁점</th>
              {selected.map((r, i) => (
                <th key={r.id}>
                  <span className="hl-letter">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {rosterLabel(r)}
                  <small>seed {r.seed}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {item.issues.map((issue) => (
              <tr key={issue.id}>
                <th>{issue.title}</th>
                {selected.map((run) => {
                  const d = run.conclusion?.decisions.find(
                    (d) => d.issueId === issue.id,
                  );
                  return (
                    <td key={run.id}>
                      {d ? (
                        <button
                          onClick={() =>
                            inspect({
                              title: issue.title,
                              text: d.reason,
                              evidenceIds: d.evidenceIds,
                            })
                          }
                        >
                          <span className={`hl-position ${d.position}`}>
                            {POSITION[d.position]}
                          </span>
                          <p>{d.reason}</p>
                          <small>
                            근거 {d.evidenceIds.length}개{" "}
                            <ChevronRight size={11} />
                          </small>
                        </button>
                      ) : (
                        <span className="hl-muted">
                          {STATUS[run.status]} · 의견서 없음
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="hl-unresolved">
        {selected
          .filter((r) => r.conclusion)
          .map((run, i) => (
            <article key={run.id}>
              <p className="hl-eyebrow">
                {String.fromCharCode(65 + i)} / 남아 있는 질문
              </p>
              <h4>{rosterLabel(run)}</h4>
              <ul>
                {run.conclusion.unresolved.map((s, j) => (
                  <li key={j}>{s}</li>
                ))}
              </ul>
            </article>
          ))}
      </div>
      {selected.length === 0 && (
        <p className="hl-muted">비교할 실행을 선택해 주세요.</p>
      )}
    </div>
  );
}
