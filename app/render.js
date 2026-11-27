// DOM only: renderDeals, renderStats, renderDetail. Every function takes data and an element and
// writes markup; nothing here reads the controls or the location. A missing field is simply not
// rendered — no empty rows, no "N/A" placeholders.

import { money, percent, verdictOf, communityOf, confidenceOf, minutesAgo } from './verdict.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function monogram(store) {
  const words = String(store).split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 2) : String(store).slice(0, 2);
  return letters.toUpperCase();
}

function verdictChip(deal, now) {
  const v = verdictOf(deal);
  const chip = el('span', `verdict tone-${v.tone}`);
  const dot = document.createElement('span');
  dot.className = 'dot';
  chip.append(dot, document.createTextNode(v.label));
  chip.title = v.reason;
  return chip;
}

// The combined signal: the discount against the list price, read with the crowd's vote on the deal.
function confidenceChip(deal) {
  const c = confidenceOf(deal);
  const chip = el('span', `verdict tone-${c.tone}`);
  const dot = document.createElement('span');
  dot.className = 'dot';
  chip.append(dot, document.createTextNode(c.label));
  chip.title = c.reason;
  return chip;
}

// A deal card. The whole card links to the deal page, so the store link is an <a href> only.
function dealCard(deal, now) {
  const card = el('article', 'card');
  card.dataset.id = deal.id;

  const top = el('div', 'card-top');
  if (deal.category) top.append(el('span', 'eyebrow', deal.category));
  if (deal.store) {
    const store = el('span', 'store');
    store.append(el('span', 'monogram', monogram(deal.store)), document.createTextNode(deal.store));
    top.append(store);
  }
  card.append(top);

  if (deal.title) card.append(el('h3', 'card-title', deal.title));

  const priceRow = el('div', 'price-row');
  if (deal.salePrice !== undefined && deal.salePrice !== null) priceRow.append(el('span', 'sale', money(deal.salePrice)));
  if (deal.usualPrice !== undefined && deal.usualPrice !== null) priceRow.append(el('span', 'usual', money(deal.usualPrice)));
  card.append(priceRow);

  const mid = el('div');
  mid.style.display = 'flex';
  mid.style.gap = '8px';
  mid.style.alignItems = 'center';
  mid.style.flexWrap = 'wrap';
  if (deal.discount !== undefined && deal.discount !== null) mid.append(el('span', 'badge-off', percent(deal.discount)));
  mid.append(verdictChip(deal, now));
  mid.append(confidenceChip(deal));
  card.append(mid);

  const crowd = el('div', 'card-crowd', communityOf(deal).detail);
  card.append(crowd);

  const meta = el('div', 'card-meta');
  if (deal.checkedAt) meta.append(el('span', '', `checked ${minutesAgo(deal.checkedAt, now)}`));
  if (deal.sourceName) {
    const src = el('span', 'source-line');
    const b = el('b', '', deal.sourceName);
    src.append(b, document.createTextNode(' · deal page'));
    meta.append(src);
  }
  if (meta.childNodes.length) card.append(meta);

  if (deal.link && deal.store) {
    const cta = el('span', 'card-cta', `View at ${deal.store} →`);
    card.append(cta);
    const a = document.createElement('a');
    a.href = deal.link;
    a.target = '_blank';
    a.rel = 'noopener';
    a.style.cssText = 'position:absolute;inset:0;border-radius:inherit;';
    a.setAttribute('aria-label', `${deal.title} at ${deal.store}`);
    card.style.position = 'relative';
    card.append(a);
  }
  return card;
}

// renderDeals(list, el) — the grid. `now` is injectable for the "checked … ago" line.
export function renderDeals(list, container, now = Date.now()) {
  container.textContent = '';
  if (!list.length) {
    const empty = el('div', 'empty');
    empty.append(el('h2', '', 'No deals match those filters'));
    empty.append(el('p', '', 'Loosen a filter — drop the search term, a category or the discount floor — to see more of the board.'));
    container.append(empty);
    return;
  }
  const frag = document.createDocumentFragment();
  for (const deal of list) frag.append(dealCard(deal, now));
  container.append(frag);
}

// renderStats({ deals, stores, checkedAt }, el) — the live line under the masthead.
export function renderStats(stats, container) {
  container.textContent = '';
  const b = el('b', '', String(stats.deals));
  container.append(b, document.createTextNode(` deals · `));
  const s = el('b', '', String(stats.stores));
  container.append(s, document.createTextNode(` stores · checked `));
  const t = el('b', '', stats.checkedLabel || '');
  container.append(t);
}

