import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { fetchCases } from "../lab/hearings/api.js";
import { personaSource } from "../rehearsal/perspectives.js";

const Dithering = lazy(() => import("@paper-design/shaders-react").then(({ Dithering }) => ({ default: Dithering })));

const chapters = [
  {
    id: "simulation", label: "시뮬레이션", title: "공개 자료에서 토론을 시작합니다.",
    description: "진술서와 공개 발언을 바탕으로 참여자의 입장을 정리합니다. 진행자가 질문하고, 각 참여자에게서 관련 입장과 후속 질문을 모아 쟁점별 검토의견서를 작성합니다.",
    steps: ["참여자 자료", "진행자 질의", "확인 질문", "검토의견서"],
    href: "/cases", link: "저장된 공청회 재생",
  },
  {
    id: "validation", label: "검증", title: "같은 쟁점을 다뤘을까? 같은 이유였을까?",
    description: "비교 대상 기록을 따로 두고 여러 seed로 실행합니다. 실제 기록과 모델 로그에서 쟁점을 추출한 뒤, 누가 어떤 조건에서 무슨 이유로 그 입장을 냈는지까지 비교합니다.",
    steps: ["여러 seed로 반복", "L1 · 쟁점과 발언 비중", "L2 · 발언자별 입장·논거", "기준선과 기록 공개 참고선"],
    href: "/cases/us-ai-2023?tab=validation", link: "L1·L2 비교 열기",
  },
  {
    id: "persona", label: "페르소나", title: "관점을 만드는 데 어떤 자료를 쓸까?",
    description: "실존 발언자의 입장은 공개 기록의 요약으로 고정합니다. 추가 관점은 가상의 역할과 상황으로 표시합니다. 실험에서는 역할, 합성 배경, 자료 요약을 각각 넣거나 빼고 모델 출력의 변화를 관찰했습니다.",
    steps: ["역할", "역할 + 합성 배경", "역할 + 자료 요약", "역할 + 둘 다"],
    href: "/experiments/persona", link: "페르소나 조건 실험 보기",
  },
  {
    id: "how-to", label: "직접 실행", title: "패널을 바꾸면 어떤 판단이 달라질까?",
    description: "공청회 사례를 고르고 참여자를 넣거나 빼세요. 진행자의 질문 방향과 라운드도 바꿀 수 있습니다. 원 구성과 변경 구성을 같은 모델과 seed로 실행하고, 쟁점별 의견서를 나란히 비교합니다.",
  },
];

const walkthrough = [
  ["cases", "사례 고르기", "/cases"],
  ["config", "참여 구성과 진행 방식 바꾸기", "/rehearsal/us-ai-2023"],
  ["run", "실행 또는 저장된 기록 재생", "/rehearsal/us-ai-2023/run"],
  ["compare", "원 구성과 결과 비교", "/rehearsal/us-ai-2023/compare"],
];

function PersonaExample() {
  const [example, setExample] = useState(null);
  useEffect(() => {
    let current = true;
    fetchCases().then(({ cases }) => {
      const hearing = cases.find(({ id }) => id === "us-ai-2023");
      const speaker = hearing?.participants.find(({ id }) => id === "gary-marcus");
      if (!current || !speaker?.evidence.length) return;
      const note = speaker.evidence[0];
      setExample({ speaker, note, source: hearing.sources.find(({ id }) => id === note.sourceId) });
    }).catch(() => {});
    return () => { current = false; };
  }, []);
  return <div className="demo-persona-example">
    {example && <div className="demo-evidence-pair">
      <article>
        <h3>공개 진술 자료</h3>
        <p>{example.note.text}</p>
        {example.source?.url && <a href={example.source.url} target="_blank" rel="noreferrer">{example.note.locator}</a>}
      </article>
      <article>
        <h3>기록 기반 발언자 카드</h3>
        <strong>{example.speaker.name} · {example.speaker.role}</strong>
        <p>공개 진술의 입장 요약을 고정합니다. 실행 중 모델은 관련 자료를 선택해 확인 질문을 작성합니다.</p>
      </article>
    </div>}
    <div className="demo-evidence-pair">
      <article><h3>추가 관점 · 가정</h3><p>예를 들어 소규모 사업자의 심사 비용 부담을 가정해 별도 자리에 넣을 수 있습니다.</p></article>
      <article><h3>합성 인물 · 배경</h3><p>지역과 직업 같은 배경을 추가할 수 있습니다. 합성 배경에는 정책 입장을 부여하지 않습니다.</p>
        <a href={personaSource} target="_blank" rel="noreferrer">합성 프로필 출처</a></article>
    </div>
  </div>;
}

