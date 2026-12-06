# 데이터 출처: 실제, 생성, 가정

2026-12-07 점검 결과. 발표나 공개 전에 무엇이 실제 기록이고 무엇이 모델 생성 또는 가정인지 구분해 둔다.

## 공청회 사례 9개 (`demo/data/hearings/cases/`)

지어낸 수치는 없다. 실존 발언자의 입장 텍스트는 모두 **기록을 요약한 큐레이터 문장**(`textKind: curator_paraphrase`)이며 직접 인용이 아니다.

| 사례 | 기록 | 출처 | 실제 발언자 |
| --- | --- | --- | --- |
| `us-ai-2023` | 공식 전문 | govinfo CHRG-118shrg52706 | 3 + 가정 1 |
| `us-repair-2023` | 공식 전문 | govinfo CHRG-118hhrg53108 | 5 + 가정 1 |
| `us-tickets-2023` | 공식 전문 | govinfo CHRG-118shrg52250 | 6 + 가정 1 |
| `kr-social-economy-2014` | 프로그램·발제문·일부 녹취 | sehub.net | 9 (2명은 이름만, 응답 생성 안 함) |
| `kr-ai-2024` | 진술서만 | 자료집 미러(국회 원 사이트 아님) | 4 + 가정 1 |
| `kr-inclusion-2024` | 진술서만 | 같은 자료집 | 2 + 가정 2 |
| `citizen-shinkori-2017` | 집계 결과만 | 공론화위원회 발표문 | 0, 가상 관점 6 |
| `citizen-admissions-2018` | 집계 결과만 | korea.kr 브리핑 | 0, 가상 관점 6 |
| `citizen-a1r-2019` | 집계 결과만 | Stanford CDD | 0, 가상 관점 6 |

- 신고리 "시민참여단 471명, 재개 59.5%"는 발표문 원문에서 확인했다.
- 신고리 "1차 국민조사 20,006명"(`citizen-examples.json`)은 같은 발표문에 없다. 출처를 찾거나 지운다.
- 대입제도 2018 수치는 korea.kr 링크만 있고 로컬 사본으로 확인하지 못했다.

## 모델이 생성한 것 (실제 실행)

- 저장된 공청회 실행 195개 (`demo/web/public/data/runs/`): 로컬 Ollama `qwen3-vl:4b-instruct`. 발언은 고정된 입장 요약 + 모델이 만든 질문, 의견서는 모델 생성.
- 페르소나 조건 비교 108회: [`demo/experiments/persona-ablation-20261111`](../demo/experiments/persona-ablation-20261111/report.md).
- 구성 변경 실험: [`demo/experiments/ablation-suite-20261104`](../demo/experiments/ablation-suite-20261104/report.md).

## 가정으로 표시된 것

- 사례마다 추가한 이용자·운영자 역할: "(가정)" 표시.
- 시민 공론화 3개의 관점 패널: "관점 (가정)", 화면에 "실제 참여자 재현 미검증".
- 합성 인물: Nemotron-Personas-Korea(CC BY 4.0)에서 7명.

## 공개본에서 뺀 것

- 디지털포용 "참여자 추가" 비교 대화: 모델 실행이 아니라 손으로 쓴 대화에 실존 진술인 이름이 붙어 있었다.
- 원탁 토론의 실존 기업인 사진과 지어낸 대사.
- `/legacy` 정책 데모의 난수 설문, 가상 학생, 실제 참가자 자료.
- 연구자 콘솔의 하드코딩된 상태 표시, 화면에 노출된 데모 계정.
