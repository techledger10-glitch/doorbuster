# Doorbuster — Black Friday, checked.

Doorbuster is a shopper's Black Friday deal finder: a static site of real deals, each one read on a
live Slickdeals deal page by the harvester in this repository (`fetch-deals.mjs`), which recorded the
sale price, the store's list price, the discount and the time it was checked. Every card shows the
product, the store, both prices, the discount, a verdict on whether it is really a deal, when the
price was checked and where it was read, and links out to the deal at the store.

The usual price on a card is the store's list price as the deal page showed it when checked;
Doorbuster did not verify an all-time low. When a list price is more than four times the sale price
the verdict says "Check the list" instead of calling it a true low, because such a list may be
inflated.

[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/techledger10-glitch/doorbuster/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/techledger10-glitch/doorbuster/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

## Run it

```sh
node serve.ts          # serves app/ at http://localhost:8080 (--port <n> for another port)
```

Open http://localhost:8080 in a browser, desktop or phone. The site is plain ES modules and CSS
under `app/` with no build step and no network request: the deals live in `app/data/deals.js`, and
nothing is fetched at run time.

## Rebuild the deal board

```sh
node fetch-deals.mjs   # harvests and re-checks live Slickdeals deal pages into app/data/deals.json
```

The harvester reads Slickdeals RSS feeds, opens each deal page, re-checks the sale price, the list
price and the savings against the live page, keeps only deals it could verify at a named store, and
classifies each title into a category with whole-word keyword rules. To turn a fresh
`app/data/deals.json` into the module the site runs, regenerate `app/data/deals.js` (one deal per
line) and delete the JSON, so the site holds its own data and fetches nothing.

## Take the screenshots

```sh
node shots.mjs         # renders app/ in headless Chromium into screenshots/ and writes shots.json
```

## Hand the entry in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/app, out/screenshots, out/dossier.json
```

`main.ts` copies `app/` and `screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR`, default
`/output`) and writes `dossier.json` with `buildDossier` from `vendor/makefun-frontend.ts`.

## Layout

- `app/index.html` — the shell: header, controls, results, footer
- `app/style.css` — the whole design: tokens, layout, cards, controls, phone layout
- `app/app.js` — bootstrap: the deal store, the controls, render and router wiring
- `app/filters.js` — pure filter functions (`filterDeals` and friends), no DOM
- `app/verdict.js` — pure verdict functions (`verdictOf`, `minutesAgo`): the honest deal signal
- `app/render.js` — DOM only: `renderDeals`, `renderStats`, `renderDetail`
- `app/router.js` — hash routes `#/` and `#/deal/<id>`
- `app/data/deals.js` — the deals (`DEALS`, `CHECKED_AT`, `SOURCES`), generated from the harvest
- `fetch-deals.mjs` — the harvester that found and checked the deals
- `shots.mjs` — the screenshot taker; `serve.ts` — the local static server; `main.ts` — the hand-in

## License

MIT, see [LICENSE](LICENSE).
