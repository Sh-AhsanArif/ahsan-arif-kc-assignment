import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as calc from '../src/calc.js';

const { MESSAGES: M, TIP_PRESETS } = calc;

// ---------------------------------------------------------------------------
// Builders (same shape as test/calc.test.js)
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

const itemized = (spec) => calc.calculateItemized(itemizedInput(spec));
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

// Independent money formatter: 123456 -> "$1,234.56"
function fmt(cents) {
  const d = Math.floor(cents / 100);
  const c = String(cents % 100).padStart(2, '0');
  return `$${String(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${c}`;
}

// ---------------------------------------------------------------------------
// Part A: edge cases
// ---------------------------------------------------------------------------

describe('edge cases', () => {
  test('E-1 whitespace-only subtotal counts as empty: incomplete with hintEven, no errors', () => {
    const r = even({ subtotalText: '   ', peopleText: '2' });
    assert.equal(r.status, 'incomplete');
    assert.equal(r.hint, M.hintEven);
    assert.deepEqual(r.errors, {});
  });

  test('E-2 leading zeros "007.50" parse as 750 cents', () => {
    const r = even({ subtotalText: '007.50', peopleText: '1', tip: tip(0) });
    assert.equal(r.status, 'ok');
    assert.equal(r.bill.totalCents, 750);
  });

  test('E-3a "$" alone is a money format error', () => {
    const r = even({ subtotalText: '$', peopleText: '2' });
    assert.equal(r.status, 'invalid');
    assert.equal(r.errors.subtotal, M.moneyFormat);
  });

  test('E-3b "." alone is a money format error', () => {
    const r = even({ subtotalText: '.', peopleText: '2' });
    assert.equal(r.status, 'invalid');
    assert.equal(r.errors.subtotal, M.moneyFormat);
  });

  test('E-4 "5." is accepted as 500 cents', () => {
    const r = even({ subtotalText: '5.', peopleText: '1' });
    assert.equal(r.status, 'ok');
    assert.equal(r.bill.subtotalCents, 500);
    assert.equal(r.bill.totalCents, 500);
  });

  test('E-5 custom tip "18%" on 50.00 gives tipBp 1800 and tipCents 900', () => {
    const r = even({ subtotalText: '50.00', peopleText: '1', tip: tip('custom', '18%') });
    assert.equal(r.status, 'ok');
    assert.equal(r.bill.tipBp, 1800);
    assert.equal(r.bill.tipCents, 900);
  });

  test('E-6 people "04" is 4 shares', () => {
    const r = even({ subtotalText: '100.00', peopleText: '04' });
    assert.equal(r.status, 'ok');
    assert.equal(r.shares.length, 4);
  });

  test('E-7 tax filled but subtotal empty is incomplete, not an error', () => {
    const r = even({ taxText: '5.00', subtotalText: '', peopleText: '2' });
    assert.equal(r.status, 'incomplete');
    assert.equal(r.hint, M.hintEven);
    assert.deepEqual(r.errors, {});
  });

  test('E-8 invalid subtotal with empty people is invalid with hintFix', () => {
    const r = even({ subtotalText: 'abc', peopleText: '' });
    assert.equal(r.status, 'invalid');
    assert.equal(r.hint, M.hintFix);
    assert.equal(r.errors.subtotal, M.moneyFormat);
  });

  test('E-9 invalid subtotal and people 0 report both errors', () => {
    const r = even({ subtotalText: 'abc', peopleText: '0' });
    assert.equal(r.status, 'invalid');
    assert.equal(r.errors.subtotal, M.moneyFormat);
    assert.equal(r.errors.people, M.peopleMin);
  });

  test('E-10 itemized: two blank names become Person 1 / Person 2, 500 each, no name errors', () => {
    const r = itemized({ people: ['', ''], items: [['Shared', '10.00', [0, 1]]] });
    assert.equal(r.status, 'ok');
    assert.deepEqual(r.errors, {});
    assert.deepEqual(r.shares.map((s) => s.name), ['Person 1', 'Person 2']);
    assert.deepEqual(r.shares.map((s) => s.totalCents), [500, 500]);
    assert.ok(!Object.keys(r.errors).some((k) => k.startsWith('name:')));
  });

  test('E-11 itemized: duplicate of an earlier display name flags only the later person', () => {
    const r = itemized({ people: ['Person 2', ''], items: [['Shared', '10.00', [0, 1]]] });
    assert.equal(r.status, 'invalid');
    assert.equal(r.errors['name:p1'], M.nameDuplicate);
    assert.equal(r.errors['name:p0'], undefined);
  });

  test('E-12 itemized: 100 items of 10000.00 is allowed; one at 10000.01 is itemsTooLarge', () => {
    const mk = (lastPrice) => {
      const items = [];
      for (let i = 0; i < 100; i++) items.push([`I${i}`, i === 99 ? lastPrice : '10000.00', [0]]);
      return itemized({ people: ['Ali'], items });
    };
    const ok = mk('10000.00');
    assert.equal(ok.status, 'ok');
    assert.equal(ok.bill.subtotalCents, 100000000);
    const bad = mk('10000.01');
    assert.equal(bad.status, 'invalid');
    assert.equal(bad.errors.items, M.itemsTooLarge);
  });

  test('E-13 itemized: 20 people share 0.01, first gets 1 cent and the rest 0', () => {
    const people = Array.from({ length: 20 }, (_, i) => `P${i}`);
    const r = itemized({ people, items: [['Gum', '0.01', people.map((_, i) => i)]] });
    assert.equal(r.status, 'ok');
    const totals = r.shares.map((s) => s.totalCents);
    assert.equal(totals[0], 1);
    assert.ok(totals.slice(1).every((t) => t === 0));
    assert.equal(sum(totals), 1);
  });

  test('E-14 tip rounds half-up: 0.30 at 15% is 5 cents (4.5 rounds up)', () => {
    const r = even({ subtotalText: '0.30', peopleText: '1', tip: tip('custom', '15') });
    assert.equal(r.status, 'ok');
    assert.equal(r.bill.tipCents, 5);
  });

  test('E-15 item price ".99" is 99 cents', () => {
    const r = itemized({ people: ['Ali'], items: [['Mint', '.99', [0]]] });
    assert.equal(r.status, 'ok');
    assert.equal(r.bill.subtotalCents, 99);
    assert.equal(r.shares[0].itemsCents, 99);
  });

  test('E-17 itemized summary with payer Omar who shared nothing is exact', () => {
    const r = itemized({
      people: ['Ali', 'Sara', 'Omar'],
      items: [['Pizza', '20.00', ['Ali', 'Sara']]],
      tax: '2.00',
      tipVal: tip(18),
      payer: 'Omar',
    });
    assert.equal(r.status, 'ok');
    assert.equal(
      r.summary,
      [
        'Bill total: $25.60',
        'Subtotal $20.00 + tax $2.00 + tip $3.60 (18%)',
        'Omar paid the bill.',
        'Ali owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)',
        'Sara owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)',
        'Omar gets back $25.60 in total.',
      ].join('\n'),
    );
  });

  test('E-18 names are returned as plain text, not stripped or escaped', () => {
    const r = itemized({
      people: ['<b>Ali</b>', 'Sara'],
      items: [['Pizza', '20.00', [0, 1]]],
    });
    assert.equal(r.status, 'ok');
    assert.equal(r.shares[0].name, '<b>Ali</b>');
    assert.ok(r.summary.includes('<b>Ali</b> owes'));
  });

  test('E-23 custom tip "0" is a valid zero tip', () => {
    const r = even({ subtotalText: '50.00', peopleText: '2', tip: tip('custom', '0') });
    assert.equal(r.status, 'ok');
    assert.equal(r.bill.tipCents, 0);
  });
});

