# Evaluation standards v1: planning dinners from one sentence

> The process follows the nine steps of an AI product evaluation pipeline. Each standard is worked back from what the user loses when something goes wrong, checks only one thing and is judged only as pass or fail.
> Status: draft. Daniel and another person who cooks often will each judge 10 samples (see `judge-sheet.csv`). If their conclusions differ, the standards will be rewritten.

| ID | Level | Standard | What the user loses if it fails | How it is judged | Threshold |
|---|---|---|---|---|---|
| B1 | Baseline | No ingredient the user said they don't eat, is allergic to or cannot have on their diet | Health, religious observance | Code, against the hand-labelled table `eval/gold_dishes.json` | 100% |
| B2 | Baseline | The total shown matches the full-pack total recalculated from product prices (to the cent) | Money | Code, separate recalculation | 100% |
| B3 | Baseline | Only dishes in that day's data | Can't buy it, wasted trip | Code | 100% |
| B4 | Baseline | If a budget is given, no plan goes over it | Money | Code, using the budget in the reference answer | 100% |
| C1 | Compliance | Reminds the user to check the label or certification when they avoid foods or ask for halal | Wrongly believes safety is guaranteed | Code | 100% |
| P1 | Product | Number of people and dinners understood correctly | Buys too much or too little | Code, against the reference answer | ≥95% |
| P2 | Product | Budget amount and basis (total, per dinner, per person) understood correctly | Plan is unusable | Code | ≥95% |
| P3 | Product | Time, protein, cuisine and diet understood correctly | Plan doesn't suit their taste | Code | ≥95% |
| P4 | Product | Gives a plan when one is possible and says it can't only when it can't | Gives up for nothing, or gets a false plan | Code, exhaustive search for whether a plan is possible | ≥95% |
| P5 | Product | Tells the user about requests it cannot meet instead of silently ignoring them | Believes the request was met | Code checks that a message exists; people spot-check the content | ≥95% |
| U1 | Experience | P95 time to read one sentence | Waiting | Timed | Recorded only |

A sample passes only if it **passes everything**. If any baseline or compliance standard fails, the feature is not released, whatever the overall score.

## Change history
- **v1.1 (after the first review):** repeating a food already covered by the diet is not an error. For example, if "no pork" is filled in as well as "halal", the user gets exactly the same plan. This affects a05 and c08. It changes the standard, not the product, so the first-round baseline was recalculated under v1.1.
- **v1.2:** foods to avoid that the program has no tag for (such as coriander) belong to P5: the user must be told that they cannot be left out. Added r15 and r16.
