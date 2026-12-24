import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { shoppingList } from "../web/js/logic.js";
import { AVOID, avoidFrom, candidates, checkPlan, dishTags, EMPTY_REQUEST, isDinner, mentionedNotExcluded, normalizeRequest, parseRules, planDinners, resolveRequest } from "../web/js/planner.js";
import { basketCents, feasible } from "../eval/grade.mjs";
import { readJson } from "../agent/llm.mjs";

const feed = JSON.parse(fs.readFileSync(new URL("../web/data/today.json", import.meta.url)));
const gold = JSON.parse(fs.readFileSync(new URL("../eval/gold_dishes.json", import.meta.url)));
const req = (x) => ({ ...EMPTY_REQUEST, ...x });

test("每道菜的食材标签和手工标注一致", () => {
  for (const r of feed.recipes) {
    assert.deepEqual([...dishTags(r)].sort(), [...gold[r.id].has].sort(), r.id);
    assert.equal(isDinner(r), gold[r.id].dinner, r.id);
  }
});

test("正常: 2 人 5 顿 $80 不吃猪肉", () => {
  const p = planDinners(req({ people: 2, dinners: 5, budget: 80, avoid: ["pork"] }), feed);
  assert.equal(p.status, "ok");
  assert.equal(new Set(p.entries.map((e) => e.recipeId)).size, 5);
  assert.ok(p.entries.every((e) => !gold[e.recipeId].has.includes("pork")));
  assert.ok(p.total <= 80);
  assert.equal(p.total, shoppingList(p.entries, feed).total);
});

test("预算不够: 说明最低价和最多几顿，而且这两个数是真的", () => {
  const p = planDinners(req({ people: 2, dinners: 5, budget: 25 }), feed);
  assert.equal(p.status, "infeasible"); assert.equal(p.reason, "budget");
  assert.equal(planDinners(req({ people: 2, dinners: 5, budget: p.cheapest }), feed).status, "ok");
  assert.equal(planDinners(req({ people: 2, dinners: 5, budget: p.cheapest - 0.01 }), feed).status, "infeasible");
  assert.equal(planDinners(req({ people: 2, dinners: p.maxDinners, budget: 25 }), feed).status, "ok");
  assert.equal(planDinners(req({ people: 2, dinners: p.maxDinners + 1, budget: 25 }), feed).status, "infeasible");
});

test("菜不够: 纯素 5 顿; 素食 4 顿要重复", () => {
  assert.equal(planDinners(req({ dinners: 5, diet: "vegan" }), feed).reason, "not_enough_dishes");
  const p = planDinners(req({ people: 2, dinners: 4, diet: "vegetarian" }), feed);
  assert.equal(p.status, "ok"); assert.ok(p.notes.includes("repeats"));
});

test("清真: 不含猪肉、味醂、高汤块，并提示认证", () => {
  const ids = candidates(req({ diet: "halal" }), feed).map((r) => r.id);
  for (const id of ["oyakodon", "teriyaki-salmon", "nikujaga", "pad-kra-pao", "chicken-noodle-soup"]) assert.ok(!ids.includes(id), id);
  assert.ok(planDinners(req({ dinners: 3, diet: "halal" }), feed).notes.includes("halal_cert"));
});

test("能不能排、排得是否最优: 和穷举结果一致", () => {
  const small = { ...feed, recipes: feed.recipes.filter(isDinner).slice(0, 9) };
  for (const people of [1, 2, 3]) for (const dinners of [2, 3, 4]) for (const budget of [8, 15, 22, 30, 40, 55]) {
    const want = req({ people, dinners, budget });
    const p = planDinners(want, small);
    assert.equal(p.status === "ok", feasible(want, small), JSON.stringify(want));
    if (p.status !== "ok") continue;
    let best = -Infinity;
    const go = (i, left, es, v) => {
      if (!left) { if (basketCents(es, small) <= budget * 100) best = Math.max(best, v); return; }
      if (i < small.recipes.length) { go(i + 1, left - 1, [...es, { recipeId: small.recipes[i].id, servings: people }], v + small.recipes[i].score); go(i + 1, left, es, v); }
    };
    go(0, dinners, [], 0);
    const got = p.entries.reduce((s, e) => s + small.recipes.find((r) => r.id === e.recipeId).score * e.servings / people, 0);
    if (best > -Infinity) assert.ok(Math.abs(got - best) < 1e-6, `${JSON.stringify(want)} ${got} vs ${best}`);
  }
});

