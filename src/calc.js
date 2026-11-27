// Calculation module for the bill splitter. Pure functions, no DOM, no I/O.
// All money is integer cents; tip percentages are integer basis points.
// See docs/calc-interface.md for the contract.

export const LIMITS = {
  MAX_CENTS: 100_000_000,
  EVEN_MAX_PEOPLE: 50,
  ITEM_MAX_PEOPLE: 20,
  MAX_ITEMS: 100,
  MAX_NAME_LENGTH: 30,
  MAX_TIP_BP: 10_000,
};
export const TIP_PRESETS = [0, 15, 18, 20];
export const DEFAULT_TIP_PERCENT = 18;

export const MESSAGES = {
  moneyFormat: 'Enter an amount like 42.50.',
  moneyNegative: "Amount can't be negative.",
  tooManyDecimals: 'Use no more than 2 decimal places.',
  moneyTooLarge: 'Amount must be $1,000,000.00 or less.',
  subtotalZero: 'Subtotal must be more than $0.00.',
  taxOverSubtotal: "Tax can't be more than the subtotal.",
  priceZero: 'Price must be more than $0.00.',
  itemsTooLarge: 'Items add up to more than $1,000,000.00.',
  tipFormat: 'Enter a tip percentage like 18.',
  tipNegative: "Tip can't be negative.",
  tipTooLarge: "Tip can't be more than 100%.",
  peopleFormat: 'Enter a whole number of people, like 4.',
  peopleMin: 'There must be at least 1 person.',
  peopleMaxEven: 'Up to 50 people can share a bill.',
  peopleMaxItem: 'Up to 20 people can split by item.',
  itemsMax: 'Up to 100 items.',
  itemUnassigned: 'Choose who shared this item.',
  nameDuplicate: 'Each person needs a different name.',
  nameTooLong: 'Keep names to 30 characters or fewer.',
  hintEven: 'Enter the subtotal and number of people to see each share.',
  hintNoItems: 'Add at least one item to see each share.',
  hintItemPrice: 'Enter a price for each item to see each share.',
  hintFix: 'Fix the highlighted fields to see the split.',
};

const EMPTY = { status: 'empty' };
const ok = (value) => ({ status: 'ok', value });
const err = (message) => ({ status: 'error', message });

// ---------------------------------------------------------------- parsing

export function parseMoney(text) {
  let s = String(text ?? '').trim();
  if (s === '') return EMPTY;
  if (s.startsWith('-')) return err(MESSAGES.moneyNegative);
  if (s.startsWith('$')) {
    s = s.slice(1);
    if (s.startsWith('-')) return err(MESSAGES.moneyNegative);
  }
  const m = /^(\d+|\d{1,3}(?:,\d{3})+)?(?:\.(\d*))?$/.exec(s);
  if (!m || (m[1] === undefined && !m[2])) return err(MESSAGES.moneyFormat);
  const intPart = (m[1] ?? '').replace(/,/g, '') || '0';
  const dec = m[2] ?? '';
  if (dec.length > 2) return err(MESSAGES.tooManyDecimals);
  const cents = BigInt(intPart) * 100n + BigInt(dec.padEnd(2, '0'));
  if (cents > BigInt(LIMITS.MAX_CENTS)) return err(MESSAGES.moneyTooLarge);
  return ok(Number(cents));
}

export function parseTipPercent(text) {
  let s = String(text ?? '').trim();
  if (s === '') return err(MESSAGES.tipFormat);
  if (s.startsWith('-')) return err(MESSAGES.tipNegative);
  if (s.endsWith('%')) s = s.slice(0, -1);
  const m = /^(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (!m[1] && !m[2])) return err(MESSAGES.tipFormat);
  const dec = m[2] ?? '';
  if (dec.length > 2) return err(MESSAGES.tooManyDecimals);
  const bp = BigInt(m[1] || '0') * 100n + BigInt(dec.padEnd(2, '0'));
  if (bp > BigInt(LIMITS.MAX_TIP_BP)) return err(MESSAGES.tipTooLarge);
  return ok(Number(bp));
}

export function parsePeopleCount(text, max) {
  const s = String(text ?? '').trim();
  if (s === '') return EMPTY;
  if (!/^\d+$/.test(s)) return err(MESSAGES.peopleFormat);
  const n = BigInt(s);
  if (n === 0n) return err(MESSAGES.peopleMin);
  if (n > BigInt(max)) {
    return err(max === LIMITS.EVEN_MAX_PEOPLE ? MESSAGES.peopleMaxEven : MESSAGES.peopleMaxItem);
  }
  return ok(Number(n));
}

// ------------------------------------------------------------- arithmetic

export function tipCents(subtotalCents, tipBp) {
  return Number((BigInt(subtotalCents) * BigInt(tipBp) + 5000n) / 10000n);
}