// ---------------------------------------------------------------------------
// Part B: seeded random end-to-end property tests
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const makeRng = (seed) => {
  const f = mulberry32(seed);
  const int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)); // inclusive
  return { f, int, chance: (p) => f() < p, pick: (arr) => arr[int(0, arr.length - 1)] };
};

// Type an amount the way a user might.
function typeMoney(rng, cents) {
  const d = Math.floor(cents / 100);
  const c = cents % 100;
  let dollars = String(d);
  const style = rng.int(0, 5);
  if (style === 1 || style === 3) dollars = dollars.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  let text;
  if (c === 0 && rng.chance(0.4)) text = rng.chance(0.5) ? dollars : `${dollars}.`;
  else {
    let dec = String(c).padStart(2, '0');
    if (c % 10 === 0 && rng.chance(0.5)) dec = dec[0]; // "12.5"
    text = `${dollars}.${dec}`;
  }
  if (d === 0 && c !== 0 && rng.chance(0.3)) text = text.replace(/^0/, ''); // ".99"
  if (style === 2 || style === 3) text = `$${text}`;
  if (rng.chance(0.1)) text = `  ${text} `;
  return text;
}

// Random tip -> { tipInput, bp }
function randomTip(rng) {
  if (rng.chance(0.5)) {
    const p = rng.pick(TIP_PRESETS);
    return { tipInput: tip(p), bp: p * 100 };
  }
  const bp = rng.chance(0.1) ? rng.pick([0, 10000]) : rng.int(0, 10000);
  const whole = Math.floor(bp / 100);
  const frac = bp % 100;
  let text = String(whole);
  if (frac !== 0) {
    let fs = String(frac).padStart(2, '0');
    if (fs[1] === '0') fs = fs[0];
    text += `.${fs}`;
  } else if (rng.chance(0.3)) text += '.00';
  if (rng.chance(0.2)) text += '%';
  return { tipInput: tip('custom', text), bp };
}

