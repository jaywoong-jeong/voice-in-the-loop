// Anonymous summaries of synthetic background attributes. No policy opinion is supplied.
export const personaSource = "https://huggingface.co/datasets/nvidia/Nemotron-Personas-Korea";
export const syntheticPerspectives = [
  { id: "synthetic-starter", name: "독립을 준비하는 청년", role: "합성 인물 · 자립 준비", text: "서울에 살며 가족과 함께 지내는 청년이다. 디지털 도구에 익숙하며 생활비와 독립을 준비하는 상황으로 설정한다." },
  { id: "synthetic-clinic", name: "디지털 장비를 쓰는 치과의사", role: "합성 인물 · 전문직", text: "서울에서 치과 진료를 하며 디지털 기기를 익숙하게 쓰는 중년이다. 진료 환경과 가정에서 기술을 사용하는 상황으로 설정한다." },
  { id: "synthetic-senior", name: "동네에서 생활하는 고령자", role: "합성 인물 · 일상생활", text: "서울의 오래된 단독주택에 거주하며, 가사와 여가 활동을 스스로 하는 고령자로 설정한다." },
].map(({ id, name, role, text }) => ({
  id, name, role, kind: "hypothetical", supported: true, baseline: false,
  evidence: [{ id: `${id}-note`, sourceId: "nemotron-background", locator: "Nemotron-Personas-Korea · 샘플 속성을 익명 요약", text, textKind: "synthetic_background" }],
}));
