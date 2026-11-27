import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as calc from '../src/calc.js';

const { MESSAGES: M, LIMITS } = calc;

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

const tip = (choice, customText = '') => ({ choice, customText });

function even(o = {}) {
  return calc.calculateEven({
    subtotalText: '',
    taxText: '',
    tip: tip(0),
    peopleText: '',
    payerIndex: null,
    ...o,
  });
}

// people: array of names. items: [name, priceText, sharedBy] where sharedBy is an
// array of person indexes (numbers) or names; an unknown string is passed through as-is.
function itemizedInput({ people, items = [], tax = '', tipVal = tip(0), payer = null }) {
  const ps = people.map((name, i) => ({ id: `p${i}`, name }));
  const resolve = (ref) => {
    if (typeof ref === 'number') return ps[ref].id;
    const idx = people.indexOf(ref);
    return idx < 0 ? ref : ps[idx].id;
  };
  return {
    taxText: tax,
    tip: tipVal,
    people: ps,
    items: items.map(([name, priceText, sharedBy], i) => ({
      id: `i${i}`,
      name,
      priceText,
      sharedBy: sharedBy.map(resolve),
    })),
    payerId: payer === null ? null : resolve(payer),
  };
}

function itemized(spec) {
  return calc.calculateItemized(itemizedInput(spec));
}

const totalsOf = (r) => r.shares.map((s) => s.totalCents);
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

// Independent reference for "Split by item" (BigInt). spec is the itemized() spec; bill is
// r.bill (used only for the bill's tax/tip/total amounts). Person weights are exact:
// w_p = sum(price_i * L / k_i), L = lcm(k_i). Totals follow R-4 applied to the total.
function referenceItemized(spec, bill) {
  const gcd = (a, b) => (b === 0n ? a : gcd(b, a % b));
  const idxOf = (ref) => (typeof ref === 'number' ? ref : spec.people.indexOf(ref));
  const parsed = spec.items.map(([, price, by]) => ({
    cents: BigInt(Math.round(Number(price) * 100)),
    by: by.map(idxOf),
  }));
  let L = 1n;
  for (const it of parsed) {
    const k = BigInt(it.by.length);
    L = (L * k) / gcd(L, k);
  }
  const w = spec.people.map(() => 0n);
  for (const it of parsed) for (const p of it.by) w[p] += it.cents * (L / BigInt(it.by.length));
  const W = w.reduce((a, b) => a + b, 0n);
  const T = BigInt(bill.totalCents);
  const totals = w.map((x) => (T * x) / W);
  let left = Number(T - totals.reduce((a, b) => a + b, 0n));
  w.forEach((x, i) => {
    if (left > 0 && (T * x) % W !== 0n) {
      totals[i] += 1n;
      left -= 1;
    }
  });
  return { w, W, totals: totals.map(Number) };
}

function assertEmptyResult(r, status, hint) {
  assert.equal(r.status, status);
  assert.equal(r.hint, hint);
  assert.equal(r.bill, null);
  assert.equal(r.shares, null);
  assert.equal(r.summary, null);
}

function assertInvalid(r, errors) {
  assert.equal(r.status, 'invalid');
  assert.equal(r.hint, M.hintFix);
  assert.deepEqual(r.errors, errors);
  assert.equal(r.bill, null);
  assert.equal(r.shares, null);
  assert.equal(r.summary, null);
}

