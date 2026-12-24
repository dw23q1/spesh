# Spec: simpler home page and dish cards + glass header filters

## 1. Why
The first dish card starts 435px down the home page (on a 390×844 screen), so half of the first screen is controls. Each card also gives the price three ways ($ saved, crossed-out usual price and full-pack price). Daniel chose to start with the home page and dish cards, and asked for the header filters to use Liquid Glass too.

## 2. User stories
- As a user, I want to see dishes as soon as I open the app and understand each card at a glance: what it is, how much protein, how many minutes, the price per serve and how much I save.

## 3. In scope
- Remove "28 dishes, $2.89 per serve on average" from the header.
- Remove the small heading "Biggest savings first / Highest protein first" (it only repeats the filter state).
- Move All / Mains / Sides to the end of the cuisine row, after a divider. Tapping the selected Mains or Sides again clears it.
- Move the "Shop for the whole week at once" banner from above the cards to after the 4th card (or to the end if there are fewer than 4).
- Give the three header filters a Liquid Glass style (translucent + blur + highlighted edge). All selected states use bright white glass with red text (Halal used to be yellow and now matches).
- Dish cards:
  - Remove the crossed-out usual price (the "Save $X" badge already covers it).
  - Move the full-pack price from the card to the detail page (which gains "Full packs $X"). When the list is not empty, the card still shows "Add +$X".
  - Keep one line of information: "37.5g protein · 20 min", with "Sides" in front for side dishes. Cuisine and halal are no longer on the card (halal is on the detail page).
  - The price is the only large bold number on the card; protein uses the regular size.
  - Change the add button from a large red square to a white circle at the bottom right of the photo. It turns red after the dish is added.

## 4. Out of scope
- The List page (next PR).
- Moving the filters behind a button (the original suggestion). Daniel later asked for the filters themselves to be glass, so keeping them in the header is more direct.
- Ranking, filter logic and price calculations.

## 5. Rules and calculations
No new calculations. The "Save $X" badge and "Add +$X" work as before.

| Case | Expected result |
|---|---|
| List is empty | Cards do not show the full-pack price line |
| List is not empty, this dish not added | Shows "Add +$X" |
| This dish already added | Shows "In your list" and the plus becomes a red tick |
| Mains selected, then tapped again | Back to all courses |
| 4 results or fewer | The weekly banner is at the end |

## 6. Interface
See the screenshots in the PR.

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] On the home page, the first row of cards is visible in the top half of the first screen (starting at about 260px).
- [ ] The header only has: store and date, number of people, the title and three glass filters.
- [ ] Mains and Sides are at the far right of the cuisine row; one tap filters and another tap clears it.
- [ ] Each card has only one price (large, red) plus the "Save $X" badge, with no crossed-out price or full-pack price.
- [ ] Tapping the white plus turns it into a red tick, and the summary bar appears at the bottom.
- [ ] Tapping a card's photo opens the detail page, which shows "Full packs $X" and "Halal" (where it applies).
- [ ] The weekly banner is after the 4th card.

## 8. Data and privacy
None. This only changes the interface.

## 9. Open questions
- The header is solid red, so the glass has nothing to show through. The effect is mostly translucency and highlights, and weaker than on the tab bar.
