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

describe('random end-to-end properties', () => {
  test(`RANDOM-EVEN: shares always add up to the bill total (seed ${EVEN_SEED}, 3000 bills)`, () => {
    const rng = makeRng(EVEN_SEED);
    for (let iter = 0; iter < 3000; iter++) {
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

  test(`RANDOM-ITEMIZED: every column and row adds up (seed ${ITEM_SEED}, 1500 bills)`, () => {
    const rng = makeRng(ITEM_SEED);
    for (let iter = 0; iter < 1500; iter++) {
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
});
