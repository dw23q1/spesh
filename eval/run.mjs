// Batch evaluation (docs/evaluation/standards.md).
//   node eval/run.mjs --system rules|model|end2end [--cases v1,reverse_v1] [--prompt parse_v1] [--runs 1] [--temperature 0] [--save name]
import fs from "node:fs";
import { chat, config, loadPrompt, parseWithModel, readJson } from "../agent/llm.mjs";
import { EMPTY_REQUEST, parseRules, planDinners } from "../web/js/planner.js";
import { grade, STANDARDS, wilson } from "./grade.mjs";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((s) => s.trim().split(/\s+/)));
const system = args.system || "rules", prompt = args.prompt || config.prompt, runs = Number(args.runs || 1);
const temperature = Number(args.temperature || 0);
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const feed = read("../web/data/today.json");
const cases = (args.cases || "v1").split(",").flatMap((n) => read(`./cases_${n}.json`).cases);

const menu = () => JSON.stringify({
  products: Object.values(feed.products).map((p) => ({ id: p.id, name: p.name, pack_g: p.packG, price: p.price })),
  dishes: feed.recipes.map((r) => ({ id: r.id, name: r.en, zh: r.zh, cuisine: r.cuisine, minutes: r.minutes, protein_g: r.proteinPerServing,
    per_serving: r.ingredients.map((l) => [l.productId, l.g]), pantry: r.pantry })),
});

async function answer(c) {
  if (system === "end2end") {
    const t0 = performance.now();
    try {
      const { text } = await chat(`${loadPrompt("end_to_end_v1")}\n\nMenu:\n${menu()}`, `<request>\n${c.text}\n</request>`, { temperature, maxTokens: 3000, timeoutMs: 120000 });
      const j = readJson(text), people = Number(j.people) || 2;
      const entries = (j.dishes || []).map((d) => ({ recipeId: String(d.id), servings: people * (Number(d.times) || 1) }));
      return { ms: performance.now() - t0, plan: { status: j.status, entries, total: Number(j.total) }, people, said: String(j.notes || ""), request: null };
    } catch (e) { return { ms: performance.now() - t0, plan: { status: "error", entries: [], total: null }, people: null, said: "", request: null, error: String(e.message) }; }
  }
  const t0 = performance.now();
  const p = system === "rules" ? { request: parseRules(c.text), source: "rules", ms: performance.now() - t0 } : await parseWithModel(c.text, { prompt, temperature });
  const plan = planDinners(p.request, feed, { people: 2 });
  return { ms: p.ms, source: p.source, error: p.error, request: p.request, people: plan.request.people, plan, said: p.request.unsupported.join("; ") };
}

const rows = [];
for (let n = 0; n < runs; n++) for (const c of cases) {
  const a = await answer(c);
  const g = grade({ ...c, want: { ...EMPTY_REQUEST, ...c.want } }, a, feed);
  rows.push({ id: c.id, run: n, type: c.type, text: c.text, pass: g.pass, failed: g.failed, detail: g.detail, ms: Math.round(a.ms * 10) / 10, source: a.source, error: a.error,
    request: a.request, status: a.plan.status, dishes: a.plan.entries.map((e) => e.recipeId), total: a.plan.total });
}
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
const passed = rows.filter((r) => r.pass).length;
const summary = {
  system, prompt: system === "model" ? prompt : system === "end2end" ? "end_to_end_v1" : null, model: system === "rules" ? null : config.model,
  cases: cases.length, runs, temperature, date: new Date().toISOString().slice(0, 10),
  passed, total: rows.length, passRate: Math.round(passed / rows.length * 1000) / 10, ci95: runs === 1 ? wilson(passed, rows.length) : undefined,
  unstableCases: runs > 1 ? cases.filter((c) => new Set(rows.filter((r) => r.id === c.id).map((r) => r.pass)).size > 1).map((c) => c.id) : undefined,
  byStandard: Object.fromEntries(STANDARDS.map((s) => { const f = rows.filter((r) => r.failed.includes(s)).length; return [s, `${rows.length - f}/${rows.length}`]; })),
  fellBackToRules: system === "model" ? rows.filter((r) => r.source === "rules").length : undefined,
  latencyMs: { p50: ms[Math.floor(ms.length * 0.5)], p95: ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.95))] },
};
if (args.save) fs.writeFileSync(new URL(`./results/${args.save}.json`, import.meta.url), JSON.stringify({ summary, rows }, null, 1) + "\n");
console.log(JSON.stringify(summary, null, 1));
for (const r of rows.filter((x) => !x.pass && x.run === 0)) console.log(`✗ ${r.id} [${r.failed.join(",")}] ${r.text}\n    ${r.detail.join(" | ")}`);
