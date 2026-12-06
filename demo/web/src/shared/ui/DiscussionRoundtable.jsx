import { roundtablePositions } from "../lib/roundtable.js";
import "./discussion-roundtable.css";

export default function DiscussionRoundtable({
  people, presentIds, activeSpeaker, highlightedIds, targetId, playing = false,
  title, label = "논점", subtitle, portraitForPerson = () => null,
  onSelect, variant = "live", ariaLabel = "원탁 참여자",
}) {
  const seats = roundtablePositions(people);
  const present = presentIds ? new Set(presentIds) : new Set(people.map(person => person.id));
  return <div className={`drt drt-${variant} ${people.length > 8 ? "drt-dense" : ""}`} role="group" aria-label={ariaLabel}>
    <div className="drt-table"><span>{label}</span><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</div>
    {seats.map(person => {
      const included = present.has(person.id);
      const speaking = included && activeSpeaker === person.id;
      const highlighted = included && (speaking || highlightedIds?.has(person.id));
      const image = portraitForPerson(person);
      const name = person.name.replace(/\s*\(가정\)$/, "");
      const initials = person.id === "moderator" ? "M" : /[가-힣]/.test(name) ? name.length <= 3 ? name : name.slice(0, 2) : name.split(" ").map(word => word[0]).slice(0, 2).join("");
      return <button type="button" key={person.id}
        className={`drt-seat ${included ? "is-present" : "is-absent"} ${highlighted ? "is-highlighted" : ""} ${speaking ? "is-speaking" : ""} ${included && targetId === person.id ? "is-target" : ""}`}
        style={{ left: `${person.x}%`, top: `${person.y}%` }} data-actor-id={person.id} data-present={included}
        aria-label={included ? variant === "live" ? `${person.fullName || person.name}의 설정 보기` : `${person.name}의 로그 보기` : `${person.name} · 이 구성에 없음`}
        aria-pressed={speaking} title={`${person.name}${person.role ? ` · ${person.role}` : ""}${included ? "" : " · 이 구성에 없음"}`}
        onClick={() => onSelect?.(person)}>
        <span className="drt-portrait">{image ? <img src={image} alt="" className="drt-avatar" /> : <span className="drt-avatar drt-initials">{initials}</span>}
          {speaking && playing && <span className="drt-speaking-bars" aria-hidden="true"><i /><i /><i /></span>}
        </span>
        <span className="drt-name">{name}</span>
        {variant === "comparison" && <small>{!included ? "미포함" : person.added ? "추가" : person.kind === "hypothetical" ? "가정" : person.id === "moderator" ? "모델 진행" : ""}</small>}
      </button>;
    })}
  </div>;
}
