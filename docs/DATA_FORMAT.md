# Price data format (for any scraper)

The pipeline does not care who collects the prices. A Hermes agent, Apify or a hand-made file all work, as long as the output follows the format below and goes into `data/raw/` with a filename starting with `coles_`, for example `data/raw/coles_2026-12-10.csv`. `scripts/daily.sh` automatically picks the newest file.

**CSV** (header in the first row) and **JSON** (an array of objects, or `{"items": [...]}`) are supported. Field names can be snake_case or camelCase.

## Fields

| Field | Required | Example | Notes |
|---|---|---|---|
| `name` | ✅ | `RSPCA Approved Chicken Breast Fillets` | Product name exactly as shown on the Coles website (used to match ingredients) |
| `price` | ✅ | `11.00` | Current price in Australian dollars; a leading `$` is fine |
| `size` | ✅ | `1kg`, `500g`, `2L`, `12 pack`, `each ~350g` | Pack size, used to work out the unit price; products without it are skipped |
| `was_price` | When discounted | `14.50` | The "was" price shown on the website; leave blank if there is no discount |
| `is_on_special` | Recommended | `true` / `false` | If blank, a product with a `was_price` counts as on special |
| `url` | Recommended | `https://www.coles.com.au/product/...` | Product page link, used by "View at Coles" in the app |
| `id` | Recommended | `8150288` | Coles product number (the digits at the end of the product link). Used to follow one product's price over time; if blank, one is generated from the name and size |
| `date` | Recommended | `2026-12-10` | Date collected; saved in the price history |
| `store` | Optional | `Coles Sydney Central` | Store name |
| `brand` | Optional | `Coles` | |
| `unit_price` | Optional | `11.00` | Unit price shown on the website; the pipeline works out its own from `price` and `size` |
| `offer` | Optional | `Save $3.50` | Promotion text |

Rows without `name` or `price` are skipped, and the run reports how many were skipped. If `was_price` is not higher than `price`, the product is treated as not discounted.

## Which products to collect

There is no need to scrape the whole site, only enough to cover the ingredients used in the recipes. This command prints the list of search terms:

```bash
python3 pipeline/fetch_specials.py --dry-run   # searchTerms in the output are the keywords to search for
```

Collect 10–15 results per keyword, **both on special and at full price**. Recipe costs need a price for every ingredient, and checking for real deals needs a history of regular prices.

## Example prompt for Hermes

> Open coles.com.au and set the store to Sydney CBD (postcode 2000). Search for each keyword below. For the first 15 products, record name, price, was_price, size, is_on_special, url, id (the digits at the end of the product link) and today's date as date. Save them as CSV in `data/raw/coles_YYYY-MM-DD.csv`, with the header `id,name,brand,size,price,was_price,is_on_special,url,store,date` in the first row. Keywords: … (paste searchTerms)

Example file: [`pipeline/sample/coles_specials_sample.csv`](../pipeline/sample/coles_specials_sample.csv) (demonstration prices).

## Weekly routine

1. On Wednesday morning (Coles specials change on Wednesdays), Hermes collects the prices and saves them to `data/raw/`.
2. Run `scripts/daily.sh`. It builds `web/data/today.json` and adds the new prices to `data/price_history.json`.
3. The checks for real deals and inflated "was" prices only work fully after 4 weeks of history.

Apify still works: `APIFY_TOKEN=... scripts/daily.sh fetch`.
