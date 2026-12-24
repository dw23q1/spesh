import {
  DEAL_MODES, ALL, normalizeFilters, availableCuisines, tagName, filterRecipes, rankRecipes, shoppingList, recipeCost, marginalCost,
  encodeShare, decodeShare, mergeShortlist, completeCooking, round2, cookingTime, usedCost,
  weekStart, localDate, logEntry, weekSummary, compareWeeks, gapSuggestions, pruneLog, isMember,
  progressStatus, NUTRIENT_ZH,
  FREE_MEAL_LIMIT, TRIAL_DAYS, PRICE_MONTHLY, mealCount, withinFreeLimit, memberStatus, startTrial, purchaseMonthly,
  cancelMembership, fitFreeLimit, imgAttrs, personalScore,
} from "./logic.js";
import * as motion from "./motion.js";
import * as planner from "./planner.js";
import { LANG, BRAND, tr, setLang, langLocale, translateStatic } from "./i18n.js";

// ------------------------------------------------------------ state
const LS = "sa.v1.";
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(LS + k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(LS + k, JSON.stringify(v));

const state = {
  feed: null,
  tab: "recipes",
  filters: normalizeFilters(load("filters", {})),
  shortlist: load("shortlist", []),   // [{recipeId, servings}]
  prefs: load("prefs", {}),           // {recipeId: {stars, like: true|false, fav, cooked}}
  checked: load("checked", {}),       // {productId: true}
  profile: load("profile", null),     // {sex: "f"|"m", weightKg: number|null}; null = not asked yet
  member: load("member", null),       // simulated membership, see docs/specs/membership.md
  log: pruneLog(load("log", [])),     // meal log, see docs/specs/meal-log.md
};
const persist = () => {
  save("filters", state.filters); save("shortlist", state.shortlist);
  save("prefs", state.prefs); save("checked", state.checked);
  save("profile", state.profile); save("member", state.member); save("log", state.log);
};
const member = () => isMember(state.member);
const thisWeek = () => weekSummary(state.log, state.profile || {}, weekStart(new Date()));
/** This week's gap, only for members: the free home ranking stays as it is. */
const homeGap = () => (member() ? thisWeek() : null);

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (x) => `$${x.toFixed(2)}`;
const recipeById = (id) => state.feed.recipes.find((r) => r.id === id);
const inShortlist = (id) => state.shortlist.some((e) => e.recipeId === id);
// Display text from the feed in the chosen language; Chinese when an English field is missing.
const nameOf = (x) => (LANG === "en" && x.en) || x.zh;
const stepsOf = (r) => (LANG === "en" && r.stepsEn) || r.steps;
const pantryOf = (r) => (LANG === "en" && r.pantryEn) || r.pantry;
const storeName = () => (LANG === "en" && state.feed.storeEn) || state.feed.store;
const SEP = LANG === "en" ? ", " : "、";

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false; motion.toastIn(t);
  const n = (toast.n = (toast.n || 0) + 1);
  clearTimeout(toast.t);
  toast.t = setTimeout(() => motion.toastOut(t).then(() => { if (toast.n === n) { t.hidden = true; motion.cancel(t); } }), 1800);
}

/** 中文 | English switch on 我的 and the welcome dialog; switching reloads the page. */
const langSwitch = () => `<div class="lang-switch" role="group" aria-label="${tr("语言")}"><button class="${LANG === "zh" ? "on" : ""}" aria-pressed="${LANG === "zh"}" data-lang="zh" lang="zh-CN">中文</button><button class="${LANG === "en" ? "on" : ""}" aria-pressed="${LANG === "en"}" data-lang="en" lang="en">English</button></div>`;

// ------------------------------------------------------------ membership
// The only place the app asks "is this person a member?". Swap this for a server check
// (Supabase + Stripe/RevenueCat) when real payment exists.
const entitlement = () => memberStatus(state.member);
const isMemberNow = () => entitlement().active;
const meals = (entries = state.shortlist) => mealCount(entries, state.feed, state.filters.servings);
const fmtDate = (ms) => new Date(ms).toLocaleDateString(langLocale(), { month: "long", day: "numeric" });

/** Run a change to the shortlist, or open the paywall if a free user would go past 4 meals. */
function guardList(next, pending) {
  if (isMemberNow() || withinFreeLimit(state.shortlist, next, state.feed, state.filters.servings)) return true;
  openPaywall({ next, pending });
  return false;
}

function openPaywall(ctx = {}) {
  openPaywall.ctx = ctx;
  const s = entitlement();
  const n = ctx.next ? meals(ctx.next) : 0;
  const saving = ctx.next ? shoppingList(ctx.next.filter((e) => recipeById(e.recipeId)), state.feed).saving : 0;
  const lead = ctx.next
    ? tr("清单已经有 {limit} 顿了。开通会员，{n} 顿一起买", { limit: FREE_MEAL_LIMIT, n })
      + (saving >= 0.5 ? tr("，整包买齐比平时省 {money}", { money: `<b class="num">${money(saving)}</b>` }) : "") + tr("。")
    : tr("一张清单买齐一周的菜，算好总价和省多少。");
  showSheet(`<div class="panel paywall">
    <button class="close" data-close aria-label="${tr("关闭")}">✕</button>
    <span class="pw-ico">${ICON.calendar}</span>
    <h2>${tr("一次买齐一周的菜")}</h2>
    <p class="sub">${lead}</p>
    <ul class="perks">
      <li><i class="yes">${ICON.check}</i><span><b>${tr("清单不限顿数")}</b>${tr("免费版每份清单最多 {n} 顿", { n: FREE_MEAL_LIMIT })}</span></li>
      <li><i>${ICON.calendar}</i><span><b>${tr("本周备菜")}</b>${tr("按预算和忌口排好最多 7 顿晚饭")}</span></li>
      <li><i class="yes">${ICON.check}</i><span><b>${tr("饮食日志和营养缺口")}</b>${tr("看这周吃得够不够、缺什么")}</span></li>
    </ul>
    ${s.trialUsed
      ? `<button class="btn primary big" data-buy>${tr("开通会员 · A${price}/月", { price: PRICE_MONTHLY })}</button>`
      : `<button class="btn primary big" data-trial>${tr("免费试用 {n} 天", { n: TRIAL_DAYS })}</button>
         <p class="pw-then">${tr("试用结束想继续用，再开通 A${price}/月", { price: PRICE_MONTHLY })}</p>`}
    ${ctx.next ? `<button class="btn" data-tab="shortlist" data-close>${tr("换掉清单里的一道")}</button>` : ""}
    <button class="link-btn" data-close>${tr("先不用")}</button>
    <p class="note">${tr("试用不用绑卡，到期自动回到免费版。演示版：不会真的扣款。")}</p>
  </div>`);
}

function openCheckout() {
  showSheet(`<div class="panel checkout">
    <button class="close" data-close aria-label="${tr("关闭")}">✕</button>
    <h2>${tr("开通会员")}</h2>
    <div class="co-row"><span>${tr("{brand}会员 · 按月", { brand: BRAND })}</span><b class="num">A$${PRICE_MONTHLY}</b></div>
    <div class="co-row muted"><span>${tr("下次扣款")}</span><span>${tr("不会扣款（演示）")}</span></div>
    <div class="demo-note">${tr("演示版：这里以后接 Stripe 付款。现在点下面的按钮就当付款成功，不会扣你的钱。")}</div>
    <button class="btn primary big" data-pay>${tr("模拟支付成功")}</button>
    <button class="link-btn" data-close>${tr("取消")}</button>
  </div>`);
}

/** After the trial starts or payment succeeds: unlock, then finish what the user was doing. */
function unlocked(msg) {
  persist();
  const ctx = openPaywall.ctx || {};
  openPaywall.ctx = null;
  closeSheet();
  if (ctx.next) { state.shortlist = ctx.next; persist(); }
  render();
  toast(ctx.next ? tr("{msg}，已加入清单", { msg }) : msg);
}

