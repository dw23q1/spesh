// One-sentence dinner planning (docs/specs/plan-assistant.md). Pure functions, no DOM, no network.
// A language model may fill in the request, but dishes and prices are only ever chosen here.
import { shoppingList } from "./logic.js";

export const AVOID = ["pork", "beef", "lamb", "chicken", "fish", "shellfish", "egg", "dairy", "soy", "gluten",
  "nuts", "sesame", "mushroom", "alcohol", "spicy"];
export const DIETS = ["vegetarian", "vegan", "pescatarian", "halal"];
export const PLAN_CUISINES = ["chinese", "korean", "vietnamese", "japanese", "thai", "indian", "western"];
export const BUDGET_SCOPES = ["total", "per_dinner", "per_person_dinner"];
export const MAX_DINNERS = 7;
export const DEFAULT_DINNERS = 3;
const MAX_REPEAT = 2;

export const AVOID_ZH = {
  pork: "猪肉", beef: "牛肉", lamb: "羊肉", chicken: "鸡肉", fish: "鱼", shellfish: "虾贝", egg: "蛋", dairy: "奶制品",
  soy: "大豆", gluten: "麸质", nuts: "坚果", sesame: "芝麻", mushroom: "蘑菇", alcohol: "酒精", spicy: "辣",
};
export const DIET_ZH = { vegetarian: "素食", vegan: "纯素", pescatarian: "鱼素", halal: "清真" };

// ------------------------------------------------------------ what is in a dish
const INGREDIENT_TAGS = {
  chicken_breast: ["chicken"], chicken_thigh: ["chicken"], beef_mince: ["beef"], beef_strips: ["beef"],
  lamb_strips: ["lamb"], pork_mince: ["pork"], bacon: ["pork"], salmon: ["fish"], tuna_can: ["fish"],
  prawns: ["shellfish"], eggs: ["egg"], tofu: ["soy"], greek_yoghurt: ["dairy"], milk: ["dairy"], cheese: ["dairy"],
  pasta: ["gluten"], noodles: ["gluten"], oats: ["gluten"], mushrooms: ["mushroom"],
};
// Matched against pantry text. Optional and replaceable items still count, except chilli.
const PANTRY_TAGS = [
  ["生抽", ["soy", "gluten"]], ["豆瓣酱", ["soy", "gluten", "spicy"]], ["韩式辣酱", ["soy", "gluten", "spicy"]],
  ["蚝油", ["shellfish", "gluten"]], ["鱼露", ["fish"]], ["味醂", ["alcohol"]], ["料酒", ["alcohol", "gluten"]],
  ["黄油", ["dairy"]], ["香油", ["sesame"]], ["芝麻", ["sesame"]], ["蜂蜜", ["honey"]],
  ["高汤块", ["stock", "gluten"]], ["辣椒", ["spicy"]],
];
const STAPLES = new Set(["rice", "pasta", "noodles", "potato", "sweet_potato"]);
const DIET_EXCLUDES = {
  vegetarian: ["pork", "beef", "lamb", "chicken", "fish", "shellfish", "stock"],
  vegan: ["pork", "beef", "lamb", "chicken", "fish", "shellfish", "stock", "egg", "dairy", "honey"],
  pescatarian: ["pork", "beef", "lamb", "chicken", "stock"],
  halal: ["pork", "alcohol", "stock"],
};

export function dishTags(recipe) {
  const tags = new Set();
  for (const l of recipe.ingredients) for (const t of INGREDIENT_TAGS[l.key] || []) tags.add(t);
  for (const item of recipe.pantry || []) {
    for (const [word, add] of PANTRY_TAGS) {
      if (!item.includes(word)) continue;
      for (const t of add) if (t !== "spicy" || !item.includes("可选")) tags.add(t);
    }
  }
  return tags;
}

/** Can this dish be a dinner on its own? */
export function isDinner(r) {
  if (r.zh.includes("早餐")) return false;
  if ((r.courses || []).includes("main")) return true;
  return r.proteinPerServing >= 20 && r.ingredients.some((l) => STAPLES.has(l.key));
}