const tipHalfUp = (sub, bp) => Number((BigInt(sub) * BigInt(bp) + 5000n) / 10000n);

function parseGetsBack(summary) {
  const lines = summary.split('\n');
  const last = lines[lines.length - 1];
  const m = /^(.*) gets back \$([\d,]+)\.(\d\d) in total\.$/.exec(last);
  assert.ok(m, `last summary line not a "gets back" line: ${JSON.stringify(last)}`);
  return Number(m[2].replace(/,/g, '')) * 100 + Number(m[3]);
}

const EVEN_SEED = 20240611;
const ITEM_SEED = 987654321;
const WORST_SEED = 424242;

// Independent BigInt reference. people: [{id}], items: [{price, sharedBy: ids}].
// Returns exact weights w_p / W and the R-4 totals (floor each exact total, leftover cents to
// the first people whose exact total is not a whole cent).
function referenceSplit(people, items, totalCents) {
  const gcd = (a, b) => (b === 0n ? a : gcd(b, a % b));
  let L = 1n;
  for (const it of items) {
    const k = BigInt(it.sharedBy.length);
    L = (L * k) / gcd(L, k);
  }
  const w = people.map((p) => {
    let x = 0n;
    for (const it of items) {
      if (it.sharedBy.includes(p.id)) x += BigInt(it.price) * (L / BigInt(it.sharedBy.length));
    }
    return x;
  });
  const W = w.reduce((a, b) => a + b, 0n);
  const T = BigInt(totalCents);
  const totals = w.map((x) => (T * x) / W);
  let left = T - totals.reduce((a, b) => a + b, 0n);
  w.forEach((x, i) => {
    if (left > 0n && (T * x) % W !== 0n) {
      totals[i] += 1n;
      left -= 1n;
    }
  });
  assert.equal(left, 0n, 'reference R-4 placed every leftover cent');
  return { w, W, totals: totals.map(Number) };
}

