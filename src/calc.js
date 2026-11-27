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
  internalError: 'Something went wrong working out this split. Your entries are kept. Try changing a value.',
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
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new RangeError('formatMoney expects a non-negative safe integer of cents');
  }
  const c = cents;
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
  if (tip === null || typeof tip !== 'object') throw new Error('tip must be an object');
  const choice = tip.choice;
  if (choice === 'custom') {
    const r = parseTipPercent(tip.customText);
    if (r.status === 'error') {
      errors.tipCustom = r.message;
      return null;
    }
    return r.value;
  }
  if (typeof choice !== 'number' || !TIP_PRESETS.includes(choice)) {
    throw new Error('tip choice must be "custom" or a preset percentage');
  }
  return choice * 100;
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

function graphemeCount(s) {
  if (!graphemeSegmenter) return [...s].length;
  let n = 0;
  for (const _ of graphemeSegmenter.segment(s)) n++;
  return n;
}

function checkTotals(totals, total) {
  let sum = 0;
  for (const t of totals) {
    if (!Number.isSafeInteger(t) || t < 0) throw new Error('invariant: bad total');
    sum += t;
  }
  if (sum !== total) throw new Error('invariant: totals do not sum to bill total');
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

function calculateEvenInner(input) {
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
  checkTotals(totals, total);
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

// R-4 + R-4a: one lexicographic controlled rounding of the parts x people matrix.
// Variables are decided in order (totals' +1 by person, then cells by part, person);
// each is set to 1 when a feasibility oracle (max-flow with person bounds) says a
// valid completion still exists. Returns { totals, cells: [part][person] }.
function roundAll(amounts, weights, totalAmount) {
  const sumW = weights.reduce((a, w) => a + w, 0n);
  const n = weights.length;
  const nParts = amounts.length;
  const T = BigInt(totalAmount);
  const cellFloor = amounts.map((a) => weights.map((w) => Number((BigInt(a) * w) / sumW)));
  const cellElig = amounts.map((a) => weights.map((w) => (BigInt(a) * w) % sumW !== 0n));
  const totFloor = weights.map((w) => Number((T * w) / sumW));
  const totElig = weights.map((w) => (T * w) % sumW !== 0n);
  const k = amounts.map((a, c) => a - cellFloor[c].reduce((x, y) => x + y, 0));
  const base = weights.map((_, p) => {
    let r = totFloor[p];
    for (let c = 0; c < nParts; c++) r -= cellFloor[c][p];
    return r;
  });
  // State: 0 = no, 1 = yes, 2 = undecided (only for eligible variables).
  const totState = weights.map((_, p) => (totElig[p] ? 2 : 0));
  const cellState = amounts.map((_, c) => weights.map((_, p) => (cellElig[c][p] ? 2 : 0)));

  const feasible = () => {
    const supply = k.slice();
    const lo = new Array(n);
    const hi = new Array(n);
    for (let p = 0; p < n; p++) {
      let r = base[p] + (totState[p] === 1 ? 1 : 0);
      for (let c = 0; c < nParts; c++) {
        if (cellState[c][p] === 1) {
          r -= 1;
        }
      }
      lo[p] = r;
      hi[p] = totState[p] === 2 ? r + 1 : r;
      if (totState[p] === 2 && lo[p] < 0) lo[p] = 0;
      if (hi[p] < 0 || lo[p] < 0) return false;
    }
    let need = 0;
    for (let c = 0; c < nParts; c++) {
      for (let p = 0; p < n; p++) if (cellState[c][p] === 1) supply[c] -= 1;
      if (supply[c] < 0) return false;
      need += supply[c];
    }
    const flow = amounts.map(() => new Array(n).fill(false));
    const load = new Array(n).fill(0);
    const left = supply.slice();
    let cap = lo;
    let visited;
    const augment = (c) => {
      for (let p = 0; p < n; p++) {
        if (cellState[c][p] !== 2 || flow[c][p] || visited[p]) continue;
        visited[p] = true;
        if (load[p] < cap[p]) {
          load[p] += 1;
          flow[c][p] = true;
          return true;
        }
        for (let c2 = 0; c2 < nParts; c2++) {
          if (c2 !== c && flow[c2][p] && augment(c2)) {
            flow[c2][p] = false;
            flow[c][p] = true;
            return true;
          }
        }
      }
      return false;
    };
    const run = () => {
      let progress = true;
      while (progress) {
        progress = false;
        for (let c = 0; c < nParts; c++) {
          while (left[c] > 0) {
            visited = new Array(n).fill(false);
            if (!augment(c)) break;
            left[c] -= 1;
            progress = true;
          }
        }
      }
    };
    run();
    let sumLo = 0;
    for (let p = 0; p < n; p++) {
      if (load[p] < lo[p]) return false;
      sumLo += lo[p];
    }
    if (sumLo > need) return false;
    cap = hi;
    run();
    return left.every((x) => x === 0) && load.every((l, p) => l >= lo[p]);
  };

  if (!feasible()) throw new Error('Rounding infeasible');
  const decide = (state, i, j) => {
    const arr = j === undefined ? state : state[i];
    const idx = j === undefined ? i : j;
    if (arr[idx] !== 2) return;
    arr[idx] = 1;
    if (!feasible()) arr[idx] = 0;
  };
  for (let p = 0; p < n; p++) decide(totState, p);
  for (let c = 0; c < nParts; c++) for (let p = 0; p < n; p++) decide(cellState, c, p);
  return {
    totals: totFloor.map((f, p) => f + (totState[p] === 1 ? 1 : 0)),
    cells: cellFloor.map((row, c) => row.map((f, p) => f + (cellState[c][p] === 1 ? 1 : 0))),
  };
}

function calculateItemizedInner(input) {
  const errors = {};
  const people = input.people === undefined ? [] : input.people;
  const items = input.items === undefined ? [] : input.items;
  if (!Array.isArray(people) || !Array.isArray(items)) throw new Error('people and items must be arrays');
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
    if (graphemeCount(trimmed) > LIMITS.MAX_NAME_LENGTH) {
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
    const sharedBy = [...new Set((it.sharedBy === undefined ? [] : it.sharedBy).filter((id) => personIds.has(id)))];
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

  const rounded = roundAll([subtotal, taxCents, tip], weights, total);
  const totals = rounded.totals;
  const [itemsShares, taxShares, tipShares] = rounded.cells;
  const payerIdx = people.findIndex((p) => p.id === input.payerId);
  const shares = people.map((p, i) => ({
    key: p.id,
    name: names[i],
    itemsCents: itemsShares[i],
    taxCents: taxShares[i],
    tipCents: tipShares[i],
    totalCents: totals[i],
    isPayer: input.payerId != null && i === payerIdx,
  }));
  const bill = { subtotalCents: subtotal, taxCents, tipBp, tipCents: tip, totalCents: total };
  // Final self-check: rows, columns and grand total must all reconcile.
  let sItems = 0;
  let sTax = 0;
  let sTip = 0;
  for (const s of shares) {
    for (const v of [s.itemsCents, s.taxCents, s.tipCents, s.totalCents]) {
      if (!Number.isSafeInteger(v) || v < 0) throw new Error('invariant: bad share value');
    }
    if (s.itemsCents + s.taxCents + s.tipCents !== s.totalCents) throw new Error('invariant: row mismatch');
    sItems += s.itemsCents;
    sTax += s.taxCents;
    sTip += s.tipCents;
  }
  if (sItems !== subtotal || sTax !== taxCents || sTip !== tip) throw new Error('invariant: column mismatch');
  checkTotals(totals, total);
  return {
    status: 'ok',
    hint: null,
    errors,
    bill,
    shares,
    summary: buildSummary(bill, shares, true),
  };
}

// R-8: the calculators never throw.
function guarded(fn, input) {
  try {
    return fn(input);
  } catch {
    return result('error', MESSAGES.internalError, {});
  }
}

export function calculateEven(input) {
  return guarded(calculateEvenInner, input);
}

export function calculateItemized(input) {
  return guarded(calculateItemizedInner, input);
}