function memberCard() {
  const s = entitlement();
  if (s.active) {
    return `<div class="member-card on">
      <div><span class="tier">${tr("会员")}</span><b>${s.plan === "trial" ? tr("免费试用中") : tr("月费会员")}</b>
      <p>${s.until ? tr("到 {date}（还剩 {n} 天）", { date: fmtDate(s.until), n: s.daysLeft }) : tr("已开通")} · ${tr("清单不限顿数")}</p></div>
      <button class="link-btn" data-cancel-member>${tr("取消会员（演示）")}</button></div>`;
  }
  return `<div class="member-card">
    <div><span class="tier free">${tr("免费版")}</span><b>${tr("清单最多 {n} 顿", { n: FREE_MEAL_LIMIT })}</b>
    <p>${tr("会员一次买齐一周的菜，A${price}/月", { price: PRICE_MONTHLY })}${s.trialUsed ? "" : tr("，可免费试用 {n} 天", { n: TRIAL_DAYS })}</p></div>
    <button class="btn primary sm" data-paywall>${s.trialUsed ? tr("开通会员") : tr("免费试用")}</button></div>`;
}

// ------------------------------------------------------------ filters
const ICON = {
  plus: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  check: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  calendar: '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  lock: '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
};

function renderFilters() {
  const f = state.filters;
  const tags = state.feed.tags;
  const cuisines = availableCuisines(state.feed.recipes, tags);
  if (f.cuisine !== ALL && !cuisines.some((c) => c.id === f.cuisine)) f.cuisine = ALL;
  const pressed = (on) => `aria-pressed="${on}"`;
  const segIdx = DEAL_MODES.findIndex((m) => m.id === f.deals);
  $("#servings").innerHTML = `<div class="stepper" role="group" aria-label="${tr("几人份")}">
      <button data-act="serv" data-d="-1" aria-label="${tr("减少人数")}">${ICON.minus}</button>
      <span>${tr("{n} 人", { n: f.servings })}</span>
      <button class="plus" data-act="serv" data-d="1" aria-label="${tr("增加人数")}">${ICON.plus}</button></div>`;
  $("#filters").innerHTML = `
    <div class="segment glass" role="group" aria-label="${tr("特价")}" style="--n:${DEAL_MODES.length};--i:${segIdx}"><span class="pill" aria-hidden="true"></span>
      ${DEAL_MODES.map((m) => `<button class="${f.deals === m.id ? "on" : ""}" ${pressed(f.deals === m.id)} data-act="deals" data-v="${m.id}" title="${tr(m.hint)}">${tr(m.label)}</button>`).join("")}
    </div>
    <button class="toggle glass ${f.proteinFirst ? "on" : ""}" ${pressed(f.proteinFirst)} data-act="protein">${tr("蛋白质优先")}</button>
    <button class="toggle glass ${f.halal ? "on" : ""}" ${pressed(f.halal)} data-act="halal">${tr("清真")}</button>`;
  const count = (v) => filterRecipes(state.feed.recipes, { ...f, cuisine: v }, state.prefs).length;
  const chip = (on, v, label) => `<button class="chip ${on ? "on" : ""}" ${pressed(on)} data-act="cuisine" data-v="${esc(v)}">${esc(label)}<span class="n num">${count(v)}</span></button>`;
  // Course chips sit at the end of the same row; tapping the active one clears it.
  const course = (c) => `<button class="chip ${f.course === c.id ? "on" : ""}" ${pressed(f.course === c.id)} data-act="course" data-v="${esc(c.id)}">${esc(nameOf(c))}</button>`;
  $("#cuisine-bar").innerHTML = `<div class="scroll-x" role="group" aria-label="${tr("菜系和类型")}">
    ${chip(f.cuisine === ALL, ALL, tr("全部"))}${cuisines.map((c) => chip(f.cuisine === c.id, c.id, nameOf(c))).join("")}
    <span class="chip-sep" aria-hidden="true"></span>${(tags?.courses || []).map(course).join("")}</div>`;
  if (renderFilters.seg !== undefined && renderFilters.seg !== segIdx) motion.slidePill($("#filters .pill"), renderFilters.seg, segIdx);
  renderFilters.seg = segIdx;
}

let filtering = false;
async function onFilterClick(e) {
  const b = e.target.closest("button[data-act]"); if (!b || filtering) return;
  const f = state.filters;
  // Switching 特价优先 -> 无特价: savings badges and struck-out prices fade out before the reorder.
  const dealsChange = b.dataset.act === "deals" && b.dataset.v !== f.deals;
  if (dealsChange && b.dataset.v === "off") {
    filtering = true;
    await Promise.all([...document.querySelectorAll("#view-recipes .badge.save, #view-recipes .price s")].map((el) => motion.fadeOut(el)));
    filtering = false;
  }
  if (b.dataset.act === "serv") f.servings = Math.min(8, Math.max(1, f.servings + Number(b.dataset.d)));
  if (b.dataset.act === "halal") f.halal = !f.halal;
  if (b.dataset.act === "protein") f.proteinFirst = !f.proteinFirst;
  if (b.dataset.act === "deals") f.deals = b.dataset.v;
  if (b.dataset.act === "cuisine") f.cuisine = b.dataset.v;
  if (b.dataset.act === "course") f.course = f.course === b.dataset.v ? ALL : b.dataset.v;
  persist();
  const cards = () => document.querySelectorAll("#view-recipes .card");
  motion.reorder(cards, render, () => $("#view-recipes .list"));
  if (dealsChange && f.deals !== "off") {
    for (const el of document.querySelectorAll("#view-recipes .badge.save, #view-recipes .price s")) motion.riseIn(el, { delay: 120 });
  }
}
for (const id of ["#servings", "#filters", "#cuisine-bar"]) $(id).addEventListener("click", onFilterClick);