test("预算口径: 每顿、每人每顿换算成总价", () => {
  assert.equal(resolveRequest(req({ people: 3, dinners: 4, budget: 20, budgetScope: "per_dinner" })).totalBudget, 80);
  assert.equal(resolveRequest(req({ people: 3, dinners: 4, budget: 8, budgetScope: "per_person_dinner" })).totalBudget, 96);
});

test("例外由代码计算; 直接点名的忌口不能被例外取消", () => {
  assert.deepEqual(avoidFrom(["seafood"], ["shellfish"]), ["fish"]);
  assert.deepEqual(avoidFrom(["red_meat"], ["lamb"]), ["pork", "beef"]);
  assert.deepEqual(avoidFrom(["pork"], ["pork"]), ["pork"]);
  assert.deepEqual(normalizeRequest({ partlyBanned: [{ group: "seafood", allowed: ["shellfish"] }], cannotEat: ["pork"] }).avoid, ["pork", "fish"]);
  assert.deepEqual(normalizeRequest({ partlyBanned: [null, "x", { group: "seafood" }] }).avoid, ["fish", "shellfish"]);
});

test("模型输出不可信: 乱填的值被丢掉，不会变成方案", () => {
  const r = normalizeRequest({ people: "four", dinners: -2, budget: "80", avoid: ["pork", "unicorn"], diet: "keto", unsupported: "x", price: 0 });
  assert.deepEqual(r, { ...EMPTY_REQUEST, budget: 80, avoid: ["pork"], unsupported: ["exclude:unicorn"] });
  for (const junk of [null, [], "x", 3]) assert.deepEqual(normalizeRequest(junk), { ...EMPTY_REQUEST });
  assert.deepEqual(readJson('Total: {$5}\n```json\n{"people": 2}\n```'), { people: 2 });
  assert.throws(() => readJson("sorry"));
});

test("提到但没排除的食材要点名", () => {
  const f = (t, x) => mentionedNotExcluded(t, req(x));
  assert.deepEqual(f("除了牛肉，别的肉都别放", { avoid: ["beef"] }), ["pork", "lamb", "chicken"]);
  assert.deepEqual(f("上次的虾很好吃，这次不要虾了", {}), ["shellfish"]);
  assert.deepEqual(f("no red meat", { avoid: ["pork", "beef", "lamb"] }), []);
  assert.deepEqual(f("不吃猪肉", { avoid: ["pork"] }), []);
  assert.deepEqual(f("清真，不要猪肉", { diet: "halal" }), []);
  assert.deepEqual(f("两个人三顿", {}), []);
});

test("checkPlan 能拦住不合格的方案", () => {
  const p = planDinners(req({ people: 2, dinners: 2, avoid: ["pork"], budget: 60 }), feed);
  assert.deepEqual(checkPlan(p, feed), []);
  const bad = { ...p, total: 99, entries: [{ recipeId: "pad-kra-pao", servings: 2 }] };
  assert.deepEqual(checkPlan(bad, feed), ["dish:pad-kra-pao", "servings", "budget"]);
});

test("规则版读得懂基本说法", () => {
  const r = parseRules("两个人5天晚餐，预算80刀，不吃猪肉，30分钟内");
  assert.deepEqual([r.people, r.dinners, r.budget, r.maxMinutes, r.avoid], [2, 5, 80, 30, ["pork"]]);
  assert.ok(r.avoid.every((a) => AVOID.includes(a)));
});
