# Spec: two deal modes + new dishes

## Why
Daniel (2026-12-09) asked to replace the control at the top with just two options, Deals and Healthy, and to add more dishes. The three deal levels (some specials / main ingredient on special / everything on special) hide dishes, so users see fewer of them. The cuisine bar also has no Korean, Japanese, Vietnamese or Thai dishes.

## In scope
- Replace the three deal levels with two options: **Deals** (default) and **Healthy**.
- Both options **show every dish** and only change the order:
  - Deals: ranked by the shared daily score (share saved + main ingredient is a real deal + protein density). Cards show "Save $X" and the crossed-out usual price.
  - Healthy: ignores specials and ranks by protein per 100 kcal. Cards do not show "Save $X" or the crossed-out price; the price is still shown.
  - When Protein is on, dishes are still ranked by grams of protein, and the two modes above only break ties.
- If a phone has an old level saved (strictness 0–3), it is read as Deals.
- Add 12 dishes that use only the existing 34 ingredients; seasonings are not priced:
  - Korean: Korean-style beef rice bowl, Korean spicy chicken stir-fry, Korean steamed egg (side)
  - Japanese: Oyakodon, Teriyaki salmon rice, Nikujaga (side)
  - Vietnamese: Vietnamese lemongrass chicken rice, Vietnamese tofu in tomato sauce (side)
  - Thai: Thai basil pork rice, Thai prawn fried rice
  - Indian: Indian-style tomato chicken curry
  - Chinese: Garlic broccoli (side)
- Each cuisine in the bar shows how many dishes match the current filters.
- The heading follows the order: "Biggest savings first" / "Healthiest first" / "Highest protein first".

## Out of scope
- No change to the real-deal rule, costs or nutrition calculations.
- The new dishes have no photos yet (only an emoji). Daniel needs to choose free photos, or AI can generate them later; the prompts are already in `pipeline/image_prompts.json`.
- Nutrition values for the new dishes are also estimates.

## Acceptance criteria
| Scenario | Action | Expected |
|---|---|---|
| Two options | Look at the home page filters | Only Deals and Healthy, on one line with the two switches |
| No hidden dishes | Switch to either option | 28 dishes both times (dishes without a discount in the sample data, such as Korean steamed egg, are also shown) |
| Deals | Default | Daily score, highest first |
| Healthy | Tap Healthy | Protein per 100 kcal, highest first; cards have no "Save $X" or crossed-out price |
| Existing user | Phone has strictness 2 saved | Opens on Deals |
| New cuisine | Tap Korean | 3 Korean dishes |

- [ ] `npm test` and `python3 scripts/check_feed.py` pass
- [ ] The filters fit on one line at 390px
