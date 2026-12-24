# Spec: free and member versions

> Status: v1 (2026-12-11). The rules come from Daniel and project discussions: free lists hold up to 4 meals, and adding a 5th shows a membership prompt (which talks about what you gain, not about going over a limit); members have no meal limit.
> There is no backend or account system yet, so **payment is simulated** (the interface says "Demo: you will not be charged"). Membership status goes through a single function, so connecting Stripe or RevenueCat later means replacing only that part.

## 1. Why
The app needs to earn money from subscriptions (target: A$6 a month, first month free). First we need the full path to work: what free users can do, what members gain, where to pay and what unlocks after payment. Then real users can try it and we can see whether anyone is willing to pay.

## 2. User stories
- As someone living alone or in a couple, I shop for a day or two at a time. The free version is enough and does not interrupt me.
- As a home cook for a family, I want to buy a week of food in one go. When I add a 5th meal, the app tells me that membership lets me buy it all at once and how much I would save. I can try it or decide not to add the dish yet.
- As someone ready to pay, I can join from the Me page without waiting for a prompt.

## 3. In scope

### Free and member features
| Feature | Free | Member |
|---|---|---|
| Today's dishes on special, filters, cuisines, details and methods | ✓ | ✓ |
| List (merged shopping list, total and savings) | **Up to 4 meals** | Unlimited meals (buy a whole week at once) |
| Step-by-step cooking, ratings, saved dishes | ✓ | ✓ |
| Sharing a menu with someone | ✓ | ✓ |
| Weekly meal plan: 7 days (This week tab) | Locked; shows the membership introduction | ✓ (covered by another spec; shows "on the way" until it launches) |
| Meal log, comparison with last week, ranking by nutrition gap | — | ✓ (see meal-log.md; not live yet) |

- Price: **A$5.99/month**. New users get a **30-day free trial with no card needed**. It returns to the free plan automatically when it ends, and each person can use it once.
- The trial starts **when the user taps "Try free for 30 days"**, not when they first open the app. Reason: most people never reach a 5th meal in their first month, so an automatic start would waste the trial. Starting it when someone wants to buy everything at once is when membership feels most valuable.
- Two ways to join: ① the membership prompt when adding a 5th meal; ② the membership card at the top of the Me page. The "Shop for the whole week at once" card on the home page and the This week tab open the same prompt.
- After joining, the dialog closes, **the dish that was not added goes into the list automatically** and a message says "You're a member".

## 4. Out of scope
- Real payments and accounts (these need a backend, see section 9).
- An annual price (there is no data to support one yet; start with monthly only).
- Limits on filters, methods, sharing or saved dishes for free users.
- If changing the number of people (the "2 people" control at the top) takes the list over 4 meals, dishes already added **are not removed**. Only new additions are blocked.

## 5. Rules and calculations

### How meals are counted
- Only **mains** (`main` in courses) count as meals; **sides do not**. One meal = one main + any number of sides.
- Meals for one main = serves of the dish ÷ number of people (set at the top), rounded, **at least 1**.
  - Example for 2 people: 2 serves of braised chicken = 1 meal; 4 serves (extra for tomorrow) = 2 meals; 3 serves = 1.5 → 2 meals.
- Total meals in the list = the sum over all mains.
- Free version: if the total is **> 4** after adding a dish, adding serves or importing a shared menu, the membership prompt appears and the action does not go through. Members are not checked.

### Membership status
- Stored on the phone in `member`: `{ plan: "trial" | "monthly", start, until, trialUsed, simulated: true }`.
- Membership is active while now < `until`. Trial `until` = start + 30 days; monthly `until` = start + 1 month (for demonstration; it does not renew).
- "Cancel membership" (demo) sets `until` to now and keeps `trialUsed`.