// ------------------------------------------------------------ cards
function card(r) {
  const n = state.filters.servings;
  const p = state.prefs[r.id] || {};
  const added = inShortlist(r.id);
  const save = round2((r.usualCostPerServing - r.costPerServing) * n);
  // One line of meta: protein first; side dishes are labelled, mains are the default. Halal lives in the filter and detail sheet.
  const meta = [tr("{g}g 蛋白质", { g: r.proteinPerServing }), (r.courses || []).includes("main") ? "" : tagName(state.feed.tags, "courses", (r.courses || [])[0], LANG),
    tr("{n} 分钟", { n: r.minutes })].filter(Boolean);
  // Marginal cost only matters once something is in the list; the basket price lives in the detail sheet.
  const note = added ? tr("已在清单")
    : state.shortlist.length ? tr("加入 +{money}", { money: money(marginalCost(state.shortlist, r.id, n, state.feed)) }) : "";
  const showDeal = state.filters.deals !== "off";
  return `<article class="card" data-id="${esc(r.id)}">
    <div class="media">
      <button class="photo" data-open="${r.id}" aria-label="${tr("看 {name} 的做法", { name: esc(nameOf(r)) })}">
        <span aria-hidden="true">${r.emoji}</span>${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy"${imgReady(r.image)} onerror="this.remove()">` : ""}
        ${save >= 0.5 && showDeal ? `<span class="badge save">${tr("省 {money}", { money: money(save) })}</span>` : ""}
        ${p.fav ? `<span class="badge mine">${tr("已收藏")}</span>` : p.like ? `<span class="badge mine">${tr("喜欢")}</span>` : ""}
      </button>
      <button class="add ${added ? "on" : ""}" data-add="${r.id}" aria-pressed="${added}" aria-label="${added ? tr("移出清单") : tr("加入清单")}: ${esc(nameOf(r))}">${added ? ICON.check : ICON.plus}</button>
    </div>
    <div class="card-body">
      <h3>${esc(nameOf(r))}</h3>
      <p class="meta">${meta.map(esc).join(" · ")}</p>
      <p class="price"><span class="now num">${money(r.costPerServing)}</span><span class="unit">${tr("/份")}</span></p>
      ${note ? `<p class="delta">${note}</p>` : ""}
    </div>
  </article>`;
}

/** The week-plan entry inside the grid: opens 本周 for members, the paywall for everyone else. */
const promo = () => `<button class="promo" ${isMemberNow() ? 'data-tab="week"' : "data-paywall"}><span class="promo-ico">${ICON.calendar}</span>
  <span class="promo-text"><b>${tr("一次买齐一周的菜")}</b><span>${isMemberNow() ? tr("会员 · 清单不限顿数") : tr("免费版清单最多 {n} 顿，会员不限", { n: FREE_MEAL_LIMIT })}</span></span>${isMemberNow() ? "" : `<span class="promo-lock">${ICON.lock}</span>`}</button>`;

function renderRecipes() {
  const all = state.feed.recipes;
  const hidden = all.filter((r) => state.prefs[r.id]?.like === false).length;
  const gap = homeGap();
  const list = rankRecipes(filterRecipes(all, state.filters, state.prefs), state.prefs,
    { proteinFirst: state.filters.proteinFirst, deals: state.filters.deals, gap });
  $("#menubar").innerHTML = menuBar();
  $("#view-recipes").innerHTML = `
    ${gap?.lacking ? `<button class="gap-line" data-tab="favs">${tr("本周{x}偏少，{x}多的菜排前面了 ›", { x: tr(NUTRIENT_ZH[gap.lacking]) })}</button>` : ""}
    ${hidden ? `<div class="count">${tr("已隐藏不喜欢的 {n} 道", { n: hidden })} · <a href="#" data-unhide>${tr("恢复")}</a></div>` : ""}
    ${list.length ? `<div class="list grid">${list.map((r, i) => (i === 4 ? promo() : "") + card(r)).join("")}${list.length <= 4 ? promo() : ""}</div>`
      : `<div class="empty"><b>${tr("没有符合条件的菜")}</b>${tr("试试关掉「清真」，或换一个菜系。")}</div>`}`;
}

function renderWeek() {
  if (!isMemberNow()) {
    $("#view-week").innerHTML = `<div class="page-head"><h1>${tr("本周")}</h1><p>${tr("一次买齐一周的菜")}</p></div>
      <div class="soon"><h2>${tr("会员功能")}</h2>
      <p>${tr("免费版每份清单最多 {n} 顿，够买一两天。开通会员，一周的菜一张清单买齐，整周总价和省多少一起算好。", { n: FREE_MEAL_LIMIT })}</p>
      <button class="btn primary big" data-paywall style="margin-top:14px">${entitlement().trialUsed ? tr("开通会员 · A${price}/月", { price: PRICE_MONTHLY }) : tr("免费试用 {n} 天", { n: TRIAL_DAYS })}</button></div>`;
    return;
  }
  if (!week.form) week.form = { ...planner.EMPTY_REQUEST, people: state.filters.servings, dinners: 5, avoid: [], diet: state.filters.halal ? "halal" : null };
  const f = week.form;
  const step = (key, label, unit) => `<div class="wk-row"><span>${label}</span><div class="stepper" role="group" aria-label="${label}">
    <button data-wk="step" data-k="${key}" data-d="-1" aria-label="${tr("减少")}: ${label}">${ICON.minus}</button><span>${unit(f[key])}</span>
    <button class="plus" data-wk="step" data-k="${key}" data-d="1" aria-label="${tr("增加")}: ${label}">${ICON.plus}</button></div></div>`;
  const chip = (on, act, v, label) => `<button class="chip ${on ? "on" : ""}" aria-pressed="${on}" data-wk="${act}" data-v="${v}">${label}</button>`;
  $("#view-week").innerHTML = `<div class="page-head"><h1>${tr("本周")}</h1><p>${tr("一次买齐一周的菜")}</p></div>
    <div class="wk">
      ${week.reader ? `<label class="wk-say" for="wk-text">${tr("一句话说说这周想怎么吃")}</label>
        <textarea id="wk-text" rows="2" maxlength="300" placeholder="${tr("两个人 5 天晚餐，预算 80，不吃猪肉")}">${esc(week.text)}</textarea>
        <button class="btn big" data-wk="read" ${week.busy ? "disabled" : ""}>${week.busy ? tr("正在理解…") : tr("帮我填好下面的条件")}</button>` : ""}
      ${week.note ? `<p class="note" role="status">${esc(week.note)}</p>` : ""}
      ${step("people", tr("人数"), (n) => tr("{n} 人", { n }))}${step("dinners", tr("晚餐"), (n) => tr("{n} 顿", { n }))}
      <div class="wk-row"><label for="wk-budget">${tr("预算（可不填）")}</label><span class="wk-money">$<input id="wk-budget" type="number" inputmode="decimal" min="1" max="2000" value="${f.budget ?? ""}"></span></div>
      ${f.budget ? `<div class="wk-chips">${chip(f.budgetScope === "total", "scope", "total", tr("一共"))}${chip(f.budgetScope === "per_dinner", "scope", "per_dinner", tr("每顿"))}${chip(f.budgetScope === "per_person_dinner", "scope", "per_person_dinner", tr("每人每顿"))}</div>` : ""}
      <h4>${tr("不吃什么")}</h4>
      <div class="wk-chips">${planner.AVOID.map((a) => chip(f.avoid.includes(a), "avoid", a, foodName(a))).join("")}</div>
      <h4>${tr("饮食")}</h4>
      <div class="wk-chips">${planner.DIETS.map((d) => chip(f.diet === d, "diet", d, tr(planner.DIET_ZH[d]))).join("")}${chip(f.highProtein, "protein", "", tr("高蛋白优先"))}</div>
      <h4>${tr("每顿最多花多久")}</h4>
      <div class="wk-chips">${[...new Set([20, 30, 45, ...(f.maxMinutes ? [f.maxMinutes] : [])])].sort((a, b) => a - b).map((m) => chip(f.maxMinutes === m, "min", m, tr("{n} 分钟", { n: m }))).join("")}</div>
      ${f.cuisine || f.minProtein ? `<h4>${tr("其他条件（点一下去掉）")}</h4><div class="wk-chips">${f.cuisine ? chip(true, "cuisine", "", tagName(state.feed.tags, "cuisines", f.cuisine, LANG)) : ""}${f.minProtein ? chip(true, "minp", "", tr("每份蛋白质至少 {g}g", { g: f.minProtein })) : ""}</div>` : ""}
      <button class="btn primary big" data-wk="plan">${tr("排好这 {n} 顿", { n: f.dinners })}</button>
      <div id="wk-result" aria-live="polite">${week.plan ? weekResult(week.plan) : ""}</div>
    </div>`;
}

// One-sentence planning (docs/specs/plan-assistant.md). The sentence only fills in the form;
// the person checks the form, and the plan comes from planner.js.
const foodName = (a) => tr(planner.AVOID_ZH[a]);
const week = { form: null, text: "", note: "", plan: null, reader: false, busy: false };

function weekResult(p) {
  if (p.status !== "ok") {
    const n = p.request.dinners;
    const why = p.reason === "budget"
      ? tr("这些条件下，{n} 顿最少要 {money}。", { n, money: `<b class="num">${money(p.cheapest)}</b>` })
        + (p.maxDinners ? tr("现在的预算最多排 {n} 顿。", { n: p.maxDinners }) : tr("现在的预算一顿也排不出。"))
      : p.reason === "not_enough_dishes" ? tr("菜谱库里符合条件的晚餐有 {m} 道，每道最多做两次，不够 {n} 顿。可以减少顿数，或放宽一个条件。", { m: p.matching, n })
      : tr("检查没有通过，这份方案没有显示。请换个条件再试。");
    return `<div class="soon"><h2>${tr("这次排不出来")}</h2><p>${why}</p></div>`;
  }
  const r = p.request;
  return `<div class="wk-plan"><div class="co-row"><span>${tr("{n} 顿", { n: r.dinners })} · ${tr("{n} 人", { n: r.people })}${state.feed.isSample ? ` · ${tr("示例价格")}` : ""}</span><b class="num">${money(p.total)}</b></div>
    ${p.entries.map((e) => { const d = recipeById(e.recipeId); const twice = e.servings > r.people; return `<button class="wk-dish" data-open="${d.id}"><span>${d.emoji} ${esc(nameOf(d))}${twice ? ` · ${tr("做两顿")}` : ""}</span><small>${tr("{n} 分钟", { n: d.minutes })} · ${tr("{g}g 蛋白质", { g: d.proteinPerServing })}</small></button>`; }).join("")}
    <p class="note">${tr("总价按整包买齐算，不含家里常备的调料。")}${p.notes.includes("check_labels") ? tr("只排除了已知食材，过敏请看包装说明。") : ""}${p.notes.includes("halal_cert") ? tr("肉类请认准清真认证。") : ""}</p>
    <div class="actions"><button class="btn primary" data-wk="use">${state.shortlist.length ? tr("替换现在的清单") : tr("加入清单")}</button>${state.shortlist.length ? `<button class="btn" data-wk="merge">${tr("加到现有清单")}</button>` : ""}</div></div>`;
}

async function readSentence() {
  week.text = $("#wk-text").value.trim();
  if (!week.text) return;
  week.busy = true; week.plan = null; renderWeek();
  try {
    const res = await fetch("api/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: week.text }) });
    const { request, source } = await res.json();
    const r = planner.normalizeRequest(request);
    week.form = { ...r, people: r.people ?? state.filters.servings, dinners: Math.min(r.dinners ?? planner.DEFAULT_DINNERS, planner.MAX_DINNERS) };
    const named = planner.mentionedNotExcluded(week.text, r);
    const names = (list) => list.map(foodName).join(SEP);
    const cannot = r.unsupported.map((x) => (x.startsWith("exclude:") ? tr("排除{x}", { x: x.slice(8) }) : x));
    week.note = [
      source === "model" ? tr("已填好，请核对一遍。") : tr("没连上理解服务，只填了一部分。请自己核对每一项，特别是不吃什么。"),
      r.avoid.length ? tr("我理解你不吃：{names}。", { names: names(r.avoid) }) : tr("我没看到忌口。"),
      named.length ? tr("你提到的{names}没有排除，方案里可能会有；不能吃就在下面点上。", { names: names(named) }) : "",
      r.people == null ? tr("你没说人数，先用了默认值。") : "", r.dinners == null ? tr("你没说几顿，先用了默认值。") : "",
      r.dinners > planner.MAX_DINNERS ? tr("一次最多排 {n} 顿。", { n: planner.MAX_DINNERS }) : "",
      cannot.length ? tr("这些目前做不到：{names}。", { names: cannot.join(SEP) }) : "",
    ].join("");
  } catch { week.note = tr("没连上理解服务，请直接填下面的条件。"); }
  week.busy = false; renderWeek();
}

$("#view-week").addEventListener("change", (e) => {
  if (e.target.id !== "wk-budget") return;
  const v = Number(e.target.value);
  week.form.budget = v > 0 && v <= 2000 ? v : null; week.plan = null; renderWeek();
});
$("#view-week").addEventListener("click", (e) => {
  const b = e.target.closest("[data-wk]"); if (!b) return;
  const { wk, k, v } = b.dataset, f = week.form;
  if ($("#wk-text")) week.text = $("#wk-text").value;
  if (wk === "read") { readSentence(); return; }
  if (wk === "plan") {
    week.plan = planner.planDinners(f, state.feed, { score: (r) => personalScore(r, state.prefs) + (state.prefs[r.id]?.like === false ? -1000 : 0) });
    renderWeek(); $("#wk-result").scrollIntoView({ block: "nearest" }); return;
  }
  if (wk === "use" || wk === "merge") {
    state.shortlist = wk === "use" ? week.plan.entries.map((x) => ({ ...x })) : mergeShortlist(state.shortlist, week.plan.entries, state.feed).shortlist;
    if (wk === "use") state.checked = {};
    persist(); state.tab = "shortlist"; render(); window.scrollTo(0, 0); toast(tr("已加入清单")); return;
  }
  week.plan = null;
  if (wk === "step") f[k] = Math.min(k === "people" ? 8 : planner.MAX_DINNERS, Math.max(1, f[k] + Number(b.dataset.d)));
  if (wk === "avoid") f.avoid = f.avoid.includes(v) ? f.avoid.filter((x) => x !== v) : [...f.avoid, v];
  if (wk === "diet") f.diet = f.diet === v ? null : v;
  if (wk === "scope") f.budgetScope = v;
  if (wk === "min") f.maxMinutes = f.maxMinutes === Number(v) ? null : Number(v);
  if (wk === "protein") f.highProtein = !f.highProtein;
  if (wk === "cuisine") f.cuisine = null;
  if (wk === "minp") f.minProtein = null;
  renderWeek();
});

function menuBar() {
  const entries = state.shortlist.filter((e) => recipeById(e.recipeId));
  if (!entries.length) return "";
  const l = shoppingList(entries, state.feed);
  const servings = entries.reduce((s, e) => s + e.servings, 0);
  return `<button class="menubar" data-tab="shortlist">
    <span><b>${tr("{n} 道菜 · {s} 份 · 约 {m} 分钟", { n: entries.length, s: servings, m: cookingTime(entries, state.feed).total })}</b><br><small>${tr("这顿用掉 {money}", { money: money(usedCost(entries, state.feed)) })} · ${tr("整包买齐")}${l.saving > 0.01 ? tr("，比平时省 {money}", { money: money(l.saving) }) : ""}</small></span>
    <span class="mtotal"><span class="num">${money(l.total)}</span><small>${tr("整包买齐")}</small></span></button>`;
}

const STATUS_ZH = { ok: tr("达标"), near: tr("接近"), low: tr("偏少") };
const WEEKDAY = [tr("周日"), tr("周一"), tr("周二"), tr("周三"), tr("周四"), tr("周五"), tr("周六")];
const fmt1 = (x) => (Math.round(x * 10) / 10).toString();

function bar(label, value, target, unit, p) {
  const st = progressStatus(p);
  return `<div class="bar ${st}"><div class="bar-top"><b>${label[0].toUpperCase()}${label.slice(1)}</b><span><b class="num">${fmt1(value)}</b> / ${fmt1(target)} ${unit} · ${STATUS_ZH[st]}</span></div>
    <div class="bar-track"><i style="width:${Math.min(100, p * 100)}%"></i></div></div>`;
}

function renderLog() {
  const s = thisWeek();
  const pf = state.profile || {};
  const who = `${pf.sex === "m" ? tr("按男性计算") : tr("按女性计算")}${pf.weightKg ? ` · ${pf.weightKg} kg` : ""} · <a href="#" data-profile>${tr("修改")}</a>`;
  if (!member()) {
    return `<div class="locked"><div class="locked-blur" aria-hidden="true">${bar(tr("蛋白质"), 24, 15.3, "g", 1)}${bar(tr("蔬菜"), 1.1, 1.7, tr("份"), 0.65)}</div>
      <div class="locked-card">${ICON.lock}<b>${s.meals ? tr("你这周已经记了 {n} 顿", { n: s.meals }) : tr("看看你这周吃得够不够均衡")}</b>
      <span>${tr("开通会员，看每顿的蛋白质和蔬菜够不够、缺什么、比上周进步多少。")}</span>
      <button class="btn primary" data-paywall>${entitlement().trialUsed ? tr("开通会员") : tr("免费试用 {n} 天", { n: TRIAL_DAYS })}</button></div></div>`;
  }
  const end = new Date(`${s.start}T12:00:00`); end.setDate(end.getDate() + 6);
  const range = `${s.start.slice(5).replace("-", "/")}–${localDate(end).slice(5).replace("-", "/")}`;
  if (!s.meals) {
    return `<p class="mine-note">${tr("本周")} ${range} · ${who}</p>
      <div class="empty"><b>${tr("本周还没有记录")}</b>${tr("做完一道菜点「做好了」，或在菜的详情里点「我吃过这道」，就会记在这里。")}</div>${logFoot()}`;
  }
  const cmp = compareWeeks(state.log, pf);
  const vars = (k, u, d) => ({ x: tr(NUTRIENT_ZH[k]), v: `${fmt1(Math.abs(d))}${u}` });
  const cmpLine = cmp ? [["veg", tr("份"), cmp.veg], ["protein", " g", cmp.protein]].filter(([, , d]) => Math.abs(d) >= 0.1)
    .map(([k, u, d]) => (d > 0 ? tr("{x}比上周每顿多 {v}", vars(k, u, d)) : tr("{x}比上周每顿少 {v}", vars(k, u, d)))).join(tr("，")) : "";
  const sug = gapSuggestions(filterRecipes(state.feed.recipes, state.filters, state.prefs), s);
  const days = {};
  for (const e of s.entries) (days[e.date] ||= []).push(e);
  return `<p class="mine-note">${tr("本周")} ${range} · ${who}</p>
    <div class="log-sum"><b>${tr("本周在家做了 {n} 顿", { n: `<span class="num">${s.meals}</span>`, count: s.meals })}</b>
      <span>${tr("平均每顿蛋白质 {p} g · 蔬菜 {v} 份", { p: fmt1(s.avg.protein), v: fmt1(s.avg.veg) })} · ${Math.round(s.avg.kcal)} kcal</span>
      ${cmpLine ? `<span class="cmp">${cmpLine}</span>` : ""}</div>
    <div class="bars">${bar(tr("蛋白质"), s.avg.protein, s.targets.protein, "g", s.progress.protein)}
      ${bar(tr("蔬菜"), s.avg.veg, s.targets.veg, tr("份"), s.progress.veg)}
      <div class="bar-kcal"><b>${tr("能量")}</b><span><b class="num">${Math.round(s.avg.kcal)}</b> ${tr("kcal / 顿")}</span></div></div>
    <div class="suggest">${s.lacking
      ? `<b>${tr("下一顿多吃点{x}", { x: tr(NUTRIENT_ZH[s.lacking]) })}</b><span>${tr("今天{x}最多的菜：", { x: tr(NUTRIENT_ZH[s.lacking]) })}</span><div class="list grid">${sug.map(card).join("")}</div>`
      : `<b>${tr("本周很均衡 👍")}</b><span>${tr("蛋白质和蔬菜都达到了每顿参考量。")}</span>`}</div>
    <h3 class="log-h">${tr("吃过的菜")}</h3>
    ${Object.entries(days).reverse().map(([d, es]) => `<div class="log-day"><small>${d.slice(5).replace("-", "/")} ${WEEKDAY[new Date(`${d}T12:00:00`).getDay()]}</small>
      ${es.map((e) => `<div class="entry"><span>${e.emoji} ${esc(nameOf(recipeById(e.recipeId) || e))}<small class="pname">${tr("蛋白质 {p} g · 蔬菜 {v} 份", { p: fmt1(e.protein * e.servings), v: fmt1(e.veg * e.servings) })}</small></span>
        <select data-logserv="${esc(e.id)}" aria-label="${tr("我吃的份数")}">${[0.5, 1, 1.5, 2].map((v) => `<option value="${v}" ${e.servings === v ? "selected" : ""}>${tr("{n} 份", { n: v })}</option>`).join("")}</select>
        <button class="btn sm" data-logdel="${esc(e.id)}" aria-label="${tr("删除")} ${esc(nameOf(recipeById(e.recipeId) || e))}">${tr("删除")}</button></div>`).join("")}</div>`).join("")}
    ${logFoot()}`;
}

function logFoot() {
  return `<p class="note log-foot">${tr("只统计在这里记录的饭，不含早餐、外卖和零食。每顿参考量 = 每日参考 ÷ 3（我们的简化）。蛋白质每日参考：女 0.75、男 0.84 g/kg 体重（没填体重用 46 / 64 g）；蔬菜每日：女 5 份、男 6 份，1 份约 75 g。来源：NHMRC《Nutrient Reference Values》和《Australian Dietary Guidelines》（eatforhealth.gov.au），适用于 19–70 岁成人。营养值为估算。")}</p>`;
}

function addToLog(id, servings = 1) {
  const e = logEntry(recipeById(id), servings, new Date());
  state.log = pruneLog([...state.log, e]); persist();
  return e;
}

function openProfile(first = false) {
  const pf = state.profile || {};
  showSheet(`<div class="panel onboard">
    ${first ? "" : `<button class="close" data-close aria-label="${tr("关闭")}">✕</button>`}
    <h2>${first ? tr("欢迎来到{brand}", { brand: BRAND }) : tr("修改我的资料")}</h2>
    ${first ? langSwitch() : ""}
    <p class="sub">${tr("用来算你每顿需要多少蛋白质和蔬菜。只存在这台手机上，不上传。")}</p>
    <h4>${tr("性别")}</h4>
    <div class="actions"><button class="btn ${pf.sex === "f" ? "primary" : ""}" data-sex="f">${tr("女")}</button><button class="btn ${pf.sex === "m" ? "primary" : ""}" data-sex="m">${tr("男")}</button></div>
    <h4>${tr("体重（kg，可不填）")}</h4>
    <input id="weight" type="number" inputmode="decimal" min="25" max="250" placeholder="${tr("例如 60")}" value="${pf.weightKg ?? ""}">
    <div class="actions" style="margin-top:18px"><button class="btn primary" data-saveprofile ${pf.sex ? "" : "disabled"}>${first ? tr("开始") : tr("保存")}</button></div>
  </div>`);
  openProfile.sex = pf.sex;
}

function renderFavs() {
  const favs = state.feed.recipes.filter((r) => state.prefs[r.id]?.fav);
  // 我的 = 会员状态 → 我的收藏 → 烹饪记录 (Daniel 2026-12-11).
  $("#view-favs").innerHTML = `<div class="page-head"><h1>${tr("我的")}</h1></div>${langSwitch()}${memberCard()}
    <h2 class="mine-h">${tr("我的收藏")} <small>${tr("收藏的菜在今日推荐里排得更靠前")}</small></h2>
    ${favs.length ? `<div class="list row">${favs.map(card).join("")}</div>`
      : `<p class="mine-empty">${tr("还没有收藏。做完一道菜后点「收藏」，它会出现在这里。")}</p>`}
    <h2 class="mine-h" id="cook-log">${tr("烹饪记录")}</h2>${renderLog()}`;
}

// ------------------------------------------------------------ shortlist
function renderShortlist() {
  const el = $("#view-shortlist");
  const entries = state.shortlist.filter((e) => recipeById(e.recipeId));
  if (!entries.length) {
    el.innerHTML = `<div class="page-head"><h1>${tr("清单")}</h1></div><div class="empty"><b>${tr("清单是空的")}</b>${tr("在「今日」点红色加号，选的菜会自动合并成一张采购清单。")}</div>`;
    return;
  }
  const list = shoppingList(entries, state.feed);
  const left = list.items.filter((i) => !state.checked[i.productId]).length;
  el.innerHTML = `<div class="page-head"><h1>${tr("清单")}</h1><p>${esc(storeName())}</p></div><div class="list" style="gap:14px">
    <div class="shop-sum">
      <div class="label">${tr("整包买齐的总价（这顿实际用掉 {money}，剩下的食材留着下次用）", { money: money(usedCost(entries, state.feed)) })}</div>
      <div><span class="total num">${money(list.total)}</span> ${list.saving > 0.01 ? `<span class="saved">${tr("比平时省 {money}", { money: money(list.saving) })}</span>` : ""}</div>
      <div class="label">${tr("还剩 {n} 样没拿", { n: left })}</div>
      ${isMemberNow() ? "" : `<button class="quota" data-paywall>${tr("已用 {used} / {limit} 顿（免费版）", { used: meals(entries), limit: FREE_MEAL_LIMIT })}<span>${tr("会员不限 ›")}</span></button>`}
      ${timeLine(entries)}
      <div class="actions" style="margin-top:8px"><button class="btn primary" data-share>${tr("分享给 TA")}</button><button class="btn" data-clear>${tr("清空")}</button></div>
    </div>
    <div class="section-title">${tr("菜单")}</div>
    ${entries.map((e) => { const r = recipeById(e.recipeId); return `<div class="entry">
      <span>${r.emoji} ${esc(nameOf(r))}</span>
      <span class="mini"><button data-es="${r.id}" data-d="-1">−</button><span style="min-width:44px;text-align:center">${tr("{n} 人", { n: e.servings })}</span><button data-es="${r.id}" data-d="1">＋</button>
      <button class="btn primary sm" data-cook="${r.id}">${tr("开始做")}</button></span></div>`; }).join("")}
    <div class="section-title">${tr("采购清单")} <span class="sub" style="font-weight:400">${tr("真打折的排前面")}</span></div>
    ${list.items.map((i) => { const p = i.product; const done = !!state.checked[i.productId]; return `
      <label class="shop-item ${done ? "done" : ""}">
        <input type="checkbox" data-check="${i.productId}" ${done ? "checked" : ""}/>
        <div><div class="iname">${esc(nameOf(p))} ×${i.packs} <span class="m">${tr("（需 {g}g）", { g: i.grams })}</span></div>
          <div class="m">${esc(p.brand || "")} ${esc(p.name)} ${esc(p.size || "")}</div>
          <div class="m">${dealText(p)} · ${tr("用于 {names}", { names: i.usedByIds.map((id) => esc(nameOf(recipeById(id)))).join(SEP) })}</div>
          ${p.url ? `<a class="m" href="${esc(p.url)}" target="_blank" rel="noopener">${tr("在 Coles 查看")}</a>` : ""}</div>
        <div style="text-align:right"><b>${money(i.cost)}</b>${i.saving > 0.01 ? `<div class="m" style="color:var(--brand)">${tr("省 {money}", { money: money(i.saving) })}</div>` : ""}</div>
      </label>`; }).join("")}
    <p class="note">${tr("价格来自每周三更新的 Coles 线上价格，店内实际价格可能略有不同。整包价 = 需要的量向上取整到整包。")}</p>
  </div>`;
}

function timeLine(entries) {
  const t = cookingTime(entries, state.feed);
  return `<div class="time"><b>${tr("预计做饭 {n} 分钟", { n: t.total })}</b>${t.saved > 0
    ? `<span>${tr("一起做比一道一道做（{a} 分钟）省 {b} 分钟：炖、煮、烤的时候可以准备下一道", { a: t.separately, b: t.saved })}</span>` : ""}</div>`;
}

function dealText(p) {
  const d = p.deal;
  if (d.status === "real") return `<span class="deal-real">${tr("真打折：比平时单价低 {pct}%", { pct: d.pctBelowUsual })}</span>`;
  if (d.status === "nominal") return `<span class="deal-nominal">${tr("标着特价，但单价和平时一样")}</span>`;
  if (d.status === "unverified") return `<span class="deal-unverified">${tr("特价（历史价格不足，未核实）")}</span>`;
  return `<span class="deal-unverified">${tr("原价")}</span>`;
}

// ------------------------------------------------------------ detail sheet
function openDetail(id) {
  const r = recipeById(id);
  const n = state.filters.servings;
  const c = recipeCost(r, n, state.feed);
  const added = inShortlist(id);
  showSheet(`<div class="panel">
    <button class="close" data-close aria-label="${tr("关闭")}">✕</button>
    ${r.image ? `<img src="${esc(r.image)}" alt="${esc(nameOf(r))}"${imgReady(r.image, "detail-img")}><p class="img-note">${tr("图片为示意")}${r.imageCredit ? ` · <a href="${esc(r.imageCredit)}" target="_blank" rel="noopener">${tr("图片来自 Unsplash")}</a>` : ""}</p>` : ""}
    <h2>${r.image ? "" : r.emoji + " "}${esc(nameOf(r))}</h2>
    <div class="stats"><span>${tr("蛋白质 {g}/份", { g: `<b>${r.proteinPerServing}g</b>` })}</span><span>${tr("{kcal} kcal/份", { kcal: `<b>${r.kcalPerServing}</b>` })}</span><span>${tr("蔬菜 {v} 份", { v: `<b>${r.vegServesPerServing}</b>`, count: r.vegServesPerServing })}</span><span>⏱ ${tr("{n} 分钟", { n: r.minutes })}</span><span>${tr("{n} 人份", { n })} <b>${money(c.used)}</b></span><span>${tr("整包买齐")} <b>${money(c.basket)}</b></span>${r.halal ? `<span>${tr("清真")}</span>` : ""}</div>
    <h4>${tr("食材（{n} 人份）", { n })}</h4>
    ${r.ingredients.map((l) => { const p = state.feed.products[l.productId]; return `<div class="ing">
      <div>${esc(nameOf(p))} ${l.main ? `<span class='tag'>${tr("主料")}</span>` : ""} · ${l.g * n}g<div class="pname">${esc(p.name)} ${esc(p.size || "")}</div>${dealText(p)}</div>
      <div class="right">${money(p.price)}${p.wasPrice ? ` <s class="pname">${money(p.wasPrice)}</s>` : ""}<div class="pname">${money(p.unitPriceKg)}/kg</div>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">Coles ↗</a>` : ""}</div></div>`; }).join("")}
    <div class="note">${tr("家里常备（不计价）：")}${pantryOf(r).map(esc).join(SEP)}</div>
    ${r.hasMeat && r.halal ? `<div class="note">${tr("本菜不含猪肉和酒。肉类请选择带清真认证标志的产品。")}</div>` : ""}
    <h4>${tr("做法")}</h4><ol class="steps">${stepsOf(r).map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    <div class="actions" style="margin-top:18px">
      <button class="btn ${added ? "added" : "primary"}" data-add="${r.id}">${added ? `✓ ${tr("已在清单")}` : `＋ ${tr("加入清单")}`}</button>
      <button class="btn" data-cook="${r.id}">${tr("开始烹饪")}</button>
    </div>
    <button class="btn ate" data-ate="${r.id}">${tr("我吃过这道（记 1 份）")}</button>
    <p class="note">${tr("营养数据为估算值，参考澳洲食物成分数据库（AFCD, FSANZ）。")}</p>
  </div>`);
}

