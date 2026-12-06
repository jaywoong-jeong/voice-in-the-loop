# Voice in the Loop

**공청회가 열리기 전에, AI로 미리 리허설할 수 있을까?**

![랜딩](docs/images/landing.jpg)

## 한눈에 보기

| | |
| --- | --- |
| 질문 | 실제 공청회를 AI 발언자 패널로 재현할 수 있는가? 재현했다면 구성을 바꿔 리허설하는 데 쓸 수 있는가? |
| 방법 | 공개된 진술서와 발제문 요약으로 패널을 구성하고, 비교에 쓰는 질의·토론 기록을 따로 둔다 |
| 검증 | 세 seed의 저장된 실행을 실제 기록과 L1(쟁점)·L2(발언자·입장·논거)로 비교한다. 자동 추출·매칭 결과는 사람 검수 전이다 |
| 데이터 | 실제 공청회 6개(한국 3, 미국 3)와 시민 공론화 3개. 저장된 실행 195회 |
| 쓰임 | 시민 참여를 대체하지 않는다. 실제 공청회 전에 빠진 관점과 더 물어야 할 질문을 찾는 리허설 도구다 |

## 데모가 보여주는 것

### 1. 공청회 재현과 검증

공청회 사례를 고르면 원 구성과 변형 구성의 저장된 실행을 재생할 수 있다. L1·L2 화면에서는 기준선별 평균과 반복 범위, seed별 쟁점 대응과 발언자별 논거를 살펴본다.

![사례 목록](docs/images/lab.jpg)

![AI 감독과 안전 기준 사례](docs/images/case.jpg)

![실제 기록과 비교한 L1·L2 결과](docs/images/validation.jpg)

### 2. 구성을 바꿔 새 공청회 돌리기

공청회 사례, 참여자, 추가 가상 관점, 진행자 질문 방향과 라운드를 설정한다. 개인 OpenRouter API 키와 모델 ID로 실행하고, 원 구성과 변경 구성의 쟁점별 판단과 근거를 비교한다.

![새 공청회 참여자와 진행 설정](docs/images/rehearsal.jpg)

### 3. 우리가 한 실험

- **페르소나 조건 비교:** 역할만 / 역할 + 합성 배경 / 역할 + 출처 요약 / 둘 다. 페르소나를 만드는 방식에 따라 같은 질문의 답이 어떻게 달라지는가. 108회 실행, [결과 요약](demo/experiments/persona-ablation-20261111/report.md).
- **쟁점과 구성 변경:** 사례·구성·seed별 189회 실행을 확인하고, 판단이 달라진 비교 쌍에서 저장된 실행을 열어 본다.

## 어떻게 재현하나

```text
사례 자료 (진술서·발제문·공개 발언, 당일 기록은 제외)
  → 발언자 패널 (실존 발언자는 기록 요약, 추가 관점은 "(가정)" 표시)
  → 진행자 질문과 발언 순서
  → 쟁점별 의견서 (권고 / 조건부 / 보류)
  → 실제 기록과 비교
```

실존 발언자의 입장은 고정된 기록 요약 문장으로만 나가고, 모델은 확인 질문과 의견서를 만든다. 자료가 없는 발언자는 응답을 만들지 않는다. 사례별 근거는 [docs/hearing-cases.md](docs/hearing-cases.md).

## 어떻게 검증하나

| 층위 | 비교 단위 | 지표 |
| --- | --- | --- |
| L1 쟁점 | 쟁점 (질문 형태) | 쟁점 재현율, 쟁점별 발언 비중 차이(JSD) |
| L2 발언자·입장·논거 | (발언자, 쟁점, 입장+조건, 이유) | 논거 재현율·정확도, 입장 일치율, 발언자 구별도 |

주제가 겹치는 것만으로는 재현됐다고 할 수 없다. 선행 연구에서도 안건 커버리지는 프롬프트 단서만으로 크게 오르고(Point of Order), 신고리 공론화 재현에서는 입장 분포와 집단 간 차이 방향이 어긋났다(From Simulated Citizens to Simulated Deliberation). 그래서 L2를 대표 지표로 두고, 이름만 준 조건과 안건만 준 조건을 기준선으로 비교한다. 자세한 내용은 [docs/validation.md](docs/validation.md).

## 화면과 발표 흐름

| 경로 | 화면 |
| --- | --- |
| `/` | 시뮬레이션, 검증, 페르소나, 직접 실행을 소개하는 스크롤 튜토리얼 |
| `/cases` | 공청회 사례와 저장된 실행 |
| `/cases/<caseId>/validation` | 사례별 L1·L2 지표와 근거 |
| `/rehearsal` | 참여자·진행 설정, OpenRouter 키로 실행, 원 구성과 비교 |
| `/experiments` | 페르소나 조건 비교, 쟁점과 구성별 실행 목록 |

발표 순서는 [발표 흐름](docs/presentation-flow.md)에 있다.

## 실행

```bash
cd demo/web
npm install
npm run dev
```

저장된 실행·검증·실험은 API 키 없이 볼 수 있다. 새 공청회에 입력한 키는 브라우저 메모리에만 두고, 모델 요청은 브라우저에서 OpenRouter로 직접 보낸다. 실행과 데이터 재생성 방법은 [데모 실행 안내](demo/README.md)에 있다.

## 한계

- 공개 기록은 모델 사전학습에 들어갔을 수 있다. 입력에서 뺐다는 것과 오염이 없다는 것은 다르다.
- 실존 발언자의 입장은 기록 요약이며 직접 인용이 아니다.
- 기록상 결과를 확인할 수 없는 항목은 N/A로 둔다.
- 재현 점수는 공청회 결과나 정책 효과의 예측이 아니다.

무엇이 실제 기록이고 무엇이 생성·가정인지는 [docs/data-provenance.md](docs/data-provenance.md).

## 저장소 구조

```text
docs/                  발표 흐름, 검증 설계, 사례 근거, 데이터 출처, 이미지
demo/data/hearings/    공청회 사례 JSON
demo/shared/           공청회 실행 계획과 근거에 기반한 실행 엔진
demo/scripts/          저장된 실행 내보내기와 L1·L2 평가
demo/experiments/      페르소나 조건 비교, 구성 변경 실험 결과 요약
demo/web/              React + Vite 공개 데모
```

## 관련 연구

- Jeong, J. & Na, R. *Simulating Aggregate Electoral Opinion Trajectories with LLM Personas and Media Exposure*. COLM 2026.
- Jeong, J. *Let Them Speak: Finding Who Policy Leaves Behind via Blind-Spot-Targeted LLM Simulation*. PoliSim@CHI 2026.
- *Point of Order: Action-Aware LLM Persona Modeling for Civic Deliberation*. arXiv 2511.17813.
- *From Simulated Citizens to Simulated Deliberation*. arXiv 2609.07573.
- Fulay, S., Dimitrakopoulou, D., & Roy, D. *The Empty Chair: Using AI Personas to Raise Missing Perspectives in Policy Deliberations*. PersonaLLM@NeurIPS 2025.
