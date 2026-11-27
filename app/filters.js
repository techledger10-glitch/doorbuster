import { confidenceOf, CONFIDENCE_RANK } from './verdict.js';

// Pure filter functions for Doorbuster. No DOM here: filterDeals takes the deals and the query and
// returns what matched, so the same logic can be tested without a page.

export const SORTS = [
  ['evidence', 'Best evidence'],
  ['discount', 'Biggest discount'],
  ['price-asc', 'Lowest price'],
  ['price-desc', 'Highest price'],
  ['checked', 'Recently checked'],
  ['score', 'Deal score'],
];

export const MIN_DISCOUNTS = [
  [0, 'Any'],
  [10, '10%+'],
  [20, '20%+'],
  [30, '30%+'],
  [40, '40%+'],
  [50, '50%+'],
];

// The query the controls hold: a search string, a set of categories, one store ('' for all),
// a minimum discount in percent and a sort key.
export function emptyQuery() {
  return { search: '', categories: new Set(), store: '', minDiscount: 0, sort: 'evidence' };
}

export function isFiltered(query) {
  return Boolean(
    query.search.trim() ||
    query.categories.size > 0 ||
    query.store ||
    query.minDiscount > 0 ||
    query.sort !== 'evidence',
  );
}

// Whole-word, case-insensitive terms: "oled" matches "OLED TV" but not "enfold".
function matchesSearch(deal, terms) {
  if (terms.length === 0) return true;
  const hay = `${deal.title} ${deal.store} ${deal.category}`.toLowerCase();
  return terms.every((term) => {
    const re = new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^a-z0-9])`, 'i');
    return re.test(hay);
  });
}

export function filterDeals(deals, query) {
  const terms = query.search.toLowerCase().split(/\s+/).map((t) => t.trim()).filter(Boolean);
  const list = deals.filter((deal) => {
    if (query.categories.size > 0 && !query.categories.has(deal.category)) return false;
    if (query.store && deal.store !== query.store) return false;
    if (query.minDiscount > 0 && deal.discount < query.minDiscount) return false;
    if (!matchesSearch(deal, terms)) return false;
    return true;
  });
  const sorted = [...list];
  const rank = (deal) => CONFIDENCE_RANK[confidenceOf(deal).label] ?? 0;
  switch (query.sort) {
    case 'price-asc': sorted.sort((a, b) => a.salePrice - b.salePrice); break;
    case 'price-desc': sorted.sort((a, b) => b.salePrice - a.salePrice); break;
    case 'checked': sorted.sort((a, b) => Date.parse(b.checkedAt) - Date.parse(a.checkedAt)); break;
    case 'score': sorted.sort((a, b) => (b.dealScore ?? 0) - (a.dealScore ?? 0)); break;
    case 'evidence':
      sorted.sort((a, b) => rank(b) - rank(a) || b.discount - a.discount);
      break;
    default: sorted.sort((a, b) => b.discount - a.discount || b.dealScore - a.dealScore); break;
  }
  return sorted;
}

// The chips naming the active filters, in a stable order, each with the field it clears.
export function activeFilters(query) {
  const out = [];
  if (query.search.trim()) out.push({ kind: 'search', label: `“${query.search.trim()}”`, value: query.search.trim() });
  for (const category of [...query.categories].sort()) out.push({ kind: 'category', label: category, value: category });
  if (query.store) out.push({ kind: 'store', label: query.store, value: query.store });
  if (query.minDiscount > 0) out.push({ kind: 'minDiscount', label: `${query.minDiscount}%+ off`, value: query.minDiscount });
  if (query.sort !== 'evidence') {
    const sort = SORTS.find(([key]) => key === query.sort);
    out.push({ kind: 'sort', label: `sorted: ${sort ? sort[1] : query.sort}`, value: query.sort });
  }
  return out;
}

export function countsBy(deals, key) {
  const counts = new Map();
  for (const deal of deals) counts.set(deal[key], (counts.get(deal[key]) ?? 0) + 1);
  return counts;
}