// Photos fade in when they load; ones already loaded once start visible so re-renders do not flash.
const seenImages = new Set();
document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") seenImages.add(e.target.getAttribute("src")); }, true);
const imgReady = (src, cls) => imgAttrs(src, seenImages, cls);

// One overlay (#sheet) holds either a bottom panel ("panel") or the full-screen cooking page ("page").
let sheetKind = null, closing = null;
function setSheet(html, kind = "panel") {
  const s = $("#sheet");
  const tpl = document.createElement("template"); tpl.innerHTML = html.trim();
  const box = tpl.content.firstElementChild;
  if (kind === "panel") {
    box.insertAdjacentHTML("afterbegin", '<div class="grabber" aria-hidden="true"></div>');
    motion.swipeToClose(box, () => closeSheet().then(render));
  }
  const open = !s.hidden && sheetKind && !closing;
  if (open && sheetKind === kind) { // same kind: swap content in place, no replayed entrance, keep scroll
    const top = s.lastElementChild?.scrollTop || 0;
    s.lastElementChild.replaceWith(box); box.scrollTop = top;
    return box;
  }
  if (open) { // panel <-> page: the old one leaves while the new one enters
    const old = s.lastElementChild; old.inert = true;
    s.append(box); motion.leave(old, sheetKind).then(() => old.remove());
  } else {
    // The dimmed background is its own layer so it can fade without making the panel see-through.
    const scrim = document.createElement("div"); scrim.className = "scrim";
    s.replaceChildren(scrim, box); s.hidden = false;
    motion.backdropIn(scrim);
  }
  s.className = kind === "page" ? "sheet cook-wrap" : "sheet";
  sheetKind = kind;
  motion.enter(box, kind);
  return box;
}
const showSheet = (html) => setSheet(html, "panel");
function closeSheet() {
  const s = $("#sheet");
  if (s.hidden) return Promise.resolve();
  if (closing) return closing;
  const box = s.lastElementChild; if (box) box.inert = true;
  closing = Promise.all([motion.leave(box, sheetKind), motion.backdropOut(s.querySelector(".scrim"))]).then(() => {
    s.hidden = true; s.replaceChildren(); s.className = "sheet";
    sheetKind = null; closing = null;
  });
  return closing;
}

