# Spec: simpler filters + cuisine and course tags

> Update, 2026-12-09: the three deal levels were replaced by Deals / Healthy; see [deal-modes-and-more-dishes.md](deal-modes-and-more-dishes.md). Everything below about deal levels is out of date.

## 1. Why
There are too many filter options (5 protein levels and 4 deal levels), and users find them confusing. Dishes are not categorised either, so users cannot find the cuisine they want.

## 2. User stories
- As someone who works out and lives alone, I want one tap to put high-protein dishes first so that I don't have to choose a level.
- As part of a couple, I want to see only Chinese or only Korean dishes so that we can decide on dinner faster.
- As a home cook for a family, I want to see mains and sides separately so that I can put together a full meal.

## 3. In scope
- Remove "Any" from the deal levels, leaving: some specials / main ingredient on special / everything on special. The default is "some specials".
- Replace the protein levels (any, ≥20g, ≥25g, ≥30g, ≥40g) with one "Protein first" switch.
- Give each dish two tags: cuisine (exactly one) and course (one or more). The home page can filter by both.
- Keep tag names and their order in one configuration file, `pipeline/tags.json`. Adding a cuisine or course later (such as soup or breakfast) only means changing this file and the recipes.

## 4. Out of scope
- No new recipes. None of the current 16 dishes is Korean or Vietnamese; these will come when recipes are added (new ingredients need estimated AFCD nutrition values first).
- No change to the real-deal rule or cost calculations.

## 5. Rules and calculations
**Deal level:** a dish is shown only if its `dealLevel` ≥ the selected level (1 = at least one ingredient is a real deal, 2 = all main ingredients are real deals, 3 = everything is a real deal). Existing users with "Any" (0) saved on their phone are moved to "some specials" (1).

**Protein first:**
- Off: rank by the existing personal score, with no protein filter.
- On: rank by protein per serve, highest first; ties use the personal score. No dishes are hidden.

**Cuisine filter:** All, or one cuisine. Only cuisines with at least 1 dish today are shown, so users never open an empty page.

**Course filter:** All, or one course. A dish is shown if its list of courses includes the selected one.

**Tags for the current 16 dishes** (Daniel can change these). My reading: Mains = rice, noodles or pasta that make a filling meal in one bowl or plate; Sides = dishes eaten with rice (the recipe already includes the amount and price of the rice).

| Dish | Cuisine | Course |
|---|---|---|
| Chicken & broccoli fried rice | Chinese | Mains |
| Tomato & egg on rice | Chinese | Mains |
| Garlic prawn noodles | Chinese | Mains |
| Chicken noodle soup | Chinese | Mains |
| Beef & broccoli stir-fry | Chinese | Sides |
| Pork mince with green beans | Chinese | Sides |
| Cumin lamb with capsicum | Chinese | Sides |
| Beef mince & tofu braise | Chinese | Sides |
| Beef bolognese | Western | Mains |
| Tuna tomato pasta | Western | Mains |
| Bacon & mushroom pasta | Western | Mains |
| Salmon, sweet potato & broccoli traybake | Western | Mains |
| Chicken thigh & potato traybake | Western | Mains |
| Yoghurt overnight oats (breakfast) | Western | Mains |
| Lentil & vegetable soup | Western | Sides |
| Chickpea & spinach curry | Indian | Sides |

**Test cases**

| Case | Input | Expected result |
|---|---|---|
| "Any" removed | Old filter with strictness = 0 | Read as 1 |
| Protein first on | Any filters | Ranked by protein per serve, highest first; same number of dishes as when off |
| Protein first off | Any filters | Same as the original personal ranking |
| Cuisine | Select Chinese | Only the 8 Chinese dishes (within what the deal level allows) |
| Course | Select Sides | Only dishes whose courses include Sides |
| Complete tags | Build today.json | Every dish has a cuisine and at least one course, and all of them are in tags.json |
| Cuisine bar | No Korean dishes today | Korean does not appear in the cuisine bar |

## 6. Interface
Home page filters: number of people, deal level (choose one of three), a Protein first switch and a Halal switch. Below them is a cuisine bar that scrolls sideways, then All / Mains / Sides. Every dish card shows its cuisine and course. The visual style follows the UI redesign spec.

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] The deal levels no longer include "Any".
- [ ] There is only one protein switch; when it is on, the first dish has the most protein.
- [ ] The cuisine bar scrolls sideways, and tapping Chinese shows only Chinese dishes.
- [ ] Tapping Sides shows only sides.
- [ ] Every card shows its cuisine and course.

## 8. Data and privacy
Tags are in `pipeline/recipes_library.json` and `pipeline/tags.json` and are published with today.json. Filter settings stay on the phone. No key is needed.

## 9. Open questions
- Does this definition of Mains and Sides match Daniel's (see the table above)?
- Should we add Soup and Breakfast as courses? The structure already supports them.
