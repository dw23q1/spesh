# Spec: estimated cooking time for a menu (several dishes at once)

## 1. Why
After choosing a few dishes, users want to know how long tonight's cooking will take in total. Adding up the time for each dish gives too high a number, because you can prepare another dish while one simmers, boils or bakes.

## 3. In scope
- Each dish has two times: total time `minutes` and hands-on time `activeMinutes` (chopping, stir-frying, mixing). The difference is waiting time (simmering, boiling, baking, braising).
- The menu bar at the bottom and the List page show "About X min of cooking". The List page also shows how many minutes this saves compared with cooking one dish at a time.
- Dish cards add "(X hands-on)" after the time if the dish has waiting time.

## 4. Out of scope
- The number of burners or ovens, and time saved by chopping shared ingredients together.
- Times do not change with the number of people.

## 5. Rules and calculations
One person cooks and can do only one hands-on task at a time, but can work on another dish while waiting. So:

Estimated total time = max(sum of hands-on time for all dishes, total time of the longest dish)

| Case | Input | Expected result |
|---|---|---|
| One dish | Stew, 35 min (15 hands-on) | 35 |
| Stew + pasta | 35/15 + 20/10 | 35 (55 one at a time, saves 20) |
| Two stir-fries | 20/15 + 20/15 | 30 (40 one at a time, saves 10) |
| Same dish twice | Stew ×2 | 35 |

Claude estimated the hands-on time for the 16 dishes from their cooking steps. The values are in `activeMinutes` in `pipeline/recipes_library.json`, and Daniel can change them directly.

## 7. Acceptance criteria
- [ ] After adding two dishes, the black bar at the bottom shows "about X min".
- [ ] The List page shows "About X min of cooking" and the minutes saved.
- [ ] Cards for dishes with waiting time show "(X hands-on)".

## 9. Open questions
- Should we consider the number of burners (for example, two stir-fries but only one wok)?