export function distribute(amountCents, weights) {
  const amount = BigInt(amountCents);
  const total = weights.reduce((a, w) => a + w, 0n);
  const floors = [];
  const rems = [];
  let given = 0n;
  for (const w of weights) {
    const num = amount * w;
    const q = num / total;
    floors.push(q);
    rems.push(num % total);
    given += q;
  }
  let left = amount - given;
  for (let i = 0; i < floors.length && left > 0n; i++) {
    if (rems[i] !== 0n) {
      floors[i] += 1n;
      left -= 1n;
    }
  }
  return floors.map(Number);
}

export function formatMoney(cents) {
  const c = Math.round(cents);
  const dollars = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${dollars}.${String(c % 100).padStart(2, '0')}`;
}

export function formatPercent(bp) {
  const whole = Math.floor(bp / 100);
  const frac = String(bp % 100).padStart(2, '0').replace(/0$/, '');
  return frac === '0' || frac === '' ? `${whole}%` : `${whole}.${frac}%`;
}

// ---------------------------------------------------------------- helpers

function parseTip(tip, errors) {
  const choice = tip ? tip.choice : DEFAULT_TIP_PERCENT;
  if (choice === 'custom') {
    const r = parseTipPercent(tip.customText);
    if (r.status === 'error') {
      errors.tipCustom = r.message;
      return null;
    }
    return r.value;
  }
  const n = Number(choice);
  return Number.isFinite(n) ? Math.round(n * 100) : DEFAULT_TIP_PERCENT * 100;
}

function result(status, hint, errors) {
  return { status, hint, errors, bill: null, shares: null, summary: null };
}

function buildSummary(bill, shares, itemized) {
  const lines = [
    `Bill total: ${formatMoney(bill.totalCents)}`,
    `Subtotal ${formatMoney(bill.subtotalCents)} + tax ${formatMoney(bill.taxCents)} + tip ${formatMoney(bill.tipCents)} (${formatPercent(bill.tipBp)})`,
  ];
  const detail = (s) =>
    itemized
      ? ` (items ${formatMoney(s.itemsCents)}, tax ${formatMoney(s.taxCents)}, tip ${formatMoney(s.tipCents)})`
      : '';
  const payer = shares.find((s) => s.isPayer);
  if (!payer) {
    for (const s of shares) lines.push(`${s.name} owes ${formatMoney(s.totalCents)}${detail(s)}`);
  } else {
    lines.push(`${payer.name} paid the bill.`);
    const others = shares.filter((s) => !s.isPayer);
    for (const s of others) {
      lines.push(`${s.name} owes ${payer.name} ${formatMoney(s.totalCents)}${detail(s)}`);
    }
    lines.push(
      others.length === 0
        ? 'Nobody else owes anything.'
        : `${payer.name} gets back ${formatMoney(bill.totalCents - payer.totalCents)} in total.`,
    );
  }
  return lines.join('\n');
}

// ------------------------------------------------------------ calculateEven

export function calculateEven(input) {
  const errors = {};
  const sub = parseMoney(input.subtotalText);
  const tax = parseMoney(input.taxText);
  const ppl = parsePeopleCount(input.peopleText, LIMITS.EVEN_MAX_PEOPLE);
  const tipBp = parseTip(input.tip, errors);

  if (sub.status === 'error') errors.subtotal = sub.message;
  if (tax.status === 'error') errors.tax = tax.message;
  if (ppl.status === 'error') errors.people = ppl.message;

  const subtotal = sub.status === 'ok' ? sub.value : null;
  const taxCents = tax.status === 'ok' ? tax.value : tax.status === 'empty' ? 0 : null;

  if (subtotal === 0) errors.subtotal = MESSAGES.subtotalZero;
  if (subtotal !== null && taxCents !== null && taxCents > subtotal) {
    errors.tax = MESSAGES.taxOverSubtotal;
  }

  if (Object.keys(errors).length > 0) return result('invalid', MESSAGES.hintFix, errors);
  if (sub.status === 'empty' || ppl.status === 'empty') {
    return result('incomplete', MESSAGES.hintEven, errors);
  }

  const n = ppl.value;
  const tip = tipCents(subtotal, tipBp);
  const total = subtotal + taxCents + tip;
  const payerIndex =
    Number.isInteger(input.payerIndex) && input.payerIndex >= 0 && input.payerIndex < n
      ? input.payerIndex
      : null;
  const totals = distribute(total, Array(n).fill(1n));
  const shares = totals.map((t, i) => ({
    key: `p${i + 1}`,
    name: `Person ${i + 1}`,
    itemsCents: null,
    taxCents: null,
    tipCents: null,
    totalCents: t,
    isPayer: i === payerIndex,
  }));
  const bill = { subtotalCents: subtotal, taxCents, tipBp, tipCents: tip, totalCents: total };
  return {
    status: 'ok',
    hint: null,
    errors,
    bill,
    shares,
    summary: buildSummary(bill, shares, false),
  };
}

// -------------------------------------------------------- calculateItemized

function gcd(a, b) {
  while (b > 0n) [a, b] = [b, a % b];
  return a;
}

export function calculateItemized(input) {
  const errors = {};
  const people = input.people ?? [];
  const items = input.items ?? [];
  const tax = parseMoney(input.taxText);
  const tipBp = parseTip(input.tip, errors);
  if (tax.status === 'error') errors.tax = tax.message;
  const taxCents = tax.status === 'ok' ? tax.value : tax.status === 'empty' ? 0 : null;

  // People
  if (people.length > LIMITS.ITEM_MAX_PEOPLE) errors.people = MESSAGES.peopleMaxItem;
  const names = [];
  people.forEach((p, i) => {
    const trimmed = String(p.name ?? '').trim();
    const display = trimmed !== '' ? trimmed : `Person ${i + 1}`;
    names.push(display);
    if (trimmed.length > LIMITS.MAX_NAME_LENGTH) {
      errors[`name:${p.id}`] = MESSAGES.nameTooLong;
    } else if (names.slice(0, i).some((e) => e.toLowerCase() === display.toLowerCase())) {
      errors[`name:${p.id}`] = MESSAGES.nameDuplicate;
    }
  });
  const personIds = new Set(people.map((p) => p.id));

  // Items
  if (items.length > LIMITS.MAX_ITEMS) errors.items = MESSAGES.itemsMax;
  let anyEmptyPrice = false;
  let allPricesValid = items.length > 0;
  let sum = 0n;
  const parsed = []; // { cents, sharedBy } for valid items
  for (const it of items) {
    const r = parseMoney(it.priceText);
    if (r.status === 'empty') {
      anyEmptyPrice = true;
      allPricesValid = false;
      continue;
    }
    const sharedBy = [...new Set((it.sharedBy ?? []).filter((id) => personIds.has(id)))];
    if (sharedBy.length === 0) errors[`sharedBy:${it.id}`] = MESSAGES.itemUnassigned;
    if (r.status === 'error') {
      errors[`price:${it.id}`] = r.message;
      allPricesValid = false;
      continue;
    }
    if (r.value === 0) {
      errors[`price:${it.id}`] = MESSAGES.priceZero;
      allPricesValid = false;
      continue;
    }
    sum += BigInt(r.value);
    parsed.push({ cents: r.value, sharedBy });
  }
  if (sum > BigInt(LIMITS.MAX_CENTS) && !errors.items) errors.items = MESSAGES.itemsTooLarge;
  if (allPricesValid && taxCents !== null && BigInt(taxCents) > sum) {
    errors.tax = MESSAGES.taxOverSubtotal;
  }

  if (Object.keys(errors).length > 0) return result('invalid', MESSAGES.hintFix, errors);
  if (items.length === 0) return result('incomplete', MESSAGES.hintNoItems, errors);
  if (anyEmptyPrice) return result('incomplete', MESSAGES.hintItemPrice, errors);

  const subtotal = Number(sum);
  const tip = tipCents(subtotal, tipBp);
  const total = subtotal + taxCents + tip;

  // Exact weights: w_p = sum price_i * (L / k_i)
  let L = 1n;
  for (const it of parsed) {
    const k = BigInt(it.sharedBy.length);
    L = (L / gcd(L, k)) * k;
  }
  const idx = new Map(people.map((p, i) => [p.id, i]));
  const weights = people.map(() => 0n);
  for (const it of parsed) {
    const part = BigInt(it.cents) * (L / BigInt(it.sharedBy.length));
    for (const id of it.sharedBy) weights[idx.get(id)] += part;
  }

  const itemsShares = distribute(subtotal, weights);
  const taxShares = distribute(taxCents, weights);
  const tipShares = distribute(tip, weights);
  const payerIdx = people.findIndex((p) => p.id === input.payerId);
  const shares = people.map((p, i) => ({
    key: p.id,
    name: names[i],
    itemsCents: itemsShares[i],
    taxCents: taxShares[i],
    tipCents: tipShares[i],
    totalCents: itemsShares[i] + taxShares[i] + tipShares[i],
    isPayer: input.payerId != null && i === payerIdx,
  }));
  const bill = { subtotalCents: subtotal, taxCents, tipBp, tipCents: tip, totalCents: total };
  return {
    status: 'ok',
    hint: null,
    errors,
    bill,
    shares,
    summary: buildSummary(bill, shares, true),
  };
}
