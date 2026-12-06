import { comparable, sameRoster } from "../model.js";
import { SUITE_SEEDS } from "../process.js";

export default function RepeatSelector({ selected, runs, onChange }) {
  const anchor = selected[0];
  if (!anchor || !selected.every(run => run.seed === anchor.seed)) return null;
  return <label className="rcl-repeat-selector">반복 실행<select aria-label="비교할 반복 실행" value={anchor.seed} onChange={event => onChange(Number(event.target.value))}>
    {!SUITE_SEEDS.includes(anchor.seed) && <option value={anchor.seed}>선택한 실행</option>}
    {SUITE_SEEDS.map((seed, index) => {
      const ready = selected.every(current => runs.some(run => run.status === "completed" && run.seed === seed && comparable(current, run) && sameRoster(current, run)));
      return <option key={seed} value={seed} disabled={!ready}>반복 {index + 1}{ready ? "" : " · 생성 대기"}</option>;
    })}
  </select></label>;
}
