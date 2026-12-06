import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileText,
} from "lucide-react";
import {
  comparable,
  defaultComparison,
  differences,
  evidenceIndex,
  sameRoster,
} from "../model.js";
import Person from "./Person.jsx";
import RoundtableComparison from "./RoundtableComparison.jsx";
import Conclusions from "./Conclusions.jsx";
import Sources from "./Sources.jsx";
import EvidenceDrawer from "./EvidenceDrawer.jsx";
import RepeatSummary from "./RepeatSummary.jsx";
import RunPicker from "./RunPicker.jsx";
import Validation from "./Validation.jsx";
import ProcessComparison from "./ProcessComparison.jsx";
import { conditionGroups, independentRuns } from "../process.js";

const replayTabs = [
  ["trajectory", "진행 기록 비교"],
  ["process", "구성·반복 결과"],
  ["conclusions", "검토의견 비교"],
  ["sources", "기록과 규칙"],
];
const evaluationTabs = [["validation", "L1·L2 검증"], ["record", "비교 근거"]];
const readTab = () => new URLSearchParams(location.search).get("tab") ?? "trajectory";

export default function Workspace({ item, runs, suite, initialSelection = null }) {
  const [compositionOpen, setCompositionOpen] = useState(false);
  const [selection, setSelection] = useState(initialSelection);
  const tabs = item.category === "citizen" ? replayTabs : [...replayTabs, ...evaluationTabs];
  const [routeTab, setRouteTab] = useState(readTab);
  const tab = tabs.some(([id]) => id === routeTab) ? routeTab : "trajectory";
  const showEvaluation = tab === "validation" || tab === "record";
  useEffect(() => {
    const read = () => setRouteTab(readTab());
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  function setTab(value) {
    if (value === tab) return;
    const url = new URL(location.href);
    url.searchParams.set("tab", value);
    history.pushState(null, "", url);
    setRouteTab(value);
  }
  const [inspect, setInspect] = useState(null);
  const ids = selection ?? defaultComparison(runs);
  const selected = ids.map((id) => runs.find((run) => run.id === id)).filter(Boolean);
  const roster = (selected[1] ?? selected[0])?.roster.map((person) => person.id) ?? [];
  const evidence = useMemo(() => evidenceIndex(item), [item]);
  const conditions = conditionGroups(item, runs, selected[0]);
  function chooseGroup(group) {
    const changed = group.completed.find(run => run.seed === (selected[0]?.seed ?? 101)) || group.completed[0] || group.runs[0];
    const original = conditions[0]?.completed ?? [];
    const base = original.find(run => run.seed === changed?.seed) || original[0];
    setSelection([base, changed].filter((run, index, values) => run && values.findIndex(value => value?.id === run.id) === index).map(run => run.id));
    setTab("trajectory");
  }
  function chooseRepetition(value) {
    const matching = selected.map(current => independentRuns(runs.filter(run => comparable(current, run) && sameRoster(current, run))).find(run => run.seed === value)).filter(Boolean);
    setSelection([...new Set(matching.map(run => run.id))]);
  }
  function compare(id) {
    setSelection((old) => {
      const current = old ?? defaultComparison(runs);
      return current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current.slice(-2), id];
    });
  }
  const delta =
    selected.length > 1
      ? differences(selected[0], selected[1], item.issues)
      : null;
  const matched =
    selected.length > 1 &&
    comparable(selected[0], selected[1]) &&
    selected[0].seed === selected[1].seed;
  return (
    <section className="hl-workspace" aria-label={`${item.title} 실험`}>
      <div className="hl-workspace-heading">
        <h2>참여자 구성과 실행 비교</h2>
        <button className="hl-quiet" onClick={() => setTab("sources")}>
          <FileText size={15} />
          기록과 진행 규칙 <ChevronRight size={14} />
        </button>
      </div>
      <div
        className="hl-result-tabs"
        role="tablist"
        aria-label="실행 결과 보기"
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {showEvaluation ? <Validation key={tab} item={item} savedRuns={runs} tab={tab} /> : (
      <div className={`hl-experiment-grid ${tab === "trajectory" ? "hl-room-view" : ""}`}>
        <div className={`hp-composition-shell ${compositionOpen ? "is-open" : "is-collapsed"}`}>
          <button className="hp-composition-toggle" aria-expanded={compositionOpen} aria-controls="hearing-composition" onClick={() => setCompositionOpen(value => !value)}><span>저장된 구성 <small>{roster.length}{item.category === "citizen" ? "개 관점" : "명"} 선택</small></span><ChevronDown size={15} /></button>
        <aside className="hl-composition" id="hearing-composition">
          <div className="hl-panel-heading">
            <h3>참여자 구성</h3>
            <span>{roster.length}{item.category === "citizen" ? "개 관점" : "명"} 선택</span>
          </div>
          <p className="hl-muted">
            저장된 구성을 고르거나 참여자별 자료를 확인하세요.
          </p>
          <label className="hl-label" htmlFor="hearing-preset">
            비교 시나리오
          </label>
          <select
            id="hearing-preset"
            value={
              conditions.find(condition => [...condition.participantIds].sort().join() === [...roster].sort().join())?.id || "custom"
            }
            onChange={(e) => {
              const p = conditions.find((p) => p.id === e.target.value);
              if (p) chooseGroup(p);
            }}
          >
            <option value="custom" disabled>
              직접 구성
            </option>
            {conditions.map((p) => (
              <option key={p.id} value={p.id} disabled={!p.completed.length}>
                {p.label}
              </option>
            ))}
          </select>
          <p className="hl-roster-label">
            {item.category === "citizen" ? <>가정한 시민 관점 <span>실제 응답자 아님</span></> : <>기록 속 참여자 <span>당시 소속·역할</span></>}
          </p>
          <div className="hl-people">
            {item.participants
              .filter((p) => p.baseline)
              .map((p) => (
                <Person
                  key={p.id}
                  person={p}
                  checked={roster.includes(p.id)}
                  inspect={() =>
                    setInspect({
                      title: p.name,
                      evidenceIds: p.evidence.map((e) => e.id),
                    })
                  }
                />
              ))}
          </div>
          <p className="hl-roster-label">추가할 수 있는 관점</p>
          <div className="hl-people">
            {item.participants
              .filter((p) => !p.baseline)
              .map((p) => (
                <Person
                  key={p.id}
                  person={p}
                  checked={roster.includes(p.id)}
                  inspect={() =>
                    setInspect({
                      title: p.name,
                      evidenceIds: p.evidence.map((e) => e.id),
                    })
                  }
                />
              ))}
          </div>
          {item.category !== "citizen" && <p className="hl-compute-note demo-links">
            <a href={`/rehearsal/${encodeURIComponent(item.id)}${selected.length ? `?saved=${encodeURIComponent((selected[1] ?? selected[0]).id)}` : ""}`}>다른 구성으로 새 공청회 실행</a>
          </p>}
        </aside>
        </div>
        <div className="hl-results">
          <details className="hp-run-browser">
          <summary>개별 실행 선택·원본 기록 <span>{runs.length}회</span></summary>
          <RunPicker
            runs={runs}
            ids={ids}
            onCompare={compare}
          />
          </details>
          {selected.length > 1 &&
            selected.every((r) => r.status === "completed") &&
            delta === null && (
              <p className="hl-outcome-note px-5">
                모델·자료 버전 또는 규칙이 달라 직접 비교할 수 없는 실행이
                포함돼 있습니다.
              </p>
            )}
          {delta !== null && tab !== "process" && tab !== "trajectory" && (
            <div className="hl-comparison-note">
              <div>
                <b>
                  {selected.length > 2 && "A와 B: "}
                  {delta === 0
                    ? "비교한 두 실행의 의견서 분류가 같습니다."
                    : `${item.issues.length}개 쟁점 중 ${delta}개의 분류가 달라졌습니다.`}
                </b>
                <p>
                  {sameRoster(selected[0], selected[1])
                    ? "같은 구성의 반복 실행입니다. 모델 출력의 변동을 확인합니다."
                    : matched
                      ? "동일 모델·규칙·seed로 참여자 구성을 바꾼 비교입니다."
                      : "seed나 실행 조건도 다릅니다. 참여자 변화만의 효과로 해석할 수 없습니다."}
                </p>
              </div>
              <button
                onClick={() => setTab("conclusions")}
                aria-label="검토의견 비교 보기"
              >
                의견서 보기 <ArrowRight size={13} />
              </button>
            </div>
          )}
          {tab === "process" && <ProcessComparison item={item} selected={selected} runs={runs} inspect={setInspect} suite={suite} onChoose={chooseGroup} onRepeat={chooseRepetition} />}
          {tab === "trajectory" && <RoundtableComparison item={item} selected={selected} runs={runs} onChoose={chooseGroup} onRepeat={chooseRepetition} onInspect={setInspect} />}
          {tab === "conclusions" && (
            <>
              <Conclusions
                item={item}
                selected={selected}
                inspect={setInspect}
              />
              <div className="px-5 pb-6">
                <RepeatSummary
                  runs={runs}
                  anchor={selected[0]}
                  issues={item.issues}
                />
              </div>
            </>
          )}
          {tab === "sources" && (
            <Sources
              item={item}
            />
          )}
        </div>
      </div>
      )}
      <div className="hl-boundary">
        <FileText size={16} />
        <p>
          <b>실제 기록의 확인 범위</b> {item.historicalOutcome.text}{" "}
          <span>
            위 검토의견은 모델의 생성물입니다. 출처 ID 검사는 수행하지만, 발언
            의미의 충실성은 사람의 검토가 필요합니다.
          </span>
        </p>
      </div>
      {inspect && (
        <EvidenceDrawer
          value={inspect}
          evidence={evidence}
          item={item}
          onClose={() => setInspect(null)}
        />
      )}
    </section>
  );
}