// ------------------------------------------------------------ the request
export const EMPTY_REQUEST = {
  people: null, dinners: null, budget: null, budgetScope: "total", maxMinutes: null, minProtein: null,
  highProtein: false, avoid: [], diet: null, cuisine: null, unsupported: [],
};

const GROUPS = {
  meat: ["pork", "beef", "lamb", "chicken"], red_meat: ["pork", "beef", "lamb"], seafood: ["fish", "shellfish"],
};

/** "No seafood, but prawns are fine": the reader copies both parts, the subtraction happens here. A food banned by name always stays banned. */
export function avoidFrom(cannotEat, canEat) {
  const can = new Set(canEat);
  const fromGroups = cannotEat.flatMap((x) => GROUPS[x] || []).filter((x) => !can.has(x));
  return AVOID.filter((a) => cannotEat.includes(a) || fromGroups.includes(a));
}

const num = (v, lo, hi) => {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= lo && n <= hi ? n : null;
};

/** Turn anything (model output included) into a safe request. Unknown values are dropped, never guessed. */
export function normalizeRequest(raw) {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const int = (v, lo, hi) => { const n = num(v, lo, hi); return n == null ? null : Math.round(n); };
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  const partly = Array.isArray(r.partlyBanned) ? r.partlyBanned : [];
  const banned = [...list(r.avoid), ...list(r.cannotEat)];
  // A food we have no label for (coriander, say) cannot be filtered, so the user must hear about it.
  const unknown = [...new Set([...banned, ...partly.map((p) => p?.group).filter((x) => typeof x === "string")])].filter((x) => !AVOID.includes(x) && !GROUPS[x]);
  return {
    people: int(r.people, 1, 10), dinners: int(r.dinners, 1, 31), budget: num(r.budget, 0.01, 2000),
    budgetScope: BUDGET_SCOPES.includes(r.budgetScope) ? r.budgetScope : "total",
    maxMinutes: int(r.maxMinutes, 1, 300), minProtein: int(r.minProtein, 1, 150),
    highProtein: r.highProtein === true,
    avoid: AVOID.filter((a) => avoidFrom(banned, list(r.canEat)).includes(a)
      || partly.some((p) => avoidFrom([p?.group], list(p?.allowed)).includes(a))),
    diet: DIETS.includes(r.diet) ? r.diet : null,
    cuisine: PLAN_CUISINES.includes(r.cuisine) ? r.cuisine : null,
    unsupported: [...unknown.map((x) => `exclude:${x}`), ...list(r.unsupported)].map((s) => s.trim().slice(0, 40)).filter(Boolean).slice(0, 5),
  };
}

/** Fill the gaps with app defaults and work out the total budget. `assumed` lists what the user did not say. */
export function resolveRequest(request, { people = 2 } = {}) {
  const r = normalizeRequest(request);
  const assumed = [];
  if (r.people == null) { r.people = people; assumed.push("people"); }
  if (r.dinners == null) { r.dinners = DEFAULT_DINNERS; assumed.push("dinners"); }
  const askedDinners = r.dinners;
  r.dinners = Math.min(r.dinners, MAX_DINNERS);
  const times = r.budgetScope === "total" ? 1 : r.budgetScope === "per_dinner" ? r.dinners : r.dinners * r.people;
  r.totalBudget = r.budget == null ? null : Math.round(r.budget * times * 100) / 100;
  return { ...r, assumed, askedDinners };
}

// ------------------------------------------------------------ choosing dishes
export function candidates(request, feed) {
  const banned = new Set([...request.avoid, ...(DIET_EXCLUDES[request.diet] || [])]);
  return feed.recipes.filter((r) => isDinner(r)
    && (request.maxMinutes == null || r.minutes <= request.maxMinutes)
    && (request.minProtein == null || r.proteinPerServing >= request.minProtein)
    && (request.cuisine == null || r.cuisine === request.cuisine)
    && ![...dishTags(r)].some((t) => banned.has(t)));
}

