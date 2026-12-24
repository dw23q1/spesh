# Spec: English version + official Chinese and English names

## 1. Why
The target users are in Sydney, and many of them do not read Chinese (local couples, international students' housemates, partners who don't know Chinese). The whole app is only in Chinese, so someone who receives a shared menu may not understand it. Daniel asked for an English version and for official Chinese and English names to replace the working title, "Supermarket Assistant".

## 2. User stories
- As someone who does not read Chinese, I open the link and see the interface, dish names and methods in English.
- As the Chinese speaker in a couple, I use Chinese and my partner uses English, and we can both read a shared menu.
- As a Chinese speaker whose phone is set to English, I can switch back to Chinese in one tap.

## 3. In scope
- **Official names:** 慧吃 (Huì Chī) in Chinese, which combines the character for "wise" with "eat" and sounds like "knows how to eat"; Spesh in English (from the Australian "on spesh", meaning on special). Both are set in one place, `BRANDS` in `web/js/i18n.js`, so a future rename is a single change.
- **Choosing the language:**
  1. If the URL has `?lang=en` or `?lang=zh`, use it and remember it (handy for previews and sharing).
  2. Otherwise use the language last chosen by hand (stored on the phone in `sa.v1.lang`).
  3. If there is neither, follow the phone's language: Chinese (zh-*) → Chinese, anything else → English.
- **Where to switch:** a Chinese / English control at the top of the Me page and in the first-launch welcome dialog. The page reloads after switching.
- **All interface text** has English: home page, filters, dish cards, details, cooking steps, ratings, list, shopping list, This week, Me, membership dialogs, sharing text and messages.
- **Data** has English: dish names (already done), method steps, pantry items, ingredient names, cuisine and course tags, and the store name. `pipeline/generate.py` writes them to `today.json` (`stepsEn`, `pantryEn`, `en` for products, `en` for tags, `storeEn`).
- Dates follow the language (for example, "19 December" in English).
- Shared links keep the other person's own language: `lang` is not written into the link.

## 4. Out of scope
- A third language.
- Translating Coles product names (they are already in English).
- Machine translation: all English is written by hand in the dictionary, and tests fail if anything is missing.
- Changes to prices, ranking, nutrition calculations or membership rules.
- Renaming the repository: Daniel does this in the GitHub settings (`supermarket-assistant` → `spesh`), and the URL becomes `https://dw23q1.github.io/spesh/`. All paths in the web app are relative, so the code does not change; URLs in docs and comments are already updated. GitHub does not redirect the old Pages URL to the new one.

## 5. Rules and calculations

| Case | Input | Expected result |
|---|---|---|
| URL parameter comes first | `?lang=en`, zh saved on the phone | English, and en is saved |
| Saved choice | No parameter, zh saved, system in English | Chinese |
| System in Chinese | No parameter or saved choice, `navigator.language = zh-CN` | Chinese |
| System in another language | No parameter or saved choice, `en-AU` / `ko-KR` | English |
| Invalid parameter | `?lang=fr` | Ignored; the next rule applies |
| Sentence with a variable | The "added n dishes" key with `{n: 3}`, in English | `Added 3 dishes` |
| Singular and plural | Same, with `n = 1` | `Added 1 dish` |
| Chinese stays as written | `tr(key, vars)` in Chinese mode | Only replaces variables; does not use the dictionary |
| Missing from the dictionary | Key not in the dictionary, in English mode | Shows the Chinese text (no error), but the tests fail |

The tests make sure that `app.js` contains no Chinese outside comments and `tr("…")`; that every `tr("…")` key, filter label and nutrient name is in the English dictionary; that every dish has as many English steps as Chinese ones; and that every ingredient, pantry item and tag has an English name.

## 6. Interface
- The layout does not change. English is usually longer than Chinese, so buttons and labels use short words (such as "Deals" and "Healthy").
- One row under the title on Me: a Chinese | English language control (segmented buttons in the same style as the deal switch on the home page).
- Welcome dialog title: "Welcome to Spesh" (the Chinese version uses the Chinese name).
- Browser title: "Spesh · What's for dinner" (with a matching Chinese version).

## 7. Acceptance criteria (Daniel checks each one in the phone preview)
- [ ] With `?lang=en` added to the preview URL, the home page, filters and dish cards are all in English, including dish names.
- [ ] On a dish's page, the ingredients, pantry items, method and nutrition notes are in English.
- [ ] After tapping "Start cooking", every step and the final rating dialog are in English.
- [ ] After adding a few dishes, the shopping list, real-deal notes and total are in English.
- [ ] Me can switch back to Chinese. The whole page changes and is still in Chinese when reopened.
- [ ] In Chinese mode all text is the same as before, except that the working title is replaced by the new Chinese name.
- [ ] At 390px, English text does not push buttons out of place or wrap badly.

## 8. Data and privacy
The language choice is stored only on the phone (`sa.v1.lang`) and is not uploaded.

## 9. Open questions
- Name: Daniel confirmed 慧吃 / Spesh on 2026-12-19 (choosing the character for "wise"). Trade marks and domains have not been checked in the official databases yet; check IP Australia (ATMOSS) and domain registries before the official launch.
- New Chinese text in PRs 9–14, which are still under review, will get English after they are merged (the tests show what is missing).
