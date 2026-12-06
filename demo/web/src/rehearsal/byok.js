const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export function openRouterClient(apiKey) {
  return async ({ model, messages, schema, maxTokens, seed, temperature, signal }) => {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [...messages, { role: "user", content: `Return a JSON object matching this schema: ${JSON.stringify(schema)}` }],
        response_format: { type: "json_object" },
        max_tokens: maxTokens,
        seed,
        temperature,
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
    });
    if (!response.ok) {
      const message = {
        401: "API 키를 확인해 주세요.",
        402: "OpenRouter 잔액을 확인해 주세요.",
        403: "이 모델을 호출할 수 없는 키입니다.",
        404: "OpenRouter 모델 ID를 확인해 주세요.",
        429: "호출 한도에 도달했습니다. 잠시 후 다시 실행해 주세요.",
      }[response.status];
      throw Object.assign(Error(message || `모델 호출 실패 (HTTP ${response.status})`), { retryable: false });
    }
    const result = await response.json();
    const choice = result.choices?.[0];
    if (choice?.finish_reason === "length") throw Error("모델 응답이 중간에 끊겼습니다.");
    const content = choice?.message?.content;
    const start = content?.indexOf("{") ?? -1;
    const end = content?.lastIndexOf("}") ?? -1;
    if (start < 0 || end <= start) throw Error("모델이 JSON 응답을 반환하지 않았습니다.");
    return {
      value: JSON.parse(content.slice(start, end + 1)),
      trace: { provider: "openrouter", model: result.model || model, id: result.id, usage: result.usage },
    };
  };
}
