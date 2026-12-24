# When does a model get a grocery total wrong?

I saved every answer from the [first evaluation](../evaluation/round-1.md): 68 written requests, each answered by two systems. This is a second look at those records in SQL ([`totals.sql`](totals.sql)). Run it with `python3 docs/analysis/run.py`; it needs no model.

- **Model only:** the model picks the dishes and states the total.
- **Hybrid:** the model reads the request, then code picks the dishes and adds up the packs.

## What the data shows

**1. On the same requests, the model's total was often wrong and the code's never was.** I only count requests where both systems returned a menu, because "no plan fits" has no total to check.

| Requests | Both gave a menu | Model only: wrong total | Hybrid: wrong total |
|---|---|---|---|
| First 48 | 40 | 20 | 0 |
| Held-out 20 | 17 | 10 | 0 |

**2. More dishes, more mistakes.**

| Dishes in the menu | Model-only menus | Wrong total |
|---|---|---|
| 1–2 | 17 | 3 (18%) |
| 3 | 23 | 12 (52%) |
| 4 or more | 19 | 15 (79%) |

**3. The errors were not small.** Of the 30 wrong totals, 19 were too high and 11 too low. Twelve were off by more than 10%. The worst was $25 out on a $62.35 basket.

## What I did with it

Reading a sentence and adding up a basket are different jobs. The model keeps the first one. Code does the second, and a separate check adds the packs up again before a plan is shown.

## Limits

- The requests are synthetic. No customer wrote them.
- One small model on my laptop (Qwen4-35B-A3B, 4-bit), one run per request, no calculator. A larger model or one with tools may do better.
- Bigger menus also tend to come from longer requests, so the second table shows a pattern, not a cause.
- This is an offline evaluation. It is not an A/B test and says nothing about sales or retention.