describe('random end-to-end properties', () => {
  test(`RANDOM-EVEN: shares always add up to the bill total (seed ${EVEN_SEED}, 50,000 bills)`, () => {
    const rng = makeRng(EVEN_SEED);
    for (let iter = 0; iter < 50000; iter++) {
      const mag = rng.pick([100, 10_000, 1_000_000, 100_000_000]);
      const subtotal = rng.chance(0.05) ? 100_000_000 : rng.int(1, mag);
      const taxC = rng.chance(0.3) ? 0 : rng.int(0, subtotal);
      const { tipInput, bp } = randomTip(rng);
      const people = rng.int(1, 50);
      const payerIndex = rng.chance(0.5) ? rng.int(0, people - 1) : null;
      const input = {
        subtotalText: typeMoney(rng, subtotal),
        taxText: taxC === 0 && rng.chance(0.5) ? '' : typeMoney(rng, taxC),
        tip: tipInput,
        peopleText: String(people),
        payerIndex,
      };
      const ctx = JSON.stringify({ iter, input, subtotal, taxC, bp });
      const r = calc.calculateEven(input);
      assert.equal(r.status, 'ok', `status ${r.status} errors ${JSON.stringify(r.errors)} ${ctx}`);
      const tipC = tipHalfUp(subtotal, bp);
      assert.equal(r.bill.subtotalCents, subtotal, ctx);
      assert.equal(r.bill.taxCents, taxC, ctx);
      assert.equal(r.bill.tipBp, bp, ctx);
      assert.equal(r.bill.tipCents, tipC, `tip ${ctx}`);
      assert.equal(r.bill.totalCents, subtotal + taxC + tipC, ctx);
      assert.equal(r.shares.length, people, ctx);
      const totals = r.shares.map((s) => s.totalCents);
      assert.equal(sum(totals), r.bill.totalCents, `sum ${ctx}`);
      assert.ok(Math.max(...totals) - Math.min(...totals) <= 1, `spread ${ctx}`);
      for (let i = 1; i < totals.length; i++) {
        assert.ok(totals[i] <= totals[i - 1], `non-increasing at ${i} ${ctx}`);
      }
      if (payerIndex !== null) {
        assert.equal(r.shares.filter((s) => s.isPayer).length, 1, ctx);
        assert.equal(r.shares[payerIndex].isPayer, true, ctx);
        if (people > 1) {
          assert.equal(
            parseGetsBack(r.summary),
            r.bill.totalCents - totals[payerIndex],
            `gets back ${ctx}`,
          );
        } else {
          assert.ok(r.summary.endsWith('Nobody else owes anything.'), ctx);
        }
      }
    }
  });

  test(`RANDOM-ITEMIZED: every column and row adds up (seed ${ITEM_SEED}, 50,000 bills)`, () => {
    const rng = makeRng(ITEM_SEED);
    for (let iter = 0; iter < 50000; iter++) {
      const nPeople = rng.int(1, 20);
      const people = Array.from({ length: nPeople }, (_, i) => ({
        id: `p${i}`,
        name: `N${i}_${rng.int(0, 999)}`,
      }));
      const nItems = rng.int(1, 30);
      const cap = Math.max(1, Math.floor(100_000_000 / nItems));
      const mag = rng.pick([100, 10_000, 1_000_000, cap]);
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const price = rng.int(1, Math.min(mag, cap));
        const k = rng.int(1, nPeople);
        const pool = people.map((p) => p.id);
        const chosen = [];
        for (let q = 0; q < k; q++) chosen.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
        items.push({ id: `i${j}`, name: `Item${j}`, price, sharedBy: chosen });
      }
      const subtotal = items.reduce((a, it) => a + it.price, 0);
      assert.ok(subtotal <= 100_000_000);
      const taxC = rng.chance(0.3) ? 0 : rng.int(0, subtotal);
      const { tipInput, bp } = randomTip(rng);
      const payerId = rng.chance(0.5) ? rng.pick(people).id : null;
      const input = {
        taxText: taxC === 0 && rng.chance(0.5) ? '' : typeMoney(rng, taxC),
        tip: tipInput,
        people,
        items: items.map((it) => ({
          id: it.id,
          name: it.name,
          priceText: typeMoney(rng, it.price),
          sharedBy: it.sharedBy,
        })),
        payerId,
      };
      const ctx = JSON.stringify({ iter, nPeople, nItems, subtotal, taxC, bp, payerId });
      const r = calc.calculateItemized(input);
      assert.equal(r.status, 'ok', `status ${r.status} ${JSON.stringify(r.errors)} ${ctx}`);
      const tipC = tipHalfUp(subtotal, bp);
      assert.equal(r.bill.subtotalCents, subtotal, ctx);
      assert.equal(r.bill.taxCents, taxC, ctx);
      assert.equal(r.bill.tipCents, tipC, ctx);
      assert.equal(r.bill.totalCents, subtotal + taxC + tipC, ctx);
      assert.equal(r.shares.length, nPeople, ctx);

      assert.equal(sum(r.shares.map((s) => s.itemsCents)), subtotal, `items col ${ctx}`);
      assert.equal(sum(r.shares.map((s) => s.taxCents)), taxC, `tax col ${ctx}`);
      assert.equal(sum(r.shares.map((s) => s.tipCents)), tipC, `tip col ${ctx}`);
      assert.equal(sum(r.shares.map((s) => s.totalCents)), r.bill.totalCents, `total col ${ctx}`);

      // Exact rational shares, computed independently.
      const gcd = (a, b) => (b === 0n ? a : gcd(b, a % b));
      let L = 1n;
      for (const it of items) {
        const k = BigInt(it.sharedBy.length);
        L = (L * k) / gcd(L, k);
      }
      const S = BigInt(subtotal);
      const within1 = (got, num, den) => {
        const diff = BigInt(got) * den - num;
        return (diff < 0n ? -diff : diff) <= den;
      };

      r.shares.forEach((s, idx) => {
        const p = people[idx];
        assert.equal(s.key, p.id, ctx);
        assert.equal(s.name, p.name, ctx);
        assert.equal(s.itemsCents + s.taxCents + s.tipCents, s.totalCents, `row ${idx} ${ctx}`);
        let w = 0n;
        let shares = false;
        for (const it of items) {
          if (it.sharedBy.includes(p.id)) {
            shares = true;
            w += BigInt(it.price) * (L / BigInt(it.sharedBy.length));
          }
        }
        if (!shares) {
          assert.deepEqual(
            [s.itemsCents, s.taxCents, s.tipCents, s.totalCents],
            [0, 0, 0, 0],
            `no-item person ${idx} ${ctx}`,
          );
        }
        assert.ok(within1(s.itemsCents, w, L), `items share ${idx}: ${s.itemsCents} ${ctx}`);
        assert.ok(
          within1(s.taxCents, BigInt(taxC) * w, L * S),
          `tax share ${idx}: ${s.taxCents} ${ctx}`,
        );
        assert.ok(
          within1(s.tipCents, BigInt(tipC) * w, L * S),
          `tip share ${idx}: ${s.tipCents} ${ctx}`,
        );
      });

      // R-4: totals are within 1 cent of exact and equal R-4 applied to the totals.
      const ref = referenceSplit(people, items, r.bill.totalCents);
      const TC = BigInt(r.bill.totalCents);
      r.shares.forEach((s, idx) => {
        const diff = BigInt(s.totalCents) * ref.W - TC * ref.w[idx];
        assert.ok((diff < 0n ? -diff : diff) <= ref.W, `total within 1 cent ${idx} ${ctx}`);
      });
      // R-4 + R-4a: each total is floor or (only when not whole) floor+1 of its exact value.
      // Plain first-listed R-4 totals are NOT always achievable (S-5.8 fallback), so exact
      // equality with plain R-4 is only required when the bill needs no fallback; the BRUTE-FORCE
      // test checks the exact choice rule.
      r.shares.forEach((s, idx) => {
        const num = TC * ref.w[idx];
        const fl = num / ref.W;
        const okTotal = BigInt(s.totalCents) === fl || (BigInt(s.totalCents) === fl + 1n && num % ref.W !== 0n);
        assert.ok(okTotal, `total ${idx} is floor or floor+1 of exact ${ctx}`);
      });
      // R-4a: every cell is floor or floor+1 of its exact share.
      const parts = [['itemsCents', BigInt(subtotal)], ['taxCents', BigInt(taxC)], ['tipCents', BigInt(tipC)]];
      r.shares.forEach((s, idx) => {
        for (const [col, amount] of parts) {
          const fl = (amount * ref.w[idx]) / ref.W;
          assert.ok(
            BigInt(s[col]) === fl || BigInt(s[col]) === fl + 1n,
            `${col} floor/ceil person ${idx}: got ${s[col]} floor ${fl} ${ctx}`,
          );
        }
        assert.equal(s.itemsCents + s.taxCents + s.tipCents, s.totalCents, `row sums ${idx} ${ctx}`);
      });
      for (const [col, amount] of parts) {
        assert.equal(BigInt(sum(r.shares.map((s) => s[col]))), amount, `column ${col} ${ctx}`);
      }

      if (payerId !== null) {
        const payerIdx = people.findIndex((p) => p.id === payerId);
        assert.equal(r.shares[payerIdx].isPayer, true, ctx);
        if (nPeople > 1) {
          const back = r.bill.totalCents - r.shares[payerIdx].totalCents;
          assert.equal(parseGetsBack(r.summary), back, `gets back ${ctx}`);
          assert.ok(r.summary.includes(`gets back ${fmt(back)} in total.`), ctx);
        } else {
          assert.ok(r.summary.endsWith('Nobody else owes anything.'), ctx);
        }
      }
    }
  });

  test(`RANDOM-ITEMIZED-WORST: nobody overpays by a cent or more (seed ${WORST_SEED}, 20,000 bills)`, () => {
    const rng = makeRng(WORST_SEED);
    let worst = -Infinity;
    for (let iter = 0; iter < 20000; iter++) {
      const nPeople = rng.int(1, 20);
      const people = Array.from({ length: nPeople }, (_, i) => ({ id: `p${i}`, name: `W${i}` }));
      const nItems = rng.int(1, 30);
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const price = rng.int(1, rng.pick([100, 10_000, 1_000_000]));
        const k = rng.int(1, nPeople);
        const pool = people.map((p) => p.id);
        const chosen = [];
        for (let q = 0; q < k; q++) chosen.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
        items.push({ id: `i${j}`, name: `Item${j}`, price, sharedBy: chosen });
      }
      const subtotal = items.reduce((a, it) => a + it.price, 0);
      const taxC = rng.chance(0.2) ? 0 : rng.int(0, subtotal);
      const { tipInput } = randomTip(rng);
      const r = calc.calculateItemized({
        taxText: taxC === 0 ? '' : typeMoney(rng, taxC),
        tip: tipInput,
        people,
        items: items.map((it) => ({
          id: it.id,
          name: it.name,
          priceText: typeMoney(rng, it.price),
          sharedBy: it.sharedBy,
        })),
        payerId: null,
      });
      const ctx = JSON.stringify({ iter, nPeople, nItems, subtotal, taxC });
      assert.equal(r.status, 'ok', ctx);
      const ref = referenceSplit(people, items, r.bill.totalCents);
      const TC = BigInt(r.bill.totalCents);
      r.shares.forEach((s, idx) => {
        // overpay (in units of 1/W cent) = total*W - TC*w ; must be strictly less than W
        const over = BigInt(s.totalCents) * ref.W - TC * ref.w[idx];
        if (over > 0n) worst = Math.max(worst, Number((over * 1_000_000n) / ref.W) / 1_000_000);
        assert.ok(over < ref.W, `person ${idx} overpays by one cent or more ${ctx}`);
      });
    }
    assert.ok(worst < 1, `max overpay ${worst} cents is below one cent`);
  });
});

