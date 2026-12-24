-- How often, and by how much, did the model get the grocery total wrong?
-- Table runs: one row per (case_id, system). shown = total on screen, real = total re-added from pack prices.

-- Q1. Only compare requests where BOTH systems returned a menu.
--     A request answered "no plan fits" has no total, so counting it as correct would flatter that system.
SELECT m.batch,
       COUNT(*)                       AS both_gave_a_menu,
       SUM(m.shown <> m.real)         AS model_total_wrong,
       SUM(h.shown <> h.real)         AS hybrid_total_wrong
FROM runs AS m
JOIN runs AS h ON h.case_id = m.case_id
WHERE m.system = 'model_only' AND h.system = 'hybrid'
  AND m.status = 'ok' AND h.status = 'ok'
GROUP BY m.batch
ORDER BY m.batch;

-- Q2. When the model was wrong, which way and how far?
WITH wrong AS (
  SELECT case_id, shown - real AS diff, real
  FROM runs
  WHERE system = 'model_only' AND status = 'ok' AND shown <> real
)
SELECT CASE WHEN diff < 0 THEN 'too low' ELSE 'too high' END AS direction,
       COUNT(*)                                AS plans,
       ROUND(AVG(ABS(diff)), 2)                AS avg_gap,
       ROUND(MAX(ABS(diff)), 2)                AS max_gap,
       SUM(ABS(diff) > 0.10 * real)            AS off_by_over_10pct
FROM wrong
GROUP BY direction;

-- Q3. Do longer shopping lists go wrong more often?
SELECT CASE WHEN dishes <= 2 THEN '1-2 dishes'
            WHEN dishes = 3 THEN '3 dishes'
            ELSE '4+ dishes' END               AS menu_size,
       COUNT(*)                                AS plans,
       SUM(shown <> real)                      AS wrong,
       ROUND(100.0 * SUM(shown <> real) / COUNT(*)) AS wrong_pct
FROM runs
WHERE system = 'model_only' AND status = 'ok'
GROUP BY menu_size
ORDER BY menu_size;

-- Q4. The five biggest gaps, ranked with a window function.
SELECT * FROM (
  SELECT case_id, shown, real, ROUND(shown - real, 2) AS diff,
         RANK() OVER (ORDER BY ABS(shown - real) DESC) AS gap_rank
  FROM runs
  WHERE system = 'model_only' AND status = 'ok'
)
WHERE gap_rank <= 5
ORDER BY gap_rank;
