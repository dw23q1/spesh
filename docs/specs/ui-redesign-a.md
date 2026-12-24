# Spec: UI redesign (direction A, tomato red)

## 1. Why
The old interface looks like a spreadsheet, not a food ordering app. The goal is to launch on the App Store, so from this version on we follow iOS conventions, which can be carried over directly when we move to Expo.

## 2. User stories
- As a first-time user, I want to see today's best-value dishes and how much I can save at a glance, so that I want to tap straight away.
- As a busy user, I want to add a dish to my list in one tap without opening its details.

## 3. In scope
- Design tokens in `web/tokens.css`, in two layers: raw values (`--o-*`) and values named by purpose (such as `--brand`). Components use only the second layer.
- Home page: a red header (store, number of people, title, average price per serve, Deals or Healthy, protein first, halal), then a sticky cuisine bar and a Mains / Sides switch.
- Dish cards: space for a large photo (the dish's icon until there is one), a yellow "Save $X" badge (for the current number of people), a protein badge, name, cuisine · course · time, price per serve in bold red with the crossed-out usual price, and a round red plus button.
- Four tabs at the bottom: Today, This week, List and Me, with line icons in SVG. This week says "on the way" in this version and will be built in the next PR.
- Animation: the button bounces when a dish is added, the bottom menu bar slides in and details slide up from the bottom. All of it is off when "Reduce motion" is on.
- Rename "Shortlist" to "List" everywhere, to match the bottom tabs.

## 4. Out of scope
- Dish photos (waiting for Daniel to choose between AI and stock photos; the data has room for an optional `image` field, and cards already support it).
- The weekly meal plan itself (see week-plan.md).

## 5. Rules and calculations
- "Save $X" on a card = (usual cost per serve − current cost per serve) × number of people; hidden if less than $0.50.
- Average price under the title = the average cost per serve of the dishes that match the current filters.
- Touch targets are at least 44pt; text contrast is at least 4.5:1.

## 6. Interface
See option A in the visual preview: https://claude.ai/artifact/Di1H739EBXnfZVZmFw7HTU

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] The home page has a red header, yellow "Save" badges, large cards and round red plus buttons.
- [ ] Tapping the plus turns it into a green tick, and a black menu bar with the total appears at the bottom.
- [ ] The cuisine bar sticks to the top when scrolling.
- [ ] The bottom has Today, This week, List and Me, and all four can be tapped.
- [ ] "Sample prices" is shown next to the prices.

## 8. Data and privacy
No new data. The Archivo Black font is loaded from Google Fonts and used only for numbers; if it fails to load, the system font is used.

## 9. Open questions
- What to use for dish photos.

## Update, 2026-12-09: two-column cards
Daniel sent a reference image and asked for two dishes side by side.
- The dish lists on the home page and Me become a two-column grid of white cards with a thin border and a square photo at the top.
- Each card shows, from top to bottom: "Save $X" badge (on the photo), protein in large type, name (up to two lines), cuisine · course · minutes · halal, price per serve and the plus button.
- The long explanation on each card becomes one short line: "Full packs $X" when the list is empty, "Add +$X" when it is not, and "In your list" once added. The total is still explained in the bottom menu bar.
- Add a "Shop for the whole week at once" card (with a lock) above the list. It opens the This week tab and will be an entry point for membership.
- Acceptance: two columns are not cramped at 390px, the plus is at least 44pt, and long names are cut off after two lines.
