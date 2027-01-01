import { Stop } from "./plans.ts";

/*
 * How each AI provider is spoken to. Three shapes cover them all:
 *   anthropic  Claude's Messages API
 *   openai     OpenAI chat completions, and everything that copies it
 *              (OpenRouter, Ollama, LM Studio)
 *   gemini     Google's generateContent
 * No sampling settings are sent: current models refuse them.
 */
export type AiKind = "anthropic" | "openai" | "gemini";
export interface Connection { kind: AiKind; baseUrl: string; key: string; model: string }
export interface Picture { type: "image/png" | "image/jpeg" | "image/webp" | "image/gif"; data: string }
export interface Turn { role: "user" | "assistant"; text: string; pictures?: Picture[] }
export interface Answer { text: string; cut: boolean }

const ROOM = 16_000, base = (u: string) => u.replace(/\/+$/, "");
const strip = (t: string, key: string) => (key ? t.split(key).join("the key") : t).slice(0, 300);

async function send(url: string, headers: Record<string, string>, key: string, body?: unknown, ms = 240_000): Promise<any> {
  let res: Response, text: string;
  try {
    // A redirect would carry the key somewhere nobody chose.
    res = await fetch(url, { method: body ? "POST" : "GET", headers: { ...headers, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: "error", signal: AbortSignal.timeout(ms) });
    text = await res.text();
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } }, host = new URL(url).host;
    if (err.name === "TimeoutError") throw new Stop("The AI took too long to answer. Try something simpler.", 504);
    if (err.cause?.code === "ECONNREFUSED") throw new Stop(`Couldn't connect to ${host}. Is it running?`, 502);
    if (err.cause?.code === "ENOTFOUND" || err.cause?.code === "EAI_AGAIN") throw new Stop(`Couldn't find ${host}.`, 502);
    throw new Stop(`Couldn't reach the AI at ${host}.`, 502);
  }
  let j: any = null;
  try { j = JSON.parse(text); } catch { /* handled below */ }
  if (!res.ok) {
    const said = strip(String(j?.error?.message ?? j?.message ?? (typeof j?.error === "string" ? j.error : "")), key), more = said ? `: ${said}` : ".";
    if (res.status === 401 || res.status === 403) throw new Stop(`The AI provider didn't accept the key${more}`, 502);
    if (res.status === 404) throw new Stop(`Nothing at that address, or no model by that name${more}`, 502);
    if (res.status === 429) throw new Stop("The AI provider is busy or out of credit. Try again in a moment.", 429);
    throw new Stop(`The AI provider answered with an error (${res.status})${more}`, 502, { upstream: res.status });
  }
  if (!j) throw new Stop("The AI provider sent something that couldn't be read.", 502);
  return j;
}