// renderDetail(deal, el, { now, more }) — the #/deal/<id> page body.
export function renderDetail(deal, container, opts = {}) {
  const now = opts.now ?? Date.now();
  const more = opts.more ?? [];
  container.textContent = '';
  if (!deal) {
    const wrap = el('div', 'detail');
    wrap.append(el('h1', 'detail-title', 'Deal not on the board'));
    const back = el('a', 'back', '← All deals');
    back.href = '#/';
    wrap.append(back);
    container.append(wrap);
    return;
  }
  const v = verdictOf(deal);
  const wrap = el('div', 'detail');

  const back = el('a', 'back', '← All deals');
  back.href = '#/';
  wrap.append(back);

  const head = el('div', 'detail-head');
  const left = el('div');
  if (deal.category) left.append(el('span', 'eyebrow', deal.category));
  if (deal.title) left.append(el('h1', 'detail-title', deal.title));
  if (deal.store) {
    const store = el('span', 'detail-store');
    store.append(el('span', 'monogram', monogram(deal.store)), document.createTextNode(deal.store));
    left.append(store);
  }
  head.append(left);
  head.append(verdictChip(deal, now));
  wrap.append(head);

  const price = el('div', 'price-block');
  if (deal.salePrice != null) price.append(el('span', 'sale', money(deal.salePrice)));
  if (deal.usualPrice != null) price.append(el('span', 'usual', money(deal.usualPrice)));
  if (deal.discount != null) price.append(el('span', 'badge-off', percent(deal.discount)));
  if (deal.salePrice != null && deal.usualPrice != null) {
    const save = deal.usualPrice - deal.salePrice;
    const line = el('span', 'save-line');
    line.append(el('b', '', `You save ${money(save)}`));
    if (deal.discount != null) line.append(document.createTextNode(` (${Math.round(deal.discount)}% off the list price)`));
    price.append(line);
  }
  wrap.append(price);

  const vp = el('div', `verdict-panel tone-${v.tone}`);
  vp.append(verdictChip(deal, now));
  const reason = el('p', 'verdict-reason');
  reason.append(document.createTextNode(v.reason + ' '));
  const muted = el('span', 'muted', 'The usual price is the store\u2019s list price as the deal page showed it when checked; Doorbuster did not verify an all-time low.');
  reason.append(muted);
  vp.append(reason);
  wrap.append(vp);

  const why = el('section', 'panel');
  why.append(el('h2', '', 'Why this verdict'));
  const list = el('ul', 'why-list');
  const priceRow = el('li');
  priceRow.append(el('b', '', `${Math.round(deal.discount)}% off the list price`));
  priceRow.append(document.createTextNode(` — the sale price is ${money(deal.salePrice)} against the store's list price of ${money(deal.usualPrice)}.`));
  list.append(priceRow);
  const c = communityOf(deal);
  const crowdRow = el('li');
  crowdRow.append(el('b', '', c.label));
  crowdRow.append(document.createTextNode(` — ${c.detail}.`));
  list.append(crowdRow);
  const both = el('li');
  both.append(el('b', '', confidenceOf(deal).label));
  both.append(document.createTextNode(` — ${confidenceOf(deal).reason}`));
  list.append(both);
  why.append(list);
  wrap.append(why);

  const panel = el('section', 'panel');
  panel.append(el('h2', '', 'Where this price was read'));
  if (deal.evidence) panel.append(el('blockquote', 'evidence', deal.evidence));
  const meta = el('p', 'source-meta');
  if (deal.sourceName) meta.append(document.createTextNode(`Read on `), el('b', '', deal.sourceName));
  if (deal.checkedAt) meta.append(document.createTextNode(`, checked ${minutesAgo(deal.checkedAt, now)} (${deal.checkedAt})`));
  if (deal.sourceUrl) {
    meta.append(document.createTextNode(' · '));
    const a = el('a', '', 'open the deal page');
    a.href = deal.sourceUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    meta.append(a);
  }
  panel.append(meta);
  wrap.append(panel);

  const ctaRow = el('div', 'cta-row');
  if (deal.link && deal.store) {
    const go = el('a', 'btn-go', `Go to the deal at ${deal.store} →`);
    go.href = deal.link;
    go.target = '_blank';
    go.rel = 'noopener';
    ctaRow.append(go);
  }
  if (deal.dealScore != null || deal.comments != null) {
    const parts = [];
    if (deal.dealScore != null) parts.push(`deal score ${deal.dealScore}`);
    if (deal.comments != null) parts.push(`${deal.comments} comments on the deal page`);
    parts.push('the button opens the store through Slickdeals\u2019 link');
    ctaRow.append(el('span', 'cta-note', parts.join(' · ')));
  }
  wrap.append(ctaRow);

  if (more.length) {
    const moreSec = el('section', 'more');
    moreSec.append(el('h2', '', `More in ${deal.category || 'this category'}`));
    const grid = el('div', 'grid');
    for (const d of more) grid.append(dealCard(d, now));
    moreSec.append(grid);
    wrap.append(moreSec);
  }
  container.append(wrap);
}
