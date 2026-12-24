"""Load the saved evaluation records into SQLite and run totals.sql. No model needed.  python3 docs/analysis/run.py"""
import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FILES = {("first 48", "model_only"): "round1_end2end", ("first 48", "hybrid"): "round1_model",
         ("held-out 20", "model_only"): "holdout_end2end", ("held-out 20", "hybrid"): "holdout_model"}


def rows():
    for (batch, system), name in FILES.items():
        for r in json.loads((ROOT / "eval/results" / f"{name}.json").read_text())["rows"]:
            has_menu = r["status"] == "ok" and bool(r["dishes"])
            gap = re.search(r"shows \$([\d.]+), really \$([\d.]+)", " ".join(r["detail"]))
            shown = float(gap[1]) if gap else r["total"]
            real = float(gap[2]) if gap else r["total"]
            assert bool(gap) == ("B2" in r["failed"]), r["id"]
            yield batch, r["id"], system, "ok" if has_menu else "no_menu", len(r["dishes"]), shown, real


db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE runs (batch TEXT, case_id TEXT, system TEXT, status TEXT, dishes INT, shown REAL, real REAL)")
db.executemany("INSERT INTO runs VALUES (?,?,?,?,?,?,?)", rows())
for part in (ROOT / "docs/analysis/totals.sql").read_text().split(";"):
    if "SELECT" not in part:
        continue
    print(re.search(r"-- (Q\d\. .*)", part)[1])
    cur = db.execute(part)
    print("  " + " | ".join(c[0] for c in cur.description))
    for r in cur:
        print("  " + " | ".join(map(str, r)))
    print()
