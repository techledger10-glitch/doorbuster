// The honest "is this really a deal" signal. Pure functions, no DOM.
//
// A deal's usual price is the store's list price as the Slickdeals deal page showed it when the price
// was checked. Doorbuster did not verify an all-time low, so the verdict only says how steep the
// discount against that list price is — and it says so in words. When the list price is more than
// four times the sale price, the list itself looks inflated, and the verdict says to check it
// instead of calling the deal a true low.

export const CAUTION_RATIO = 4;

const BANDS = [
  [50, 'Steep'],
  [35, 'Strong'],
  [20, 'Solid'],
  [10, 'Modest'],
];

const TONES = {
  Steep: 'good',
  Strong: 'good',
  Solid: 'warm',
  Modest: 'mild',
  Thin: 'mild',
  'Check the list': 'caution',
};

export function money(amount) {
  return '$' + Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function percent(discount) {
  // A true minus sign, not a hyphen, so the badge reads as a discount.
  return `‑${Math.round(discount)}%`;
}

// verdictOf(deal) -> { label, tone, score, reason }
// score ranks the labels for sorting and for "the biggest discount" picks: caution sorts lowest,
// because an inflated list is the weakest evidence of a real saving.
export function verdictOf(deal) {
  const sale = Number(deal.salePrice);
  const usual = Number(deal.usualPrice);
  const discount = Number(deal.discount);
  if (Number.isFinite(sale) && Number.isFinite(usual) && usual >= CAUTION_RATIO * sale && usual > 0 && sale > 0) {
    return {
      label: 'Check the list',
      tone: TONES['Check the list'],
      score: 0,
      reason: `The list price is more than ${CAUTION_RATIO} times the sale price; it may be inflated — compare it at the store.`,
    };
  }
  const band = BANDS.find(([min]) => discount >= min);
  const label = band ? band[1] : 'Thin';
  return {
    label,
    tone: TONES[label],
    score: band ? 50 + (100 - band[0]) : 5,
    reason: `${Math.round(discount)}% off the store's list price of ${money(usual)}.`,
  };
}

// "12 min ago" from an ISO time, relative to `now` (injectable so it stays pure and testable).
export function minutesAgo(iso, now = Date.now()) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return 'just checked';
  const minutes = Math.max(0, Math.round((now - then) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function checkedAtLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} UTC`;
}
