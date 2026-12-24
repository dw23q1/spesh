// English version: docs/specs/english.md
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectLang, format, translate, EN, BRANDS } from "../web/js/i18n.js";
import { DEAL_MODES, NUTRIENT_ZH, tagName } from "../web/js/logic.js";
import { AVOID_ZH, DIET_ZH } from "../web/js/planner.js";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const app = read("web/js/app.js");
const html = read("web/index.html");
const feed = JSON.parse(read("web/data/today.json"));
const keysIn = (src) => [...src.matchAll(/\btr\("((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));

test("language: URL param, then saved choice, then phone language", () => {
  assert.equal(detectLang({ param: "en", saved: "zh", nav: "zh-CN" }), "en");
  assert.equal(detectLang({ saved: "zh", nav: "en-AU" }), "zh");
  assert.equal(detectLang({ nav: "zh-CN" }), "zh");
  assert.equal(detectLang({ nav: "zh-Hant-TW" }), "zh");
  assert.equal(detectLang({ nav: "en-AU" }), "en");
  assert.equal(detectLang({ nav: "ko-KR" }), "en");
  assert.equal(detectLang({ param: "fr", nav: "zh-CN" }), "zh");
  assert.equal(detectLang({}), "en");
});

test("variables and English plurals", () => {
  assert.equal(translate("en", "已加入 {n} 道菜", { n: 3 }), "Added 3 dishes");
  assert.equal(translate("en", "已加入 {n} 道菜", { n: 1 }), "Added 1 dish");
  assert.equal(translate("zh", "已加入 {n} 道菜", { n: 3 }), "已加入 3 道菜");
  assert.equal(translate("en", "本周在家做了 {n} 顿", { n: "<b>1</b>", count: 1 }), "Cooked <b>1</b> meal at home this week");
  assert.equal(translate("en", "开通会员 · A${price}/月", { price: 6 }), "Join · A$6/month");
  assert.equal(format("{a} {b}", { a: 1 }), "1 {b}");
});

test("a missing English word falls back to the Chinese text", () => {
  assert.equal(translate("en", "没有这个词 {n}", { n: 2 }), "没有这个词 2");
});

test("every tr() key in app.js and every static label has English", () => {
  const keys = new Set([...keysIn(app), ...DEAL_MODES.flatMap((m) => [m.label, m.hint]), ...Object.values(NUTRIENT_ZH), ...Object.values(AVOID_ZH), ...Object.values(DIET_ZH), "{n} 人", "{n} 顿",
    ...[...html.matchAll(/data-i18n>([^<]+)</g)].map((m) => m[1].trim()),
    ...[...html.matchAll(/aria-label="([^"]+)" data-i18n-label/g)].map((m) => m[1]),
    "{brand} · 今天吃什么"]);
  const missing = [...keys].filter((k) => !(k in EN));
  assert.deepEqual(missing, []);
});

test("English keeps every {variable} of the Chinese text", () => {
  for (const [zh, en] of Object.entries(EN)) {
    const vars = (s) => new Set([...s.matchAll(/\{(\w+)[}|]/g)].map((m) => m[1]));
    assert.deepEqual(vars(en), vars(zh), zh);
  }
});

test("no Chinese left in app.js outside tr() and comments", () => {
  const code = app.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "")
    .replace(/\btr\("((?:[^"\\]|\\.)*)"/g, 'tr(""')
    .replace('lang="zh-CN">中文<', ""); // the language switch names Chinese in Chinese
  const left = code.split("\n").filter((l) => /[\u4e00-\u9fff]/.test(l));
  assert.deepEqual(left, []);
});

test("feed has English for recipes, steps, pantry, products, tags and store", () => {
  assert.ok(feed.storeEn && !/[\u4e00-\u9fff]/.test(feed.storeEn));
  for (const r of feed.recipes) {
    assert.ok(r.en, r.id);
    assert.equal(r.stepsEn.length, r.steps.length, r.id);
    assert.equal(r.pantryEn.length, r.pantry.length, r.id);
    for (const s of [...r.stepsEn, ...r.pantryEn, r.en]) assert.doesNotMatch(s, /[\u4e00-\u9fff]/, r.id);
  }
  for (const p of Object.values(feed.products)) assert.ok(p.en && !/[\u4e00-\u9fff]/.test(p.en), p.id);
  for (const t of [...feed.tags.cuisines, ...feed.tags.courses]) assert.ok(t.en, t.id);
  assert.equal(tagName(feed.tags, "cuisines", "chinese", "en"), "Chinese");
  assert.equal(tagName(feed.tags, "cuisines", "chinese"), "中餐");
});

test("formal names", () => {
  assert.deepEqual(BRANDS, { zh: "慧吃", en: "Spesh" });
});
