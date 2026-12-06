import { ExternalLink, FileText } from "lucide-react";

export default function Sources({ item }) {
  return (
    <div className="hl-tab-content hl-source-content" role="tabpanel">
      <p className="hl-eyebrow">실제 기록에서 가져온 것</p>
      <h3>{item.subtitle}</h3>
      <p>{item.coverage}</p>
      <p>{item.rosterScope}</p>
      <div className="hl-source-cards">
        {item.sources.map((s) => (
          <article key={s.id}>
            <FileText size={19} />
            <div>
              <b>{s.title}</b>
              <p>{s.kind}</p>
              <div>
                <a href={s.url} target="_blank" rel="noreferrer">
                  온라인 출처 <ExternalLink size={12} />
                </a>
              </div>
              {s.sha256 && <small>SHA-256 {s.sha256.slice(0, 20)}…</small>}
            </div>
          </article>
        ))}
      </div>
      <div className="hl-protocol">
        <div>
          <h4>기록이 정한 진행</h4>
          <p>{item.protocol.sourceRules}</p>
          {item.historicalTimeline.map((t, i) => (
            <p key={i}>
              <b>{t.label}</b> · {t.locator}
            </p>
          ))}
        </div>
        <div>
          <h4>시뮬레이션에서 정한 압축</h4>
          <p>{item.protocol.simulationRules}</p>
          <p>
            역할별 입장 요약은 원래 문구를 유지합니다. 모델은 근거를 선택하고
            확인 질문을 생성합니다. 자료 밖의 찬반 전환을 시뮬레이션하지
            않습니다.
          </p>
          <p>{item.protocol.order}</p>
          <p>{item.protocol.budget}</p>
        </div>
      </div>
      <p className="hl-eyebrow">비교를 읽는 방법</p>
      <ol className="hl-method-list">
        <li>원 구성의 반복 실행으로 모델 출력의 변동을 먼저 확인합니다.</li>
        <li>
          같은 모델·진행 규칙·seed에서 참여자 구성을 바꿔 비교합니다. 추가·제외
          시 총 발언량도 달라집니다.
        </li>
        <li>
          변경된 발언과 의견서의 근거를 열어 확인합니다. 출처 ID 검사는 의미의
          충실성을 보장하지 않습니다.
        </li>
        <li>
          이 결과는 이 모델과 입력에 대한 민감도 탐색입니다. 실제 역사에서
          일어났을 결과의 추정값은 아닙니다.
        </li>
      </ol>
      <p className="hl-model-detail">모델, seed, 자료 버전은 실행 JSON에서 확인할 수 있습니다.</p>
    </div>
  );
}