// ---------------------------------------------------------------------------
// Brute-force reference for the R-4 + R-4a choice rule (written from docs/calc-interface.md)
// ---------------------------------------------------------------------------

const gcdBig = (a, b) => (b === 0n ? a : gcdBig(b, a % b));
const plainMoney = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

// Exact integer weights w_p (BigInt) for people 0..n-1. items: [{price, by: [indexes]}].
function exactWeights(n, items) {
  let L = 1n;
  for (const it of items) {
    const k = BigInt(it.by.length);
    L = (L * k) / gcdBig(L, k);
  }
  const w = Array.from({ length: n }, () => 0n);
  for (const it of items) {
    const unit = BigInt(it.price) * (L / BigInt(it.by.length));
    for (const p of it.by) w[p] += unit;
  }
  return w;
}

// Enumerate every valid rounding and pick the lexicographic best:
//   1. rounded-up totals earliest in list order first,
//   2. then bumped cells earliest in the order items(people), tax(people), tip(people).
// Returns { items, tax, tip, totals } arrays of cents, plus plainR4 totals for comparison.
function bruteForceRounding(n, items, taxC, tipC) {
  const w = exactWeights(n, items);
  const W = w.reduce((a, b) => a + b, 0n);
  const subtotal = items.reduce((a, it) => a + it.price, 0);
  const A = [BigInt(subtotal), BigInt(taxC), BigInt(tipC)];
  const T = A[0] + A[1] + A[2];
  const floorCell = [];
  const eligible = [];
  for (let c = 0; c < 3; c++) {
    for (let p = 0; p < n; p++) {
      const num = A[c] * w[p];
      floorCell.push(num / W);
      if (num % W !== 0n) eligible.push(c * n + p);
    }
  }
  const F = w.map((x) => (T * x) / W);
  const canBump = w.map((x) => (T * x) % W !== 0n);
  const k = [0, 1, 2].map((c) => {
    let s = A[c];
    for (let p = 0; p < n; p++) s -= floorCell[c * n + p];
    return Number(s);
  });
  // Plain R-4 totals (first-listed people whose exact total is not whole get the cents).
  let left = Number(T - F.reduce((a, b) => a + b, 0n));
  const plain = F.map((f, p) => {
    if (left > 0 && canBump[p]) {
      left--;
      return Number(f) + 1;
    }
    return Number(f);
  });

  const nf = floorCell.map(Number);
  const rowFloor = Array.from({ length: n }, (_, p) => nf[p] + nf[n + p] + nf[2 * n + p]);
  let best = null;
  const E = eligible.length;
  for (let mask = 0; mask < 1 << E; mask++) {
    const colBumps = [0, 0, 0];
    const cellBump = new Array(3 * n).fill(0);
    for (let b = 0; b < E; b++) {
      if (mask & (1 << b)) {
        const idx = eligible[b];
        cellBump[idx] = 1;
        colBumps[Math.floor(idx / n)]++;
      }
    }
    if (colBumps[0] !== k[0] || colBumps[1] !== k[1] || colBumps[2] !== k[2]) continue;
    const totalBump = [];
    let ok = true;
    for (let p = 0; p < n && ok; p++) {
      const t = rowFloor[p] + cellBump[p] + cellBump[n + p] + cellBump[2 * n + p];
      const d = t - Number(F[p]);
      if (d === 0) totalBump.push(0);
      else if (d === 1 && canBump[p]) totalBump.push(1);
      else ok = false;
    }
    if (!ok) continue;
    const key = totalBump.concat(cellBump);
    if (best === null) best = { key, cellBump, totalBump };
    else {
      for (let i = 0; i < key.length; i++) {
        if (key[i] !== best.key[i]) {
          if (key[i] > best.key[i]) best = { key, cellBump, totalBump };
          break;
        }
      }
    }
  }
  assert.ok(best, 'a valid rounding must exist (controlled rounding theorem)');
  const cell = (c, p) => nf[c * n + p] + best.cellBump[c * n + p];
  return {
    items: Array.from({ length: n }, (_, p) => cell(0, p)),
    tax: Array.from({ length: n }, (_, p) => cell(1, p)),
    tip: Array.from({ length: n }, (_, p) => cell(2, p)),
    totals: Array.from({ length: n }, (_, p) => Number(F[p]) + best.totalBump[p]),
    plain,
  };
}