// ------------------------------------------------------------ cooking + rating
function startCooking(id, i = 0) {
  const r = recipeById(id);
  const steps = stepsOf(r);
  const total = steps.length;
  const prev = sheetKind === "page" && startCooking.at?.id === id ? startCooking.at : null;
  startCooking.at = { id, i };
  const box = setSheet(`<div class="cook">
    <header><b>${r.emoji} ${esc(nameOf(r))}</b><button class="close" data-close aria-label="${tr("退出")}">✕</button></header>
    <div class="progress"><i></i></div>
    <div class="step"><small>${tr("第 {i} / {n} 步", { i: i + 1, n: total })}</small><p>${esc(steps[i])}</p>
      ${i === 0 ? `<div class="note">${tr("准备：")}${r.ingredients.map((l) => `${esc(nameOf(state.feed.products[l.productId]))} ${l.g * servingsFor(id)}g`).join(SEP)}${tr("；")}${pantryOf(r).map(esc).join(SEP)}</div>` : ""}</div>
    <footer>
      <button class="btn" data-step="${id}" data-i="${i - 1}" ${i === 0 ? "disabled" : ""}>${tr("上一步")}</button>
      ${i < total - 1 ? `<button class="btn primary" data-step="${id}" data-i="${i + 1}">${tr("下一步")}</button>`
        : `<button class="btn primary" data-done="${id}">${tr("做好了！")}</button>`}
    </footer></div>`, "page");
  motion.progress(box.querySelector(".progress i"), prev ? (prev.i + 1) / total : (i + 1) / total, (i + 1) / total);
  if (prev && prev.i !== i) motion.stepIn(box.querySelector(".step"), i > prev.i ? 1 : -1);
}

