function resolveRoster(item, config) {
  const base = item.participants.filter((p) => p.baseline).map((p) => p.id);
  const selected = config.participantIds || base;
  if (
    !Array.isArray(selected) ||
    !selected.length ||
    selected.length > 12 ||
    new Set(selected).size !== selected.length
  )
    throw Object.assign(Error("참여자를 1~12명 선택해 주세요."), {
      status: 400,
    });
  if (selected.some((id) => !item.participants.some((p) => p.id === id)))
    throw Object.assign(Error("사례에 등록되지 않은 참여자입니다."), {
      status: 400,
    });
  // Stable record order; additions stay after the original panel.
  return item.participants.filter((p) => selected.includes(p.id));
}
export const PROTOCOL_VERSION = "source-bounded-panel-v2";
const positions = ["adopt", "conditional", "defer"];
export function createRun(item, config, model) {
  const roster = resolveRoster(item, config);
  if (!roster.some((p) => p.supported))
    throw Object.assign(
      Error("입장 자료가 있는 참여자를 1명 이상 선택해 주세요."),
      { status: 400 },
    );
  const rounds = Number(config.rounds ?? 1),
    seed = Number(config.seed ?? 101);
  if (
    !Number.isInteger(rounds) ||
    rounds < 1 ||
    rounds > 2 ||
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 2147483000
  )
    throw Object.assign(Error("라운드(1~2)와 seed 값을 확인해 주세요."), {
      status: 400,
    });
  const baseline = item.participants.filter((p) => p.baseline).map((p) => p.id);
  return {
    schemaVersion: 1,
    id: globalThis.crypto.randomUUID(),
    caseId: item.id,
    caseTitle: item.title,
    dataVersion: item.dataVersion,
    dataHash: item.dataHash,
    model: {
      provider: model.provider || "ollama",
      name: model.model,
      digest: model.digest,
      fingerprintKind: model.fingerprintKind || "weights",
    },
    requestedModel: model.primary?.model || model.model,
    fallback: model.fallback || null,
    seed,
    rounds,
    facilitation: config.facilitation,
    protocolVersion: PROTOCOL_VERSION,
    protocol: {
      ...item.protocol,
      responseMode: "source-selection-and-question",
      responseTokenLimit: 340,
      questionTokenLimit: 260,
      conclusionTokenLimit: 1100,
      temperature: 0.7,
    },
    roster: roster.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      kind: p.kind,
      supported: p.supported,
    })),
    intervention: {
      removed: baseline.filter((id) => !roster.some((p) => p.id === id)),
      added: roster.filter((p) => !baseline.includes(p.id)).map((p) => p.id),
    },
    status: "queued",
    stage: "queued",
    progress: 0,
    events: [],
    traces: [],
    conclusion: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    execution: {
      actualModelCalls: 0,
      sourceIdsChecked: true,
      semanticFidelityVerified: false,
    },
  };
}
function anchorSchema(allowed, minimum = 1) {
  return {
    type: "array",
    items: { type: "string", enum: allowed },
    minItems: minimum,
    maxItems: Math.min(3, allowed.length),
    uniqueItems: true,
  };
}
function grounding(run, item) {
  const roster = item.participants.filter((p) =>
    run.roster.some((r) => r.id === p.id),
  );
  return { roster, ids: roster.flatMap((p) => p.evidence.map((e) => e.id)) };
}
export function questionPrompt(item, run, round) {
  const { roster } = grounding(run, item);
  return [
    {
      role: "system",
      content:
        "공개 공청회 자료를 바탕으로 논의를 압축 재구성하는 진행자다. 실제 회의나 실제 발언을 재현했다고 주장하지 말라. 제공된 입장에서 확인할 쟁점 하나에 관해 짧은 한국어 질문을 작성하라. JSON만 반환하라.",
    },
    {
      role: "user",
      content: JSON.stringify({
        agenda: item.agenda,
        issues: item.issues,
        round,
        instruction:
          "찬성·반대나 과도함을 전제하지 않는 중립 질문을 하라. 예: 어떤 조건과 이견을 검토해야 합니까?",
        sourceRules: item.protocol.sourceRules,
        facilitation: run.facilitation,
        participants: roster
          .filter((p) => p.supported)
          .map((p) => ({ id: p.id, name: p.name, notes: p.evidence })),
        preceding: run.events
          .filter((e) => ["response", "question"].includes(e.kind))
          .slice(-5),
        schema: {
          text: "중립적인 질문 한두 문장",
          issueId: "쟁점 ID",
          evidenceIds: ["출처 ID"],
        },
      }),
    },
  ];
}
export function participantPrompt(item, run, person, question, round) {
  return [
    {
      role: "system",
      content:
        "공개 진술자료를 사용하는 시뮬레이션이다. 실제 인물의 새 발언을 작성하지 않는다. 자신의 자료 중 지금 제시할 입장을 evidenceIds로 선택하고, 그 입장에서 아직 확인할 질문 하나를 followUpQuestion으로 작성하라. 질문만 생성하고 새로운 찬반·합의·경험을 서술하지 말라. 다른 사람에게 동조하느라 자료에 없는 입장을 만들지 말라. 자신의 입장 요약은 원래 문구 그대로 표시한다. synthetic_background 자료는 가상 상황을 설명할 뿐 정책 입장을 제시하지 않는다. 다른 역할의 질문도 사실 진술이 아니다. 짧은 한국어 의문문과 물음표를 사용하라. JSON만 반환하라.",
    },
    {
      role: "user",
      content: JSON.stringify({
        agenda: item.agenda,
        issues: item.issues,
        round,
        role: {
          id: person.id,
          name: person.name,
          role: person.role,
          kind: person.kind,
        },
        question: question.text,
        preceding: run.events
          .filter((e) => e.kind === "response")
          .slice(-4)
          .map((e) => ({
            actorId: e.actorId,
            sourceText: e.sourceText,
            question: e.generatedQuestion,
          })),
        sourceNotes: person.evidence,
        instruction:
          "위 자료를 넘어서는 찬반을 주장하지 말고, 자신의 자료에서 확인이 필요한 조건을 질문하라.",
        schema: {
          followUpQuestion: "확인할 조건에 대한 짧은 질문?",
          evidenceIds: person.evidence.map((e) => e.id),
          respondsTo: "moderator 또는 앞선 발언자 ID",
        },
      }),
    },
  ];
}
export function conclusionPrompt(item, run) {
  const { roster } = grounding(run, item);
  return [
    {
      role: "system",
      content:
        "공청회 압축 시뮬레이션의 검토의견서를 한국어로 작성하라. 실제 공청회의 최종 결론·표결·합의문이 아니다. sourceNotes만 입장 사실의 근거로 사용하라. 생성 질문은 찬반 입장이나 사실의 근거가 아니다. synthetic_background는 가상의 배경이며, 이를 근거로 특정 정책에 찬성하거나 반대한다고 판단하지 말라. 이 실행에 포함된 참여자만 사용하고 제외된 인물의 관점을 복원하지 말라. 자료가 자율규제를 강조하는데 구속력 있는 의무에 찬성했다고 해석하지 말라. 균형을 주장하는 자료에서 특정 수단의 찬반을 추론하지 말라. 모두 합의/모두 반박 같은 결론을 만들지 말라. 이견과 미확인 상태를 보존하라. 쟁점마다 도입 권고(adopt), 조건부(conditional), 보류(defer) 중 하나와 짧은 이유를 적어라. 자료가 직접 뒷받침하는 공통 원칙은 권고 가능하지만 구체적 수단의 지지가 미확인인 경우 조건 또는 보류로 남겨라. 분류는 사람의 투표가 아니라 모델의 의견이다. 쟁점 ID를 정확히 한 번 포함하라. JSON만 반환하라.",
    },
    {
      role: "user",
      content: JSON.stringify({
        agenda: item.agenda,
        issues: item.issues,
        sourceNotes: roster
          .filter((p) => p.supported)
          .flatMap((p) => p.evidence),
        dialogue: run.events
          .filter((e) =>
            ["question", "response", "abstention"].includes(e.kind),
          )
          .map((e) => ({
            kind: e.kind,
            actorId: e.actorId,
            text: e.text,
            evidenceIds: e.evidenceIds,
          })),
        schema: {
          headline: "검토의견 제목",
          decisions: item.issues.map((i) => ({
            issueId: i.id,
            position: "adopt|conditional|defer",
            reason: "짧은 이유",
            evidenceIds: ["자료 ID"],
          })),
          unresolved: ["남아 있는 이견과 질문"],
        },
      }),
    },
  ];
}
export function validateAnchors(value, allowed) {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > 3 ||
    new Set(value).size !== value.length ||
    value.some((id) => !allowed.includes(id))
  )
    throw Error("모델 출력에 허용되지 않은 출처 ID가 있습니다.");
}
export function validateConclusion(value, item, allowed) {
  if (
    typeof value?.headline !== "string" ||
    !value.headline.trim() ||
    !Array.isArray(value.unresolved) ||
    value.unresolved.length > 4 ||
    value.unresolved.some((s) => typeof s !== "string") ||
    !Array.isArray(value.decisions) ||
    value.decisions.length !== item.issues.length ||
    new Set(value.decisions.map((d) => d.issueId)).size !== item.issues.length
  )
    throw Error("의견서의 쟁점 구성이 맞지 않습니다.");
  for (const d of value.decisions) {
    if (
      !item.issues.some((i) => i.id === d.issueId) ||
      !positions.includes(d.position) ||
      typeof d.reason !== "string" ||
      !d.reason.trim()
    )
      throw Error("의견서의 쟁점 또는 판단이 유효하지 않습니다.");
    validateAnchors(d.evidenceIds, allowed);
  }
}
export async function executeRun(
  item,
  run,
  { generate, onUpdate = () => {}, signal } = {},
) {
  const { roster } = grounding(run, item);
  const ids = roster
    .filter((p) => p.supported)
    .flatMap((p) => p.evidence.map((e) => e.id));
  let finishedCalls = 0;
  const expectedCalls =
    run.rounds * (1 + roster.filter((p) => p.supported).length) + 1;
  const save = () => {
    run.updatedAt = new Date().toISOString();
    onUpdate(run);
  };
  const add = (event) => {
    run.events.push({
      id: globalThis.crypto.randomUUID(),
      at: new Date().toISOString(),
      ...event,
    });
    save();
    return run.events.at(-1);
  };
  async function call(messages, schema, maxTokens, validator, offset) {
    let last;
    for (let attempt = 0; attempt < 2; attempt++) {
      signal?.throwIfAborted();
      try {
        const result = await generate({
          provider: run.model.provider,
          model: run.model.name,
          messages,
          schema,
          maxTokens: attempt ? Math.ceil(maxTokens * 1.25) : maxTokens,
          seed: run.seed + offset + attempt * 997,
          temperature: 0.7,
          signal,
        });
        run.traces.push(result.trace);
        run.execution.actualModelCalls++;
        validator(result.value);
        finishedCalls++;
        run.progress = Math.min(
          98,
          Math.round((finishedCalls / expectedCalls) * 100),
        );
        return result.value;
      } catch (error) {
        last = error;
        if (signal?.aborted || error.retryable === false) throw error;
      }
    }
    throw last;
  }
  try {
    run.status = "running";
    run.stage = "source-statements";
    run.startedAt = new Date().toISOString();
    save();
    for (const p of roster)
      add({
        kind: "source",
        phase: "입장 자료",
        actorId: p.id,
        actorName: p.name,
        actorKind: p.kind,
        text: p.evidence.map((e) => e.text).join(" "),
        evidenceIds: p.evidence.map((e) => e.id),
        generated: false,
      });
    for (let round = 1; round <= run.rounds; round++) {
      run.stage = `question-${round}`;
      save();
      const qSchema = {
        type: "object",
        properties: {
          text: { type: "string" },
          issueId: { type: "string", enum: item.issues.map((i) => i.id) },
          evidenceIds: anchorSchema(ids),
        },
        required: ["text", "issueId", "evidenceIds"],
        additionalProperties: false,
      };
      const q = await call(
        questionPrompt(item, run, round),
        qSchema,
        run.protocol.questionTokenLimit,
        (v) => {
          if (typeof v?.text !== "string" || !v.text.trim() || !item.issues.some((i) => i.id === v.issueId))
            throw Error("진행 질문 형식 오류");
          validateAnchors(v.evidenceIds, ids);
        },
        round * 1000,
      );
      const question = add({
        kind: "question",
        phase: `질의 ${round}`,
        actorId: "moderator",
        actorName: "진행자 (모델)",
        text: q.text,
        issueId: q.issueId,
        evidenceIds: q.evidenceIds,
        generated: true,
        round,
      });
      for (let index = 0; index < roster.length; index++) {
        const p = roster[index];
        run.stage = `response-${round}-${p.id}`;
        save();
        if (!p.supported) {
          add({
            kind: "abstention",
            phase: `응답 ${round}`,
            actorId: p.id,
            actorName: p.name,
            actorKind: p.kind,
            text: "이름과 역할은 확인되지만 입장 자료가 없어 실질적인 응답을 생성하지 않습니다.",
            evidenceIds: p.evidence.map((e) => e.id),
            generated: false,
            replyTo: question.id,
            round,
          });
          continue;
        }
        const allowed = p.evidence.map((e) => e.id);
        const targets = [
          "moderator",
          ...roster
            .filter(
              (other) =>
                other.id !== p.id &&
                run.events.some(
                  (e) => e.kind === "response" && e.actorId === other.id,
                ),
            )
            .map((other) => other.id),
        ];
        const rSchema = {
          type: "object",
          properties: {
            followUpQuestion: { type: "string", maxLength: 240 },
            evidenceIds: anchorSchema(allowed),
            respondsTo: { type: "string", enum: targets },
          },
          required: ["followUpQuestion", "evidenceIds", "respondsTo"],
          additionalProperties: false,
        };
        const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(p.id));
        const actorOffset = new DataView(digest).getUint32(0) >>> 8;
        const response = await call(
          participantPrompt(item, run, p, question, round),
          rSchema,
          run.protocol.responseTokenLimit,
          (v) => {
            if (
              !v.followUpQuestion?.trim().endsWith("?") ||
              v.followUpQuestion.length > 240 ||
              !targets.includes(v.respondsTo)
            )
              throw Error("역할 질문 형식 오류");
            validateAnchors(v.evidenceIds, allowed);
          },
          round * 100000 + actorOffset,
        );
        const sourceText = p.evidence
          .filter((e) => response.evidenceIds.includes(e.id))
          .map((e) => e.text)
          .join(" ");
        add({
          kind: "response",
          phase: `질의 교환 ${round}`,
          actorId: p.id,
          actorName: p.name,
          actorKind: p.kind,
          sourceText,
          generatedQuestion: response.followUpQuestion,
          text: `${sourceText}\n확인 질문: ${response.followUpQuestion}`,
          evidenceIds: response.evidenceIds,
          respondsTo: response.respondsTo,
          replyTo: question.id,
          generated: true,
          generationMode: "source-selection-and-question",
          round,
        });
      }
    }
    run.stage = "conclusion";
    save();
    const cSchema = {
      type: "object",
      properties: {
        headline: { type: "string" },
        decisions: {
          type: "array",
          minItems: item.issues.length,
          maxItems: item.issues.length,
          items: {
            type: "object",
            properties: {
              issueId: { type: "string", enum: item.issues.map((i) => i.id) },
              position: { type: "string", enum: positions },
              reason: { type: "string" },
              evidenceIds: anchorSchema(ids),
            },
            required: ["issueId", "position", "reason", "evidenceIds"],
            additionalProperties: false,
          },
        },
        unresolved: { type: "array", items: { type: "string" }, maxItems: 4 },
      },
      required: ["headline", "decisions", "unresolved"],
      additionalProperties: false,
    };
    run.conclusion = await call(
      conclusionPrompt(item, run),
      cSchema,
      run.protocol.conclusionTokenLimit,
      (value) => validateConclusion(value, item, ids),
      90000,
    );
    add({
      kind: "conclusion",
      phase: "검토의견서",
      actorId: "synthesizer",
      actorName: "의견서 작성 모델",
      text: run.conclusion.headline,
      evidenceIds: [
        ...new Set(run.conclusion.decisions.flatMap((d) => d.evidenceIds)),
      ],
      generated: true,
    });
    run.status = "completed";
    run.stage = "completed";
    run.progress = 100;
    run.completedAt = new Date().toISOString();
  } catch (error) {
    run.status = signal?.aborted ? "cancelled" : "failed";
    run.stage = run.status;
    run.error = signal?.aborted ? "실행을 취소했습니다." : error.message;
  }
  save();
  return run;
}
