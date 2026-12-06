import { useEffect, useRef } from "react";
import { ExternalLink, FileText, X } from "lucide-react";

export default function EvidenceDrawer({
  value,
  evidence,
  item,
  onClose,
}) {
  const close = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    close.current?.focus();
    const key = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = before;
      previous?.focus();
    };
  }, []);
  return (
    <div className="hl-drawer-backdrop" onClick={onClose}>
      <section
        className="hl-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="발언과 출처 근거"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const list = [...e.currentTarget.querySelectorAll("button,a[href]")];
          if (e.shiftKey && document.activeElement === list[0]) {
            e.preventDefault();
            list.at(-1)?.focus();
          } else if (!e.shiftKey && document.activeElement === list.at(-1)) {
            e.preventDefault();
            list[0]?.focus();
          }
        }}
      >
        <div className="hl-drawer-top">
          <p className="hl-eyebrow">발언의 근거 확인</p>
          <button
            ref={close}
            className="hl-icon-button"
            aria-label="근거 패널 닫기"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <h2>{value.title}</h2>
        {value.text && (
          <div className="hl-inspected-text">
            <span>
              {value.kind === "demo-reading" ? "고정 입장 요약·모델 질문과 검토의견" : value.sourceText
                ? "모델의 확인 질문"
                : value.kind === "abstention"
                  ? "자료 부족 안내"
                  : "모델이 생성한 검토 내용"}
            </span>
            <p>{value.generatedQuestion || value.text}</p>
          </div>
        )}
        <p className="hl-muted">
          다음은 원문을 바탕으로 작성한 입장 요약입니다. 원문 인용문이 아닙니다.
          가상 역할에는 시나리오 가정을 표시합니다.
        </p>
        {[...new Set(value.evidenceIds || [])].map((id) => {
          const e = evidence[id];
          if (!e) return null;
          const s = item.sources.find((s) => s.id === e.sourceId);
          return (
            <article className="hl-evidence" key={id}>
              <span
                className={`hl-position ${e.personKind === "hypothetical" ? "defer" : "adopt"}`}
              >
                {e.personKind === "hypothetical"
                  ? "시나리오 가정"
                  : "기록 기반 요약"}
              </span>
              <h3>{e.person}</h3>
              <p>{e.text}</p>
              <div className="hl-evidence-locator">
                <FileText size={14} />
                {e.locator}
              </div>
              {s && (
                <a href={s.url} target="_blank" rel="noreferrer">
                  원문 출처 열기 <ExternalLink size={12} />
                </a>
              )}
              <small>{id}</small>
            </article>
          );
        })}
        <p className="hl-drawer-note">
          입장 요약은 모델이 바꾸지 않습니다. 생성 질문과 의견서의 의미가 자료에
          충실한지는 별도 검토가 필요합니다.
        </p>
      </section>
    </div>
  );
}