function servingsFor(id) {
  return state.shortlist.find((e) => e.recipeId === id)?.servings ?? state.filters.servings;
}

function openRating(id) {
  const r = recipeById(id);
  const p = (state.prefs[id] ||= {});
  p.cooked = (p.cooked || 0) + (openRating.counted === id ? 0 : 1);
  openRating.counted = id;
  persist();
  setSheet(`<div class="panel" style="text-align:center">
    <h2>${r.emoji} ${tr("味道怎么样？")}</h2><div class="sub">${esc(nameOf(r))}</div>
    <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button class="${p.stars >= n ? "on" : ""}" data-star="${id}" data-n="${n}">★</button>`).join("")}</div>
    <div class="likes">
      <button class="btn ${p.like === true ? "on" : ""}" data-like="${id}" data-v="1">👍 ${tr("喜欢，多推荐")}</button>
      <button class="btn bad ${p.like === false ? "on" : ""}" data-like="${id}" data-v="0">👎 ${tr("不喜欢，别再推")}</button>
    </div>
    <div class="actions" style="margin-top:10px">
      <button class="btn ${p.fav ? "added" : ""}" data-fav="${id}">${p.fav ? `❤️ ${tr("已收藏")}` : `🤍 ${tr("收藏")}`}</button>
      <button class="btn primary" data-close>${tr("完成")}</button>
    </div>
    ${openRating.logged ? `<p class="logged">${tr("已记入烹饪记录")} · <a href="#" data-undolog>${tr("撤销")}</a></p>` : ""}</div>`);
}

// ------------------------------------------------------------ actions
function toggleShortlist(id) {
  if (inShortlist(id)) {
    state.shortlist = state.shortlist.filter((e) => e.recipeId !== id);
    toast(tr("已移出清单"));
  } else {
    const next = [...state.shortlist, { recipeId: id, servings: state.filters.servings }];
    if (!guardList(next)) return;
    state.shortlist = next;
    toast(tr("已加入清单（{n} 人份）", { n: state.filters.servings }));
  }
  persist(); render();
  const btn = document.querySelector(`.add[data-add="${CSS.escape(id)}"]`);
  if (btn && inShortlist(id)) motion.pop(btn);
}

function shareLink() {
  // The single-file demo runs inside a viewer frame, so it links to its public page instead.
  const base = window.__SHARE_BASE__ || `${location.origin}${location.pathname}`;
  return `${base}#${encodeShare(state.shortlist)}`;
}