function assertOk(r) {
  assert.equal(r.status, 'ok');
  assert.equal(r.hint, null);
  assert.deepEqual(r.errors, {});
  assert.notEqual(r.bill, null);
  assert.notEqual(r.shares, null);
  assert.equal(typeof r.summary, 'string');
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

describe('constants', () => {
  test('LIMITS values match R-6', () => {
    assert.equal(LIMITS.MAX_CENTS, 100_000_000);
    assert.equal(LIMITS.EVEN_MAX_PEOPLE, 50);
    assert.equal(LIMITS.ITEM_MAX_PEOPLE, 20);
    assert.equal(LIMITS.MAX_ITEMS, 100);
    assert.equal(LIMITS.MAX_NAME_LENGTH, 30);
    assert.equal(LIMITS.MAX_TIP_BP, 10_000);
  });

  test('S-2.1 tip presets are No tip, 15, 18, 20 and the default is 18', () => {
    assert.deepEqual(calc.TIP_PRESETS, [0, 15, 18, 20]);
    assert.equal(calc.DEFAULT_TIP_PERCENT, 18);
  });

  test('MESSAGES carry the exact strings from the user stories', () => {
    assert.equal(M.moneyFormat, 'Enter an amount like 42.50.');
    assert.equal(M.moneyNegative, "Amount can't be negative.");
    assert.equal(M.tooManyDecimals, 'Use no more than 2 decimal places.');
    assert.equal(M.moneyTooLarge, 'Amount must be $1,000,000.00 or less.');
    assert.equal(M.subtotalZero, 'Subtotal must be more than $0.00.');
    assert.equal(M.taxOverSubtotal, "Tax can't be more than the subtotal.");
    assert.equal(M.priceZero, 'Price must be more than $0.00.');
    assert.equal(M.itemsTooLarge, 'Items add up to more than $1,000,000.00.');
    assert.equal(M.tipFormat, 'Enter a tip percentage like 18.');
    assert.equal(M.tipNegative, "Tip can't be negative.");
    assert.equal(M.tipTooLarge, "Tip can't be more than 100%.");
    assert.equal(M.peopleFormat, 'Enter a whole number of people, like 4.');
    assert.equal(M.peopleMin, 'There must be at least 1 person.');
    assert.equal(M.peopleMaxEven, 'Up to 50 people can share a bill.');
    assert.equal(M.peopleMaxItem, 'Up to 20 people can split by item.');
    assert.equal(M.itemsMax, 'Up to 100 items.');
    assert.equal(M.itemUnassigned, 'Choose who shared this item.');
    assert.equal(M.nameDuplicate, 'Each person needs a different name.');
    assert.equal(M.nameTooLong, 'Keep names to 30 characters or fewer.');
    assert.equal(M.hintEven, 'Enter the subtotal and number of people to see each share.');
    assert.equal(M.hintNoItems, 'Add at least one item to see each share.');
    assert.equal(M.hintItemPrice, 'Enter a price for each item to see each share.');
    assert.equal(M.hintFix, 'Fix the highlighted fields to see the split.');
  });
});

// ---------------------------------------------------------------------------
// Helper unit tests
// ---------------------------------------------------------------------------

describe('parseMoney', () => {
  const ok = (v) => ({ status: 'ok', value: v });
  const err = (m) => ({ status: 'error', message: m });

  test('S-3.1 accepted forms', () => {
    assert.deepEqual(calc.parseMoney('1234.5'), ok(123450));
    assert.deepEqual(calc.parseMoney('$1,234.50'), ok(123450));
    assert.deepEqual(calc.parseMoney(' 1234.50 '), ok(123450));
    assert.deepEqual(calc.parseMoney('1,234.5'), ok(123450));
    assert.deepEqual(calc.parseMoney('.5'), ok(50));
  });

  test('parseMoney other accepted forms (contract)', () => {
    assert.deepEqual(calc.parseMoney('5.'), ok(500));
    assert.deepEqual(calc.parseMoney('$5'), ok(500));
    assert.deepEqual(calc.parseMoney('1234'), ok(123400));
    assert.deepEqual(calc.parseMoney('1,234'), ok(123400));
    assert.deepEqual(calc.parseMoney('0'), ok(0));
    assert.deepEqual(calc.parseMoney('0.00'), ok(0));
    assert.deepEqual(calc.parseMoney('0.07'), ok(7));
    assert.deepEqual(calc.parseMoney('42.50'), ok(4250));
    assert.deepEqual(calc.parseMoney('1,000,000.00'), ok(100_000_000));
  });

  test('parseMoney empty / whitespace gives empty', () => {
    assert.deepEqual(calc.parseMoney(''), { status: 'empty' });
    assert.deepEqual(calc.parseMoney('   '), { status: 'empty' });
  });

  test('S-3.2 more than 2 decimals', () => {
    assert.deepEqual(calc.parseMoney('12.345'), err(M.tooManyDecimals));
    assert.deepEqual(calc.parseMoney('0.001'), err(M.tooManyDecimals));
  });

  test('S-3.3 negative', () => {
    assert.deepEqual(calc.parseMoney('-5'), err(M.moneyNegative));
    assert.deepEqual(calc.parseMoney('-0.50'), err(M.moneyNegative));
  });

  test('S-3.4 malformed', () => {
    for (const t of ['abc', '12.3.4', '1,23', '1e5', 'Infinity', 'NaN', '0x10', '1 000', '.', '1,2345']) {
      assert.deepEqual(calc.parseMoney(t), err(M.moneyFormat), `input ${JSON.stringify(t)}`);
    }
  });

  test('S-3.5 too large, including huge digit strings', () => {
    assert.deepEqual(calc.parseMoney('1000000.01'), err(M.moneyTooLarge));
    assert.deepEqual(calc.parseMoney('99999999999999999999'), err(M.moneyTooLarge));
    assert.deepEqual(calc.parseMoney('12,345,678'), err(M.moneyTooLarge));
    assert.deepEqual(calc.parseMoney('1000000.00'), ok(100_000_000));
    assert.deepEqual(calc.parseMoney('1000000'), ok(100_000_000));
  });
});

describe('parseTipPercent', () => {
  const ok = (v) => ({ status: 'ok', value: v });
  const err = (m) => ({ status: 'error', message: m });

  test('accepted values become basis points', () => {
    assert.deepEqual(calc.parseTipPercent('18'), ok(1800));
    assert.deepEqual(calc.parseTipPercent('17.5'), ok(1750));
    assert.deepEqual(calc.parseTipPercent('17.55'), ok(1755));
    assert.deepEqual(calc.parseTipPercent('0'), ok(0));
    assert.deepEqual(calc.parseTipPercent('100'), ok(10000));
    assert.deepEqual(calc.parseTipPercent('100.00'), ok(10000));
    assert.deepEqual(calc.parseTipPercent(' 18 '), ok(1800));
    assert.deepEqual(calc.parseTipPercent('18%'), ok(1800));
  });

  test('S-2.8 empty and non-numeric give tipFormat', () => {
    assert.deepEqual(calc.parseTipPercent(''), err(M.tipFormat));
    assert.deepEqual(calc.parseTipPercent('   '), err(M.tipFormat));
    assert.deepEqual(calc.parseTipPercent('abc'), err(M.tipFormat));
    assert.deepEqual(calc.parseTipPercent('1e1'), err(M.tipFormat));
  });

  test('S-2.8 negative, too large, too many decimals', () => {
    assert.deepEqual(calc.parseTipPercent('-5'), err(M.tipNegative));
    assert.deepEqual(calc.parseTipPercent('100.01'), err(M.tipTooLarge));
    assert.deepEqual(calc.parseTipPercent('101'), err(M.tipTooLarge));
    assert.deepEqual(calc.parseTipPercent('17.555'), err(M.tooManyDecimals));
  });
});

describe('parsePeopleCount', () => {
  const ok = (v) => ({ status: 'ok', value: v });
  const err = (m) => ({ status: 'error', message: m });

  test('accepted values (max 50)', () => {
    assert.deepEqual(calc.parsePeopleCount('4', 50), ok(4));
    assert.deepEqual(calc.parsePeopleCount(' 4 ', 50), ok(4));
    assert.deepEqual(calc.parsePeopleCount('04', 50), ok(4));
    assert.deepEqual(calc.parsePeopleCount('1', 50), ok(1));
    assert.deepEqual(calc.parsePeopleCount('50', 50), ok(50));
  });

  test('accepted values (max 20)', () => {
    assert.deepEqual(calc.parsePeopleCount('20', 20), ok(20));
    assert.deepEqual(calc.parsePeopleCount('1', 20), ok(1));
  });

  test('empty', () => {
    assert.deepEqual(calc.parsePeopleCount('', 50), { status: 'empty' });
    assert.deepEqual(calc.parsePeopleCount('  ', 20), { status: 'empty' });
  });

  test('S-1.8 non-whole numbers give peopleFormat', () => {
    for (const t of ['2.5', 'abc', '-3', '1e1', '+4']) {
      assert.deepEqual(calc.parsePeopleCount(t, 50), err(M.peopleFormat), `input ${JSON.stringify(t)}`);
    }
  });

  test('S-1.9 zero and over the maximum', () => {
    assert.deepEqual(calc.parsePeopleCount('0', 50), err(M.peopleMin));
    assert.deepEqual(calc.parsePeopleCount('0', 20), err(M.peopleMin));
    assert.deepEqual(calc.parsePeopleCount('51', 50), err(M.peopleMaxEven));
    assert.deepEqual(calc.parsePeopleCount('21', 20), err(M.peopleMaxItem));
  });
});

describe('tipCents', () => {
  test('R-2 half-up rounding', () => {
    assert.equal(calc.tipCents(1025, 1800), 185); // 1.845
    assert.equal(calc.tipCents(2, 1500), 0); // 0.003
    assert.equal(calc.tipCents(4000, 1750), 700);
    assert.equal(calc.tipCents(8000, 1800), 1440);
    assert.equal(calc.tipCents(1, 5000), 1); // exactly 0.5 rounds up
    assert.equal(calc.tipCents(1, 4999), 0);
    assert.equal(calc.tipCents(0, 1800), 0);
    assert.equal(calc.tipCents(5000, 0), 0);
    assert.equal(calc.tipCents(100_000_000, 2000), 20_000_000);
    assert.equal(calc.tipCents(100_000_000, 10_000), 100_000_000);
  });
});

describe('formatMoney / formatPercent', () => {
  test('formatMoney', () => {
    assert.equal(calc.formatMoney(0), '$0.00');
    assert.equal(calc.formatMoney(1), '$0.01');
    assert.equal(calc.formatMoney(100), '$1.00');
    assert.equal(calc.formatMoney(123456), '$1,234.56');
    assert.equal(calc.formatMoney(100000000), '$1,000,000.00');
  });

  test('formatPercent', () => {
    assert.equal(calc.formatPercent(1800), '18%');
    assert.equal(calc.formatPercent(1750), '17.5%');
    assert.equal(calc.formatPercent(1755), '17.55%');
    assert.equal(calc.formatPercent(0), '0%');
    assert.equal(calc.formatPercent(10000), '100%');
  });
});

describe('distribute', () => {
  const d = (amount, weights) => calc.distribute(amount, weights).map(Number);

  test('R-4 $100.00 three ways', () => {
    assert.deepEqual(d(10000, [1n, 1n, 1n]), [3334, 3333, 3333]);
  });

  test('exact division', () => {
    assert.deepEqual(d(10000, [1n, 1n, 1n, 1n]), [2500, 2500, 2500, 2500]);
  });

  test('1 cent among three', () => {
    assert.deepEqual(d(1, [1n, 1n, 1n]), [1, 0, 0]);
  });

  test('amount zero', () => {
    assert.deepEqual(d(0, [1n, 2n]), [0, 0]);
  });

  test('single entry gets everything', () => {
    assert.deepEqual(d(12345, [7n]), [12345]);
  });

  test('zero weights always get 0', () => {
    assert.deepEqual(d(100, [0n, 1n, 0n]), [0, 100, 0]);
    assert.deepEqual(d(1000, [10n, 0n, 10n]), [500, 0, 500]);
    assert.deepEqual(d(1, [0n, 1n, 1n]), [0, 1, 0]);
  });

  test('proportional weights', () => {
    assert.deepEqual(d(100, [1n, 2n]), [34, 66]); // 33.33 / 66.67 -> leftover to the first
    assert.deepEqual(d(1200, [2000n, 2000n, 1000n]), [480, 480, 240]);
  });

  test('leftover skips entries whose share is already exact', () => {
    // exact shares 5, 2.5, 2.5 -> floors 5, 2, 2, leftover 1 goes to the first inexact entry
    assert.deepEqual(d(10, [2n, 1n, 1n]), [5, 3, 2]);
  });

  test('result sums to the amount for large values', () => {
    const r = d(100_000_000, [1n, 1n, 1n, 1n, 1n, 1n, 1n]);
    assert.equal(sum(r), 100_000_000);
  });

  test('property: sum, closeness to exact share, zero weights, earliest eligible get leftovers', () => {
    // mulberry32 seeded PRNG
    let state = 0x9e3779b9;
    const rnd = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

    for (let c = 0; c < 400; c++) {
      const n = int(1, 9);
      const amount = c % 7 === 0 ? int(0, 20) : int(0, 100_000_000);
      const weights = [];
      for (let i = 0; i < n; i++) {
        const mode = int(0, 3);
        weights.push(mode === 0 ? 0n : mode === 1 ? BigInt(int(1, 3)) : BigInt(int(1, 1_000_000)));
      }
      if (weights.every((w) => w === 0n)) weights[int(0, n - 1)] = 1n;

      const result = d(amount, weights);
      const A = BigInt(amount);
      const W = weights.reduce((a, b) => a + b, 0n);
      const ctx = `case ${c}: amount=${amount} weights=${weights}`;

      assert.equal(result.length, n, ctx);
      assert.equal(sum(result), amount, ctx);

      const floors = weights.map((w) => (A * w) / W);
      const eligible = weights.map((w) => (A * w) % W !== 0n);
      let leftover = Number(A - floors.reduce((a, b) => a + b, 0n));
      const expected = floors.map((f, i) => {
        let v = Number(f);
        if (eligible[i] && leftover > 0) {
          v += 1;
          leftover -= 1;
        }
        return v;
      });
      assert.equal(leftover, 0, ctx);
      assert.deepEqual(result, expected, ctx);

      for (let i = 0; i < n; i++) {
        const r = BigInt(result[i]);
        // within 1 cent of exact share: floor <= r <= floor + 1, and exact shares stay exact
        assert.ok(r >= floors[i] && r <= floors[i] + 1n, `${ctx} index ${i}`);
        if (!eligible[i]) assert.equal(r, floors[i], `${ctx} index ${i} exact`);
        if (weights[i] === 0n) assert.equal(result[i], 0, `${ctx} index ${i} zero weight`);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// S-1 Split evenly
// ---------------------------------------------------------------------------

describe('S-1 split evenly', () => {
  test('S-1.1 $100.00 / 4 people = $25.00 each, total $100.00', () => {
    const r = even({ subtotalText: '100.00', peopleText: '4' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [2500, 2500, 2500, 2500]);
    assert.equal(r.bill.totalCents, 10000);
    assert.deepEqual(r.shares.map((s) => s.name), ['Person 1', 'Person 2', 'Person 3', 'Person 4']);
    assert.deepEqual(r.shares.map((s) => s.key), ['p1', 'p2', 'p3', 'p4']);
  });

  test('S-1.2 $100.00 split 3 ways gives 33.34 / 33.33 / 33.33', () => {
    const r = even({ subtotalText: '100.00', peopleText: '3' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [3334, 3333, 3333]);
    assert.equal(sum(totalsOf(r)), 10000);
  });

  test('S-1.3 $80 + $6.40 tax + 18% tip, 4 people: tip $14.40, total $100.80, $25.20 each', () => {
    const r = even({ subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '4' });
    assertOk(r);
    assert.deepEqual(r.bill, {
      subtotalCents: 8000,
      taxCents: 640,
      tipBp: 1800,
      tipCents: 1440,
      totalCents: 10080,
    });
    assert.deepEqual(totalsOf(r), [2520, 2520, 2520, 2520]);
  });

  test('S-1.4 one person owes the whole bill total', () => {
    const r = even({ subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '1' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [10080]);
  });

  test('S-1.5 $0.01 / 3 people = 0.01 / 0.00 / 0.00', () => {
    const r = even({ subtotalText: '0.01', peopleText: '3' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [1, 0, 0]);
    assert.equal(r.bill.totalCents, 1);
  });

  test('S-1.6 $1,000,000 + 20% tip, 3 people: tip $200,000, total $1,200,000, $400,000 each', () => {
    const r = even({ subtotalText: '1000000', tip: tip(20), peopleText: '3' });
    assertOk(r);
    assert.equal(r.bill.tipCents, 20_000_000);
    assert.equal(r.bill.totalCents, 120_000_000);
    assert.deepEqual(totalsOf(r), [40_000_000, 40_000_000, 40_000_000]);
  });

  test('S-1.7 changing people from 4 to 5 recalculates to $20.16 each', () => {
    const base = { subtotalText: '80.00', taxText: '6.40', tip: tip(18) };
    assert.deepEqual(totalsOf(even({ ...base, peopleText: '4' })), [2520, 2520, 2520, 2520]);
    const r = even({ ...base, peopleText: '5' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [2016, 2016, 2016, 2016, 2016]);
  });

  test('S-1.8 people 2.5 / abc / -3 give peopleFormat on key people and no shares', () => {
    for (const t of ['2.5', 'abc', '-3']) {
      const r = even({ subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: t });
      assertInvalid(r, { people: M.peopleFormat });
    }
  });

  test('S-1.9 people 0 / 51 / 50', () => {
    const base = { subtotalText: '100.00' };
    assertInvalid(even({ ...base, peopleText: '0' }), { people: M.peopleMin });
    assertInvalid(even({ ...base, peopleText: '51' }), { people: M.peopleMaxEven });
    const r = even({ ...base, peopleText: '50' });
    assertOk(r);
    assert.equal(r.shares.length, 50);
    assert.equal(sum(totalsOf(r)), 10000);
    assert.ok(totalsOf(r).every((c) => c === 200));
  });

  test('S-1.10 correcting people clears the error and gives $50.40 each', () => {
    const base = { subtotalText: '80.00', taxText: '6.40', tip: tip(18) };
    assert.equal(even({ ...base, peopleText: '2.5' }).status, 'invalid');
    const r = even({ ...base, peopleText: '2' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [5040, 5040]);
  });

  test('S-1.11 nothing entered gives no error and the even hint', () => {
    const r = even();
    assertEmptyResult(r, 'incomplete', M.hintEven);
    assert.deepEqual(r.errors, {});
  });

  test('S-1.11 subtotal only, or people only, is incomplete with the even hint', () => {
    assertEmptyResult(even({ subtotalText: '10' }), 'incomplete', M.hintEven);
    assertEmptyResult(even({ peopleText: '3' }), 'incomplete', M.hintEven);
    assert.deepEqual(even({ subtotalText: '10' }).errors, {});
  });

  test('even shares leave items / tax / tip split null (only the total is split)', () => {
    const r = even({ subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '4' });
    for (const s of r.shares) {
      assert.equal(s.itemsCents, null);
      assert.equal(s.taxCents, null);
      assert.equal(s.tipCents, null);
    }
  });
});

// ---------------------------------------------------------------------------
// S-2 Tip
// ---------------------------------------------------------------------------

describe('S-2 tip on pre-tax subtotal', () => {
  const run = (o) => even({ peopleText: '1', ...o });

  test('S-2.2 $50 + $4 tax + 20% tip: tip $10.00 (on the subtotal), total $64.00', () => {
    const r = run({ subtotalText: '50.00', taxText: '4.00', tip: tip(20) });
    assertOk(r);
    assert.equal(r.bill.tipCents, 1000);
    assert.equal(r.bill.totalCents, 6400);
  });

  test('S-2.3 $10.25 at 18%: tip $1.85, total $12.10', () => {
    const r = run({ subtotalText: '10.25', tip: tip(18) });
    assertOk(r);
    assert.equal(r.bill.tipCents, 185);
    assert.equal(r.bill.totalCents, 1210);
  });

  test('S-2.4 $0.02 at 15%: tip $0.00', () => {
    const r = run({ subtotalText: '0.02', tip: tip(15) });
    assertOk(r);
    assert.equal(r.bill.tipCents, 0);
    assert.equal(r.bill.totalCents, 2);
  });

  test('S-2.5 $40.00 custom 17.5%: tip $7.00', () => {
    const r = run({ subtotalText: '40.00', tip: tip('custom', '17.5') });
    assertOk(r);
    assert.equal(r.bill.tipBp, 1750);
    assert.equal(r.bill.tipCents, 700);
  });

  test('S-2.6 No tip gives $0.00 tip line', () => {
    const r = run({ subtotalText: '40.00', tip: tip(0) });
    assertOk(r);
    assert.equal(r.bill.tipBp, 0);
    assert.equal(r.bill.tipCents, 0);
    assert.equal(r.bill.totalCents, 4000);
  });

  test('S-2 preset choices map to basis points', () => {
    for (const [choice, bp] of [[0, 0], [15, 1500], [18, 1800], [20, 2000]]) {
      assert.equal(run({ subtotalText: '10.00', tip: tip(choice) }).bill.tipBp, bp);
    }
  });

  test('S-2.7 custom 100% equals the subtotal with no error', () => {
    const r = run({ subtotalText: '40.00', tip: tip('custom', '100') });
    assertOk(r);
    assert.equal(r.bill.tipCents, 4000);
    assert.equal(r.bill.totalCents, 8000);
  });

  test('S-2.7 custom 0% is accepted', () => {
    const r = run({ subtotalText: '40.00', tip: tip('custom', '0') });
    assertOk(r);
    assert.equal(r.bill.tipCents, 0);
  });

  test('S-2.8 custom 100.01 -> too large', () => {
    assertInvalid(run({ subtotalText: '40.00', tip: tip('custom', '100.01') }), { tipCustom: M.tipTooLarge });
  });

  test('S-2.8 custom -5 -> negative', () => {
    assertInvalid(run({ subtotalText: '40.00', tip: tip('custom', '-5') }), { tipCustom: M.tipNegative });
  });

  test('S-2.8 custom abc or empty -> format', () => {
    assertInvalid(run({ subtotalText: '40.00', tip: tip('custom', 'abc') }), { tipCustom: M.tipFormat });
    assertInvalid(run({ subtotalText: '40.00', tip: tip('custom', '') }), { tipCustom: M.tipFormat });
  });

  test('S-2.8 custom 17.555 -> too many decimals', () => {
    assertInvalid(run({ subtotalText: '40.00', tip: tip('custom', '17.555') }), { tipCustom: M.tooManyDecimals });
  });

  test('S-2.8 tip errors show even while other required fields are empty', () => {
    const r = even({ tip: tip('custom', 'abc') });
    assertInvalid(r, { tipCustom: M.tipFormat });
  });

  test('S-2.9 choosing 15% after an error clears it; leftover custom text is ignored', () => {
    const bad = run({ subtotalText: '40.00', tip: tip('custom', 'abc') });
    assert.equal(bad.status, 'invalid');
    const r = run({ subtotalText: '40.00', tip: tip(15, 'abc') });
    assertOk(r);
    assert.equal(r.bill.tipBp, 1500);
    assert.equal(r.bill.tipCents, 600);
  });

  test('S-2 tip choices apply on the itemized tab too (custom error key and 20% value)', () => {
    const people = ['Ali'];
    const items = [['Meal', '50.00', [0]]];
    const r = itemized({ people, items, tax: '4.00', tipVal: tip(20) });
    assertOk(r);
    assert.equal(r.bill.tipCents, 1000);
    assert.equal(r.bill.totalCents, 6400);
    assertInvalid(itemized({ people, items, tipVal: tip('custom', '100.01') }), { tipCustom: M.tipTooLarge });
  });
});

// ---------------------------------------------------------------------------
// S-3 Amount validation
// ---------------------------------------------------------------------------

describe('S-3 clear messages for invalid amounts', () => {
  const sub = (subtotalText, extra = {}) => even({ subtotalText, peopleText: '1', ...extra });

  test('S-3.1 accepted forms parse as $1,234.50 (subtotal) and $0.50 for .5', () => {
    for (const t of ['1234.5', '$1,234.50', ' 1234.50 ', '1,234.5']) {
      const r = sub(t);
      assertOk(r);
      assert.equal(r.bill.subtotalCents, 123450, t);
    }
    const r = sub('.5');
    assertOk(r);
    assert.equal(r.bill.subtotalCents, 50);
  });

  test('S-3.1 same forms accepted for tax', () => {
    for (const t of ['12.5', '$12.50', ' 12.50 ', '.5']) {
      const r = sub('2000', { taxText: t });
      assertOk(r);
    }
    assert.equal(sub('2000', { taxText: '1,234.5' }).bill.taxCents, 123450);
    assert.equal(sub('2000', { taxText: '.5' }).bill.taxCents, 50);
  });

  test('S-3.2 12.345 -> too many decimals on subtotal and tax', () => {
    assertInvalid(sub('12.345'), { subtotal: M.tooManyDecimals });
    assertInvalid(sub('100', { taxText: '12.345' }), { tax: M.tooManyDecimals });
  });

  test('S-3.3 -5 -> negative on subtotal and tax', () => {
    assertInvalid(sub('-5'), { subtotal: M.moneyNegative });
    assertInvalid(sub('100', { taxText: '-5' }), { tax: M.moneyNegative });
  });

  test('S-3.4 malformed amounts -> format message', () => {
    for (const t of ['abc', '12.3.4', '1,23', '1e5', 'Infinity']) {
      assertInvalid(sub(t), { subtotal: M.moneyFormat });
      assertInvalid(sub('100', { taxText: t }), { tax: M.moneyFormat });
    }
  });

  test('S-3.5 over $1,000,000.00 -> too large; exactly $1,000,000.00 accepted', () => {
    assertInvalid(sub('1000000.01'), { subtotal: M.moneyTooLarge });
    assertInvalid(sub('99999999999999999999'), { subtotal: M.moneyTooLarge });
    assertInvalid(sub('1000000', { taxText: '1000000.01' }), { tax: M.moneyTooLarge });
    const r = sub('1000000.00');
    assertOk(r);
    assert.equal(r.bill.subtotalCents, 100_000_000);
  });

  test('S-3.6 subtotal 0 -> must be more than $0.00', () => {
    assertInvalid(sub('0'), { subtotal: M.subtotalZero });
    assertInvalid(sub('0.00'), { subtotal: M.subtotalZero });
  });

  test('S-3.6 smallest valid subtotal $0.01 is accepted', () => {
    const r = sub('0.01');
    assertOk(r);
    assert.equal(r.bill.subtotalCents, 1);
  });

  test('S-3.7 empty tax counts as $0.00 with no error', () => {
    const r = sub('20.00', { taxText: '' });
    assertOk(r);
    assert.equal(r.bill.taxCents, 0);
    assert.equal(r.bill.totalCents, 2000);
  });

  test('S-3.8 tax over subtotal -> error on tax; tax equal to subtotal is fine', () => {
    assertInvalid(sub('20.00', { taxText: '25.00' }), { tax: M.taxOverSubtotal });
    const r = sub('20.00', { taxText: '20.00' });
    assertOk(r);
    assert.equal(r.bill.taxCents, 2000);
    assert.equal(r.bill.totalCents, 4000);
  });

  test('S-3.9 valid result then an invalid field: error on that field, nothing else shown', () => {
    const base = { subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '4' };
    assertOk(even(base));
    assertInvalid(even({ ...base, subtotalText: 'abc' }), { subtotal: M.moneyFormat });
    assertInvalid(even({ ...base, taxText: '1e5' }), { tax: M.moneyFormat });
  });

  test('S-3.10 correcting the field brings shares back from the corrected value', () => {
    const base = { subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '4' };
    assert.equal(even({ ...base, subtotalText: 'abc' }).status, 'invalid');
    const r = even({ ...base, subtotalText: '90.00' });
    assertOk(r);
    assert.equal(r.bill.subtotalCents, 9000);
    assert.equal(r.bill.tipCents, 1620);
    assert.equal(r.bill.totalCents, 9000 + 640 + 1620);
  });

  test('S-3 (status rule 1) errors are collected across fields, even when others are empty', () => {
    assertInvalid(even({ subtotalText: 'abc' }), { subtotal: M.moneyFormat });
    assertInvalid(even({ subtotalText: 'abc', taxText: '-1', peopleText: '0' }), {
      subtotal: M.moneyFormat,
      tax: M.moneyNegative,
      people: M.peopleMin,
    });
  });

  test('S-3 cross-field tax check is skipped when the subtotal is invalid', () => {
    assertInvalid(sub('abc', { taxText: '25.00' }), { subtotal: M.moneyFormat });
  });

  test('S-3 item prices use the same rules (itemized tab)', () => {
    const run = (price) => itemized({ people: ['Ali'], items: [['X', price, [0]]] });
    assertInvalid(run('12.345'), { 'price:i0': M.tooManyDecimals });
    assertInvalid(run('-5'), { 'price:i0': M.moneyNegative });
    assertInvalid(run('abc'), { 'price:i0': M.moneyFormat });
    assertInvalid(run('1,23'), { 'price:i0': M.moneyFormat });
    assertInvalid(run('1000000.01'), { 'price:i0': M.moneyTooLarge });
    assertInvalid(run('99999999999999999999'), { 'price:i0': M.moneyTooLarge });
    const ok = run(' $1,234.5 ');
    assertOk(ok);
    assert.equal(ok.bill.subtotalCents, 123450);
    assert.equal(run('.5').bill.subtotalCents, 50);
    assert.equal(run('1000000.00').status, 'ok');
  });
});

// ---------------------------------------------------------------------------
// S-4 Split by item
// ---------------------------------------------------------------------------

describe('S-4 split by item', () => {
  const aliSara = ['Ali', 'Sara'];
  const three = ['Ali', 'Sara', 'Omar'];

  test('S-4.1 Burger $30 (Ali), Salad $10 (Sara), tax $4: Ali $33.00, Sara $11.00, total $44.00', () => {
    const r = itemized({
      people: aliSara,
      items: [['Burger', '30.00', ['Ali']], ['Salad', '10.00', ['Sara']]],
      tax: '4.00',
    });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [3300, 1100]);
    assert.deepEqual(r.shares.map((s) => s.itemsCents), [3000, 1000]);
    assert.deepEqual(r.shares.map((s) => s.taxCents), [300, 100]);
    assert.deepEqual(r.shares.map((s) => s.tipCents), [0, 0]);
    assert.equal(r.bill.totalCents, 4400);
    assert.deepEqual(r.shares.map((s) => s.key), ['p0', 'p1']);
    assert.deepEqual(r.shares.map((s) => s.name), ['Ali', 'Sara']);
  });

  test('S-4.2 Nachos $10 shared by three: 3.34 / 3.33 / 3.33', () => {
    const r = itemized({ people: three, items: [['Nachos', '10.00', three]] });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [334, 333, 333]);
  });

  test('S-4.3 Wine shared by two, Soda for Omar, 20% tip: 12.00 / 12.00 / 6.00, tip $5.00', () => {
    const r = itemized({
      people: three,
      items: [['Wine', '20.00', ['Ali', 'Sara']], ['Soda', '5.00', ['Omar']]],
      tipVal: tip(20),
    });
    assertOk(r);
    assert.equal(r.bill.tipCents, 500);
    assert.deepEqual(totalsOf(r), [1200, 1200, 600]);
  });

  test('S-4.4 Omar with no items owes $0.00 for items, tax and tip; Ali and Sara $12.80; total $25.60', () => {
    const r = itemized({
      people: three,
      items: [['Pizza', '20.00', ['Ali', 'Sara']]],
      tax: '2.00',
      tipVal: tip(18),
    });
    assertOk(r);
    const omar = r.shares[2];
    assert.equal(omar.itemsCents, 0);
    assert.equal(omar.taxCents, 0);
    assert.equal(omar.tipCents, 0);
    assert.equal(omar.totalCents, 0);
    assert.deepEqual(totalsOf(r), [1280, 1280, 0]);
    assert.equal(r.bill.totalCents, 2560);
  });

  test('S-4.5 item with a price but nobody chosen -> unassigned on that item, no shares', () => {
    const r = itemized({ people: aliSara, items: [['Burger', '30.00', []]] });
    assertInvalid(r, { 'sharedBy:i0': M.itemUnassigned });
  });

  test('S-4.6 item price 0 -> priceZero on that item', () => {
    const r = itemized({ people: aliSara, items: [['Burger', '0', ['Ali']]] });
    assertInvalid(r, { 'price:i0': M.priceZero });
  });

  test('S-4.6 price zero and unassigned can both apply to one item', () => {
    const r = itemized({ people: aliSara, items: [['Burger', '0', []]] });
    assertInvalid(r, { 'price:i0': M.priceZero, 'sharedBy:i0': M.itemUnassigned });
  });

  test('S-4.7 names Ali and " ali " (case/spaces differ) -> duplicate on the later person', () => {
    const r = itemized({ people: ['Ali', ' ali '], items: [['X', '10', [0]]] });
    assertInvalid(r, { 'name:p1': M.nameDuplicate });
  });

  test('S-4.7 a blank-name person clashes with an earlier person literally called "Person 2"', () => {
    const r = itemized({ people: ['Person 2', ''], items: [['X', '10', [0]]] });
    assertInvalid(r, { 'name:p1': M.nameDuplicate });
  });

  test('S-4.7 two blank names are not duplicates (Person 1 / Person 2)', () => {
    const r = itemized({ people: ['', ''], items: [['X', '10', [0]]] });
    assertOk(r);
  });

  test('S-4.8 31-character name -> too long; 30 characters is fine; trimmed length counts', () => {
    const n31 = 'a'.repeat(31);
    const n30 = 'a'.repeat(30);
    assertInvalid(itemized({ people: [n31], items: [['X', '10', [0]]] }), { 'name:p0': M.nameTooLong });
    assertOk(itemized({ people: [n30], items: [['X', '10', [0]]] }));
    assertOk(itemized({ people: [`  ${n30}  `], items: [['X', '10', [0]]] }));
  });

  test('S-4.9 blank name appears as "Person N" by list position', () => {
    const r = itemized({ people: ['Ali', '', '   '], items: [['X', '9.00', [0, 1, 2]]] });
    assertOk(r);
    assert.deepEqual(r.shares.map((s) => s.name), ['Ali', 'Person 2', 'Person 3']);
  });

  test('S-4.9 names are trimmed in the display name', () => {
    const r = itemized({ people: ['  Ali  '], items: [['X', '9.00', [0]]] });
    assert.equal(r.shares[0].name, 'Ali');
  });

  test('S-4.10 item shared only by a removed/unknown person id -> unassigned', () => {
    const r = itemized({ people: aliSara, items: [['Pizza', '20.00', ['removed-omar']]] });
    assertInvalid(r, { 'sharedBy:i0': M.itemUnassigned });
  });

  test('S-4.10 unknown ids are ignored when other valid sharers remain', () => {
    const r = itemized({ people: aliSara, items: [['Pizza', '20.00', ['removed-omar', 'Ali']]] });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [2000, 0]);
  });

  test('S-4.11 limits: 1 person OK, 20 people OK, 21 people -> peopleMaxItem on people', () => {
    assertOk(itemized({ people: ['Ali'], items: [['X', '1.00', [0]]] }));

    const names20 = Array.from({ length: 20 }, (_, i) => `N${i}`);
    const r20 = itemized({ people: names20, items: [['X', '20.00', names20]] });
    assertOk(r20);
    assert.equal(r20.shares.length, 20);
    assert.ok(totalsOf(r20).every((c) => c === 100));

    const names21 = Array.from({ length: 21 }, (_, i) => `N${i}`);
    const r21 = itemized({ people: names21, items: [['X', '21.00', names21]] });
    assert.equal(r21.status, 'invalid');
    assert.equal(r21.hint, M.hintFix);
    assert.equal(r21.errors.people, M.peopleMaxItem);
    assert.equal(r21.shares, null);
  });

  test('S-4.11 limits: 100 items OK, 101 items -> itemsMax on items', () => {
    const mk = (n) => Array.from({ length: n }, (_, i) => [`I${i}`, '1.00', [0]]);
    const r100 = itemized({ people: ['Ali'], items: mk(100) });
    assertOk(r100);
    assert.equal(r100.bill.subtotalCents, 10000);
    const r101 = itemized({ people: ['Ali'], items: mk(101) });
    assert.equal(r101.status, 'invalid');
    assert.equal(r101.hint, M.hintFix);
    assert.equal(r101.errors.items, M.itemsMax);
    assert.equal(r101.shares, null);
  });

  test('S-4.12 items summing above $1,000,000.00 -> itemsTooLarge on key items', () => {
    const r = itemized({
      people: ['Ali'],
      items: [['A', '600000.00', [0]], ['B', '400000.01', [0]]],
    });
    assertInvalid(r, { items: M.itemsTooLarge });
  });

  test('S-4.12 items summing to exactly $1,000,000.00 are accepted', () => {
    const r = itemized({
      people: ['Ali', 'Sara'],
      items: [['A', '600000.00', [0]], ['B', '400000.00', [1]]],
    });
    assertOk(r);
    assert.equal(r.bill.subtotalCents, 100_000_000);
  });

  test('S-4.13 items $20.00 and tax $25.00 -> tax over subtotal; tax $20.00 is fine', () => {
    const items = [['A', '20.00', [0]]];
    assertInvalid(itemized({ people: ['Ali'], items, tax: '25.00' }), { tax: M.taxOverSubtotal });
    assertOk(itemized({ people: ['Ali'], items, tax: '20.00' }));
  });

  test('S-4.13 tax check is skipped while a price is empty or invalid', () => {
    const empty = itemized({
      people: ['Ali'],
      items: [['A', '20.00', [0]], ['B', '', [0]]],
      tax: '25.00',
    });
    assertEmptyResult(empty, 'incomplete', M.hintItemPrice);
    assert.deepEqual(empty.errors, {});

    const bad = itemized({
      people: ['Ali'],
      items: [['A', '20.00', [0]], ['B', 'abc', [0]]],
      tax: '25.00',
    });
    assertInvalid(bad, { 'price:i1': M.moneyFormat });
  });

  test('S-4.14 no items -> incomplete with the no-items hint', () => {
    const r = itemized({ people: aliSara, items: [] });
    assertEmptyResult(r, 'incomplete', M.hintNoItems);
    assert.deepEqual(r.errors, {});
  });

  test('S-4.17 item added without a price: no errors at all, hint asks for a price', () => {
    const r = itemized({ people: aliSara, items: [['Burger', '', []]] });
    assertEmptyResult(r, 'incomplete', M.hintItemPrice);
    assert.deepEqual(r.errors, {});
  });

  test('S-4.17 empty price among valid items still gives the price hint', () => {
    const r = itemized({
      people: aliSara,
      items: [['A', '10.00', ['Ali']], ['B', '   ', ['Sara']]],
    });
    assertEmptyResult(r, 'incomplete', M.hintItemPrice);
  });

  test('S-4 (status rule 1) an error elsewhere wins over an empty price', () => {
    const r = itemized({
      people: aliSara,
      items: [['A', '10.00', []], ['B', '', []]],
    });
    assertInvalid(r, { 'sharedBy:i0': M.itemUnassigned });
  });

  test('S-4 name errors show even when there are no items yet', () => {
    const r = itemized({ people: ['Ali', 'ali'], items: [] });
    assertInvalid(r, { 'name:p1': M.nameDuplicate });
  });

  test('S-4 fractional per-person item shares are exact (item shared by 3 and by 2)', () => {
    // A $10.00 / 3 and B $5.00 / 2: exact item shares 3.333.., 3.333.. + 2.5, 3.333.. + 2.5 -> 3.33, 5.83.., 5.83..
    const r = itemized({
      people: three,
      items: [['A', '10.00', three], ['B', '5.00', ['Sara', 'Omar']]],
    });
    assertOk(r);
    assert.equal(sum(r.shares.map((s) => s.itemsCents)), 1500);
    assert.deepEqual(r.shares.map((s) => s.itemsCents), [334, 583, 583]);
  });
});

// ---------------------------------------------------------------------------
// S-5 Breakdown
// ---------------------------------------------------------------------------

describe('S-5 see how each share was worked out', () => {
  test('S-5.1 bill carries subtotal, tax, tip with percentage and total (even)', () => {
    const r = even({ subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '4' });
    assertOk(r);
    assert.deepEqual(r.bill, {
      subtotalCents: 8000,
      taxCents: 640,
      tipBp: 1800,
      tipCents: 1440,
      totalCents: 10080,
    });
  });

  test('S-5.1 bill carries the same fields (itemized)', () => {
    const r = itemized({
      people: ['Ali', 'Sara'],
      items: [['Burger', '30.00', ['Ali']], ['Salad', '10.00', ['Sara']]],
      tax: '4.00',
      tipVal: tip(15),
    });
    assertOk(r);
    assert.deepEqual(r.bill, {
      subtotalCents: 4000,
      taxCents: 400,
      tipBp: 1500,
      tipCents: 600,
      totalCents: 5000,
    });
  });

  test('S-5.2 each row total equals items + tax + tip', () => {
    const r = itemized({
      people: ['Ali', 'Sara', 'Omar'],
      items: [['A', '17.33', [0, 1]], ['B', '9.99', [0, 1, 2]], ['C', '3.01', [2]]],
      tax: '3.17',
      tipVal: tip('custom', '17.55'),
    });
    assertOk(r);
    for (const s of r.shares) assert.equal(s.totalCents, s.itemsCents + s.taxCents + s.tipCents);
  });

  test('S-5.3 totals row: columns add up to the bill', () => {
    const r = itemized({
      people: ['Ali', 'Sara', 'Omar'],
      items: [['A', '17.33', [0, 1]], ['B', '9.99', [0, 1, 2]], ['C', '3.01', [2]]],
      tax: '3.17',
      tipVal: tip(20),
    });
    assertOk(r);
    assert.equal(sum(r.shares.map((s) => s.itemsCents)), r.bill.subtotalCents);
    assert.equal(sum(r.shares.map((s) => s.taxCents)), r.bill.taxCents);
    assert.equal(sum(r.shares.map((s) => s.tipCents)), r.bill.tipCents);
    assert.equal(sum(totalsOf(r)), r.bill.totalCents);
  });

  test('S-5.4 Nachos $10 for three, tax $1.00: totals 3.67/3.67/3.66; items 3.34/3.33/3.33, tax 0.33/0.34/0.33', () => {
    const three = ['Ali', 'Sara', 'Omar'];
    const r = itemized({ people: three, items: [['Nachos', '10.00', three]], tax: '1.00' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [367, 367, 366]);
    assert.deepEqual(r.shares.map((s) => s.itemsCents), [334, 333, 333]);
    assert.deepEqual(r.shares.map((s) => s.taxCents), [33, 34, 33]);
    assert.equal(sum(totalsOf(r)), 1100);
    assert.equal(r.bill.totalCents, 1100);
    assert.equal(sum(r.shares.map((s) => s.itemsCents)), 1000);
    assert.equal(sum(r.shares.map((s) => s.taxCents)), 100);
  });

  test('S-5.6 Nachos $10 for three, tax $1.00, tip 20%: bill $13.00, totals 4.34/4.33/4.33, no one pays a cent over', () => {
    const three = ['Ali', 'Sara', 'Omar'];
    const r = itemized({ people: three, items: [['Nachos', '10.00', three]], tax: '1.00', tipVal: tip(20) });
    assertOk(r);
    assert.equal(r.bill.totalCents, 1300);
    assert.deepEqual(totalsOf(r), [434, 433, 433]);
    assert.deepEqual(r.shares.map((s) => [s.itemsCents, s.taxCents, s.tipCents]), [
      [334, 34, 66],
      [333, 33, 67],
      [333, 33, 67],
    ]);
  });

  test('S-5.7 each total is within one cent of exact and equals R-4 applied to totals', () => {
    const scenarios = [
      {
        people: ['Ali', 'Sara', 'Omar'],
        items: [['A', '10.00', [0, 1, 2]]],
        tax: '1.00',
        tipVal: tip(20),
      },
      {
        people: ['Ali', 'Sara', 'Omar'],
        items: [['Pizza', '18.50', [0, 1]], ['Salad', '12.00', [2]], ['Lemonade', '9.00', [0, 1, 2]]],
        tax: '3.55',
        tipVal: tip(18),
      },
      {
        people: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
        items: [['X', '19.99', [0, 1, 2, 3, 4, 5, 6]], ['Y', '0.01', [3, 4]], ['Z', '33.33', [0, 6, 2]]],
        tax: '5.55',
        tipVal: tip('custom', '17.55'),
      },
      {
        people: ['Ali', 'Sara', 'Omar'],
        items: [['Pizza', '20.00', [0, 1]]],
        tax: '2.00',
        tipVal: tip(18),
      },
      {
        people: ['Ali', 'Sara', 'Omar', 'Dev'],
        items: [['A', '7.01', [0, 1, 2]], ['B', '3.33', [1, 3]], ['C', '0.07', [0, 1, 2, 3]]],
        tax: '0.99',
        tipVal: tip(15),
      },
    ];
    for (const spec of scenarios) {
      const r = itemized(spec);
      assertOk(r);
      const ref = referenceItemized(spec, r.bill);
      const label = JSON.stringify(spec);
      r.shares.forEach((s, i) => {
        // |got - exact| <= 1 cent, as BigInt fractions: |got*W - total*w| <= W
        const diff = BigInt(s.totalCents) * ref.W - BigInt(r.bill.totalCents) * ref.w[i];
        assert.ok((diff < 0n ? -diff : diff) <= ref.W, `within one cent, person ${i}: ${label}`);
      });
      assert.deepEqual(totalsOf(r), ref.totals, `R-4 on totals: ${label}`);
    }
  });

  test('R-4a breakdown: Pizza 18.50 (Ali+Sara), Salad 12.00 (Omar), Lemonade 9.00 (all), tax 3.55, tip 18%', () => {
    const r = itemized({
      people: ['Ali', 'Sara', 'Omar'],
      items: [['Pizza', '18.50', [0, 1]], ['Salad', '12.00', [2]], ['Lemonade', '9.00', [0, 1, 2]]],
      tax: '3.55',
      tipVal: tip(18),
    });
    assertOk(r);
    assert.equal(r.bill.totalCents, 5016);
    assert.deepEqual(totalsOf(r), [1556, 1556, 1904]);
    assert.deepEqual(r.shares.map((s) => s.itemsCents), [1225, 1225, 1500]);
    assert.deepEqual(r.shares.map((s) => s.taxCents), [111, 110, 134]);
    assert.deepEqual(r.shares.map((s) => s.tipCents), [220, 221, 270]);
  });

  test('S-5.5 shares add up to the bill total (even and itemized)', () => {
    const e = even({ subtotalText: '123.45', taxText: '9.88', tip: tip(18), peopleText: '7' });
    assert.equal(sum(totalsOf(e)), e.bill.totalCents);
    const i = itemized({ people: ['A', 'B'], items: [['X', '10.01', [0, 1]]], tax: '0.77', tipVal: tip(15) });
    assert.equal(sum(totalsOf(i)), i.bill.totalCents);
  });
});

// ---------------------------------------------------------------------------
// S-6 Summary
// ---------------------------------------------------------------------------

describe('S-6 who owes what summary', () => {
  const S61Even = { subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '4' };
  const burgerSalad = {
    people: ['Ali', 'Sara'],
    items: [['Burger', '30.00', ['Ali']], ['Salad', '10.00', ['Sara']]],
    tax: '4.00',
  };

  test('S-6.2 even summary text is exact', () => {
    const r = even(S61Even);
    assert.equal(
      r.summary,
      [
        'Bill total: $100.80',
        'Subtotal $80.00 + tax $6.40 + tip $14.40 (18%)',
        'Person 1 owes $25.20',
        'Person 2 owes $25.20',
        'Person 3 owes $25.20',
        'Person 4 owes $25.20',
      ].join('\n'),
    );
  });

  test('S-6.3 itemized summary text is exact', () => {
    const r = itemized(burgerSalad);
    assert.equal(
      r.summary,
      [
        'Bill total: $44.00',
        'Subtotal $40.00 + tax $4.00 + tip $0.00 (0%)',
        'Ali owes $33.00 (items $30.00, tax $3.00, tip $0.00)',
        'Sara owes $11.00 (items $10.00, tax $1.00, tip $0.00)',
      ].join('\n'),
    );
  });

  test('S-6 summary has no trailing newline', () => {
    assert.ok(!even(S61Even).summary.endsWith('\n'));
    assert.ok(!itemized(burgerSalad).summary.endsWith('\n'));
  });

  test('S-6 summary shows custom percentage without trailing zeros', () => {
    const r = even({ subtotalText: '40.00', tip: tip('custom', '17.5'), peopleText: '1' });
    assert.equal(r.summary.split('\n')[1], 'Subtotal $40.00 + tax $0.00 + tip $7.00 (17.5%)');
  });

  test('S-6 summary uses thousands separators', () => {
    const r = even({ subtotalText: '1000000', tip: tip(20), peopleText: '3' });
    assert.equal(r.summary.split('\n')[0], 'Bill total: $1,200,000.00');
    assert.equal(r.summary.split('\n')[2], 'Person 1 owes $400,000.00');
  });

  test('S-6.4 changing an input gives an updated summary', () => {
    const a = even(S61Even).summary;
    const b = even({ ...S61Even, peopleText: '5' }).summary;
    assert.notEqual(a, b);
    assert.ok(b.includes('Person 5 owes $20.16'));
    assert.ok(b.includes('Person 1 owes $20.16'));
  });

  test('S-6.7 no summary when invalid or incomplete', () => {
    assert.equal(even({ ...S61Even, peopleText: 'abc' }).summary, null);
    assert.equal(even().summary, null);
    assert.equal(itemized({ people: ['Ali'], items: [] }).summary, null);
    assert.equal(itemized({ people: ['Ali'], items: [['X', '', []]] }).summary, null);
    assert.equal(itemized({ people: ['Ali'], items: [['X', '5', []]] }).summary, null);
  });

  test('S-6.7 status ok is the only status with a summary', () => {
    for (const r of [even(), even({ subtotalText: 'x', peopleText: '2' }), itemized({ people: ['A'], items: [] })]) {
      assert.notEqual(r.status, 'ok');
      assert.equal(r.summary, null);
    }
  });

  test('S-6 unpaid summary lists people in list order with blank names as Person N', () => {
    const r = itemized({ people: ['Ali', '', 'Omar'], items: [['X', '3.00', [0, 1, 2]]] });
    const lines = r.summary.split('\n');
    assert.equal(lines[2], 'Ali owes $1.00 (items $1.00, tax $0.00, tip $0.00)');
    assert.equal(lines[3], 'Person 2 owes $1.00 (items $1.00, tax $0.00, tip $0.00)');
    assert.equal(lines[4], 'Omar owes $1.00 (items $1.00, tax $0.00, tip $0.00)');
  });
});

// ---------------------------------------------------------------------------
// S-7 Who paid
// ---------------------------------------------------------------------------

describe('S-7 say who paid', () => {
  const S61Even = { subtotalText: '80.00', taxText: '6.40', tip: tip(18), peopleText: '4' };
  const burgerSalad = {
    people: ['Ali', 'Sara'],
    items: [['Burger', '30.00', ['Ali']], ['Salad', '10.00', ['Sara']]],
    tax: '4.00',
  };

  test('S-7.1 even summary with Person 1 as payer is exact', () => {
    const r = even({ ...S61Even, payerIndex: 0 });
    assertOk(r);
    assert.equal(
      r.summary,
      [
        'Bill total: $100.80',
        'Subtotal $80.00 + tax $6.40 + tip $14.40 (18%)',
        'Person 1 paid the bill.',
        'Person 2 owes Person 1 $25.20',
        'Person 3 owes Person 1 $25.20',
        'Person 4 owes Person 1 $25.20',
        'Person 1 gets back $75.60 in total.',
      ].join('\n'),
    );
  });

  test('S-7.2 itemized summary with Ali as payer is exact', () => {
    const r = itemized({ ...burgerSalad, payer: 'Ali' });
    assertOk(r);
    assert.equal(
      r.summary,
      [
        'Bill total: $44.00',
        'Subtotal $40.00 + tax $4.00 + tip $0.00 (0%)',
        'Ali paid the bill.',
        'Sara owes Ali $11.00 (items $10.00, tax $1.00, tip $0.00)',
        'Ali gets back $11.00 in total.',
      ].join('\n'),
    );
  });

  test('S-7 payer in the middle: other lines keep list order', () => {
    const r = even({ ...S61Even, payerIndex: 2 });
    assert.deepEqual(r.summary.split('\n').slice(2), [
      'Person 3 paid the bill.',
      'Person 1 owes Person 3 $25.20',
      'Person 2 owes Person 3 $25.20',
      'Person 4 owes Person 3 $25.20',
      'Person 3 gets back $75.60 in total.',
    ]);
  });

  test('S-7.3 payer row is marked isPayer and their own share is still present', () => {
    const r = even({ ...S61Even, payerIndex: 0 });
    assert.deepEqual(r.shares.map((s) => s.isPayer), [true, false, false, false]);
    assert.equal(r.shares[0].totalCents, 2520);
    assert.equal(sum(totalsOf(r)), r.bill.totalCents);

    const i = itemized({ ...burgerSalad, payer: 'Ali' });
    assert.deepEqual(i.shares.map((s) => s.isPayer), [true, false]);
    assert.equal(i.shares[0].totalCents, 3300);
    assert.equal(sum(i.shares.map((s) => s.itemsCents)), i.bill.subtotalCents);
    assert.equal(sum(totalsOf(i)), i.bill.totalCents);
  });

  test('S-7.3 with no payer nobody is marked isPayer', () => {
    assert.ok(even(S61Even).shares.every((s) => s.isPayer === false));
    assert.ok(itemized(burgerSalad).shares.every((s) => s.isPayer === false));
  });

  test('S-7.4 one person who paid: "paid the bill" then "Nobody else owes anything."', () => {
    const r = even({ ...S61Even, peopleText: '1', payerIndex: 0 });
    assertOk(r);
    const lines = r.summary.split('\n');
    assert.deepEqual(lines.slice(-2), ['Person 1 paid the bill.', 'Nobody else owes anything.']);
    assert.equal(lines.length, 4);
    assert.ok(!r.summary.includes('gets back'));
  });

  test('S-7.4 same on the itemized tab', () => {
    const r = itemized({ people: ['Ali'], items: [['X', '10.00', [0]]], payer: 'Ali' });
    assert.deepEqual(r.summary.split('\n').slice(-2), ['Ali paid the bill.', 'Nobody else owes anything.']);
  });

  test('S-7.5 payerIndex beyond the people count is treated as no payer', () => {
    const none = even({ ...S61Even, peopleText: '3', payerIndex: null });
    const beyond = even({ ...S61Even, peopleText: '3', payerIndex: 3 });
    assertOk(beyond);
    assert.equal(beyond.summary, none.summary);
    assert.ok(beyond.shares.every((s) => s.isPayer === false));
    const far = even({ ...S61Even, peopleText: '3', payerIndex: 99 });
    assert.equal(far.summary, none.summary);
  });

  test('S-7.5 last valid index (people - 1) is a payer', () => {
    const r = even({ ...S61Even, peopleText: '3', payerIndex: 2 });
    assert.deepEqual(r.shares.map((s) => s.isPayer), [false, false, true]);
  });

  test('S-7.6 payerId matching no person is treated as no payer', () => {
    const none = itemized(burgerSalad);
    const ghost = calc.calculateItemized({ ...itemizedInput(burgerSalad), payerId: 'removed-omar' });
    assertOk(ghost);
    assert.equal(ghost.summary, none.summary);
    assert.ok(ghost.shares.every((s) => s.isPayer === false));
  });

  test('S-7.6 renaming the payer keeps them as payer under the new name', () => {
    const base = {
      items: [['Pizza', '30.00', [0, 1, 2]]],
      people: ['Ali', 'Sara', 'Omar'],
    };
    const before = calc.calculateItemized(itemizedInput({ ...base, payer: 'Omar' }));
    assert.ok(before.summary.includes('Omar paid the bill.'));

    const input = itemizedInput({ ...base, payer: 'Omar' });
    input.people[2].name = 'Omar K'; // same id, new name
    const after = calc.calculateItemized(input);
    assertOk(after);
    assert.ok(after.summary.includes('Omar K paid the bill.'));
    assert.ok(after.summary.includes('Ali owes Omar K $10.00'));
    assert.ok(after.summary.includes('Omar K gets back $20.00 in total.'));
    assert.equal(after.shares[2].name, 'Omar K');
    assert.equal(after.shares[2].isPayer, true);
  });

  test('S-7.6 blank-named payer is shown as "Person N"', () => {
    const r = itemized({ people: ['Ali', ''], items: [['X', '10.00', [0, 1]]], payer: 1 });
    assert.ok(r.summary.includes('Person 2 paid the bill.'));
    assert.ok(r.summary.includes('Ali owes Person 2 $5.00'));
  });

  test('S-7.7 changing an amount updates the owes lines and the gets-back total', () => {
    const a = even({ ...S61Even, payerIndex: 0 });
    const b = even({ ...S61Even, subtotalText: '100.00', payerIndex: 0 });
    assertOk(b);
    // subtotal 100, tax 6.40, tip 18.00 -> 124.40 / 4 = 31.10
    assert.ok(b.summary.includes('Person 2 owes Person 1 $31.10'));
    assert.ok(b.summary.includes('Person 1 gets back $93.30 in total.'));
    assert.notEqual(a.summary, b.summary);
  });

  test('S-7 gets-back total is bill total minus payer share (uneven cents)', () => {
    const r = even({ subtotalText: '100.00', peopleText: '3', payerIndex: 1 });
    // shares 33.34 / 33.33 / 33.33; payer is Person 2 (33.33) -> gets back 66.67
    assert.deepEqual(r.summary.split('\n').slice(2), [
      'Person 2 paid the bill.',
      'Person 1 owes Person 2 $33.34',
      'Person 3 owes Person 2 $33.33',
      'Person 2 gets back $66.67 in total.',
    ]);
  });

  test('S-7 itemized payer with someone owing $0.00 still lists them', () => {
    const r = itemized({
      people: ['Ali', 'Sara', 'Omar'],
      items: [['Pizza', '20.00', ['Ali', 'Sara']]],
      payer: 'Ali',
    });
    assert.deepEqual(r.summary.split('\n').slice(2), [
      'Ali paid the bill.',
      'Sara owes Ali $10.00 (items $10.00, tax $0.00, tip $0.00)',
      'Omar owes Ali $0.00 (items $0.00, tax $0.00, tip $0.00)',
      'Ali gets back $10.00 in total.',
    ]);
  });

  test('S-7 payer does not affect status or errors', () => {
    assertInvalid(even({ ...S61Even, peopleText: 'abc', payerIndex: 0 }), { people: M.peopleFormat });
    assertEmptyResult(even({ payerIndex: 0 }), 'incomplete', M.hintEven);
  });
});

// ---------------------------------------------------------------------------
// Boundaries
// ---------------------------------------------------------------------------

describe('boundaries', () => {
  test('1 person even', () => {
    const r = even({ subtotalText: '10.00', peopleText: '1' });
    assertOk(r);
    assert.deepEqual(totalsOf(r), [1000]);
  });

  test('50 people even, uneven cents still sum', () => {
    const r = even({ subtotalText: '100.01', tip: tip(18), peopleText: '50' });
    assertOk(r);
    assert.equal(r.shares.length, 50);
    assert.equal(sum(totalsOf(r)), r.bill.totalCents);
    assert.ok(totalsOf(r).every((c) => c === 236 || c === 237));
  });

  test('51 people even rejected', () => {
    assertInvalid(even({ subtotalText: '100', peopleText: '51' }), { people: M.peopleMaxEven });
  });

  test('$1,000,000.00 accepted vs $1,000,000.01 rejected (even)', () => {
    assertOk(even({ subtotalText: '1000000.00', peopleText: '2' }));
    assertInvalid(even({ subtotalText: '1000000.01', peopleText: '2' }), { subtotal: M.moneyTooLarge });
  });

  test('max subtotal + max tax + 100% tip is handled exactly', () => {
    const r = even({
      subtotalText: '1000000',
      taxText: '1000000',
      tip: tip('custom', '100'),
      peopleText: '7',
    });
    assertOk(r);
    assert.equal(r.bill.totalCents, 300_000_000);
    assert.equal(sum(totalsOf(r)), 300_000_000);
  });

  test('tip 0 and 100 accepted, 100.01 rejected', () => {
    const run = (t) => even({ subtotalText: '10', peopleText: '1', tip: tip('custom', t) });
    assertOk(run('0'));
    assertOk(run('100'));
    assertInvalid(run('100.01'), { tipCustom: M.tipTooLarge });
  });

  test('subtotal 0.01 on both tabs', () => {
    assertOk(even({ subtotalText: '0.01', peopleText: '1' }));
    const r = itemized({ people: ['Ali'], items: [['X', '0.01', [0]]] });
    assertOk(r);
    assert.equal(r.bill.totalCents, 1);
  });
});

// ---------------------------------------------------------------------------
// Invariants
// ---------------------------------------------------------------------------

describe('invariants', () => {
  function checkItemized(r, label) {
    assert.equal(r.status, 'ok', label);
    const col = (k) => sum(r.shares.map((s) => s[k]));
    assert.equal(col('itemsCents'), r.bill.subtotalCents, `${label}: items column`);
    assert.equal(col('taxCents'), r.bill.taxCents, `${label}: tax column`);
    assert.equal(col('tipCents'), r.bill.tipCents, `${label}: tip column`);
    for (const s of r.shares) {
      assert.equal(s.totalCents, s.itemsCents + s.taxCents + s.tipCents, `${label}: row ${s.key}`);
    }
    assert.equal(col('totalCents'), r.bill.totalCents, `${label}: total column`);
    assert.equal(
      r.bill.totalCents,
      r.bill.subtotalCents + r.bill.taxCents + r.bill.tipCents,
      `${label}: bill total`,
    );
  }

  const nine = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  const itemizedScenarios = {
    'thirds and halves': {
      people: ['Ali', 'Sara', 'Omar'],
      items: [['A', '10.00', [0, 1, 2]], ['B', '5.00', [1, 2]], ['C', '7.77', [0]]],
      tax: '1.23',
      tipVal: tip(18),
    },
    'seven people sharing odd prices': {
      people: nine,
      items: [['A', '19.99', [0, 1, 2, 3, 4, 5, 6]], ['B', '0.01', [3, 4]], ['C', '33.33', [0, 6, 2]]],
      tax: '5.55',
      tipVal: tip('custom', '17.55'),
    },
    'someone with no items': {
      people: ['Ali', 'Sara', 'Omar'],
      items: [['Pizza', '20.00', [0, 1]]],
      tax: '2.00',
      tipVal: tip(18),
    },
    'tiny amounts': {
      people: ['Ali', 'Sara', 'Omar'],
      items: [['A', '0.01', [0, 1, 2]]],
      tax: '0.01',
      tipVal: tip(20),
    },
    'large amounts': {
      people: ['Ali', 'Sara', 'Omar'],
      items: [['A', '999999.99', [0, 1, 2]], ['B', '0.01', [0, 2]]],
      tax: '1000000',
      tipVal: tip('custom', '100'),
    },
    'no tax and no tip': {
      people: ['Ali', 'Sara'],
      items: [['A', '10.01', [0, 1]]],
      tax: '',
      tipVal: tip(0),
    },
    'with a payer': {
      people: ['Ali', 'Sara', 'Omar'],
      items: [['A', '12.34', [0, 1, 2]], ['B', '4.56', [2]]],
      tax: '1.11',
      tipVal: tip(15),
      payer: 'Sara',
    },
  };

  for (const [label, spec] of Object.entries(itemizedScenarios)) {
    test(`itemized invariants: ${label}`, () => {
      checkItemized(itemized(spec), label);
    });
  }

  test('itemized invariants: 20 people with many mixed shared items', () => {
    const names = Array.from({ length: 20 }, (_, i) => `P${i}`);
    const items = [];
    for (let i = 0; i < 40; i++) {
      const k = (i % 5) + 1;
      const sharedBy = Array.from({ length: k }, (_, j) => (i * 3 + j * 7) % 20);
      items.push([`I${i}`, `${(i * 37) % 90 + 1}.${String((i * 13) % 100).padStart(2, '0')}`, [...new Set(sharedBy)]]);
    }
    checkItemized(itemized({ people: names, items, tax: '12.34', tipVal: tip(18) }), '20 people');
  });

  test('even invariants: sum of totals equals bill total', () => {
    const scenarios = [
      { subtotalText: '100.00', peopleText: '3' },
      { subtotalText: '0.01', peopleText: '50' },
      { subtotalText: '123.45', taxText: '9.88', tip: tip(18), peopleText: '7' },
      { subtotalText: '999999.99', taxText: '0.01', tip: tip('custom', '17.55'), peopleText: '13' },
      { subtotalText: '1000000', taxText: '1000000', tip: tip('custom', '100'), peopleText: '50' },
      { subtotalText: '42.50', tip: tip(20), peopleText: '1' },
    ];
    for (const sc of scenarios) {
      const r = even(sc);
      assertOk(r);
      assert.equal(sum(totalsOf(r)), r.bill.totalCents, JSON.stringify(sc));
      assert.equal(
        r.bill.totalCents,
        r.bill.subtotalCents + r.bill.taxCents + r.bill.tipCents,
        JSON.stringify(sc),
      );
      const min = Math.min(...totalsOf(r));
      const max = Math.max(...totalsOf(r));
      assert.ok(max - min <= 1, `${JSON.stringify(sc)} shares differ by at most one cent`);
    }
  });
});

// ---------------------------------------------------------------------------
// New regression and never-throw tests (docs: S-5 criterion 8, S-3 criterion 14, R-4a, R-8)
// ---------------------------------------------------------------------------

describe('S-5.8 regression bill and S-3.14 never throw', () => {
  test('S-5.8 regression: Ali/Sara/Omar/Lena, 22.14 + 1.21 + 36.80, tax 4.33, tip 15% gives ok (no throw) with the documented breakdown', () => {
    let r;
    assert.doesNotThrow(() => {
      r = itemized({
        people: ['Ali', 'Sara', 'Omar', 'Lena'],
        items: [
          ['Item 1', '22.14', ['Omar', 'Lena']],
          ['Item 2', '1.21', ['Ali', 'Sara', 'Lena']],
          ['Item 3', '36.80', ['Sara']],
        ],
        tax: '4.33',
        tipVal: tip(15),
      });
    });
    assert.equal(r.status, 'ok');
    assert.equal(r.hint, null);
    assert.equal(r.bill.totalCents, 7350);
    assert.deepEqual(totalsOf(r), [50, 4546, 1353, 1401]);
    assert.deepEqual(r.shares.map((s) => s.itemsCents), [41, 3720, 1107, 1147]);
    assert.deepEqual(r.shares.map((s) => s.taxCents), [3, 268, 80, 82]);
    assert.deepEqual(r.shares.map((s) => s.tipCents), [6, 558, 166, 172]);
  });

  test('S-3.14 R-8: MESSAGES.internalError is the exact documented string', () => {
    assert.equal(
      M.internalError,
      'Something went wrong working out this split. Your entries are kept. Try changing a value.',
    );
  });

  const assertInternalError = (r, label) => {
    assert.equal(r.status, 'error', label);
    assert.equal(r.hint, M.internalError, label);
    assert.equal(r.bill, null, label);
    assert.equal(r.shares, null, label);
    assert.equal(r.summary, null, label);
  };

  const okPeople = [{ id: 'a', name: 'Ali' }, { id: 'b', name: 'Sara' }];
  const malformedItemized = {
    'people: null': { taxText: '', tip: tip(0), people: null, items: [], payerId: null },
    'items: null': { taxText: '', tip: tip(0), people: okPeople, items: null, payerId: null },
    'a person object is null': {
      taxText: '',
      tip: tip(0),
      people: [null, { id: 'b', name: 'Sara' }],
      items: [{ id: 'i', name: 'X', priceText: '5.00', sharedBy: ['b'] }],
      payerId: null,
    },
    'an item object is null': {
      taxText: '',
      tip: tip(0),
      people: okPeople,
      items: [null],
      payerId: null,
    },
    'item sharedBy: null': {
      taxText: '',
      tip: tip(0),
      people: okPeople,
      items: [{ id: 'i', name: 'X', priceText: '5.00', sharedBy: null }],
      payerId: null,
    },
    'tip: null': {
      taxText: '',
      tip: null,
      people: okPeople,
      items: [{ id: 'i', name: 'X', priceText: '5.00', sharedBy: ['a'] }],
      payerId: null,
    },
    'whole input null': null,
  };

  for (const [label, input] of Object.entries(malformedItemized)) {
    test(`S-3.14 R-8: calculateItemized with malformed input (${label}) returns the internal error and does not throw`, () => {
      let r;
      assert.doesNotThrow(() => {
        r = calc.calculateItemized(input);
      });
      assertInternalError(r, label);
      assert.deepEqual(r.errors, {}, label);
    });
  }

  test('S-3.14 R-8: calculateEven(null) returns the internal error and does not throw', () => {
    let r;
    assert.doesNotThrow(() => {
      r = calc.calculateEven(null);
    });
    assertInternalError(r, 'calculateEven(null)');
    assert.deepEqual(r.errors, {});
  });

  test('S-3.14 R-8: calculateEven with a null tip returns the internal error and does not throw', () => {
    let r;
    assert.doesNotThrow(() => {
      r = calc.calculateEven({ subtotalText: '10.00', taxText: '', tip: null, peopleText: '2', payerIndex: null });
    });
    assertInternalError(r, 'calculateEven tip null');
  });
});
