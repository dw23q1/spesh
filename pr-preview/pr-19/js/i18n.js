// Chinese / English UI text (docs/specs/english.md).
// Keys are the Chinese text itself (gettext style), so app.js stays readable and Chinese needs no
// dictionary. {name} is a variable; in English, {n|dish|dishes} picks singular when n (or `count`) is 1.
// Every key used in app.js must be in EN: tests/i18n.test.mjs fails otherwise.

export const LANGS = ["zh", "en"];
const KEY = "sa.v1.lang";

/** Pick the language: ?lang= in the URL, then the saved choice, then the phone's language. */
export function detectLang({ param, saved, nav } = {}) {
  if (LANGS.includes(param)) return param;
  if (LANGS.includes(saved)) return saved;
  return /^zh\b/i.test(nav || "") ? "zh" : "en";
}

/** Fill {vars} into a template; {k|one|other} chooses by vars.count ?? vars.k. */
export function format(tpl, vars = {}) {
  return tpl
    .replace(/\{(\w+)\|((?:[^|{}]|\{\w+\})*)\|((?:[^|{}]|\{\w+\})*)\}/g, (_, k, one, other) => (Number(vars.count ?? vars[k]) === 1 ? one : other))
    .replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** Translate `zh` into `lang`; falls back to the Chinese text when a word is missing. */
export function translate(lang, zh, vars) {
  return format(lang === "en" ? EN[zh] ?? zh : zh, vars);
}

const browser = typeof window !== "undefined" && typeof localStorage !== "undefined";
const read = (fn) => { try { return fn(); } catch { return undefined; } };

export const LANG = browser
  ? detectLang({
    param: new URLSearchParams(location.search).get("lang"),
    saved: read(() => JSON.parse(localStorage.getItem(KEY))),
    nav: navigator.language,
  })
  : "zh";
if (browser) {
  read(() => localStorage.setItem(KEY, JSON.stringify(LANG)));
  document.documentElement.lang = LANG === "en" ? "en-AU" : "zh-CN";
}

// Formal product names (Daniel to confirm). Change them here only.
export const BRANDS = { zh: "慧吃", en: "Spesh" };
export const BRAND = BRANDS[LANG];

export const tr = (zh, vars) => translate(LANG, zh, vars);
export const langLocale = () => (LANG === "en" ? "en-AU" : "zh-CN");

/** Save the choice, drop ?lang= so it does not override it, and reload. */
export function setLang(lang) {
  if (!LANGS.includes(lang) || lang === LANG) return;
  localStorage.setItem(KEY, JSON.stringify(lang));
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  location.replace(url.toString());
}

/** Static text in index.html: elements with data-i18n get their text (or aria-label) translated. */
export function translateStatic(root = document) {
  document.title = tr("{brand} · 今天吃什么", { brand: BRAND });
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = tr(el.textContent.trim());
  for (const el of root.querySelectorAll("[data-i18n-label]")) el.setAttribute("aria-label", tr(el.getAttribute("aria-label")));
}

export const EN = {
  // index.html
  "{brand} · 今天吃什么": "{brand} · What's for dinner",
  "加载中…": "Loading…",
  "今天吃什么": "What's for dinner",
  "筛选": "Filters",
  "菜系": "Cuisine",
  "主导航": "Main navigation",
  "今日": "Today",
  "本周": "This week",
  "清单": "List",
  "我的": "Me",

  // logic.js labels shown through tr()
  "特价优先": "Deals",
  "省得多的排前面": "Biggest savings first",
  "无特价": "Healthy",
  "不看特价，按健康程度排": "Ignore specials, healthiest first",

  // general
  "语言": "Language",
  "关闭": "Close",
  "退出": "Exit",
  "取消": "Cancel",
  "保存": "Save",
  "开始": "Start",
  "完成": "Done",
  "修改": "Edit",
  "删除": "Delete",
  "撤销": "Undo",
  "已撤销": "Undone",
  "恢复": "Show them",
  "先不用": "Not now",
  "示例价格": "Sample prices",
  "加载失败：": "Couldn't load: ",
  "。": ".",
  "，": ", ",
  "；": "; ",

  // filters
  "几人份": "Servings",
  "减少人数": "Fewer people",
  "增加人数": "More people",
  "{n} 人": "{n|1 person|{n} people}",
  "特价": "Specials",
  "蛋白质优先": "Protein",
  "清真": "Halal",
  "菜系和类型": "Cuisine and course",
  "全部": "All",

  // cards and home
  "{g}g 蛋白质": "{g}g protein",
  "{n} 分钟": "{n} min",
  "已在清单": "In your list",
  "加入 +{money}": "Add +{money}",
  "看 {name} 的做法": "See how to make {name}",
  "省 {money}": "Save {money}",
  "已收藏": "Saved",
  "喜欢": "Liked",
  "移出清单": "Remove from list",
  "加入清单": "Add to list",
  "/份": "/serve",
  "一次买齐一周的菜": "Shop for the whole week at once",
  "会员 · 清单不限顿数": "Member · unlimited meals in your list",
  "免费版清单最多 {n} 顿，会员不限": "Free lists hold up to {n} meals; members get unlimited",
  "本周{x}偏少，{x}多的菜排前面了 ›": "Low on {x} this week, so dishes rich in {x} come first ›",
  "已隐藏不喜欢的 {n} 道": "{n|1 disliked dish|{n} disliked dishes} hidden",
  "没有符合条件的菜": "No dishes match",
  "试试关掉「清真」，或换一个菜系。": "Try turning off Halal or picking another cuisine.",

  // menu bar
  "{n} 道菜 · {s} 份 · 约 {m} 分钟": "{n|1 dish|{n} dishes} · {s} serves · about {m} min",
  "这顿用掉 {money}": "Uses {money}",
  "整包买齐": "Full packs",
  "，比平时省 {money}": ", {money} off",

  // paywall and membership
  "清单已经有 {limit} 顿了。开通会员，{n} 顿一起买": "Your list already has {limit} meals. Become a member to buy all {n} at once",
  "，整包买齐比平时省 {money}": ", saving {money} on full packs",
  "一张清单买齐一周的菜，算好总价和省多少。": "One list for the whole week's food, with the total and your savings worked out.",
  "清单不限顿数": "Unlimited meals in your list",
  "免费版每份清单最多 {n} 顿": "Free lists hold up to {n} meals",
  "本周备菜": "Weekly meal plan",
  "自动排好 7 天的饭 · 即将上线": "7 days of meals planned for you · coming soon",
  "饮食日志和营养缺口": "Meal log and nutrition gaps",
  "看这周吃得够不够、缺什么": "See if you're eating enough this week, and what's missing",
  "开通会员 · A${price}/月": "Join · A${price}/month",
  "免费试用 {n} 天": "Try free for {n} days",
  "试用结束想继续用，再开通 A${price}/月": "Keep going after the trial for A${price}/month",
  "换掉清单里的一道": "Swap a dish in my list",
  "试用不用绑卡，到期自动回到免费版。演示版：不会真的扣款。": "No card needed for the trial; you go back to the free plan when it ends. Demo: you will not be charged.",
  "开通会员": "Become a member",
  "{brand}会员 · 按月": "{brand} membership · monthly",
  "下次扣款": "Next payment",
  "不会扣款（演示）": "No charge (demo)",
  "演示版：这里以后接 Stripe 付款。现在点下面的按钮就当付款成功，不会扣你的钱。": "Demo: real payment (Stripe) comes later. Tapping the button below counts as paid and does not charge you.",
  "模拟支付成功": "Simulate payment",
  "{msg}，已加入清单": "{msg}, added to your list",
  "会员": "Member",
  "免费试用中": "Free trial",
  "月费会员": "Monthly member",
  "到 {date}（还剩 {n} 天）": "Until {date} ({n|1 day|{n} days} left)",
  "已开通": "Active",
  "取消会员（演示）": "Cancel membership (demo)",
  "免费版": "Free",
  "清单最多 {n} 顿": "Lists up to {n} meals",
  "会员一次买齐一周的菜，A${price}/月": "Members shop for the whole week at once, A${price}/month",
  "，可免费试用 {n} 天": ", with a {n}-day free trial",
  "免费试用": "Try free",
  "已开通 {n} 天免费试用": "{n}-day free trial started",
  "已开通会员": "You're a member",
  "已回到免费版": "Back on the free plan",

  // this week
  "会员功能": "Members only",
  "免费版每份清单最多 {n} 顿，够买一两天。开通会员，一周的菜一张清单买齐，整周总价和省多少一起算好。": "Free lists hold up to {n} meals, enough for a day or two. Members get one list for the whole week, with the weekly total and savings worked out.",
  "一周备菜正在做": "Weekly meal plan is on the way",
  "下个版本上线：一键排好周三到下周二的晚饭，合并成一张采购清单，显示整周总价和省下的钱。你已经是会员，上线后直接能用。现在可以先在「今日」把一周的菜加进清单，不限顿数。": "Coming in the next version: plan Wednesday to Tuesday dinners in one tap, merged into one shopping list with the weekly total and savings. You're already a member, so you'll get it straight away. For now, add a week of dishes from Today; there's no meal limit.",

  // meal log
  "达标": "on target",
  "接近": "close",
  "偏少": "low",
  "周日": "Sun",
  "周一": "Mon",
  "周二": "Tue",
  "周三": "Wed",
  "周四": "Thu",
  "周五": "Fri",
  "周六": "Sat",
  "按男性计算": "Based on male targets",
  "按女性计算": "Based on female targets",
  "蛋白质": "protein",
  "蔬菜": "vegetables",
  "份": " serves",
  "你这周已经记了 {n} 顿": "You've logged {n|1 meal|{n} meals} this week",
  "看看你这周吃得够不够均衡": "See how balanced your week is",
  "开通会员，看每顿的蛋白质和蔬菜够不够、缺什么、比上周进步多少。": "Become a member to see if each meal has enough protein and vegetables, what's missing, and how you compare with last week.",
  "本周还没有记录": "Nothing logged this week",
  "做完一道菜点「做好了」，或在菜的详情里点「我吃过这道」，就会记在这里。": "Tap \"Done!\" after cooking, or \"I ate this\" on a dish, and it will show up here.",
  "{x}比上周每顿多 {v}": "{x}: {v} more per meal than last week",
  "{x}比上周每顿少 {v}": "{x}: {v} less per meal than last week",
  "本周在家做了 {n} 顿": "Cooked {n} {n|meal|meals} at home this week",
  "平均每顿蛋白质 {p} g · 蔬菜 {v} 份": "Per meal: {p} g protein · {v} serves of veg",
  "能量": "Energy",
  "kcal / 顿": "kcal / meal",
  "下一顿多吃点{x}": "Have more {x} next meal",
  "今天{x}最多的菜：": "Today's dishes with the most {x}:",
  "本周很均衡 👍": "Nicely balanced this week 👍",
  "蛋白质和蔬菜都达到了每顿参考量。": "Protein and vegetables both meet the per-meal reference.",
  "吃过的菜": "What you ate",
  "蛋白质 {p} g · 蔬菜 {v} 份": "Protein {p} g · veg {v} serves",
  "我吃的份数": "Serves I ate",
  "{n} 份": "{n|1 serve|{n} serves}",
  "只统计在这里记录的饭，不含早餐、外卖和零食。每顿参考量 = 每日参考 ÷ 3（我们的简化）。蛋白质每日参考：女 0.75、男 0.84 g/kg 体重（没填体重用 46 / 64 g）；蔬菜每日：女 5 份、男 6 份，1 份约 75 g。来源：NHMRC《Nutrient Reference Values》和《Australian Dietary Guidelines》（eatforhealth.gov.au），适用于 19–70 岁成人。营养值为估算。": "Only counts meals logged here, not breakfast, takeaway or snacks. Per-meal reference = daily reference ÷ 3 (our simplification). Daily protein: women 0.75, men 0.84 g per kg body weight (46 / 64 g if no weight is given); daily vegetables: women 5, men 6 serves, 1 serve ≈ 75 g. Sources: NHMRC Nutrient Reference Values and the Australian Dietary Guidelines (eatforhealth.gov.au), for adults aged 19–70. Nutrition values are estimates.",

  // profile
  "欢迎来到{brand}": "Welcome to {brand}",
  "修改我的资料": "Edit my details",
  "用来算你每顿需要多少蛋白质和蔬菜。只存在这台手机上，不上传。": "Used to work out how much protein and veg you need per meal. Stays on this phone and is never uploaded.",
  "性别": "Sex",
  "女": "Female",
  "男": "Male",
  "体重（kg，可不填）": "Weight (kg, optional)",
  "例如 60": "e.g. 60",

  // me
  "我的收藏": "Saved dishes",
  "收藏的菜在今日推荐里排得更靠前": "Saved dishes rank higher on Today",
  "还没有收藏。做完一道菜后点「收藏」，它会出现在这里。": "Nothing saved yet. Tap \"Save\" after cooking a dish and it will appear here.",
  "烹饪记录": "Cooking log",

  // shortlist
  "清单是空的": "Your list is empty",
  "在「今日」点红色加号，选的菜会自动合并成一张采购清单。": "Tap the + on Today and your dishes merge into one shopping list.",
  "整包买齐的总价（这顿实际用掉 {money}，剩下的食材留着下次用）": "Total for full packs (these meals use {money}; the rest keeps for next time)",
  "比平时省 {money}": "{money} below usual",
  "还剩 {n} 样没拿": "{n|1 item|{n} items} left to grab",
  "已用 {used} / {limit} 顿（免费版）": "{used}/{limit} free meals used",
  "会员不限 ›": "Unlimited for members ›",
  "分享给 TA": "Share",
  "清空": "Clear",
  "菜单": "Menu",
  "开始做": "Cook",
  "采购清单": "Shopping list",
  "真打折的排前面": "Real deals first",
  "（需 {g}g）": "(need {g}g)",
  "用于 {names}": "for {names}",
  "在 Coles 查看": "View at Coles",
  "价格来自每周三更新的 Coles 线上价格，店内实际价格可能略有不同。整包价 = 需要的量向上取整到整包。": "Prices are Coles online prices, updated every Wednesday; in-store prices may differ slightly. Full-pack price = the amount needed rounded up to whole packs.",
  "预计做饭 {n} 分钟": "About {n} min of cooking",
  "一起做比一道一道做（{a} 分钟）省 {b} 分钟：炖、煮、烤的时候可以准备下一道": "{b} min faster than one at a time ({a} min): prep the next dish while things simmer, boil or bake",
  "真打折：比平时单价低 {pct}%": "Real deal: {pct}% below the usual unit price",
  "标着特价，但单价和平时一样": "Marked as a special, but the unit price is the same as usual",
  "特价（历史价格不足，未核实）": "Special (not enough price history to verify)",
  "原价": "Full price",

  // detail
  "图片为示意": "Photo for illustration",
  "图片来自 Unsplash": "Photo from Unsplash",
  "蛋白质 {g}/份": "Protein {g}/serve",
  "{kcal} kcal/份": "{kcal} kcal/serve",
  "蔬菜 {v} 份": "Veg {v} {v|serve|serves}",
  "{n} 人份": "{n|1 serve|{n} serves}",
  "食材（{n} 人份）": "Ingredients ({n|1 serve|{n} serves})",
  "主料": "Main",
  "家里常备（不计价）：": "From your pantry (not priced): ",
  "本菜不含猪肉和酒。肉类请选择带清真认证标志的产品。": "No pork or alcohol. Choose meat with a halal certification mark.",
  "做法": "Method",
  "开始烹饪": "Start cooking",
  "我吃过这道（记 1 份）": "I ate this (log 1 serve)",
  "营养数据为估算值，参考澳洲食物成分数据库（AFCD, FSANZ）。": "Nutrition values are estimates based on the Australian Food Composition Database (AFCD, FSANZ).",

  // cooking and rating
  "第 {i} / {n} 步": "Step {i} of {n}",
  "准备：": "You'll need: ",
  "上一步": "Back",
  "下一步": "Next",
  "做好了！": "Done!",
  "味道怎么样？": "How was it?",
  "喜欢，多推荐": "Loved it, more like this",
  "不喜欢，别再推": "Not for me, stop suggesting",
  "收藏": "Save",
  "已记入烹饪记录": "Added to your cooking log",

  // toasts and sharing
  "已移出清单": "Removed from your list",
  "已加入清单（{n} 人份）": "Added to your list ({n|1 serve|{n} serves})",
  "分享中…": "Sharing…",
  "我在{brand}里选了 {n} 道菜，用{brand}打开就能看到菜单和采购清单：": "I picked {n|1 dish|{n} dishes} on {brand}. Open this in {brand} to see the menu and shopping list:",
  "{brand} · 共享菜单": "{brand} · Shared menu",
  "链接已复制，TA 用{brand}打开即可": "Link copied. They can open it in {brand}",
  "分享菜单": "Share menu",
  "把这个链接发给 TA，TA 用{brand}打开后可以把菜单加入自己的清单。": "Send them this link. When they open it in {brand}, they can add the menu to their own list.",
  "TA 分享了一份菜单": "Someone shared a menu with you",
  "{n} 道菜": "{n|1 dish|{n} dishes}",
  "（{n} 道今天已下架）": " ({n} no longer available today)",
  "加入我的清单": "Add to my list",
  "这道菜已完成，已从清单移除": "Dish done and removed from your list",
  "已加入 {n} 道，还有 {left} 道超过免费版 {limit} 顿": "Added {n}; {left} more go over the free {limit}-meal limit",
  "已加入 {n} 道菜": "Added {n|1 dish|{n} dishes}",
  "这些菜已经在你的清单里": "These dishes are already in your list",

  // weekly planner (docs/specs/plan-assistant.md)
  "按预算和忌口排好最多 7 顿晚饭": "Up to 7 dinners planned around your budget and diet",
  "一句话说说这周想怎么吃": "Tell us about your week in one sentence",
  "两个人 5 天晚餐，预算 80，不吃猪肉": "2 people, 5 dinners, $80, no pork",
  "正在理解…": "Reading…",
  "帮我填好下面的条件": "Fill in the form for me",
  "人数": "People",
  "晚餐": "Dinners",
  "预算（可不填）": "Budget (optional)",
  "一共": "In total",
  "每顿": "Per dinner",
  "每人每顿": "Per person, per dinner",
  "不吃什么": "Leave out",
  "饮食": "Diet",
  "每顿最多花多久": "Longest cooking time",
  "高蛋白优先": "High protein first",
  "其他条件（点一下去掉）": "Other conditions (tap to remove)",
  "每份蛋白质至少 {g}g": "At least {g}g protein per serve",
  "排好这 {n} 顿": "Plan {n|1 dinner|{n} dinners}",
  "这些条件下，{n} 顿最少要 {money}。": "{n|1 dinner|{n} dinners} like this cost at least {money}. ",
  "现在的预算最多排 {n} 顿。": "Your budget covers up to {n|1 dinner|{n} dinners}.",
  "现在的预算一顿也排不出。": "Your budget does not cover one dinner.",
  "菜谱库里符合条件的晚餐有 {m} 道，每道最多做两次，不够 {n} 顿。可以减少顿数，或放宽一个条件。": "{m|Only 1 dish fits|{m} dishes fit}. Each can be used twice, which is not enough for {n|1 dinner|{n} dinners}. Try fewer dinners or remove a condition.",
  "检查没有通过，这份方案没有显示。请换个条件再试。": "This plan failed our final check, so it is not shown. Please change a condition and try again.",
  "这次排不出来": "No plan fits",
  "做两顿": "cook twice",
  "总价按整包买齐算，不含家里常备的调料。": "The total covers full packs. Pantry items are not included. ",
  "只排除了已知食材，过敏请看包装说明。": "Only known ingredients are left out. If you have an allergy, check the label. ",
  "肉类请认准清真认证。": "Choose meat with a halal certification mark.",
  "替换现在的清单": "Replace my list",
  "加到现有清单": "Add to my list as well",
  "排除{x}": "leaving out {x}",
  "已填好，请核对一遍。": "Done. Please check the form. ",
  "没连上理解服务，只填了一部分。请自己核对每一项，特别是不吃什么。": "We could not reach the reader, so only part of the form is filled in. Check every item, especially foods to leave out. ",
  "我理解你不吃：{names}。": "Leaving out: {names}. ",
  "我没看到忌口。": "No foods to leave out. ",
  "你提到的{names}没有排除，方案里可能会有；不能吃就在下面点上。": "You mentioned {names}. The plan may still include it. If you can't eat it, select it below. ",
  "你没说人数，先用了默认值。": "You didn't say how many people, so we used the default. ",
  "你没说几顿，先用了默认值。": "You didn't say how many dinners, so we used the default. ",
  "一次最多排 {n} 顿。": "We can plan up to {n} dinners at a time. ",
  "这些目前做不到：{names}。": "Not supported yet: {names}.",
  "没连上理解服务，请直接填下面的条件。": "We could not reach the reader. Please fill in the form below.",
  "猪肉": "Pork",
  "牛肉": "Beef",
  "羊肉": "Lamb",
  "鸡肉": "Chicken",
  "鱼": "Fish",
  "虾贝": "Shellfish",
  "蛋": "Egg",
  "奶制品": "Dairy",
  "大豆": "Soy",
  "麸质": "Gluten",
  "坚果": "Nuts",
  "芝麻": "Sesame",
  "蘑菇": "Mushroom",
  "酒精": "Alcohol",
  "辣": "Spicy",
  "素食": "Vegetarian",
  "纯素": "Vegan",
  "鱼素": "Pescatarian",
  "{n} 顿": "{n|1 dinner|{n} dinners}",
  "减少": "Decrease",
  "增加": "Increase",
  "已加入清单": "Added to your list",
};
