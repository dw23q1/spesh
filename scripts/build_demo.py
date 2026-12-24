"""Bundle web/ into one self-contained HTML file (dist/demo.html) for sharing a demo."""
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"

html = (WEB / "index.html").read_text(encoding="utf-8")
css = "\n".join((WEB / f).read_text(encoding="utf-8") for f in ("tokens.css", "styles.css", "motion.css"))
logic = (WEB / "js" / "logic.js").read_text(encoding="utf-8")
motion = (WEB / "js" / "motion.js").read_text(encoding="utf-8")
i18n = (WEB / "js" / "i18n.js").read_text(encoding="utf-8")
planner = (WEB / "js" / "planner.js").read_text(encoding="utf-8")
app = (WEB / "js" / "app.js").read_text(encoding="utf-8")
feed = json.loads((WEB / "data" / "today.json").read_text(encoding="utf-8"))

logic = re.sub(r"^export ", "", logic, flags=re.M)
i18n = re.sub(r"^export ", "", i18n, flags=re.M)
# motion.js becomes a namespace object so app.js can keep calling motion.xxx().
motion_names = re.findall(r"^export (?:async )?(?:function|const) (\w+)", motion, flags=re.M)
motion = re.sub(r"^export ", "", motion, flags=re.M)
motion = f"const motion = (() => {{\n{motion}\nreturn {{ {', '.join(motion_names)} }};\n}})();"
# planner.js gets the same treatment; it reads shoppingList from the inlined logic.js.
planner_names = re.findall(r"^export (?:function|const) (\w+)", planner, flags=re.M)
planner = re.sub(r"^import .*\n", "", re.sub(r"^export ", "", planner, flags=re.M), flags=re.M)
planner = f"const planner = (() => {{\n{planner}\nreturn {{ {', '.join(planner_names)} }};\n}})();"
app = re.sub(r"^import \{[^}]*\} from \"\./logic\.js\";\n", "", app, flags=re.S | re.M)
app = app.replace('import * as motion from "./motion.js";\n', "").replace('import * as planner from "./planner.js";\n', "")
app = re.sub(r"^import \{[^}]*\} from \"\./i18n\.js\";\n", "", app, flags=re.M)
# The single-file demo has no images folder; keep only remote stock photos.
for r in feed["recipes"]:
    if r.get("image") and not r["image"].startswith("https://"):
        r["image"] = None
feed_js = json.dumps(feed, ensure_ascii=False).replace("</", "<\\/")

html = html.replace('<link rel="stylesheet" href="tokens.css" />\n', "")
html = html.replace('<link rel="stylesheet" href="styles.css" />', f"<style>\n{css}\n</style>")
html = html.replace('  <link rel="stylesheet" href="motion.css" />\n', "")
html = html.replace("<script>window.__FEED__ = null;</script>", f"<script>window.__FEED__ = {feed_js};"
                    f"window.__SHARE_BASE__ = {json.dumps(os.environ.get('SHARE_BASE', ''))} || null;</script>")
html = html.replace('<script type="module" src="js/app.js"></script>',
                    f'<script type="module">\n{logic}\n{i18n}\n{motion}\n{planner}\n{app}\n</script>')
out = ROOT / "dist" / "demo.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(f"wrote {out} ({out.stat().st_size // 1024} KB)")