async function share(btn) {
  if (btn.disabled) return;
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = tr("分享中…");
  try { await shareNow(); } finally { btn.disabled = false; btn.textContent = label; }
}

async function shareNow() {
  const url = shareLink();
  const n = state.shortlist.length;
  const text = tr("我在{brand}里选了 {n} 道菜，用{brand}打开就能看到菜单和采购清单：", { brand: BRAND, n });
  try {
    if (navigator.share) { await navigator.share({ title: tr("{brand} · 共享菜单", { brand: BRAND }), text, url }); return; }
  } catch (e) { if (e?.name === "AbortError") return; }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast(tr("链接已复制，TA 用{brand}打开即可", { brand: BRAND }));
  } catch { showShareLink(url); }
}

function showShareLink(url) {
  showSheet(`<div class="panel"><button class="close" data-close aria-label="${tr("关闭")}">✕</button>
    <h2>${tr("分享菜单")}</h2><p class="sub">${tr("把这个链接发给 TA，TA 用{brand}打开后可以把菜单加入自己的清单。", { brand: BRAND })}</p>
    <textarea readonly style="width:100%;height:90px;font-size:13px;margin-top:10px">${esc(url)}</textarea></div>`);
}

function checkIncomingShare() {
  const incoming = decodeShare(location.hash);
  if (!incoming) return;
  history.replaceState(null, "", location.pathname + location.search);
  const known = incoming.filter((e) => recipeById(e.recipeId));
  showSheet(`<div class="panel">
    <h2>📩 ${tr("TA 分享了一份菜单")}</h2>
    <p class="sub">${tr("{n} 道菜", { n: known.length })}${incoming.length > known.length ? tr("（{n} 道今天已下架）", { n: incoming.length - known.length }) : ""}</p>
    ${known.map((e) => { const r = recipeById(e.recipeId); return `<div class="entry" style="margin-top:8px;border:1px solid var(--line)"><span>${r.emoji} ${esc(nameOf(r))}</span><span>${tr("{n} 人份", { n: e.servings })}</span></div>`; }).join("")}
    <div class="actions" style="margin-top:16px">
      <button class="btn primary" data-import>${tr("加入我的清单")}</button><button class="btn" data-close>${tr("先不用")}</button>
    </div></div>`);
  checkIncomingShare.pending = incoming;
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-lang],[data-ate],[data-logdel],[data-undolog],[data-profile],[data-sex],[data-saveprofile],[data-open],[data-add],[data-cook],[data-step],[data-done],[data-star],[data-like],[data-fav],[data-close],[data-share],[data-clear],[data-es],[data-unhide],[data-tab],[data-import],[data-paywall],[data-trial],[data-buy],[data-pay],[data-cancel-member]");
  if (!t) { if (e.target.id === "sheet" || e.target.classList.contains("scrim")) closeSheet(); return; }
  const d = t.dataset;
  if (d.lang) setLang(d.lang);
  else if (d.tab) {
    const changed = d.tab !== state.tab;
    state.tab = d.tab; closeSheet(); render();
    if (d.tab === "favs" && t.classList.contains("gap-line")) $("#cook-log").scrollIntoView(); else window.scrollTo(0, 0);
    if (changed) for (const el of [$("#hero"), $("#cuisine-bar"), $("main")]) if (!el.hidden) motion.fadeIn(el);
  }
  else if (d.paywall !== undefined) openPaywall();
  else if (d.trial !== undefined) { state.member = startTrial(state.member); unlocked(tr("已开通 {n} 天免费试用", { n: TRIAL_DAYS })); }
  else if (d.buy !== undefined) openCheckout();
  else if (d.pay !== undefined) { state.member = purchaseMonthly(state.member); unlocked(tr("已开通会员")); }
  else if (d.cancelMember !== undefined) { state.member = cancelMembership(state.member); persist(); render(); toast(tr("已回到免费版")); }
  else if (d.ate) { addToLog(d.ate); closeSheet(); toast(tr("已记入烹饪记录")); render(); }
  else if (d.logdel) { state.log = state.log.filter((x) => x.id !== d.logdel); persist(); render(); }
  else if (d.undolog !== undefined) {
    e.preventDefault();
    state.log = state.log.filter((x) => x.id !== openRating.logged); openRating.logged = null; persist();
    toast(tr("已撤销")); openRating(openRating.counted);
  } else if (d.profile !== undefined) { e.preventDefault(); openProfile(false); }
  else if (d.sex) {
    openProfile.sex = d.sex;
    document.querySelectorAll("[data-sex]").forEach((b) => b.classList.toggle("primary", b.dataset.sex === d.sex));
    $("[data-saveprofile]").disabled = false;
  } else if (d.saveprofile !== undefined) {
    const w = Number($("#weight").value);
    state.profile = { sex: openProfile.sex, weightKg: w >= 25 && w <= 250 ? Math.round(w * 10) / 10 : null };
    persist(); closeSheet(); render(); checkIncomingShare();
  }
  else if (d.open) openDetail(d.open);
  else if (d.add) {
    const fromDetail = !$("#sheet").hidden;
    toggleShortlist(d.add);
    if (fromDetail && !$("#sheet .paywall")) openDetail(d.add);
  }
  else if (d.cook) startCooking(d.cook, 0);
  else if (d.step) startCooking(d.step, Number(d.i));
  else if (d.done) {
    const r = completeCooking(state.shortlist, state.checked, d.done, state.feed);
    const wasListed = r.shortlist.length < state.shortlist.length;
    state.shortlist = r.shortlist; state.checked = r.checked; persist();
    openRating.counted = null; openRating.logged = addToLog(d.done).id; openRating(d.done);
    if (wasListed) toast(tr("这道菜已完成，已从清单移除"));
  } else if (d.import !== undefined) {
    const incoming = checkIncomingShare.pending || [];
    const r = mergeShortlist(state.shortlist, incoming, state.feed);
    if (!isMemberNow() && !withinFreeLimit(state.shortlist, r.shortlist, state.feed, state.filters.servings)) {
      const fit = fitFreeLimit(state.shortlist, incoming, state.feed, state.filters.servings);
      const before = state.shortlist.length;
      state.shortlist = fit.shortlist; persist();
      state.tab = "shortlist"; render();
      toast(tr("已加入 {n} 道，还有 {left} 道超过免费版 {limit} 顿", { n: fit.shortlist.length - before, left: fit.left.length, limit: FREE_MEAL_LIMIT }));
      openPaywall({ next: r.shortlist });
    } else {
      state.shortlist = r.shortlist; persist(); closeSheet();
      state.tab = "shortlist"; render();
      toast(r.added ? tr("已加入 {n} 道菜", { n: r.added }) : tr("这些菜已经在你的清单里"));
    }
  }
  else if (d.star) { state.prefs[d.star].stars = Number(d.n); persist(); openRating(d.star); }
  else if (d.like) {
    const p = state.prefs[d.like];
    const v = d.v === "1";
    p.like = p.like === v ? undefined : v;
    if (p.like === false) p.fav = false;
    persist(); openRating(d.like);
  } else if (d.fav) {
    const p = state.prefs[d.fav]; p.fav = !p.fav; if (p.fav && p.like === false) p.like = undefined;
    persist(); openRating(d.fav);
  } else if (d.close !== undefined) { closeSheet(); render(); }
  else if (d.share !== undefined) share(t);
  else if (d.clear !== undefined) { state.shortlist = []; state.checked = {}; persist(); render(); }
  else if (d.es) {
    const next = state.shortlist.map((x) => (x.recipeId === d.es ? { ...x, servings: x.servings + Number(d.d) } : x))
      .filter((x) => x.servings >= 1);
    if (!guardList(next)) return;
    state.shortlist = next; persist(); render();
  } else if (d.unhide !== undefined) {
    e.preventDefault();
    for (const p of Object.values(state.prefs)) if (p.like === false) p.like = undefined;
    persist(); render();
  }
});

