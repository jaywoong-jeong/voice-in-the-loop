import { useEffect, useState } from "react";
import { fetchCases, fetchRuns, fetchSuite } from "./api.js";

export function useHearingData({ enabled = true, caseId } = {}) {
  const [data, setData] = useState({
    cases: [],
    citizens: [],
    runs: [],
    suite: null,
    ready: false,
    error: "",
  });
  useEffect(() => {
    if (!enabled) return;
    let live = true,
      pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        const [catalog, history, progress] = await Promise.all([
          fetchCases(),
          fetchRuns(caseId),
          fetchSuite(),
        ]);
        if (live)
          setData((old) => ({
            ...old,
            cases: catalog.cases,
            citizens: catalog.citizenExamples || [],
            runs: history.runs,
            suite: progress.suite,
            ready: true,
            error: "",
          }));
      } catch (error) {
        if (live)
          setData((old) => ({ ...old, ready: true, error: error.message }));
      } finally {
        pending = false;
      }
    }
    void refresh();
    return () => {
      live = false;
    };
  }, [enabled, caseId]);
  return data;
}
