import { useState } from "react";
import { ArrowRight, ExternalLink, Users } from "lucide-react";
import { casePath } from "../model.js";

export default function CitizenExamples({ examples, runs = [], suite, alwaysOpen = false }) {
  const [expanded, setExpanded] = useState(false),
    [selected, setSelected] = useState(() => new URLSearchParams(location.search).get("selected"));
  const example = examples.find((e) => e.id === selected) || examples[0];
  if (!example) return null;
  const completed = runs.filter(run => run.caseId === example.simulationCaseId && run.status === "completed").length;
  const cells = suite?.cells.filter(cell => cell.caseId === example.simulationCaseId) || [];
  return (
    <section
      className="mt-7 rounded-2xl border bg-background"
      aria-label="시민 참여 실제 사례"
    >
      {!alwaysOpen && (
        <button
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between gap-4 p-5 text-left"
        >
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Users className="size-4" />
              일반 시민이 참여한 사례
            </h2>
            <p className="mt-2 text-xs text-muted-foreground">
              신고리 · 대입제도 개편 · America in One Room의 실제 결과를
              비교합니다.
            </p>
          </div>
          <ArrowRight
            className={`size-4 shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`}
          />
        </button>
      )}
      {(expanded || alwaysOpen) && (
        <div className="border-t p-5 sm:p-7">
          <div
            className="mb-7 flex flex-wrap gap-2"
            role="tablist"
            aria-label="시민 공론화 사례"
          >
            {examples.map((e) => (
              <button
                key={e.id}
                role="tab"
                aria-selected={e.id === example.id}
                onClick={() => {
                  setSelected(e.id);
                  if (alwaysOpen) {
                    const url = new URL(location.href);
                    url.searchParams.set("selected", e.id);
                    history.replaceState(null, "", url);
                  }
                }}
                className={`rounded-full border px-4 py-2 text-xs ${e.id === example.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {e.title}
              </button>
            ))}
          </div>
          <div className="grid gap-7 lg:grid-cols-2" role="tabpanel">
            <div>
              <p className="text-xs text-muted-foreground">
                {example.country} / {example.date} / 공개된 실제 조사결과
              </p>
              <h3 className="mt-3 text-xl font-semibold">{example.title}</h3>
              <p className="mt-4 text-xs leading-6 text-muted-foreground">
                {example.participants}
              </p>
              <p className="mt-3 text-sm leading-7">{example.fit}</p>
              <p className="mt-4 rounded-xl bg-muted/50 p-4 text-xs leading-6">
                {example.result}
              </p>
              {example.simulationCaseId && <div className="citizen-simulation-entry">
                <a className="case-open" href={casePath(example.simulationCaseId)}>가상 관점 패널의 과정·결과 비교 <ArrowRight size={15} /></a>
                <p>{cells.length ? `${cells.filter(cell => cell.status === "completed").length}/${cells.length}회 완료 · 조건별 ${suite.seeds.length}회 반복` : `${completed}회 완료`} · 실제 시민 지지율과 구분해 표시</p>
              </div>}
              <div className="mt-5 space-y-2">
                {example.sources.map((s) => (
                  <a
                    key={s.id}
                    className="flex items-start gap-2 text-xs leading-6 text-muted-foreground underline underline-offset-4"
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {s.title}
                    <ExternalLink className="mt-1 size-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
            <div className="rounded-xl border p-5">
              <p className="mb-6 text-xs text-muted-foreground">
                {example.metric}
              </p>
              {example.rows.map((row) => (
                <div key={row.label} className="mb-5">
                  <div className="mb-2 flex justify-between gap-3 text-xs">
                    <span>{row.label}</span>
                    <b>
                      {row.pre !== undefined ? `${row.pre.toFixed(1)} → ` : ""}
                      {row.post.toFixed(example.type === "mean" ? 2 : 1)}
                      {example.type !== "mean" ? "%" : "점"}
                    </b>
                  </div>
                  {row.pre !== undefined && (
                    <div className="mb-1 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-foreground/30"
                        style={{ width: `${row.pre}%` }}
                      />
                    </div>
                  )}
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-foreground"
                      style={{
                        width: `${(row.post / (example.type === "mean" ? 5 : 100)) * 100}%`,
                      }}
                    />
                  </div>
                  {row.support && (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      지지·매우 지지 {row.support}%
                    </p>
                  )}
                </div>
              ))}
              {example.type === "paired" && (
                <p className="mb-4 text-[10px] text-muted-foreground">
                  회색: 숙의 전 · 검정: 숙의 후 · 척도 0–100%
                </p>
              )}
              {example.type === "mean" && (
                <p className="mb-4 text-[10px] text-muted-foreground">
                  막대 축 0–5점 · 원 응답 척도 1–5점
                </p>
              )}
              <p className="text-xs leading-6 text-muted-foreground">
                {example.note}
              </p>
            </div>
          </div>
          <p className="mt-6 border-t pt-4 text-xs leading-6 text-muted-foreground">
            {example.dataBoundary}
          </p>
        </div>
      )}
    </section>
  );
}
