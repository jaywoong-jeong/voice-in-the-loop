import { Download } from "lucide-react";
import { downloadRun, groupRuns, rosterLabel, STATUS } from "../model.js";

export default function RunPicker({ runs, ids, onCompare }) {
  const groups = groupRuns(runs),
    selected = ids.map((id) => runs.find((r) => r.id === id)).filter(Boolean);
  const interrupted = runs.filter((r) =>
    ["failed", "cancelled"].includes(r.status),
  );
  return (
    <section className="hl-iteration-picker" aria-label="비교할 실행 선택">
      <div className="hl-iteration-top">
        <h3>실행 선택</h3>
        <span>숫자를 눌러 최대 3개 비교</span>
      </div>
      {groups.length ? (
        groups.map((group) => {
          return (
            <div className="hl-iteration-group" key={group.id}>
              <h4>{group.label}</h4>
              <div className="hl-iteration-buttons">
                {group.runs.map((run, index) => (
                  <button
                    key={run.id}
                    className={run.status}
                    aria-label={`${group.label} 실행 ${index + 1} 비교`}
                    aria-pressed={ids.includes(run.id)}
                    title={`${run.model.name} / seed ${run.seed} / ${STATUS[run.status]}`}
                    onClick={() => onCompare(run.id)}
                  >
                    {ids.includes(run.id) && <span className="hl-iteration-letter">{String.fromCharCode(65 + ids.indexOf(run.id))}</span>}
                    {index + 1}
                  </button>
                ))}
              </div>
            </div>
          );
        })
      ) : (
        <p className="hl-muted">아직 저장된 실행이 없습니다.</p>
      )}
      <details className="hl-run-details">
        <summary>실행 정보와 파일</summary>
        {selected.length ? (
          selected.map((run, index) => (
            <div className="hl-run-details-row" key={run.id}>
              <p>
                <b>
                  {String.fromCharCode(65 + index)} · {rosterLabel(run)}
                </b>
                <br />
                {run.model.name} · seed {run.seed} ·{" "}
                {run.execution.actualModelCalls}회 호출
                <br />
                {STATUS[run.status]}
                {run.fallback ? " · Qwen 연결 지연으로 Ollama 사용" : ""}
              </p>
              <button
                className="hl-icon-button"
                aria-label={`${rosterLabel(run)} 실행 JSON 다운로드`}
                onClick={() => downloadRun(run)}
              >
                <Download size={14} />
              </button>
            </div>
          ))
        ) : (
          <p className="hl-muted">실행을 선택하면 정보를 확인할 수 있습니다.</p>
        )}
      </details>
      {interrupted.length > 0 && (
        <details className="hl-run-details">
          <summary>실패·취소 기록 {interrupted.length}개</summary>
          {interrupted.map((run) => (
            <div className="hl-run-details-row" key={run.id}>
              <p>
                {rosterLabel(run)} · {STATUS[run.status]}
                <br />
                {run.error}
              </p>
              <button
                className="hl-icon-button"
                onClick={() => downloadRun(run)}
                aria-label={`${rosterLabel(run)} 중단 기록 다운로드`}
              >
                <Download size={14} />
              </button>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
