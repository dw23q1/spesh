# Spesh

Spesh turns the real specials at Coles (Sydney CBD) into cheap, healthy dinners every day. Set the number of people, protein and halal filters, choose Deals or Healthy, and add dishes to your list. Spesh merges them into one shopping list, and you can rate each dish after cooking it.

**Try it:** [dw23q1.github.io/spesh/?lang=en](https://dw23q1.github.io/spesh/?lang=en) (the app is available in English and Chinese)

The product plan is in [docs/PLAN.md](docs/PLAN.md).

## Quick start
```bash
python3 pipeline/generate.py        # build web/data/today.json from the sample data
python3 -m http.server 8000 -d web  # open http://localhost:8000
npm test                            # JS + Python tests
python3 scripts/build_demo.py       # bundle everything into dist/demo.html
npm run assistant                   # local version: adds a one-sentence input to the This week tab (needs a model service, see agent/llm.mjs)
```

How one-sentence planning works on the This week tab: the model only reads the request. Code handles the foods to leave out, picks the dishes and adds up the cost. The evaluation results and release decision are in [docs/evaluation/round-1.md](docs/evaluation/round-1.md).

## Development workflow
Every change goes through a PR, which Daniel reviews and merges into `main`. The rules are in [CLAUDE.md](CLAUDE.md). New features start with a spec based on [docs/specs/TEMPLATE.md](docs/specs/TEMPLATE.md).

- **Automated tests:** every PR runs `npm test` and a data consistency check. The result (✅ or ❌) appears at the bottom of the PR page.
- **Preview link:** every PR is published to `https://dw23q1.github.io/spesh/pr-preview/pr-<number>/`. A bot comments on the PR with a QR code, so the change can be checked on a phone. The preview is removed when the PR is closed.
- **Live site:** merging into `main` publishes to `https://dw23q1.github.io/spesh/`.

## Using real data
Use your own scraper (for example, a Hermes agent) to write `data/raw/coles_YYYY-MM-DD.csv` in the format described in [docs/DATA_FORMAT.md](docs/DATA_FORMAT.md), then run `scripts/daily.sh`. Apify also works: `APIFY_TOKEN=... scripts/daily.sh fetch`. For the first 4 weeks there is not enough price history, so specials are shown as unverified.

> Prices in the sample data (`pipeline/sample/`) are for demonstration only and are not real Coles prices. Nutrition values are estimates and must be checked against the original AFCD data before launch.

## Project structure
| Path | Purpose |
|---|---|
| `pipeline/sources.py` | Reads CSV/JSON from any scraper (format: [docs/DATA_FORMAT.md](docs/DATA_FORMAT.md)) |
| `pipeline/fetch_specials.py` | Optional: fetches prices with the Apify actor `clearpath/coles-scraper` |
| `pipeline/generate.py` | Matches ingredients, checks whether deals are real, works out nutrition and cost, ranks dishes and writes today.json |
| `pipeline/ingredients.json` | Ingredients → product matching rules + nutrition values |
| `pipeline/recipes_library.json` | Preset recipe templates |
| `web/` | Static, mobile-first web app with no build step |
| `scripts/daily.sh` | Entry point for the daily and weekly scheduled jobs |
