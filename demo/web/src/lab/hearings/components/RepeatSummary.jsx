import { comparable, POSITION, rosterLabel } from "../model.js";

export default function RepeatSummary({ runs, anchor, issues }) {
  if (!anchor) return null;
  const groups = new Map();
  for (const run of runs.filter(
    (r) => r.status === "completed" && comparable(anchor, r),
  )) {
    const key = JSON.stringify([run.roster.map((person) => person.id), run.facilitation]);
    const group = groups.get(key) || [];
    group.push(run);
    groups.set(key, group);
  }
  return (
    <section className="mt-8 border-t pt-6">
      <h3 className="text-sm font-semibold">구성별 반복 결과</h3>
      <p className="mt-2 text-xs leading-6 text-muted-foreground">
        첫 선택 실행과 같은 모델·자료·규칙의 결과입니다. 실행 수가 적으므로 실제
        집단의 확률이나 인과효과로 해석하지 않습니다.
      </p>
      <div className="mt-4 space-y-3">
        {[...groups.values()].map((group) => (
          <article key={group[0].id} className="rounded-xl bg-muted/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold">{rosterLabel(group[0])}</h4>
              <span className="text-[10px] text-muted-foreground">
                {group.length}회 · seed {group.map((r) => r.seed).join(", ")}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {issues.map((issue) => {
                const counts = Object.fromEntries(
                  Object.keys(POSITION).map((key) => [
                    key,
                    group.filter(
                      (r) =>
                        r.conclusion.decisions.find(
                          (d) => d.issueId === issue.id,
                        )?.position === key,
                    ).length,
                  ]),
                );
                return (
                  <div
                    className="flex flex-wrap justify-between gap-2 text-[11px]"
                    key={issue.id}
                  >
                    <span className="text-muted-foreground">{issue.title}</span>
                    <b className="font-medium">
                      {Object.entries(counts)
                        .filter(([, n]) => n)
                        .map(
                          ([key, n]) => `${POSITION[key]} ${n}/${group.length}`,
                        )
                        .join(" · ")}
                    </b>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