function Walkthrough() {
  return <>
    <div className="demo-walkthrough">{walkthrough.map(([id, title, href]) => <article key={id}>
      <img src={`/tutorial/${id}.jpg`} alt={`${title} 데모 화면`} width="720" height="470" loading="lazy" />
      <h3>{title}</h3>
      <a href={href} aria-label={`${title} 해 보기`}>해 보기 <ArrowUpRight aria-hidden="true" size={15} /></a>
    </article>)}</div>
    <p className="demo-links"><a href="/experiments/persona">실험에서 조건별 답변 비교 <ArrowUpRight aria-hidden="true" size={16} className="inline" /></a></p>
  </>;
}

export default function Landing() {
  const [active, setActive] = useState(chapters[0].id);
  const [animated, setAnimated] = useState(false);
  const [hovered, setHovered] = useState(false);
  const hero = useRef(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let heroVisible = true;
    const update = () => setAnimated(motion.matches && heroVisible && !document.hidden);
    update();
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    const heroObserver = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      update();
    });
    heroObserver.observe(hero.current);
    const observer = new IntersectionObserver((entries) => {
      const current = entries.find((entry) => entry.isIntersecting);
      if (current) setActive(current.target.id);
    }, { rootMargin: "-24% 0px -54% 0px" });
    chapters.forEach(({ id }) => observer.observe(document.getElementById(id)));
    return () => {
      observer.disconnect();
      heroObserver.disconnect();
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return <main className="demo-landing">
    <section className="landing-viewport" ref={hero}>
      <div className="landing-frame" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
        <div className="landing-scene demo-hero">
          {animated && <div className="demo-hero-effect" aria-hidden="true">
            <Suspense fallback={null}><Dithering colorBack="#00000000" colorFront="#171717" shape="warp" type="4x4" speed={hovered ? 0.6 : 0.2} className="size-full" minPixelRatio={1} /></Suspense>
          </div>}
          <div className="landing-content demo-hero-content">
            <h1 className="landing-title">공청회에<br />더 많은 관점을</h1>
            <p className="landing-description">실제 공청회 기록에 새로운 관점과 확인 질문을 더합니다. 어떤 논거가 새로 드러나고, 쟁점별 검토의견이 어떻게 달라지는지 살펴봅니다.</p>
            <div className="landing-actions demo-hero-actions">
              <a className="demo-primary" href="#simulation">사용 흐름 보기 <ArrowDown aria-hidden="true" size={17} /></a>
              <a href="/cases">공청회 사례 열기 <ArrowUpRight aria-hidden="true" size={17} /></a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div className="demo-story">
      <nav aria-label="튜토리얼 단계">
        {chapters.map(({ id, label }, index) => <a key={id} href={`#${id}`} aria-current={active === id ? "step" : undefined}><span>{index + 1}</span>{label}</a>)}
      </nav>
      <div>
        {chapters.map(({ id, title, description, steps, href, link }) => <section className="demo-chapter" id={id} key={id}>
          <h2>{title}</h2>
          <p>{description}</p>
          {id === "persona" && <PersonaExample />}
          {id === "how-to" ? <Walkthrough /> : <>
            <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
            <a href={href}>{link} <ArrowUpRight aria-hidden="true" size={17} /></a>
          </>}
        </section>)}
      </div>
    </div>
    <footer className="demo-landing-footer">
      <strong>Voice in the Loop · KAIST</strong>
      <p>실존 발언자의 입장은 공개 기록 요약입니다. 생성된 질문과 의견서는 모델 출력이며, 공개 기록의 사전학습 포함 여부는 확인하기 어렵습니다.</p>
    </footer>
  </main>;
}
