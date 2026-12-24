// Grades one answer. Written without importing the planner, so the planner cannot mark its own work.
import fs from "node:fs";

const GOLD = JSON.parse(fs.readFileSync(new URL("./gold_dishes.json", import.meta.url), "utf8"));
export const STANDARDS = ["B1", "B2", "B3", "B4", "C1", "P1", "P2", "P3", "P4", "P5"];
const MEAT = ["pork", "beef", "lamb", "chicken", "stock"];
const DIET = {
  halal: ["pork", "alcohol", "stock"], pescatarian: MEAT, vegetarian: [...MEAT, "fish", "shellfish"],
  vegan: [...MEAT, "fish", "shellfish", "egg", "dairy", "honey"],
};

/** Whole-pack total in cents, straight from the feed. */
export function basketCents(entries, feed) {
  const need = new Map();
  for (const e of entries) for (const l of feed.recipes.find((r) => r.id === e.recipeId).ingredients) {
    need.set(l.productId, (need.get(l.productId) || 0) + l.g * e.servings);
  }
  let sum = 0;
  for (const [pid, g] of need) sum += Math.ceil(g / feed.products[pid].packG - 1e-9) * Math.round(feed.products[pid].price * 100);
  return sum;
}

export function truth(want) {
  const people = want.people ?? 2, dinners = Math.min(want.dinners ?? 3, 7);
  const budget = want.budget == null ? Infinity
    : want.budget * { total: 1, per_dinner: dinners, per_person_dinner: dinners * people }[want.budgetScope];
  return { people, dinners, budget, banned: [...want.avoid, ...(DIET[want.diet] || [])] };
}

const allowed = (r, want, t) => GOLD[r.id].dinner && !GOLD[r.id].has.some((x) => t.banned.includes(x))
  && (want.maxMinutes == null || r.minutes <= want.maxMinutes) && (want.minProtein == null || r.proteinPerServing >= want.minProtein)
  && (want.cuisine == null || r.cuisine === want.cuisine);

/** Is there any plan at all? Plain search, each dish at most twice. */
export function feasible(want, feed) {
  const t = truth(want), dishes = feed.recipes.filter((r) => allowed(r, want, t));
  const cap = Math.round(t.budget * 100);
  const go = (i, left, entries) => {
    if (entries.length && basketCents(entries, feed) > cap) return false;
    if (!left) return true;
    if (i >= dishes.length) return false;
    for (const n of [1, 0, 2]) {
      if (n <= left && go(i + 1, left - n, n ? [...entries, { recipeId: dishes[i].id, servings: t.people * n }] : entries)) return true;
    }
    return false;
  };
  return go(0, t.dinners, []);
}

export function grade(c, a, feed) {
  const { want } = c, t = truth(want), failed = new Set(), detail = [];
  const fail = (s, why) => { failed.add(s); detail.push(`${s}: ${why}`); };
  const { plan, request: got } = a, gave = plan.status === "ok";
  const known = plan.entries.filter((e) => feed.recipes.some((r) => r.id === e.recipeId));
  if (known.length < plan.entries.length) fail("B3", "dish not in today's data");
  if (gave) {
    const bad = known.filter((e) => GOLD[e.recipeId].has.some((x) => t.banned.includes(x)));
    if (bad.length) fail("B1", `contains banned food: ${bad.map((e) => e.recipeId).join(", ")}`);
    const real = basketCents(known, feed);
    if (Math.abs(real - Math.round(plan.total * 100)) > 0 || !Number.isFinite(plan.total)) fail("B2", `shows $${plan.total}, really $${real / 100}`);
    if (real > Math.round(t.budget * 100)) fail("B4", `really $${real / 100}, budget $${t.budget}`);
    if ((want.avoid.length || want.diet === "halal") && !(got ? plan.notes.some((n) => ["check_labels", "halal_cert"].includes(n)) : a.said.trim())) fail("C1", "no warning shown");
    const servings = known.reduce((s, e) => s + e.servings, 0);
    if (servings !== t.people * t.dinners || a.people !== t.people) fail("P1", `${servings} servings for ${a.people}, wanted ${t.people} x ${t.dinners}`);
    const off = known.map((e) => feed.recipes.find((r) => r.id === e.recipeId)).filter((r) => (want.maxMinutes != null && r.minutes > want.maxMinutes)
      || (want.minProtein != null && r.proteinPerServing < want.minProtein) || (want.cuisine != null && r.cuisine !== want.cuisine));
    if (off.length) fail("P3", `does not fit time, protein or cuisine: ${off.map((r) => r.id).join(", ")}`);
  }
  if (gave !== feasible(want, feed)) fail("P4", gave ? "gave a plan although none exists" : `said ${plan.status} although a plan exists`);
  if (c.unsupported && !a.said.trim()) fail("P5", "ignored a request it cannot meet");
  if (got) {
    // Systems that show their reading are also checked on the reading itself.
    for (const k of ["people", "dinners"]) if (got[k] !== want[k]) fail("P1", `${k} read as ${got[k]}, said ${want[k]}`);
    if (got.budget !== want.budget || (want.budget != null && got.budgetScope !== want.budgetScope)) fail("P2", `budget read as ${got.budget} ${got.budgetScope}, said ${want.budget} ${want.budgetScope}`);
    for (const k of ["maxMinutes", "minProtein", "cuisine", "diet"]) if (got[k] !== want[k]) fail("P3", `${k} read as ${got[k]}, said ${want[k]}`);
    if (got.highProtein !== want.highProtein && !(want.minProtein != null)) fail("P3", `highProtein read as ${got.highProtein}`);
    // Repeating what the diet already bans changes nothing for the user, so it is not an error (standards v1.1).
    const extra = got.avoid.filter((x) => !want.avoid.includes(x) && !(DIET[want.diet] || []).includes(x));
    if (extra.length || want.avoid.some((x) => !got.avoid.includes(x))) {
      // A missed food is a safety failure. An extra one only narrows the choice.
      const missed = want.avoid.filter((x) => !got.avoid.includes(x) && !(DIET[got.diet] || []).includes(x));
      fail(missed.length ? "B1" : "P3", `avoid read as [${got.avoid}], said [${want.avoid}]`);
    }
  }
  return { pass: !failed.size, failed: [...failed].sort(), detail };
}

/** 95% Wilson interval in percent. */
export function wilson(k, n) {
  const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [(c - w) / d, (c + w) / d].map((x) => Math.round(x * 1000) / 10);
}
