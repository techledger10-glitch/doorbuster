# Doorbuster — Black Friday, checked.

Doorbuster is a shopper's Black Friday deal finder: a static site of real deals, each one read on a
live Slickdeals deal page by the harvester in this repository (`fetch-deals.mjs`), which recorded the
sale price, the store's list price, the discount and the time it was checked. Every card shows the
product, the store, both prices, the discount, a verdict on whether it is really a deal, when the
price was checked and where it was read, and links out to the deal at the store.

The usual price on a card is the store's list price as the deal page showed it when checked;
Doorbuster did not verify an all-time low, and it has no price history to check one against.

## What Doorbuster cannot know

Doorbuster has no price history and no second store to compare against: the only prices it holds are
the sale price and the list price a deal page showed when it was checked. So it can tell a steep
discount from a thin one, and a vouched-for deal from an unvouched one, but it cannot prove a price is
the lowest the product has ever sold for. The copy on every card and deal page says so, and no label
claims an all-time low. A price-history feed or a second retailer's price for the same product would
settle it; neither is reachable from this entry's sources.

## How the verdict is decided

Two signals, both read from the deal page, and neither one alone:

1. **The discount against the list price.** Under 10% is thin, 20% solid, 35% strong, 50% steep. When
   the list price is more than four times the sale price the list itself looks inflated, so the verdict
   says "Check the list" and the discount is not treated as evidence of anything.
2. **The crowd's vote.** Slickdeals carries a deal score and a comment count on each deal page. The front
   page is pre-filtered — every deal on this board scores between 90 and 154 — so "well received" sits at
   the top of that range (130 points and 120 comments), not at an absolute 30 or 100.

Read together they give the label shown on each card and, with its reason, in "Why this verdict" on the
deal page: **Steep, crowd agrees** (a steep discount the crowd backs — still not proof of a low price, because there is no price history), **Steep, but unproven** (steep and nobody
vouched), **Unproven** (the list looks inflated), **A solid deal, well received**, **A modest saving**.
The board opens sorted by that evidence, not by the biggest number in the badge.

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
node fetch-deals.mjs   # harvests live Slickdeals deal pages and rewrites app/data/deals.js
```

The harvester reads Slickdeals RSS feeds, opens each deal page, re-checks the sale price, the list
price and the savings against the live page, keeps only deals it could verify at a named store,
classifies each title into a category, and writes `app/data/deals.js` itself — one deal per line —
so one command refreshes the board. The site holds its own data and fetches nothing at run time.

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
- `app/verdict.js` — pure verdict functions (`verdictOf`, `communityOf`, `confidenceOf`, `minutesAgo`): the honest deal signal
- `app/render.js` — DOM only: `renderDeals`, `renderStats`, `renderDetail`
- `app/router.js` — hash routes `#/` and `#/deal/<id>`
- `app/data/deals.js` — the deals (`DEALS`, `CHECKED_AT`, `SOURCES`), generated from the harvest
- `fetch-deals.mjs` — the harvester that found and checked the deals
- `shots.mjs` — the screenshot taker; `serve.ts` — the local static server; `main.ts` — the hand-in

## License

MIT, see [LICENSE](LICENSE).
