// The public demo replays saved runs from static JSON in /data.
// Regenerate with `node demo/scripts/export-static-data.mjs`.
async function load(path) {
  const response = await fetch(`/data${path}`);
  if (!response.ok) throw Error("저장된 실행 기록을 불러오지 못했습니다.");
  return response.json();
}
export const fetchCases = () => load("/cases.json");
export const fetchRuns = (caseId) =>
  load(caseId ? `/runs/${encodeURIComponent(caseId)}.json` : "/runs/index.json");
export const fetchFidelity = () => load("/fidelity.json");
export const fetchSuite = () => load("/suite.json");
export const fetchPersonaComparisons = () => load("/persona-comparisons.json");
