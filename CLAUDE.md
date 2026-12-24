# CLAUDE.md — Spesh

Rules for any AI (or person) working in this repository. Read this page before touching the code.

## What the project is
Every day, Spesh builds a cheap, healthy menu from the specials at Coles Sydney CBD (postcode 2000). Users filter by number of people, protein per serve and halal, and choose Deals or Healthy. They add dishes to their list, get one merged shopping list, cook from the step-by-step method and rate the result. The product rules are in [docs/PLAN.md](docs/PLAN.md).

## Architecture
```
price scraping (Daniel's Hermes agent, or optional Apify) → data/raw/coles_YYYY-MM-DD.csv|json
pipeline/generate.py → match ingredients, check for real deals, work out nutrition and cost, rank → web/data/today.json
web/ (static site, no build step) → downloads today.json; filters, preferences and the list all stay in the phone's localStorage
```
- `pipeline/sources.py`: reads CSV/JSON from any scraper. [docs/DATA_FORMAT.md](docs/DATA_FORMAT.md) defines the format.
- `pipeline/fetch_specials.py`: optional Apify fetch; needs `APIFY_TOKEN`.
- `web/js/logic.js`: pure functions (filtering, ranking, shopping list, share encoding). All testable logic goes here; `web/js/app.js` only handles the interface.
- `web/js/i18n.js`: Chinese and English ([docs/specs/english.md](docs/specs/english.md)). Always write interface text as `tr("<Chinese text>")` and add the English to the `EN` dictionary. English recipe steps go in `stepsEn` in `recipes_library.json`, and English pantry names in `pipeline/pantry_en.json`. Tests fail if anything is missing. The official names (Spesh, and its Chinese name) are changed only in `BRANDS`.
- Only the Python standard library and native browser JS; no third-party runtime dependencies. Before adding one, explain why in the PR.

## Commands
```bash
npm test                          # all tests: node --test + pytest
python3 pipeline/generate.py      # rebuild web/data/today.json from the sample data
python3 scripts/check_feed.py     # used by CI: does today.json match the pipeline output?
python3 -m http.server 8000 -d web
python3 scripts/build_demo.py     # single-file demo → dist/demo.html
```
After changing `pipeline/` or `pipeline/*.json`, you must run `generate.py` again and commit the new `today.json`, or CI will fail.

## Working rules
1. **Every change goes through a PR** into `main`, which Daniel reviews and merges. Do not push directly to main or rewrite the history of someone else's branch.
2. **Spec before code:** for a feature, first write `docs/specs/<feature-name>.md` from [docs/specs/TEMPLATE.md](docs/specs/TEMPLATE.md), with clear acceptance criteria. Link the spec in the PR description and check each criterion.
3. **Small PRs:** one PR does one thing, ideally within a few hundred lines.
4. **Tests:** a logic change must add or change tests. For key logic (real deals, protein and price calculations, shopping list merging, future subscription access), the rules Daniel wrote in Chinese decide the test cases. Do not change what a test expects just to make it pass.
5. **Previews:** every PR is published automatically to `https://dw23q1.github.io/spesh/pr-preview/pr-<number>/`, where Daniel checks it on a phone. Paths in the web app must be relative (`data/today.json`, not `/data/today.json`), or the preview will not load.
6. **Secrets go only in GitHub Secrets** (for example, `APIFY_TOKEN`), never in code, commits, PR descriptions or chat. `.env` is already in `.gitignore`.
7. **Honest data:** the sample data (`pipeline/sample/`) uses demonstration prices, and the interface must say so. Nutrition values are estimates and must be checked against the original AFCD data before launch. Never make up prices or nutrition data.
8. Do not scrape Coles login or cart endpoints; only link to products.
9. Write everything shown on GitHub in English: README, docs, PR titles and descriptions, code comments and commit messages. The app interface stays bilingual (Chinese and English).

## Before you call a task done
- `npm test` and `python3 scripts/check_feed.py` both pass.
- If the interface changed, check it at phone width (390px).
- The PR description says what changed, which spec it follows and how to check it (what to tap in the preview).
