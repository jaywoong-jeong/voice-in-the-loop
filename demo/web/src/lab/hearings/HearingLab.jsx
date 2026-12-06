import { useEffect, useState } from "react";
import { ArrowLeft, ChevronDown, LoaderCircle } from "lucide-react";
import { useHearingData } from "./useHearingData.js";
import { casePath } from "./model.js";
import { validationPath } from "./components/Validation.jsx";
import Workspace from "./components/Workspace.jsx";
import CaseLibrary from "./components/CaseLibrary.jsx";
import "./hearing-lab.css";
import "./case-library.css";

export default function HearingLab() {
  const [view, setView] = useState(() => new URLSearchParams(location.search).get("view") === "records" ? "records" : "cases");
  const query = new URLSearchParams(location.search);
  let caseId = null;
  try {
    caseId = decodeURIComponent(location.pathname.split("/")[2] || "");
  } catch {
    caseId = "invalid";
  }
  const { cases, citizens, runs, suite, ready, error } =
    useHearingData({ caseId });
  useEffect(() => {
    if (!caseId && query.get("case")) location.replace(casePath(query.get("case")));
    if (caseId && location.pathname.split("/")[3] === "validation")
      location.replace(validationPath(caseId, "validation", Object.fromEntries(query)));
  }, [caseId]);
  const item = cases.find((c) => c.id === caseId);
  return (
    <div className="hl">
      {error && caseId && (
        <p className="hl-error" role="alert">
          {error} <button onClick={() => location.reload()}>다시 연결</button>
        </p>
      )}
      {caseId && !ready ? (
        <p className="hl-loading" role="status">
          <LoaderCircle className="hl-spin" size={18} />
          사례를 불러오고 있습니다.
        </p>
      ) : caseId ? (
        item ? (
          <main className="simulation-detail">
            <div className="simulation-detail-nav">
              <a href={`/cases?${item.category === "citizen" ? "view=records&" : ""}selected=${encodeURIComponent(item.id)}`}>
                <ArrowLeft size={15} />
                사례 목록
              </a>
              <label className="simulation-switcher">
                <span>다른 사례</span>
                <select
                  aria-label="다른 시뮬레이션 사례"
                  value={item.id}
                  onChange={(e) => location.assign(casePath(e.target.value))}
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <ChevronDown size={13} />
              </label>
            </div>
            <>
            <header className="simulation-detail-heading">
              <p>
                {item.country}{" "}
                <time dateTime={item.date}>
                  {item.category === "citizen" ? item.date.slice(0, 4) : item.date.replaceAll("-", ".")}
                </time>
              </p>
              <h1>{item.title}</h1>
              <p className="simulation-detail-agenda">{item.agenda}</p>
              {item.simulationBasis && <p className="citizen-simulation-basis">가상 시민 관점 패널 · 실제 참여자 재현 미검증</p>}
              <details>
                <summary>기록 범위</summary>
                <p>
                  {item.coverage}. {item.rosterScope}
                </p>
                {item.simulationBasis && <p>{item.simulationBasis.note}</p>}
              </details>
              <div className="demo-links">
                {item.category !== "citizen" && <>
                  <a href={validationPath(item.id)}>실제 기록과 L1·L2 검증</a>
                  <a href={`/rehearsal/${encodeURIComponent(item.id)}${query.get("run") ? `?saved=${encodeURIComponent(query.get("run"))}` : ""}`}>이 사례에서 관점 바꾸기</a>
                </>}
              </div>
            </header>
            <Workspace
              key={item.id}
              item={item}
              runs={runs.filter((r) => r.caseId === item.id)}
              suite={suite}
              initialSelection={runs.some((run) => run.id === query.get("run")) ? [query.get("run")] : null}
            />
            </>
          </main>
        ) : (
          <main className="simulation-not-found">
            <h1>이 사례를 찾을 수 없습니다.</h1>
            <a href="/cases">사례 목록으로 돌아가기</a>
          </main>
        )
      ) : (
        <CaseLibrary
          cases={cases}
          runs={runs}
          citizens={citizens}
          view={view}
          onViewChange={setView}
          ready={ready}
          error={error}
          suite={suite}
        />
      )}
    </div>
  );
}
