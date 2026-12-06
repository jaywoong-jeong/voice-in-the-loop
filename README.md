# Voice in the Loop

공개 공청회 기록으로 토론을 리허설합니다. 실제 기록과 시뮬레이션의 쟁점·논거를 비교하고, 패널이나 진행 방식을 바꿨을 때 어떤 판단이 달라지는지 살펴볼 수 있습니다.

![Voice in the Loop 소개 화면](docs/images/landing.jpg)

## 빠른 시작

Node.js와 npm이 필요합니다.

```sh
cd demo/web
npm ci
npm run dev
```

브라우저에서 [localhost:5173](http://localhost:5173/)을 열면 됩니다. 저장된 실행, 검증 결과, 실험은 API 키 없이 볼 수 있습니다. 새 실행에는 OpenRouter API 키와 모델 ID를 입력합니다.

## 데모 둘러보기

1. **공청회 재현** · `/cases`에서 사회적경제, AI 감독, 수리권 공청회를 열고 seed별 진행 기록을 재생합니다. **L1·L2 검증** 탭의 행렬 셀을 누르면 실제 기록 요약과 생성 로그의 근거가 나란히 나옵니다.
2. **새 공청회** · `/rehearsal`에서 참여자와 진행자를 설정합니다. **저장된 예시 구성 불러오기**를 선택하면 API 키 없이 원탁 재생, A/B 비교, 재구성까지 경험할 수 있습니다.
3. **실험** · `/experiments`에서 같은 쟁점에 대한 페르소나 네 조건의 답변, 사례별 L1·L2·L3 자료 범위, 189회 구성 비교의 실행 목록을 확인합니다.

## 검증과 실험

- **L1·L2** · 공청회 3개 × 조건 4개 × seed 3개를 비교했습니다. 자료 기반 패널과 이름·직함 및 안건 기준선, 실제 기록의 자동 코딩 요약을 제공하는 참고선을 포함합니다. 쟁점·논거 대응은 모델 평가이며 사람 검수 전입니다. [검증 방법과 한계](docs/validation.md) · [평가 결과 JSON](demo/web/public/data/fidelity.json)
- **페르소나** · 역할, 합성 배경, 출처 요약의 조합에 따른 108개 결과를 사례와 seed가 같은 것끼리 비교합니다. [페르소나 실험 결과](demo/experiments/persona-ablation-20261111/report.md)
- **구성 변경** · 같은 사례의 원 구성과 참여자 추가·제외 조건을 같은 seed로 맞춰 비교합니다. [구성 실험 결과](demo/experiments/ablation-suite-20261104/report.md)

![실제 기록 요약과 생성 로그를 나란히 보여 주는 근거 비교](docs/images/validation.jpg)

실존 발언자의 입장은 공개 진술 요약입니다. 확인 질문과 검토의견서는 모델 출력이며, 정책 효과나 실제 집단의 판단을 예측하기 위한 수치로 해석하기 어렵습니다.

[발표 화면 흐름](docs/presentation-flow.md) · [실행과 데이터 갱신](demo/README.md) · [사례별 원문과 자료 범위](docs/hearing-cases.md)
