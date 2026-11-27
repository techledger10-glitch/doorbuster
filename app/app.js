// Bootstrap: build the store of deals from data/deals.js, wire the controls, and hand the routes to
// the router. Rendering lives in render.js, filtering in filters.js, verdicts in verdict.js.

import { DEALS, CHECKED_AT, SOURCES } from './data/deals.js';
import { emptyQuery, isFiltered, filterDeals, activeFilters, countsBy, SORTS, MIN_DISCOUNTS } from './filters.js';
import { verdictOf, minutesAgo, checkedAtLabel } from './verdict.js';
import { renderDeals, renderStats, renderDetail } from './render.js';
import { startRouter, dealHash } from './router.js';

const grid = document.getElementById('grid');
const detail = document.getElementById('detail');
const controls = document.getElementById('controls');
const resultsLine = document.getElementById('results');
const statsEl = document.getElementById('stats');
const footNote = document.getElementById('foot-note');

const query = emptyQuery();
const storeCounts = countsBy(DEALS, 'store');
const categoryCounts = countsBy(DEALS, 'category');
const now = Date.now();

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---------- stats line and footer ----------

renderStats(
  { deals: DEALS.length, stores: storeCounts.size, checkedLabel: checkedAtLabel(CHECKED_AT) },
  statsEl,
);
footNote.textContent = '';
const fb = el('b', '', `${DEALS.length} deals`);
footNote.append(
  fb,
  document.createTextNode(
    ` from ${storeCounts.size} stores, each price read on a ${SOURCES.join(', ')} deal page at ${checkedAtLabel(CHECKED_AT)} — ${minutesAgo(CHECKED_AT, now)}.`,
  ),
);

// ---------- controls ----------

function row(labelText) {
  const r = el('div', 'controls-row');
  r.append(el('span', 'ctl-label', labelText));
  return r;
}

function buildControls() {
  controls.textContent = '';

  // Search
  const searchRow = row('Search');
  const search = el('label', 'search');
  const icon = el('span', 'search-ico', '⌕');
  icon.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Search deals — try OLED, drill, LEGO';
  input.setAttribute('aria-label', 'Search deals');
  input.value = query.search;
  input.addEventListener('input', () => {
    query.search = input.value;
    apply();
  });
  search.append(icon, input);
  searchRow.append(search);

  // Sort + store + clear on the same row
  const sortRow = row('Sort');
  const sortSelect = document.createElement('select');
  sortSelect.setAttribute('aria-label', 'Sort deals');
  for (const [key, label] of SORTS) {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = label;
    if (key === query.sort) opt.selected = true;
    sortSelect.append(opt);
  }
  sortSelect.addEventListener('change', () => {
    query.sort = sortSelect.value;
    apply();
  });
  const storeSelect = document.createElement('select');
  storeSelect.setAttribute('aria-label', 'Filter by store');
  const allOpt = document.createElement('option');
  allOpt.value = '';
  allOpt.textContent = `All stores (${DEALS.length})`;
  storeSelect.append(allOpt);
  for (const [store, count] of [...storeCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    const opt = document.createElement('option');
    opt.value = store;
    opt.textContent = `${store} (${count})`;
    storeSelect.append(opt);
  }
  storeSelect.value = query.store;
  storeSelect.addEventListener('change', () => {
    query.store = storeSelect.value;
    apply();
  });
  const clearBtn = el('button', 'clear-btn', 'Clear filters');
  clearBtn.type = 'button';
  clearBtn.hidden = !isFiltered(query);
  clearBtn.addEventListener('click', () => {
    Object.assign(query, emptyQuery());
    input.value = '';
    sortSelect.value = query.sort;
    storeSelect.value = '';
    buildControls();
    apply();
  });
  sortRow.append(sortSelect, storeSelect, clearBtn);

  // Category chips
  const catRow = row('Category');
  const chips = el('div', 'chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Filter by category');
  for (const [category, count] of [...categoryCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    const chip = el('button', 'chip', category);
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(query.categories.has(category)));
    const n = el('span', 'n', String(count));
    chip.append(n);
    chip.addEventListener('click', () => {
      if (query.categories.has(category)) query.categories.delete(category);
      else query.categories.add(category);
      chip.setAttribute('aria-pressed', String(query.categories.has(category)));
      apply();
    });
    chips.append(chip);
  }
  catRow.append(chips);

  // Minimum discount segmented buttons
  const discRow = row('Discount');
  const seg = el('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', 'Minimum discount');
  for (const [min, label] of MIN_DISCOUNTS) {
    const chip = el('button', 'chip', label);
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(query.minDiscount === min));
    chip.addEventListener('click', () => {
      query.minDiscount = min;
      for (const other of seg.children) other.setAttribute('aria-pressed', String(other === chip));
      apply();
    });
    seg.append(chip);
  }
  discRow.append(seg);

  controls.append(searchRow, sortRow, catRow, discRow);
}