/**
 * Exact branch and bound over which dishes to cook. Whole-pack cost only grows as dishes are added,
 * so any partial plan over budget can be dropped.
 * goal "value": highest total value within budget. goal "cost": cheapest plan, used to explain a "no".
 */
function search(dishes, slots, repeat, servings, feed, { budget = Infinity, value = () => 0, goal = "value" }) {
  const pids = [...new Set(dishes.flatMap((r) => r.ingredients.map((l) => l.productId)))];
  const at = new Map(pids.map((p, i) => [p, i]));
  const pack = pids.map((p) => feed.products[p].packG);
  const cents = pids.map((p) => Math.round(feed.products[p].price * 100));
  const items = dishes.map((r) => ({
    id: r.id, v: value(r), need: r.ingredients.map((l) => [at.get(l.productId), l.g * servings]),
  })).sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));
  const cap = budget === Infinity ? Infinity : Math.round(budget * 100);
  const grams = new Float64Array(pids.length);
  const packs = (p) => Math.ceil(grams[p] / pack[p] - 1e-9);
  let best = null;
  const picked = [];
  const go = (i, left, cost, val) => {
    if (cost > cap) return;
    if (!left) {
      const better = !best || (goal === "cost" ? cost < best.cost : val > best.val + 1e-9 || (val > best.val - 1e-9 && cost < best.cost));
      if (better) best = { cost, val, picked: [...picked] };
      return;
    }
    if (i >= items.length || (items.length - i) * repeat < left) return;
    if (best) {
      if (goal === "cost" ? cost >= best.cost : val + left * items[i].v < best.val - 1e-9) return;
    }
    for (let n = Math.min(repeat, left); n >= 0; n--) {
      let add = 0;
      for (const [p, g] of items[i].need) { const before = packs(p); grams[p] += g * n; add += (packs(p) - before) * cents[p]; }
      if (n) picked.push([items[i].id, n]);
      go(i + 1, left - n, cost + add, val + n * items[i].v);
      if (n) picked.pop();
      for (const [p, g] of items[i].need) grams[p] -= g * n;
    }
  };
  go(0, slots, 0, 0);
  return best && { cost: best.cost / 100, entries: best.picked.map(([recipeId, n]) => ({ recipeId, servings: servings * n })) };
}

/** Plan dinners for a request. Always returns a status; never returns a plan that breaks a constraint. */
export function planDinners(request, feed, { people = 2, score } = {}) {
  const r = resolveRequest(request, { people });
  const dishes = candidates(r, feed);
  const notes = [];
  if (r.askedDinners > r.dinners) notes.push("max_dinners");
  if (r.diet === "halal") notes.push("halal_cert");
  if (r.avoid.length) notes.push("check_labels");
  const out = { request: r, matching: dishes.length, notes, entries: [], total: null };
  const repeat = dishes.length >= r.dinners ? 1 : MAX_REPEAT;
  if (dishes.length * repeat < r.dinners) {
    return { ...out, status: "infeasible", reason: "not_enough_dishes", maxDinners: dishes.length * MAX_REPEAT };
  }
  const value = (d) => (r.highProtein ? d.proteinPerServing + (score ? score(d) : d.score) / 10 : score ? score(d) : d.score);
  const budget = r.totalBudget ?? Infinity;
  let found = search(dishes, r.dinners, repeat, r.people, feed, { budget, value });
  let used = repeat;
  if (!found && repeat < MAX_REPEAT) {
    used = MAX_REPEAT;
    found = search(dishes, r.dinners, used, r.people, feed, { budget, value });
  }
  if (!found) {
    const cheapest = search(dishes, r.dinners, MAX_REPEAT, r.people, feed, { goal: "cost" }).cost;
    let maxDinners = 0;
    for (let n = 1; n < r.dinners; n++) {
      // A per-dinner budget shrinks with the number of dinners.
      const cap = r.budgetScope === "total" ? budget : budget / r.dinners * n;
      if (search(dishes, n, MAX_REPEAT, r.people, feed, { budget: cap, goal: "cost" })) maxDinners = n;
    }
    return { ...out, status: "infeasible", reason: "budget", cheapest, maxDinners };
  }
  if (found.entries.some((e) => e.servings > r.people)) notes.push("repeats");
  const plan = { ...out, status: "ok", entries: found.entries, total: shoppingList(found.entries, feed).total };
  const problems = checkPlan(plan, feed);
  return problems.length ? { ...plan, status: "error", problems } : plan;
}

