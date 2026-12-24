# Spec: meal log + weekly nutrition gaps

> Status: v3, implemented (PR #4).
>
> Decided by Daniel: on first launch, users choose their sex and enter their weight; the log, the comparison with last week and planning a week of meals around nutrition gaps are all **member features**; nutrition gaps affect the home page order, with separate free and member versions.

## 1. Why
Daniel (2026-12-11) asked us to work out which nutrients are still missing, based on what the user last ate. This becomes a log under Me, next to Saved dishes, so users can **see for themselves that they are getting healthier with this app**.

At the moment, finishing a dish only adds to a `cooked` count, with no date and no running nutrition total, so users cannot see the result of sticking with it.

## 2. User stories
- As an office worker living alone, I want to see how many meals I cooked this week and whether I had enough protein and vegetables, so that I know what to add to the next meal.
- As the one who cooks in a couple, I want to log "we ate this tonight" in one tap, without working out the nutrition myself.
- As a home cook for a family, I want to see that this week's meals are more balanced than last week's, so that I feel a sense of achievement and keep using the app.

## 3. In scope
- **First launch** asks two things (one screen, editable later): sex (Female / Male) and weight (kg, can be skipped). They are stored on the phone and can be changed under Me. Filling them in does not start a trial. This changes the MVP's original "no onboarding" rule.
- The Me page has three sections from top to bottom (decided by Daniel, 2026-12-11): **membership status** (from the membership PR) → **Saved dishes** (free, scrolls sideways) → **Cooking log** (members; originally called "Log").
- **Members and free users:**
  - Logging: every finished dish is **logged on the phone** for everyone (free users too; they just cannot see it). A new member therefore sees their past few weeks straight away instead of starting from zero.
  - Members can see the log, this week's progress, the comparison with last week and suggestions to fill gaps. Free users who tap the log see a blurred preview card: "You've logged 3 meals this week. Become a member to see what's missing."
  - Home page order: free = the current order; members = the current order + points for this week's gap (see section 5).
  - The 30-day free trial **starts only when the user taps "Try free"** (decided by Daniel, 2026-12-11), not when they first enter their details.
  - Every membership check goes through `isMember()` in `logic.js`. The paywall and payment screens belong to the separate free and member versions work; once connected, only this function changes. For now, membership status is stored on the phone (first launch time + 30 days, or `paid: true`) and is for demonstration only.
  - For now, the button on the Cooking log preview card is "Try free for 30 days" (tapping it starts the trial directly). It will open the paywall once that is ready.
- **What counts as "eaten":**
  - Tapping Done at the end of cooking mode → the rating dialog logs the dish automatically (can be undone).
  - The dish detail page gains an "I ate this" button, so users can log a dish without cooking mode (for example, when someone else cooked).
  - Each entry records "Serves I ate": 1 by default, or 0.5 / 1 / 1.5 / 2. Nutrition is for **one person**, not for the number of serves cooked.
  - Every entry in the log can be deleted.
- **What the log page shows** (this week = Wednesday to the following Tuesday in the phone's local time, matching the Coles specials week and the This week tab):
  1. A one-line summary at the top: "Cooked X meals at home this week · Y g protein per meal on average · Z serves of veg".
  2. Three progress bars (average per meal vs reference per meal, see section 5): protein, vegetables and energy (energy only shows the number, never "too low" or "too high").
  3. "Next meal" suggestion: names this week's biggest gap in one sentence and recommends 2 of today's dishes (those in today.json that fill it best).
  4. Dishes eaten, by day (name, serves, protein, serves of vegetables); entries can be deleted.
  5. Comparison with last week: one sentence such as "Vegetables: 1.2 more serves per meal than last week" (only if last week has entries).
- The pipeline (generate.py) adds one field to each dish, `vegServesPerServing` (serves of vegetables per serve), and the ingredient table marks vegetables with `group: "veg"`.

## 4. Out of scope
- **Whole-day intake:** the app only knows about meals cooked here, not breakfast, takeaway or snacks. So we only compare with a reference for one meal and never say "you haven't had enough protein today". The text must say that it only counts meals logged here.
- Fibre, iron, calcium, sodium and other micronutrients: the ingredient table only has (estimated) protein and energy. **If the data is not reliable, we do not show it.** These can be added in a separate spec once the table uses the original AFCD data.
- Weight loss or calorie deficit advice, and weight tracking (easily misleading, and not what the app is for).
- Uploading to a server or syncing accounts.
- The weekly meal plan itself. The "more than 4 dishes counts as a week" rule is not in this PR either (see section 9; it belongs in the weekly plan spec).

## 5. Rules and calculations

### Reference values (sources: Australian NHMRC Nutrient Reference Values and Australian Dietary Guidelines, eatforhealth.gov.au)
| Item | Daily reference | Per-meal reference (= daily ÷ 3) | Source |
|---|---|---|---|
| Protein | With weight: women 0.75 g/kg, men 0.84 g/kg. Without: women 46 g / men 64 g (RDI, ages 19–70) | Daily ÷ 3, e.g. 70 kg man = 58.8 g/day = 19.6 g/meal | NRV Protein |
| Vegetables | Women 5 serves / men 6 serves (ages 19–50); 1 serve ≈ 75 g | Women 1.7 serves / men 2 serves | ADG standard serves |
| Energy | Varies by person; no target | Number only | — |

- We do not ask for age, so the protein reference is too low for people over 70 (officially 0.94 g/kg for women and 1.07 for men). Small print in the interface explains this.
- Weight does not affect the vegetable reference.
- "Per meal = daily ÷ 3" is our own simplification, and the interface says so. People usually eat more at dinner, so this reference is a fairly lenient minimum.
- Before launch, check the daily vegetable serves (5/6) again against the "Recommended number of serves" table on eatforhealth. The NHMRC is revising the NRVs in 2026; follow the new version when it is out.
- Potato and sweet potato count as vegetables (the ADG puts them in the vegetable group). Canned legumes (chickpeas, lentils) count only as protein, not as vegetables too.

### Calculations
- Nutrition for one entry = the dish's value per serve × serves I ate.
- Average per meal = total of this week's entries ÷ number of entries (meals).
- Progress = average per meal ÷ reference per meal. ≥100% shows "on target", 70–99% "close" and <70% "low".
- Biggest gap = the item with the lowest progress (protein or vegetables only). If both are on target, show "Nicely balanced this week 👍".
- **Home page order (members):** when progress on the biggest gap is < 100%, each dish gains min(1, amount per serve ÷ per-meal reference) × 10 points (in Deals mode, where current scores are about 7–60), or × 2 in Healthy mode (health scores are about 4–11). This is about one fifth of each score range. No points are added if both items are on target or there are no entries this week. One line at the top of the home page explains: "Low on vegetables this week, so dishes rich in vegetables come first".
- Suggestions to fill the gap = the top 2 of today's dishes by amount per serve of the biggest gap (respecting existing filters such as halal and disliked dishes).

| Case | Input | Expected result |
|---|---|---|
| Normal | Woman; 2 meals logged this week: 1 serve of Tuna tomato pasta (37.5 g protein, 190 g vegetables = 2.5 serves) + another dish with 12 g protein and 0.5 serves of vegetables | Average per meal: 24.8 g protein (on target), 1.5 serves of vegetables (90%, close); biggest gap = vegetables |
| Serves | 0.5 serves of the same dish | Nutrition is halved |
| Across weeks | Logged Tuesday 23:00, opened Wednesday 08:00 | The entry belongs to last week; this week is empty |
| Empty | No entries this week | Empty state: "Tap Done after cooking a dish and it will show up here" |
| All on target | Both items ≥100% | "Nicely balanced this week 👍", with no suggestions |
| Delete | Delete one entry | All averages update immediately |
| Weight | Man, 80 kg | Protein reference per meal = 80 × 0.84 ÷ 3 = 22.4 g |
| No weight | Woman | Protein reference per meal = 46 ÷ 3 = 15.3 g |
| Home page points | Member, vegetable progress 60%, dish has 2 serves of vegetables per serve, reference 1.7 serves | Adds 10 points (the maximum) |
| Free user | Same as above | No points; same order as now |
| Dish no longer available | A logged dish is not in today's today.json | Still shown (each entry stores a snapshot of its nutrition values) |

## 6. Interface
- Me page: membership card → Saved dishes (cards that scroll sideways) → Cooking log. Tapping the "Low on vegetables this week" line on the home page scrolls straight to the Cooking log.
- Log page from top to bottom: one-line summary → three progress bars → "Next meal" card (2 dishes that can be added straight to the list) → entries by day → comparison with last week.
- Progress bar colours: green for on target, orange for close, tomato red for low (from tokens.css).
- One line of small text above the bars: "Based on Female · 62 kg · Edit".
- One line of small text at the bottom of the rating dialog: "Added to your cooking log · Undo".
- Animation is not part of this spec; it uses the transitions from another PR.

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] After clearing local data, the first screen asks for sex and weight, and weight can be skipped.
- [ ] After that, Me → Cooking log is a blurred preview card. Tapping "Try free for 30 days" shows the entries. After membership is set to expired, the preview card and the free home page order return.
- [ ] For members, the home page has a "Low on X this week" line at the top, and the dishes listed first contain more of X.
- [ ] After finishing a dish and tapping Done, it appears in Me → Cooking log with today's date.
- [ ] "I ate this" on a dish's detail page also logs it. Serves can be changed to 0.5 / 1.5 / 2, and the numbers follow.
- [ ] The progress bar numbers match the table in section 5 (check with Tuna tomato pasta).
- [ ] The 2 dishes in the "Next meal" suggestion really are today's best for the biggest gap.
- [ ] The numbers change as soon as an entry is deleted, and entries are still there after a refresh.
- [ ] The bottom of the page says that it only counts meals logged here, that nutrition values are estimates and that the reference values come from the NHMRC.
- [ ] Nothing is cramped or overflows at 390px.

## 8. Data and privacy
- Stored in the phone's localStorage under the key `log`: `[{id, date: "YYYY-MM-DD", recipeId, zh, emoji, servings, protein, kcal, vegServes}]`. Each entry stores a nutrition snapshot, so it can still be shown after a dish is removed.
- Only the last 12 weeks are kept; older entries are deleted automatically.
- Sex and weight use the key `profile`: `{sex, weightKg|null}`. Membership status uses the key `member`: `{trialStart}`.
- No key is needed and nothing is uploaded.
- A meal log is health-related personal information. If accounts are ever synced, the privacy policy must cover it separately.

## 9. Decided
- Free users' meals are also logged in the background; they just cannot see them (Daniel did not object).
- Weight can be skipped, in which case the official default is used.
- The "more than 4 meals in the list" limit is not in this spec. It belongs to the free and member versions work (decided by Daniel, 2026-12-11: free lists hold up to 4 meals, adding a 5th shows an upgrade prompt, and members can plan a week without a limit).
