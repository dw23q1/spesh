# Planning dinners from one sentence: first evaluation report

> Date: 2026-12-24. The standards are in [standards.md](standards.md). Every sample is a synthetic sentence written with AI help, and the reference answers have not been checked by a person yet. **There are no sentences from real users.**
> Model: Qwen4-35B-A3B (4-bit) running locally. Everything must be run again if the model changes.
> Chinese test sentences are quoted here in English translation.

## Conclusion
| Part | Ready to release? | Reason |
|---|---|---|
| Form + planning in code | **Yes** | No model involved. Code guarantees the foods to avoid, the total and the budget, and the results were checked against an exhaustive search |
| Filling in the form from one sentence | **Internal testing only, with a manual check** | Baseline B1 (foods to avoid) is below 100%: 71/72 on phrasings not used for tuning and 19/20 on the held-out set |
| Model picks dishes and states the price | **Not used** | Of the 41 menus it returned, 20 had the wrong total |

The public site has no model service, so users only see the form.

## 1. Three approaches compared
| Approach | First round: passed everything (48) | Held-out: passed everything (20) | B1 foods to avoid (held-out) | B2 total (held-out) | P95 time |
|---|---|---|---|---|---|
| Rules only | 28 (58%) | 12 (60%) | 16/20 | 20/20 | about 1 ms |
| Model gives the whole plan | 21 (44%) | 7 (35%) | 17/20 | **10/20** | about 7.5 s |
| Model reads + code plans | **46 (96%)** | **19 (95%)** | 20/20 | 20/20 | about 0.5 s |

B2 can only fail when a menu is returned; answers that say "no plan fits" pass automatically. It is fairer to look only at sentences where **both approaches returned a menu**:

| | Sentences | Model gives the whole plan: wrong total | Model reads + code plans: wrong total |
|---|---|---|---|
| First round | 40 | 20 | 0 |
| Held-out | 17 | 10 | 0 |

This is an offline evaluation, not an A/B test. The comparison is with a small local model that has no calculator, and it does not represent all models.

The hybrid approach used prompt v1 in the first round and v3 on the held-out set. With 20 samples, the 95% interval is wide (76%–99%), so this must not be described as "95% accuracy".

## 2. Iterations (one change at a time)
| Version | What changed | Result | What we learned |
|---|---|---|---|
| v1 | Starting point: the model lists the foods to avoid directly | 46/48 | Gets "prawns are fine, no other seafood" wrong |
| v2 | Added rules and examples | 59/62 | Fixed the old errors but broke 3 others: the longer the prompt, the easier it is to fix one thing and break another |
| v3 | The model only copies "can't eat / can eat"; code works out the difference | 60/62; same result in 3 runs | In the browser, "no seafood except prawns" was **read backwards** |
| v4 | New structure: food group + what is allowed within it | Phrasing development set 68/72 → 71/72 | No longer reversed; a few sentences get the wrong food group |

The problem in v3 was found by using the real interface, not by the evaluation set. We then added 144 "food group + exception" sentences: half of the phrasings were used for tuning, and the other half were run only once at the end.

v4 is not better at everything: on the held-out set it went from 19/20 to 18/20, with one more error on "The prawns last time were great, … no prawns this time".

## 3. Managing the remaining risk
More prompt tuning would only fit these samples, so code acts as the safety net: **any food mentioned in the sentence but not left out is named to the user.**

- The four prompt versions produced 13 different misreadings of foods to avoid, and this message named all 13 (`node eval/alert.mjs`).
- The cost: it often appears for sentences that were read correctly, for example "beef has not been left out". In those cases it is a confirmation, not an error.
- Limits: the word list was written after seeing some of the errors, and there is no guarantee that users will read the message. So B1 still counts as failed.

## 4. Real problems fixed along the way
1. **Wrong halal tags:** Oyakodon, Teriyaki salmon rice and Nikujaga contain mirin (alcohol) but were tagged halal, which contradicts "no pork and no alcohol" in PLAN.md. Fixed, with tests added.
2. **Foods to avoid silently dropped:** the model read "no coriander", but the program has no coriander tag and used to ignore it. It now tells the user it cannot do this.
3. **One change to the standards:** after the first round, we relaxed how "halal" plus a repeated "no pork" is judged. The history is in standards.md.

## 5. Conditions for releasing one-sentence input
- [ ] Daniel and another person who cooks often each judge the 10 samples in `judge-sheet.csv`, and their conclusions agree.
- [ ] After moving to a stronger model or getting real sentences, run again on a **newly written** held-out set, with B1 at 100%.
- [ ] At least 5 real users try it, and we record which conditions they change (the change rate is the misreading rate in real use).
- [ ] In production, record only counts, time taken and failures, never the original sentences (`/api/stats` already does this).

## 6. Reproducing the results
```bash
export SPESH_LLM_URL=... SPESH_LLM_MODEL=... SPESH_LLM_KEY=...
node eval/run.mjs --system rules  --cases v1
node eval/run.mjs --system model  --cases v1,reverse_v1
node eval/run.mjs --system model  --cases except_test
node eval/alert.mjs
npm run assistant   # opens the local version with the one-sentence input
```
The first-round results (round1_*) use the samples from that time. The reverse set later gained 2 samples, taking the total from 62 to 64.
