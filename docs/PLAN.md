# Spesh MVP plan (Sydney CBD · Coles)

## Goal
When users open the app, they immediately see tasty, healthy dishes they can make from today's Coles specials. They add dishes to their list, get one merged shopping list, cook from the step-by-step method at home and rate the result.

## Not in this version
Sign-up or onboarding screens, paid subscriptions, Woolworths (its website is still down after a cyberattack), adding directly to a Coles cart (there is no public API, so we only link to products) and live AI generation.

## Architecture: generate once a day, share with everyone
```
Wed 07:00    fetch_specials.py  → Apify clearpath/coles-scraper (store nearest postcode 2000) → data/raw/coles_<date>.json
Daily 07:30  generate.py        → match ingredients, check for real deals, work out protein and cost, rank → web/data/today.json
User opens   static web page    → downloads one JSON file; filters, preferences and the list are handled on the phone (localStorage)
```
Benefits: loading speed depends only on one JSON file of about 35 KB, the server does no computation, and data costs about 4 × US$0.75 a month (inferred from the actor's public price, at about 510 results per run).

## Key rules
- **Real deals:** we look only at the unit price ($/kg) and compare it with the median unit price of the same product in non-special weeks over the past 12 weeks. It must be at least 10% lower to count. A product marked as a special whose unit price has not dropped is labelled "Marked as a special, but the unit price is the same as usual" (this relates to the misleading discounts behind the ACCC's case against Coles and Woolworths). Specials with less than 4 weeks of history are labelled as unverified and do not count in the deal filter.
- **Specials:** Deals (ranked by savings) or Healthy (ranked by protein density). Both show every dish (changed in December 2026, see the [spec](specs/deal-modes-and-more-dishes.md)).
- **Protein first:** one switch that ranks dishes by protein per serve, highest first. It does not hide any dishes.
- **Tags:** each dish has one cuisine and at least one course (Mains or Sides). The names are in `pipeline/tags.json`.
- **Protein:** grams per serve × the estimated AFCD value per 100 g. Filters use the amount per serve.
- **Halal:** only dishes without pork or alcohol are shown. Dishes with meat include a reminder to look for halal certification, because the scraped data cannot confirm it.
- **Number of people:** ingredient amounts scale with the number of people. There are two costs: the cost of what the meal uses, and the price of buying full packs.
- **Finishing a dish:** tapping "Done!" removes the dish from the list and unticks products that only that dish needed.
- **Preferences:** liked +25 points, saved +15, star rating ±8. Disliked dishes are hidden (and can be restored).

## Where recipes come from
First version: 16 preset templates (pipeline/recipes_library.json), selected and ranked again each day based on the specials. No large language model is called, so the cost is zero.
Next: each week, use Claude Haiku to generate 5–10 new templates from that week's specials, and add them to the library after manual spot checks. To protect quality, templates are only added, never changed.

## Roadmap
1. Connect real Apify data. The real-deal check only works fully after 4 weeks of price history.
2. Fixed step cards (images and timers) and more recipes.
3. Sharing for couples: at the moment users share a link that only opens in this app (the menu is encoded in the link), and the other person adds it to their own list in one tap. Next, add accounts and cloud sync so both lists stay up to date in real time.
4. When Woolworths is back, add it as the second store and compare unit prices.
5. Subscription ($6 a month, first month free).
