import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as calc from '../src/calc.js';

const { MESSAGES } = calc;

const evenInput = (tip) => {
  const o = { subtotalText: '50.00', taxText: '4.00', peopleText: '3', payerIndex: null };
  return tip === 'OMIT' ? o : { ...o, tip };
};

const itemInput = (tip, names = ['Ali', 'Sara'], price = '10.00') => {
  const people = names.map((name, i) => ({ id: `p${i}`, name }));
  const o = {
    taxText: '1.00',
    people,
    items: [{ id: 'i0', name: 'Burger', priceText: price, sharedBy: people.map((p) => p.id) }],
    payerId: null,
  };
  return tip === 'OMIT' ? o : { ...o, tip };
};

describe('code-review regressions', () => {
  const badTips = [
    ['undefined choice', { choice: undefined }],
    ["'abc' choice", { choice: 'abc' }],
    ['150 choice', { choice: 150 }],
    ['-50 choice', { choice: -50 }],
    ["'15' string choice", { choice: '15' }],
    ['omitted tip property', 'OMIT'],
  ];

  for (const [label, tip] of badTips) {
    for (const [fnName, fn, build] of [
      ['calculateEven', calc.calculateEven, evenInput],
      ['calculateItemized', calc.calculateItemized, itemInput],
    ]) {
      test(`R-8 tip choice ${label} -> ${fnName} returns the error result and never throws`, () => {
        let r;
        assert.doesNotThrow(() => { r = fn(build(tip)); });
        assert.equal(r.status, 'error');
        assert.equal(r.hint, MESSAGES.internalError);
        assert.equal(r.bill, null);
        assert.equal(r.shares, null);
        assert.equal(r.summary, null);
      });
    }
  }

  test('R-8 tip choice valid presets 0/15/18/20 still give ok with right tipBp', () => {
    for (const [choice, bp] of [[0, 0], [15, 1500], [18, 1800], [20, 2000]]) {
      for (const [fn, build] of [[calc.calculateEven, evenInput], [calc.calculateItemized, itemInput]]) {
        const r = fn(build({ choice, customText: '' }));
        assert.equal(r.status, 'ok', `choice ${choice}`);
        assert.equal(r.bill.tipBp, bp);
      }
    }
  });

  test("R-8 tip choice 'custom' with customText '17.5' still gives ok, tipBp 1750", () => {
    for (const [fn, build] of [[calc.calculateEven, evenInput], [calc.calculateItemized, itemInput]]) {
      const r = fn(build({ choice: 'custom', customText: '17.5' }));
      assert.equal(r.status, 'ok');
      assert.equal(r.bill.tipBp, 1750);
    }
  });

  test('formatMoney guards: throws RangeError for anything but a non-negative safe integer', () => {
    for (const bad of [-5, NaN, null, undefined, 1.5, '100', Infinity]) {
      assert.throws(() => calc.formatMoney(bad), RangeError, `value ${String(bad)}`);
    }
  });

  test('formatMoney guards: exact outputs for valid cents', () => {
    assert.equal(calc.formatMoney(0), '$0.00');
    assert.equal(calc.formatMoney(5), '$0.05');
    assert.equal(calc.formatMoney(123456), '$1,234.56');
    assert.equal(calc.formatMoney(100000000), '$1,000,000.00');
  });

  describe('S-4.8 names counted as seen', () => {
    const nameResult = (name) => calc.calculateItemized(itemInput({ choice: 0, customText: '' }, [name]));
    const accepted = (label, name) =>
      test(`S-4.8 names counted as seen: ${label} accepted`, () => {
        const r = nameResult(name);
        assert.equal(r.errors['name:p0'], undefined);
        assert.equal(r.status, 'ok');
      });
    const rejected = (label, name) =>
      test(`S-4.8 names counted as seen: ${label} rejected with nameTooLong`, () => {
        const r = nameResult(name);
        assert.equal(r.errors['name:p0'], MESSAGES.nameTooLong);
        assert.equal(r.status, 'invalid');
      });

    accepted('16 pizza emoji', '🍕'.repeat(16));
    rejected('31 pizza emoji', '🍕'.repeat(31));
    accepted("30 NFD 'é' (e + combining acute)", 'é'.repeat(30));
    accepted("30 'A'", 'A'.repeat(30));
    rejected("31 'A'", 'A'.repeat(31));
    accepted('30 family emoji', '👨‍👩‍👧'.repeat(30));
    rejected('31 family emoji', '👨‍👩‍👧'.repeat(31));
  });
});