const BRUTE_SEED = 777001;
const RESTAURANT_SEED = 31415926;

describe('rounding choice rule and realistic bills', () => {
  test(`BRUTE-FORCE: choice rule matches exhaustive search (seed ${BRUTE_SEED}, 6,000 bills)`, () => {
    const rng = makeRng(BRUTE_SEED);
    let fallbacks = 0;
    for (let iter = 0; iter < 6000; iter++) {
      const n = rng.int(2, 4);
      const nItems = rng.int(1, 4);
      const people = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `B${i}` }));
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const price = rng.int(1, rng.pick([100, 1000, 10_000]));
        const kk = rng.int(1, n);
        const pool = people.map((_, i) => i);
        const by = [];
        for (let q = 0; q < kk; q++) by.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
        items.push({ price, by });
      }
      const subtotal = items.reduce((a, it) => a + it.price, 0);
      const taxC = rng.chance(0.15) ? 0 : rng.int(0, rng.chance(0.5) ? subtotal : Math.ceil(subtotal / 5));
      const { tipInput, bp } = randomTip(rng);
      const tipC = tipHalfUp(subtotal, bp);
      const ctx = JSON.stringify({ iter, n, items, taxC, bp });

      const ref = bruteForceRounding(n, items, taxC, tipC);
      if (ref.totals.some((t, i) => t !== ref.plain[i])) fallbacks++;

      const r = calc.calculateItemized({
        taxText: plainMoney(taxC),
        tip: tipInput,
        people,
        items: items.map((it, j) => ({
          id: `i${j}`,
          name: `Item${j}`,
          priceText: plainMoney(it.price),
          sharedBy: it.by.map((i) => people[i].id),
        })),
        payerId: null,
      });
      assert.equal(r.status, 'ok', `status ${r.status} ${ctx}`);
      assert.equal(r.bill.tipCents, tipC, ctx);
      assert.deepEqual(r.shares.map((s) => s.totalCents), ref.totals, `totals ${ctx}`);
      assert.deepEqual(r.shares.map((s) => s.itemsCents), ref.items, `items ${ctx}`);
      assert.deepEqual(r.shares.map((s) => s.taxCents), ref.tax, `tax ${ctx}`);
      assert.deepEqual(r.shares.map((s) => s.tipCents), ref.tip, `tip ${ctx}`);
    }
    console.log(`BRUTE-FORCE: ${fallbacks} of 6000 bills needed the fallback (totals differ from plain R-4)`);
    assert.ok(fallbacks > 0, 'generator should produce at least one fallback bill');
  });

  test(`RANDOM-RESTAURANT: realistic bills never fail (seed ${RESTAURANT_SEED}, 100,000 bills)`, () => {
    const rng = makeRng(RESTAURANT_SEED);
    const NAMES = ['Ali', 'Sara', 'Omar', 'Lena', 'Noor', 'Ben', 'Mia', 'Zed'];
    const TIPS = [0, 15, 18, 20];
    let fallbacks = 0;
    for (let iter = 0; iter < 100_000; iter++) {
      const n = rng.int(2, 8);
      const people = NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name }));
      const nItems = rng.int(1, 12);
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const price = rng.int(100, 6000);
        const kk = rng.int(1, n);
        const pool = people.map((_, i) => i);
        const by = [];
        for (let q = 0; q < kk; q++) by.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
        by.sort((a, b) => a - b);
        items.push({ price, by });
      }
      const subtotal = items.reduce((a, it) => a + it.price, 0);
      const taxBp = rng.int(500, 1100);
      const taxC = Number((BigInt(subtotal) * BigInt(taxBp) + 5000n) / 10000n);
      const tipPct = rng.pick(TIPS);
      const tipC = tipHalfUp(subtotal, tipPct * 100);
      const payerId = rng.chance(0.5) ? rng.pick(people).id : null;
      const ctx = JSON.stringify({ iter, n, items, taxC, tipPct, payerId });

      const r = calc.calculateItemized({
        taxText: plainMoney(taxC),
        tip: tip(tipPct),
        people,
        items: items.map((it, j) => ({
          id: `i${j}`,
          name: `Item${j}`,
          priceText: plainMoney(it.price),
          sharedBy: it.by.map((i) => people[i].id),
        })),
        payerId,
      });
      assert.equal(r.status, 'ok', `status ${r.status} hint ${r.hint} ${ctx}`);
      const total = subtotal + taxC + tipC;
      assert.equal(r.bill.totalCents, total, ctx);
      const sh = r.shares;
      assert.equal(sh.length, n, ctx);
      assert.equal(sum(sh.map((s) => s.itemsCents)), subtotal, `items col ${ctx}`);
      assert.equal(sum(sh.map((s) => s.taxCents)), taxC, `tax col ${ctx}`);
      assert.equal(sum(sh.map((s) => s.tipCents)), tipC, `tip col ${ctx}`);
      assert.equal(sum(sh.map((s) => s.totalCents)), total, `total col ${ctx}`);

      const w = exactWeights(n, items);
      const W = w.reduce((a, b) => a + b, 0n);
      const T = BigInt(total);
      const within1 = (got, num) => {
        const d = BigInt(got) * W - num;
        return (d < 0n ? -d : d) <= W;
      };
      let left = Number(T - w.reduce((a, x) => a + (T * x) / W, 0n));
      let differs = false;
      sh.forEach((s, p) => {
        assert.equal(s.itemsCents + s.taxCents + s.tipCents, s.totalCents, `row ${p} ${ctx}`);
        assert.ok(within1(s.totalCents, T * w[p]), `total ${p} within 1 cent ${ctx}`);
        assert.ok(within1(s.itemsCents, BigInt(subtotal) * w[p]), `items ${p} within 1 cent ${ctx}`);
        assert.ok(within1(s.taxCents, BigInt(taxC) * w[p]), `tax ${p} within 1 cent ${ctx}`);
        assert.ok(within1(s.tipCents, BigInt(tipC) * w[p]), `tip ${p} within 1 cent ${ctx}`);
        // Plain first-listed R-4 total for the informational fallback count.
        const num = T * w[p];
        let plainTotal = Number(num / W);
        if (left > 0 && num % W !== 0n) {
          plainTotal++;
          left--;
        }
        if (plainTotal !== s.totalCents) differs = true;
      });
      if (differs) fallbacks++;
    }
    console.log(`RANDOM-RESTAURANT: ${fallbacks} of 100000 bills needed the R-4 fallback`);
  });
});
