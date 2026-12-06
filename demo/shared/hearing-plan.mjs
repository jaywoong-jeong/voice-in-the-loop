export const SUITE_SEEDS = [101, 202, 303];
export const rosterKey = ids => [...ids].sort().join("|");

export function ablationConditions(item) {
  const baseline = item.participants.filter(p => p.baseline).map(p => p.id);
  const conditions = new Map();
  function add(id, label, participantIds, kind) {
    const ids = item.participants.filter(p => participantIds.includes(p.id)).map(p => p.id);
    if (!ids.length || !item.participants.some(p => ids.includes(p.id) && p.supported)) return;
    const key = rosterKey(ids);
    if (!conditions.has(key)) conditions.set(key, { id, label, participantIds: ids, kind });
  }
  add("original", item.category === "citizen" ? "원 가상 관점 구성" : "원 참여자 구성", baseline, "baseline");
  for (const person of item.participants.filter(p => p.baseline))
    add(`without-${person.id}`, `${person.name} 제외`, baseline.filter(id => id !== person.id), "remove-one");
  for (const person of item.participants.filter(p => !p.baseline))
    add(`with-${person.id}`, `${person.name} 추가`, [...baseline, person.id], "add-one");
  for (const preset of item.presets || [])
    add(preset.id, preset.name, [...baseline.filter(id => !preset.remove.includes(id)), ...preset.add], "preset");
  return [...conditions.values()];
}

export function matchingRuns(item, runs, condition, anchor) {
  return runs.filter(run => run.caseId === item.id && run.dataHash === item.dataHash &&
    rosterKey(run.roster.map(p => p.id)) === rosterKey(condition.participantIds) &&
    (!anchor || (run.model.provider === anchor.model.provider && run.model.name === anchor.model.name &&
      run.model.digest === anchor.model.digest && run.protocolVersion === anchor.protocolVersion && run.rounds === anchor.rounds)));
}