| Case | Input | Expected result |
|---|---|---|
| Normal | 2 people, 4 mains with 2 serves each in the list, free | 4 meals; adding a 5th main → membership prompt, not added |
| Sides don't count | As above, add 1 side | Added; still 4 meals |
| Cooking extra | 2 people, 1 main with 4 serves | Counts as 2 meals |
| Rounding | 2 people, 1 main with 3 serves | 2 meals; 1 person with 1 serve = 1 meal; 4 people with 1 serve = 1 meal (at least 1) |
| Adding serves | Free, 4 meals, raise a main from 2 to 4 serves | Membership prompt; serves do not change |
| Member | Member adds a 5th, 6th… meal | Added directly, no prompt |
| Trial | Trial started on 1 December | Member until 31 December; returns to free when the time is up on the 31st; cannot start another trial |
| After expiry | Free, 6 meals already in the list | Existing dishes stay and can be reduced, but no more mains can be added |
| Importing a shared menu | Free, 3 meals already, shared menu has 3 mains | Imports the 1 that fits; the rest trigger the membership prompt |
| Savings | Adding a 5th meal | The prompt shows "5 meals in full packs cost $X less than usual", where X = savings on the shopping list including this dish; hidden if X < $0.50 |

## 6. Interface
- **Membership prompt (bottom sheet)**, titled "Shop for the whole week at once":
  - One sentence: "Your list already has 4 meals. Become a member to buy all 5 at once, saving $X on full packs." (When opened from the home page card, This week or Me, it uses the general text: "One list for the whole week's food, with the total and your savings worked out.")
  - Benefits: unlimited meals in your list ✓; weekly meal plan (coming soon); meal log and nutrition gaps (coming soon).
  - Main button: "Try free for 30 days" if the trial has not been used, otherwise "Join · A$5.99/month".
  - Second button: "Swap a dish in my list" (opens the List page). Text button: "Not now".
  - Small print: "No card needed for the trial; you go back to the free plan when it ends. Demo: you will not be charged."
- **Joining (simulated payment page):** shows A$5.99/month and "Demo: you will not be charged", with a "Simulate payment" button.
- **Membership card at the top of Me:** free = "Free · Lists up to 4 meals" + a join button; member = "Member · free trial / monthly, until <date>" + "Cancel membership (demo)".
- **List page:** free users see a line at the top, "3/4 free meals used".
- "Shop for the whole week at once" card on the home page: no lock for members.
- This week tab: free = membership introduction + join button; member = the existing "on the way" message.

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] After clearing the data, the top of Me shows "Free · Lists up to 4 meals".
- [ ] 4 mains (2 people, 2 serves) can all be added. Adding a 5th main shows the membership prompt with the savings, and the dish is not added.
- [ ] Sides can be added without a limit.
- [ ] Tapping "Try free for 30 days" closes the prompt, adds that dish to the list, and Me shows the free trial and its end date.
- [ ] "Cancel membership (demo)" returns to the free plan. The join button is then "Join · A$5.99/month" → simulated payment page → unlocked after "Simulate payment".
- [ ] Free users see "X/4 free meals used" on the List page.
- [ ] This week shows the membership introduction to free users and "on the way" to members.
- [ ] Every payment screen says that this is a demo and nothing will be charged.
- [ ] Nothing is cramped or overflows at 390px.

## 8. Data and privacy
- Stored only on the phone (`sa.v1.member`), not uploaded; no key is needed.
- Users can edit the membership status stored on their phone, so it is only good for demonstrations and testing willingness to pay. It **must not be used as real access control**.

## 9. What real payments need (later; Daniel to decide or provide)
- Backend and accounts: Supabase (sign-in + stored membership status), with the server as the source of truth.
- Web payments: Stripe Checkout (Daniel needs to register with Stripe and connect an Australian bank account and ABN). For the App Store later, RevenueCat to manage in-app purchases.
- A Stripe webhook writes the membership status → the app reads it from the server on launch. Only `entitlement()` and `startTrial()/purchase()` in `app.js` will need replacing.