// ---------- results line ----------

function renderResultsLine(list) {
  resultsLine.textContent = '';
  const strong = el('strong', '', `Showing ${list.length} of ${DEALS.length} deals`);
  resultsLine.append(strong);
  const filters = activeFilters(query);
  for (const f of filters) {
    const chip = el('span', 'filter-chip');
    chip.append(document.createTextNode(f.label));
    const btn = el('button', '', '×');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Remove filter ${f.label}`);
    btn.addEventListener('click', () => {
      if (f.kind === 'search') {
        query.search = '';
        const input = controls.querySelector('input[type="search"]');
        if (input) input.value = '';
      } else if (f.kind === 'category') query.categories.delete(f.value);
      else if (f.kind === 'store') query.store = '';
      else if (f.kind === 'minDiscount') query.minDiscount = 0;
      else if (f.kind === 'sort') query.sort = 'discount';
      buildControls();
      apply();
    });
    chip.append(btn);
    resultsLine.append(chip);
  }
}

// ---------- views ----------

function showList() {
  document.title = 'Doorbuster — Black Friday, checked';
  controls.hidden = false;
  resultsLine.hidden = false;
  grid.hidden = false;
  detail.hidden = true;
  detail.textContent = '';
  const list = filterDeals(DEALS, query);
  renderResultsLine(list);
  renderDeals(list, grid, now);
}

function showDetail(id) {
  const deal = DEALS.find((d) => d.id === id);
  document.title = deal ? `${deal.title} — Doorbuster` : 'Deal not found — Doorbuster';
  controls.hidden = true;
  resultsLine.hidden = true;
  grid.hidden = true;
  grid.textContent = '';
  detail.hidden = false;
  const more = deal
    ? DEALS.filter((d) => d.category === deal.category && d.id !== deal.id)
        .sort((a, b) => b.discount - a.discount)
        .slice(0, 3)
    : [];
  renderDetail(deal, detail, { now, more });
  window.scrollTo(0, 0);
}

function apply() {
  const route = (location.hash || '#/').replace(/^#/, '');
  if (route.startsWith('/deal/')) return; // detail view ignores the list filters
  const clearBtn = controls.querySelector('.clear-btn');
  if (clearBtn) clearBtn.hidden = !isFiltered(query);
  showList();
}

buildControls();
startRouter((route) => {
  if (route.name === 'deal') showDetail(route.id);
  else showList();
});

// Set from the URL for screenshot runs: ?q=oled&cat=TV&min=30 applies filters before the first paint.
(function fromUrl() {
  const params = new URLSearchParams(location.search);
  const q = params.get('q');
  const cat = params.get('cat');
  const store = params.get('store');
  const min = params.get('min');
  const sort = params.get('sort');
  if (q) query.search = q;
  if (cat) for (const c of cat.split(',')) if (categoryCounts.has(c)) query.categories.add(c);
  if (store && storeCounts.has(store)) query.store = store;
  if (min && MIN_DISCOUNTS.some(([m]) => String(m) === min)) query.minDiscount = Number(min);
  if (sort && SORTS.some(([k]) => k === sort)) query.sort = sort;
  buildControls();
  apply();
})();
