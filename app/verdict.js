// The honest "is this really a deal" signal. Pure functions, no DOM.
//
// Two signals, both read from the deal page, and neither is proof of a low price: how steep the
// discount against the store's list price is, and what the Slickdeals crowd made of the deal (its
// score and comment count). When the list price is more than four times the sale price the list
// itself looks inflated, and the verdict says to check it instead of reading the discount as savings.
// Doorbuster has no price history, so no label claims an all-time low.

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

// communityOf(deal) -> { label, tone, detail }
// The Slickdeals deal page carries a community score and a comment count: an independent signal that
// the crowd thinks the price is worth it. It is a vote on the deal, not a price history.
export function communityOf(deal) {
  const score = Number(deal.dealScore);
  const comments = Number(deal.comments);
  const voted = Number.isFinite(score) && score > 0;
  const detail = voted
    ? `${score} points and ${Number.isFinite(comments) ? comments : 0} comments on Slickdeals`
    : 'no votes on Slickdeals yet';
  // Slickdeals' front page is pre-filtered: every deal there already scores well (90-154 on this board),
  // so the useful bar is the top of that range, not an absolute 30 or 100.
  if (voted && score >= 130 && comments >= 120) return { label: 'Well received', tone: 'good', detail };
  if (voted && score >= 110) return { label: 'Some interest', tone: 'warm', detail };
  if (voted) return { label: 'Little interest yet', tone: 'mild', detail };
  return { label: 'No votes yet', tone: 'mild', detail };
}

// confidenceOf(deal) -> { label, tone, reason }
// The two signals read together: the discount against the list price, and whether the crowd vouched
// for the deal. A steep discount nobody vouched for is not called a true low, and an inflated list
// price proves nothing whatever the votes say.
// CONFIDENCE_RANK orders the combined labels for the "Best evidence" sort: the top of the board is what
// two signals agree on, the bottom what neither does.
export const CONFIDENCE_RANK = {
  'Steep, crowd agrees': 5,
  'A solid deal, well received': 4,
  'A modest saving': 3,
  'Steep, but unproven': 2,
  Unproven: 1,
};

export function confidenceOf(deal) {
  const v = verdictOf(deal);
  const c = communityOf(deal);
  if (v.label === 'Check the list') {
    return { label: 'Unproven', tone: 'caution', reason: 'The list price looks inflated, so the size of the discount proves nothing. Compare it at the store.' };
  }
  const steep = v.label === 'Steep' || v.label === 'Strong';
  if (steep && c.label === 'Well received') {
    return { label: 'Steep, crowd agrees', tone: 'good', reason: 'A steep discount against the list price, and the Slickdeals crowd backs the deal. That is not proof of a low price: Doorbuster has no price history, so compare at the store before you buy.' };
  }
  if (steep) {
    return { label: 'Steep, but unproven', tone: 'caution', reason: 'A steep discount that the Slickdeals crowd has not vouched for yet. Check the price elsewhere before you buy.' };
  }
  if (c.label === 'Well received') {
    return { label: 'A solid deal, well received', tone: 'warm', reason: 'A moderate discount that the Slickdeals crowd backs. Compare at the store before you buy.' };
  }
  return { label: 'A modest saving', tone: 'warm', reason: 'A small discount against the list price, and little or no crowd backing. Worth a look, not a rush.' };
}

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