/** Last check before a plan is shown: re-derives everything from the feed. */
export function checkPlan(plan, feed) {
  const r = plan.request;
  const ok = new Set(candidates(r, feed).map((d) => d.id));
  const problems = plan.entries.filter((e) => !ok.has(e.recipeId)).map((e) => `dish:${e.recipeId}`);
  if (plan.entries.reduce((s, e) => s + e.servings, 0) !== r.dinners * r.people) problems.push("servings");
  if (r.totalBudget != null && plan.total > r.totalBudget + 1e-9) problems.push("budget");
  return problems;
}

// ------------------------------------------------------------ reading a sentence without a model
const ZH_NUM = { 一: 1, 二: 2, 两: 2, 俩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const EN_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const N = "(\\d+(?:\\.\\d+)?|[一二两俩三四五六七八九十]|one|two|three|four|five|six|seven|eight|nine|ten)";
const toNum = (s) => ZH_NUM[s] ?? EN_NUM[s] ?? Number(s);
const first = (text, patterns) => {
  for (const p of patterns) { const m = text.match(new RegExp(p, "i")); if (m) return toNum(m[1].toLowerCase()); }
  return null;
};

const FOOD_WORDS = [
  [["pork"], "猪|pork|bacon|培根"], [["beef"], "牛(?!奶|油)|beef"], [["lamb"], "羊|lamb"], [["chicken"], "鸡(?!蛋)|chicken"],
  [["beef", "lamb", "pork"], "红肉|red meat"], [["fish", "shellfish"], "海鲜|seafood"], [["fish"], "鱼|fish(?!\\w)|salmon|tuna"],
  [["shellfish"], "虾|贝|甲壳|shellfish|prawn|shrimp"], [["egg"], "蛋(?!白)|eggs?\\b"],
  [["dairy"], "奶|乳糖|芝士|dairy|lactose|milk|cheese"], [["soy"], "豆腐|大豆|黄豆|soy|tofu"], [["gluten"], "麸质|小麦|gluten|wheat"],
  [["nuts"], "坚果|花生|\\bnuts?\\b|peanut"], [["sesame"], "芝麻|sesame"], [["mushroom"], "蘑菇|菌菇|mushroom"],
  [["alcohol"], "酒|alcohol"], [["spicy"], "辣|spicy|chilli"],
];
/**
 * Foods the sentence names that the plan may still contain. The reader can misread "no meat except beef",
 * so the app names these foods and lets the person decide. Plain word matching, no model.
 */
export function mentionedNotExcluded(text, request) {
  const t = String(text || "").toLowerCase();
  const named = new Set(foodsIn(t));
  // "肉" or "meat" on its own means all four meats; "牛肉" and "红肉" are handled by the word list.
  if (/(?<![猪牛羊鸡红虾鱼蟹])肉|(?<!red )\bmeats?\b/.test(t)) GROUPS.meat.forEach((x) => named.add(x));
  const byDiet = new Set(DIET_EXCLUDES[request.diet] || []);
  return AVOID.filter((a) => named.has(a) && !request.avoid.includes(a) && !byDiet.has(a));
}
const foodsIn = (s) => FOOD_WORDS.filter(([, re]) => new RegExp(re, "i").test(s)).flatMap(([t]) => t);
const CUISINE_WORDS = { chinese: "中餐|中国菜|chinese", korean: "韩餐|韩国菜|韩式|korean", vietnamese: "越南|vietnamese",
  japanese: "日料|日本菜|日式|japanese", thai: "泰餐|泰国菜|泰式|\\bthai", indian: "印度|indian", western: "西餐|western" };

/** Rule-based reader: used in the public web app, and whenever the model is unreachable or returns nonsense. */
export function parseRules(input) {
  const t = String(input || "").toLowerCase();
  const r = { ...EMPTY_REQUEST, avoid: [], unsupported: [] };
  r.people = first(t, [`${N}\\s*(?:个人|个大人|口人|口之家|人(?!均))`, `一家${N}口`, `${N}\\s*(?:people|persons|adults|of us)`, `(?:family|household) of ${N}`,
    `for ${N}(?!\\s*(?:dinner|night|day|meal|dollar|buck|min|\\$|\\d))`]);
  if (r.people == null && /(我和|我跟|和我)(?!.*孩子)|情侣|couple|me and my|my (partner|wife|husband|girlfriend|boyfriend|flatmate) and (i|me)/.test(t)) r.people = 2;
  if (r.people == null && /独居|自己吃|我自己|just me|for myself|live alone/.test(t)) r.people = 1;
  r.dinners = first(t, [`${N}\\s*(?:天|顿|晚|个晚上|餐(?!厅))`, `${N}\\s*(?:\\w+\\s)?(?:dinners?|nights?|days?|meals?)`]);
  if (r.dinners == null) {
    if (/工作日|周一到周五|weeknights?|weekdays|mon(day)?\s*(-|–|to)\s*fri/.test(t)) r.dinners = 5;
    else if (/一周|一星期|整周|a week|whole week|the week/.test(t)) r.dinners = 7;
    else if (/周末|weekend/.test(t)) r.dinners = 2;
    else if (/今晚|今天晚|tonight/.test(t)) r.dinners = 1;
  }
  r.budget = first(t, ["(?:a?\\$)\\s*(\\d+(?:\\.\\d+)?)", "(\\d+(?:\\.\\d+)?)\\s*(?:刀|块|澳元|澳币|元|aud|dollars?|bucks|\\$)", "(?:预算|budget)\\D{0,6}(\\d+(?:\\.\\d+)?)"]);
  if (r.budget != null) {
    if (/人均|每人|每个人|每份|per person|per serve|per head|each person|a head/.test(t)) r.budgetScope = "per_person_dinner";
    else if (/每顿|一顿|每晚|每餐|per (meal|dinner|night)|a (meal|night)|each (meal|dinner|night)/.test(t)) r.budgetScope = "per_dinner";
  }
  r.maxMinutes = first(t, ["(\\d+)\\s*(?:分钟|min)"]) ?? (/半(个)?小时|half an hour|half-hour/.test(t) ? 30 : /一(个)?小时|an hour/.test(t) ? 60 : null);
  r.minProtein = first(t, ["(\\d+)\\s*(?:g|克)\\s*(?:以上)?(?:的)?\\s*(?:蛋白|protein|of protein)", "(?:蛋白质?|protein)\\D{0,8}(\\d+)\\s*(?:g|克)"]);
  r.highProtein = /高蛋白|多点蛋白|增肌|high[- ]protein|more protein|bulking/.test(t);
  const negated = [
    ...t.matchAll(/(?:不吃|不能吃|不要|不想吃|别放|别有|忌|不碰|讨厌|不喜欢|吃不了|不耐受|don'?t eat|do not eat|can'?t (?:eat|have)|avoid|without|allergic to|\bno\b|\bnot\b|hates?)([^，。,.;；!！?？]*)/g),
    ...t.matchAll(/([^，。,.;；!！?？]*)(?:过敏|不耐受|allergy|intoleran|[- ]free)/g),
  ].flatMap((m) => foodsIn(m[1]));
  r.avoid = AVOID.filter((a) => negated.includes(a));
  r.diet = /纯素|全素|vegan/.test(t) ? "vegan" : /鱼素|pescatarian/.test(t) ? "pescatarian"
    : /素食|吃素|vegetarian|veggie/.test(t) ? "vegetarian" : /清真|halal/.test(t) ? "halal" : null;
  r.cuisine = Object.keys(CUISINE_WORDS).find((c) => new RegExp(CUISINE_WORDS[c]).test(t)) ?? null;
  return normalizeRequest(r);
}
