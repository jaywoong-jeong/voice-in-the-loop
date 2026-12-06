export function comparisonActors(item, runs) {
  return [
    { id: "moderator", name: "진행자", role: "모델 진행", kind: "moderator" },
    ...item.participants.filter(person => person.baseline || runs.some(run => run.roster.some(actor => actor.id === person.id)))
      .map(person => ({ ...person, added: !person.baseline })),
  ];
}

export function comparisonRows(item, runs) {
  const rows = [];
  const maximum = Math.max(0, ...runs.map(run => run.rounds));
  const add = (id, actorId, round, kind, events) => {
    if (!events.some(Boolean)) return;
    const strings = events.map((event, index) => !event ? null : (event.generatedQuestion || event.text || "").replace(/\s+/g, " ").trim() + (kind === "conclusion" ? JSON.stringify(runs[index].conclusion?.decisions || []) : "")).filter(value => value !== null);
    const evidence = events.filter(Boolean).map(event => JSON.stringify([...(event.evidenceIds || [])].sort()));
    rows.push({ id, actorId, round, kind, events,
      wordingDiffers: new Set(strings).size > 1,
      missing: events.some(event => !event),
      rosterDiffers: !["moderator", "synthesizer"].includes(actorId) && runs.some(run => !run.roster.some(person => person.id === actorId)),
      evidenceDiffers: new Set(evidence).size > 1,
    });
  };
  for (let round = 1; round <= maximum; round++) {
    add(`question-${round}`, "moderator", round, "question", runs.map(run => run.events.find(event => event.kind === "question" && event.round === round)));
    for (const person of item.participants)
      add(`response-${round}-${person.id}`, person.id, round, "response", runs.map(run => run.events.find(event => ["response", "abstention"].includes(event.kind) && event.actorId === person.id && event.round === round)));
  }
  add("conclusion", "synthesizer", null, "conclusion", runs.map(run => run.events.find(event => event.kind === "conclusion")));
  return rows;
}

export function missingLogLabel(run, row) {
  if (row.actorId !== "moderator" && row.actorId !== "synthesizer" && !run.roster.some(person => person.id === row.actorId))
    return "이 구성에 포함되지 않은 자리입니다.";
  if (row.round > run.rounds) return "이 실행에는 해당 라운드가 없습니다.";
  if (["running", "queued"].includes(run.status)) return "아직 생성되지 않은 로그입니다.";
  if (["failed", "cancelled"].includes(run.status)) return "실행이 중단되어 이 단계의 로그가 없습니다.";
  return "이 단계의 로그가 없습니다.";
}
