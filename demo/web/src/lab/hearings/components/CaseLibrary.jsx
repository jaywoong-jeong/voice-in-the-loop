import { useEffect, useState } from "react";
import { ArrowUpRight, LoaderCircle } from "lucide-react";
import { fetchFidelity } from "../api.js";
import { casePath } from "../model.js";
import { validationPath } from "./Validation.jsx";
import CasePreview from "./CasePreview.jsx";
import CitizenExamples from "./CitizenExamples.jsx";
import SuiteProgress from "./SuiteProgress.jsx";

export default function CaseLibrary({
  cases,
  runs,
  citizens,
  view,
  onViewChange,
  ready,
  error,
  suite,
}) {
  const hearings = cases.filter(item => item.category !== "citizen");
  const [validated, setValidated] = useState([]);
  useEffect(() => {
    fetchFidelity().then((result) => setValidated(result.cases)).catch(() => {
      // A missing evaluation export should not prevent replaying saved runs.
    });
  }, []);
  const [scope, setScope] = useState("all"),
    [selection, setSelection] = useState(
      new URLSearchParams(location.search).get("selected") || cases[0]?.id,
    );
  const visible = hearings.filter(
    (c) =>
      scope === "all" ||
      (scope === "kr" ? c.country === "대한민국" : c.country !== "대한민국"),
  );
  const priority = ["kr-social-economy-2014", "us-ai-2023", "us-repair-2023"];
  const pinned = priority.filter((id) => validated.some((entry) => entry.caseId === id))
    .map((id) => hearings.find((entry) => entry.id === id)).filter(Boolean);
  const other = visible.filter((entry) => !pinned.includes(entry));
  const item = [...pinned, ...other].find((entry) => entry.id === selection) ?? pinned[0] ?? other[0];
  function card(entry) {
    const people = entry.participants.filter((person) => person.baseline);
    const count = runs.filter((run) => run.caseId === entry.id && run.status === "completed" && run.dataHash === entry.dataHash).length;
    return <article className={`case-index-item ${item?.id === entry.id ? "selected" : ""}`} key={entry.id}>
      <a className="case-select" href={casePath(entry.id)} onFocus={() => setSelection(entry.id)} onMouseEnter={() => setSelection(entry.id)}
        aria-label={`${entry.title} 사례 열기`}>
        <span className="case-index-meta">{entry.country}<time dateTime={entry.date}>{entry.date.replaceAll("-", ".")}</time>
          <span className="case-index-count">{people.length}명 · {count ? `${count}회 저장` : "실행 준비"}</span>
        </span>
        <h2>{entry.title}</h2>
        <span className="case-index-people">{people.map((person) => person.name).join(", ")}</span>
      </a>
      {validated.some(({ caseId }) => caseId === entry.id) && <a className="case-index-open" href={validationPath(entry.id)} aria-label={`${entry.title} L1·L2 검증`}><ArrowUpRight size={19} /></a>}
    </article>;
  }
  function switchView(value) {
    onViewChange(value);
    const url = new URL(location.href);
    value !== "cases"
      ? url.searchParams.set("view", value)
      : url.searchParams.delete("view");
    
    history.replaceState(null, "", url);
  }
  return (
    <main className="simulation-library">
      <div className="simulation-title">
        <div>
          <h1>공청회 사례</h1>
          <p>실제 공청회 기록과 AI 시뮬레이션 실행을 나란히 살펴봅니다.</p>
        </div>
        <nav aria-label="시뮬레이션 보기">
          <button
            onClick={() => switchView("cases")}
            aria-current={view === "cases" ? "page" : undefined}
          >
            공청회 사례 {ready && <span>{hearings.length}</span>}
          </button>
          <button
            onClick={() => switchView("records")}
            aria-current={view === "records" ? "page" : undefined}
          >
            시민 공론화 {ready && <span>{citizens.length}</span>}
          </button>
        </nav>
      </div>
      <SuiteProgress suite={suite} />
      {!ready ? (
        <p className="hl-loading" role="status"><LoaderCircle className="hl-spin" size={18} />기록을 불러오고 있습니다.</p>
      ) : error ? (
        <p className="hl-error" role="alert">{error} <button onClick={() => location.reload()}>다시 연결</button></p>
      ) : view === "cases" ? (
        <div className="case-library-layout">
          <section className="case-index" aria-label="시뮬레이션 사례 목록">
            {pinned.length > 0 && <div className="case-index-list"><h2 className="demo-section-label">실제 기록과 비교한 사례</h2>{pinned.map(card)}</div>}
            <details className="demo-other-cases" open={pinned.length === 0 || (selection && !pinned.some((entry) => entry.id === selection)) ? true : undefined}>
              <summary>기타 사례 ({hearings.length - pinned.length})</summary>
              <div className="case-filter" role="group" aria-label="기타 사례 지역 필터">
                {[["all", "전체"], ["kr", "국내"], ["world", "해외"]].map(([id, label]) => (
                  <button key={id} aria-pressed={scope === id} onClick={() => setScope(id)}>{label}</button>
                ))}
              </div>
              <div className="case-index-list">{other.length ? other.map(card) : <p>이 지역의 기타 사례가 없습니다.</p>}</div>
            </details>
          </section>
          {item && <CasePreview key={item.id} item={item} runs={runs} />}
        </div>
      ) : (
        <div className="citizen-records">
          <p className="citizen-records-intro">
            실제 공론화의 조사결과를 읽고, 같은 의제의 가상 시민 관점 패널을 실행합니다. 각 관점의 추가·제외와 반복 실행 결과는 사례 안에서 비교합니다.
          </p>
          <CitizenExamples examples={citizens} runs={runs} suite={suite} alwaysOpen />
        </div>
      )}
      <footer className="simulation-library-footer">
        <span>공개 기록을 바탕으로 한 재구성입니다.</span>
        <a href="/experiments">
          연구 실험으로 이동 <ArrowUpRight size={12} />
        </a>
      </footer>
    </main>
  );
}
