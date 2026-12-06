export const POSITION = {
  adopt: "도입 권고",
  conditional: "조건부",
  defer: "보류",
};
export const casePath = (id) => `/cases/${encodeURIComponent(id)}`;
export const STATUS = {
  queued: "대기 중",
  running: "생성 중",
  completed: "완료",
  failed: "실패",
  cancelled: "취소",
};
export function rosterLabel(run) {
  if (run.label) return run.label;
  if (!run.intervention.added.length && !run.intervention.removed.length)
    return "원 참여자 구성";
  return [
    run.intervention.removed.length
      ? `${run.intervention.removed.length}명 제외`
      : "",
    run.intervention.added.length
      ? `${run.intervention.added.length}명 추가`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function sameRoster(a, b) {
  return a.roster.map((p) => p.id).join() === b.roster.map((p) => p.id).join();
}
export function comparable(a, b) {
  return (
    a.caseId === b.caseId &&
    a.dataHash === b.dataHash &&
    a.model.provider === b.model.provider &&
    a.model.name === b.model.name &&
    a.model.digest === b.model.digest &&
    a.protocolVersion === b.protocolVersion &&
    a.rounds === b.rounds
  );
}
export function differences(a, b, issues) {
  if (!a?.conclusion || !b?.conclusion || !comparable(a, b)) return null;
  return issues.filter(
    (i) =>
      a.conclusion.decisions.find((d) => d.issueId === i.id)?.position !==
      b.conclusion.decisions.find((d) => d.issueId === i.id)?.position,
  ).length;
}
export function defaultComparison(runs) {
  const done = runs.filter((r) => r.status === "completed");
  const base =
    done.find(
      (r) =>
        !r.intervention.added.length &&
        !r.intervention.removed.length &&
        r.seed === 101,
    ) || done[0];
  if (!base) return runs.slice(0, 1).map((r) => r.id);
  const other =
    done.find(
      (r) =>
        comparable(base, r) &&
        r.intervention.removed.length &&
        base.seed === r.seed,
    ) ||
    done.find(
      (r) =>
        comparable(base, r) && !sameRoster(base, r) && base.seed === r.seed,
    ) ||
    done.find((r) => r.id !== base.id && comparable(base, r));
  return [base, other].filter(Boolean).map((r) => r.id);
}
export function groupRuns(runs) {
  const groups = new Map();
  for (const run of [...runs]
    .filter((r) => ["completed", "running", "queued"].includes(r.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const key = JSON.stringify([
      run.roster.map((p) => p.id),
      run.model.digest,
      run.dataHash,
      run.protocolVersion,
      run.rounds,
    ]);
    const group = groups.get(key) || {
      id: key,
      label: rosterLabel(run),
      runs: [],
    };
    group.runs.push(run);
    groups.set(key, group);
  }
  return [...groups.values()];
}
export function evidenceIndex(item) {
  return Object.fromEntries(
    item.participants.flatMap((p) =>
      p.evidence.map((e) => [
        e.id,
        { ...e, person: p.name, personKind: p.kind },
      ]),
    ),
  );
}
export function downloadRun(run) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(run, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `hearing-${run.caseId}-${run.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const personInitial = (name) =>
  /[가-힣]/.test(name)
    ? name.slice(0, 1)
    : name
        .split(" ")
        .map((s) => s[0])
        .slice(0, 2)
        .join("");
