# 데모 웹

실제 공청회 기록에 관점과 질문을 더하는 데모의 웹 앱이다. 프로젝트 소개는 [README](../README.md), 화면별 안내는 [발표 흐름](../docs/presentation-flow.md)에 있다.

## 구조

| 경로 | 화면 | 코드 |
| --- | --- | --- |
| `/` | 랜딩 | `web/src/landing/` |
| `/cases` | 공청회 사례와 저장된 실행 | `web/src/lab/hearings/` |
| `/cases/<caseId>?tab=validation` · `?tab=record` | 사례별 L1·L2 지표와 근거 | `web/src/lab/hearings/` |
| `/rehearsal/<caseId>` · `/run` · `/compare` | 구성, 저장된 실행 재생 또는 라이브 실행, 비교 | `web/src/rehearsal/`, `shared/hearing-engine.mjs` |
| `/experiments/{persona,topics,runs}` | 페르소나 답변, 비교 범위, 구성 변경 실행 | `web/src/experiments/` |

저장된 실행과 검증은 정적 JSON을 읽는다. 새 실행은 브라우저에서 사용자의 OpenRouter 키로 모델을 호출한다.

## 실행

```bash
cd demo/web
npm install
npm run dev      # 개발 서버
npm run build    # web/dist 정적 빌드
```

## 새 공청회 실행

1. `/rehearsal`에서 공청회 사례와 참여자를 고른다. 저장된 실행만 재생할 때는 **저장된 예시 구성 불러오기**를 선택한다.
2. 진행자, 질문 방향, 관찰할 자리, 라운드와 seed를 고른다. 구성이 바뀌면 동일 모델과 seed로 원 구성도 실행한다.
3. 새로운 구성을 실행할 때는 OpenRouter API 키와 JSON 응답을 지원하는 모델 ID를 입력한다. 완료하면 검토의견과 근거를 비교하고 JSON으로 내려받을 수 있다.

키는 페이지 메모리에만 보관한다. 공청회 자료와 직접 추가한 관점은 선택한 모델의 요청으로 OpenRouter에 전송된다. 다른 페이지로 이동하거나 새로고침하면 해당 페이지에서 생성한 실행 결과도 사라진다.

## 저장된 실행 내보내기

공개 데모의 `web/public/data/`는 로컬 연구 서버에서 완료한 실행을 내보낸 것이다. 연구 서버는 공개 저장소에 포함하지 않는다. 실험 결과 요약은 `demo/experiments/`에 있다.

```bash
node demo/scripts/export-static-data.mjs [--runs <dir>] [--suite <file>]
```

- 사례 JSON의 sha256과 실행 기록의 `dataHash`가 같고, 프로토콜이 `source-bounded-panel-v2`이며, 완료된 실행만 내보낸다.
- 실행 환경 정보는 모델 호출 수, 확인한 출처 ID, 의미 검증 여부만 남긴다.
- 결과: `cases.json`, `suite.json`, `runs/index.json`, `runs/<caseId>.json`.

## L1·L2 평가 갱신

`LLM_BASE_URL`, `LLM_MODEL`, 필요 시 `LLM_API_KEY`를 환경 변수 또는 루트의 로컬 `.env`에 설정한다. 사례별 공개 원문을 텍스트로 준비한 후 실행한다.

```bash
node demo/scripts/fidelity.mjs --sources /path/to/hearing-texts
```

각 사례가 완료되면 `web/public/data/fidelity.json`에 반영한다. 중간 응답과 추출 결과는 `.fidelity-cache/`에 보관한다. 최종 결과는 자동 채점이며 사람 검수 전이다. 원문과 파일 이름은 [검증 설계](../docs/validation.md) 및 스크립트에서 확인할 수 있다.

## 페르소나 비교 결과 갱신

```bash
node demo/scripts/export-persona-data.mjs /path/to/persona-ablation-runs
```

실험의 매니페스트와 저장된 108개 결과를 확인하고, 익명화한 자리와 공개 근거 요약만 포함한 `web/public/data/persona-comparisons.json`을 만든다. 요약 통계와 결과의 모델·프로토콜·프로필 버전이 일치해야 한다.

## 배포

`vercel.json`에서 Git 자동 배포를 꺼 두었다. 정적 빌드(`web/dist`)를 직접 배포한다.
