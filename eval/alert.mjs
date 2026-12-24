// How well does the "you named X but it is not excluded" line catch misread allergies and dislikes?
// Works on saved model runs, so it makes no model calls.   node eval/alert.mjs
import fs from "node:fs";
import { EMPTY_REQUEST, mentionedNotExcluded, normalizeRequest } from "../web/js/planner.js";

const dir = new URL("./results/", import.meta.url);
const want = {};
for (const f of fs.readdirSync(new URL("./", import.meta.url)).filter((x) => /^cases_.*json$/.test(x))) {
  for (const c of JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8")).cases) want[c.id] = { ...EMPTY_REQUEST, ...c.want };
}
const BAN = { halal: ["pork", "alcohol"], pescatarian: ["pork", "beef", "lamb", "chicken"], vegetarian: ["pork", "beef", "lamb", "chicken", "fish", "shellfish"],
  vegan: ["pork", "beef", "lamb", "chicken", "fish", "shellfish", "egg", "dairy"] };
const effective = (r) => new Set([...r.avoid, ...(BAN[r.diet] || [])]);
const seen = new Map(); // one entry per prompt + sentence
for (const f of fs.readdirSync(dir).sort()) {
  const { summary, rows } = JSON.parse(fs.readFileSync(new URL(f, dir), "utf8"));
  if (summary.system !== "model") continue;
  for (const r of rows.filter((x) => x.run === 0)) {
    const got = normalizeRequest(r.request), have = effective(got);
    const wrong = [...effective(want[r.id])].filter((x) => !have.has(x));
    const named = mentionedNotExcluded(r.text, got);
    seen.set(`${summary.prompt}:${r.id}`, { prompt: summary.prompt, text: r.text, wrong, named, caught: wrong.every((x) => named.includes(x)) });
  }
}
for (const prompt of ["parse_v1", "parse_v2", "parse_v3", "parse_v4"]) {
  const s = [...seen.values()].filter((x) => x.prompt === prompt), bad = s.filter((x) => x.wrong.length), fine = s.filter((x) => !x.wrong.length);
  console.log(`${prompt}: misread ${bad.length}/${s.length}, named by the line ${bad.filter((x) => x.caught).length}/${bad.length}; line also shown on ${fine.filter((x) => x.named.length).length}/${fine.length} correct readings`);
  for (const x of bad) console.log(`   ${x.caught ? "caught" : "MISSED"}  ${x.text} | wrong: ${x.wrong} | named: ${x.named}`);
}
