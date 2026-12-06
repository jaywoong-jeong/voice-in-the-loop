import { FileText } from "lucide-react";
import DiscussionRoundtable from "../../../shared/ui/DiscussionRoundtable.jsx";
import { rosterLabel } from "../model.js";

export default function Trajectory({ run, item, index, actors, event, playing, onPerson, onInspect, mobileActive }) {
  const present = ["moderator", ...run.roster.map(person => person.id)];
  const active = event && present.includes(event.actorId) ? event.actorId : null;
  const caption = event?.kind === "conclusion" ? "모델 검토의견" : event?.kind === "abstention" ? "자료 부족 안내" : event?.phase || "저장된 로그";
  const target = actors.find(person => person.id === event?.respondsTo);
  return <section className="rcl-room" data-mobile-active={mobileActive} aria-label={`${String.fromCharCode(65 + index)} ${rosterLabel(run)} 원탁`}>
    <header className="rcl-room-heading"><div><span>{String.fromCharCode(65 + index)}</span><h3>{rosterLabel(run)}</h3></div><small>seed {run.seed} · {run.roster.length}{item.category === "citizen" ? "개 관점" : "명"}</small></header>
    <DiscussionRoundtable people={actors} presentIds={present} activeSpeaker={active} targetId={event?.respondsTo}
      playing={playing && event?.kind !== "abstention"} variant="comparison" label={caption}
      title={item.theme || "논의"} subtitle={active ? actors.find(person => person.id === active)?.name.replace(/\s*\(가정\)$/, "") : event?.kind === "conclusion" ? "의견서 작성" : "이 단계의 발언 없음"}
      onSelect={onPerson} ariaLabel={`${rosterLabel(run)} 참여자와 선택한 로그의 발언자`} />
    <div className="rcl-room-caption"><span>{event ? <>{event.actorName}{target ? ` → ${target.name}` : ""}</> : "같은 단계의 로그가 없습니다."}</span>
      {event && <button onClick={() => onInspect({ ...event, title: `${event.actorName} · ${event.phase}` })}><FileText size={12} />근거</button>}
    </div>
  </section>;
}