document.addEventListener("change", (e) => {
  const ls = e.target.dataset?.logserv;
  if (ls) { const row = state.log.find((x) => x.id === ls); if (row) row.servings = Number(e.target.value); persist(); render(); return; }
  const id = e.target.dataset?.check; if (!id) return;
  if (e.target.checked) state.checked[id] = true; else delete state.checked[id];
  persist(); renderShortlist();
});

// ------------------------------------------------------------ render
function render() {
  renderFilters();
  for (const v of ["recipes", "week", "shortlist", "favs"]) $(`#view-${v}`).hidden = state.tab !== v;
  document.querySelectorAll(".tabs button").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === state.tab);
    if (b.dataset.tab === state.tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  $("#hero").hidden = $("#cuisine-bar").hidden = state.tab !== "recipes";
  $("#menubar").hidden = state.tab === "shortlist" || state.tab === "week";
  const badge = $("#shortlist-badge");
  badge.hidden = !state.shortlist.length; badge.textContent = state.shortlist.length;
  if (state.tab === "recipes") renderRecipes();
  if (state.tab === "week") renderWeek();
  if (state.tab === "shortlist") renderShortlist();
  if (state.tab === "favs") { renderFavs(); $("#menubar").innerHTML = menuBar(); }
  // The floating menu bar rises in only when it first appears, not on every re-render.
  const bar = $("#menubar").hidden ? null : $("#menubar .menubar");
  if (bar && !render.hadBar) motion.riseIn(bar, { speed: "slow" });
  render.hadBar = !!bar;
}

async function init() {
  translateStatic();
  state.feed = window.__FEED__ || (await (await fetch("data/today.json", { cache: "no-cache" })).json());
  const d = new Date(state.feed.generatedAt);
  $("#store-line").innerHTML = `${esc(storeName().replace(/（.*）|\s*\(.*\)/, ""))} <span class="nowrap">· ${d.toLocaleDateString(langLocale(), { month: LANG === "en" ? "short" : "long", day: "numeric" })}</span>${state.feed.isSample ? `<span class="sample">${tr("示例价格")}</span>` : ""}`;
  // Drop shortlist entries whose recipe is not in today's feed.
  state.shortlist = state.shortlist.filter((e) => recipeById(e.recipeId));
  persist(); render();
  motion.stagger(document.querySelectorAll("#view-recipes .card"));
  if (!state.profile) openProfile(true); else checkIncomingShare();
  // The sentence box only appears when the reader service answers; the public site has none.
  fetch("api/health").then((r) => (r.ok ? r.json() : null)).then((h) => { week.reader = h?.reader === true; if (state.tab === "week") renderWeek(); }).catch(() => {});
  window.addEventListener("hashchange", checkIncomingShare);
}

init().catch((err) => { $("#view-recipes").innerHTML = `<div class="empty">${tr("加载失败：")}${esc(err.message)}</div>`; });