export async function ask(c: Connection, system: string, turns: Turn[]): Promise<Answer> {
  const declined = () => new Stop("The AI declined to make this. Try describing it another way.", 502);
  if (c.kind === "anthropic") {
    const j = await send(`${base(c.baseUrl)}/v1/messages`, { "x-api-key": c.key, "anthropic-version": "2023-06-01" }, c.key, {
      model: c.model, max_tokens: ROOM, system,
      messages: turns.map((t) => ({ role: t.role, content: [...(t.pictures ?? []).map((p) => ({ type: "image", source: { type: "base64", media_type: p.type, data: p.data } })), { type: "text", text: t.text }] })),
    });
    if (j.stop_reason === "refusal") throw declined();
    return { text: (j.content ?? []).filter((b: any) => b?.type === "text").map((b: any) => b.text).join(""), cut: j.stop_reason === "max_tokens" };
  }
  if (c.kind === "gemini") {
    const j = await send(`${base(c.baseUrl)}/models/${encodeURIComponent(c.model.replace(/^models\//, ""))}:generateContent`, { "x-goog-api-key": c.key }, c.key, {
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [...(t.pictures ?? []).map((p) => ({ inlineData: { mimeType: p.type, data: p.data } })), { text: t.text }] })),
      generationConfig: { maxOutputTokens: ROOM, responseMimeType: "application/json" },
    });
    const one = j.candidates?.[0];
    if (j.promptFeedback?.blockReason || one?.finishReason === "SAFETY") throw declined();
    return { text: (one?.content?.parts ?? []).filter((p: any) => !p?.thought).map((p: any) => p?.text ?? "").join(""), cut: one?.finishReason === "MAX_TOKENS" };
  }
  const official = /^https:\/\/api\.openai\.com\b/.test(c.baseUrl);
  const j = await send(`${base(c.baseUrl)}/chat/completions`, c.key ? { authorization: `Bearer ${c.key}` } : {}, c.key, {
    model: c.model, ...(official ? { max_completion_tokens: ROOM, response_format: { type: "json_object" } } : { max_tokens: ROOM }),
    messages: [{ role: "system", content: system }, ...turns.map((t) => ({ role: t.role, content: t.pictures?.length ? [...t.pictures.map((p) => ({ type: "image_url", image_url: { url: `data:${p.type};base64,${p.data}` } })), { type: "text", text: t.text }] : t.text }))],
  });
  const one = j.choices?.[0], said = one?.message?.content;
  if (one?.message?.refusal || one?.finish_reason === "content_filter") throw declined();
  return { text: typeof said === "string" ? said : Array.isArray(said) ? said.map((p: any) => p?.text ?? "").join("") : "", cut: one?.finish_reason === "length" };
}

/** A picture made from a picture. Google's image models only, for now. */
export async function paint(c: Connection, text: string, from: Picture, o: { shape: string; size: string }): Promise<Picture> {
  const go = (imageConfig: object) => send(`${base(c.baseUrl)}/models/${encodeURIComponent(c.model.replace(/^models\//, ""))}:generateContent`, { "x-goog-api-key": c.key }, c.key, {
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: from.type, data: from.data } }, { text }] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig },
  });
  let j: any;
  // Smaller models only make one size and refuse to be asked. Nothing was made, so nothing was charged.
  try { j = await go({ aspectRatio: o.shape, imageSize: o.size }); } catch (e) { if (!(e instanceof Stop) || (e.extra as { upstream?: number } | undefined)?.upstream !== 400) throw e; j = await go({ aspectRatio: o.shape }); }
  const one = j.candidates?.[0], got = (one?.content?.parts ?? []).filter((p: any) => !p?.thought && p?.inlineData?.data).at(-1)?.inlineData;
  if (!got) throw new Stop(j.promptFeedback?.blockReason || /SAFETY|PROHIBITED|RECITATION/.test(String(one?.finishReason)) ? "The AI declined to make this picture. Try other words." : "The AI answered without a picture. Is the chosen model one that makes images?", 502);
  const type = String(got.mimeType ?? "image/png");
  if (!["image/png", "image/jpeg", "image/webp"].includes(type) || !/^[A-Za-z0-9+/]+={0,2}$/.test(got.data)) throw new Stop("The AI sent something that isn't a picture.", 502);
  return { type: type as Picture["type"], data: got.data };
}

/** The models a provider offers, for the picker. */
export async function models(c: Omit<Connection, "model">): Promise<string[]> {
  const url = c.kind === "anthropic" ? `${base(c.baseUrl)}/v1/models?limit=100` : `${base(c.baseUrl)}/models`;
  const headers: Record<string, string> = c.kind === "anthropic" ? { "x-api-key": c.key, "anthropic-version": "2023-06-01" } : c.kind === "gemini" ? { "x-goog-api-key": c.key } : c.key ? { authorization: `Bearer ${c.key}` } : {};
  const j = await send(url, headers, c.key, undefined, 15_000);
  const list = c.kind === "gemini" ? (j.models ?? []).filter((m: any) => m?.supportedGenerationMethods?.includes("generateContent")).map((m: any) => String(m.name).replace(/^models\//, "")) : (j.data ?? []).map((m: any) => String(m?.id ?? ""));
  return (list as string[]).filter(Boolean).sort().slice(0, 500);
}
