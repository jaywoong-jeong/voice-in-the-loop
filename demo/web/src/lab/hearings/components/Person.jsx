import { FileText } from "lucide-react";

export default function Person({ person: p, checked, inspect }) {
  return (
    <div className={`hl-person ${checked ? "included" : "excluded"}`}>
      <label>
        <input type="checkbox" checked={checked} disabled aria-label={`${p.name} 선택한 구성에 포함`} />
        <span>
          <b>{p.name}</b>
          {p.role !== "가상 시민 관점 · 실제 응답자 아님" && <small>{p.role}</small>}
          {!p.supported && <em>입장 자료 없음 · 응답 생성 안 함</em>}
          {p.role !== "가상 시민 관점 · 실제 응답자 아님" && (p.kind === "hypothetical" || !p.baseline) && (
            <em>
              {p.kind === "hypothetical"
                ? "가상 역할 · 명시적 가정"
                : "실제 종합토론 발언자"}
            </em>
          )}
        </span>
      </label>
      <button
        className="hl-icon-button"
        aria-label={`${p.name} 입장 근거 보기`}
        onClick={inspect}
      >
        <FileText size={13} />
      </button>
    </div>
  );
}
