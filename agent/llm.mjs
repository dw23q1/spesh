// Client for any OpenAI-compatible chat endpoint. Defaults to a model server on this machine.
import fs from "node:fs";
import { parseRules, normalizeRequest } from "../web/js/planner.js";

export const config = {
  url: process.env.SPESH_LLM_URL || "http://127.0.0.1:8000/v1/chat/completions",
  model: process.env.SPESH_LLM_MODEL || "Qwen4-35B-A3B-oQ4e-mtp",
  key: process.env.SPESH_LLM_KEY || "",
  prompt: process.env.SPESH_PROMPT || "parse_v4",
};

export async function chat(system, user, { temperature = 0, maxTokens = 400, timeoutMs = 20000 } = {}) {
  const res = await fetch(config.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(config.key ? { Authorization: `Bearer ${config.key}` } : {}) },
    body: JSON.stringify({
      model: config.model, temperature, max_tokens: maxTokens, chat_template_kwargs: { enable_thinking: false },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`model server returned ${res.status}`);
  const body = await res.json();
  return { text: body.choices[0].message.content || "", usage: body.usage || {} };
}

/** The last complete JSON object in a reply, with or without text around it. Throws if there is none. */
export function readJson(text) {
  const b = text.lastIndexOf("}");
  for (let a = text.indexOf("{"); a >= 0 && a < b; a = text.indexOf("{", a + 1)) {
    try { return JSON.parse(text.slice(a, b + 1)); } catch { /* try the next opening brace */ }
  }
  throw new Error("no JSON in reply");
}

export const loadPrompt = (name) => fs.readFileSync(new URL(`./prompts/${name}.md`, import.meta.url), "utf8");

/** Read a sentence with the model; fall back to rules if the server is down or the reply is unusable. */
export async function parseWithModel(text, { prompt = config.prompt, temperature = 0 } = {}) {
  const t0 = performance.now();
  try {
    const { text: reply, usage } = await chat(loadPrompt(prompt), `<request>\n${String(text).slice(0, 500)}\n</request>`, { temperature });
    return { request: normalizeRequest(readJson(reply)), source: "model", ms: performance.now() - t0, usage };
  } catch (err) {
    return { request: parseRules(text), source: "rules", ms: performance.now() - t0, error: String(err.message || err) };
  }
}
