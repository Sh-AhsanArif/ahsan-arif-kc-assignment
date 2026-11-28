/*
 * UI test-plan runner for docs/test-plan.md (browser-side, no dependencies).
 *
 * Runs the scriptable rows of the manual test plan against the REAL app UI. Each row gets a
 * fresh page load in its own hidden iframe, types the row's inputs into the real fields,
 * fires the same input/change events a user would, and reads back what the page shows.
 * "Actual" is what the page displayed. A row passes only if every expected value matches
 * exactly.
 *
 * How to run:
 *   1. npm start, then open http://localhost:3000 in a browser.
 *   2. Open DevTools → Console, paste this whole file and press Enter.
 *   3. Run:  await R.run()            (all rows)
 *            await R.run(id => id.startsWith('S-4'))   (a subset)
 *      Results are printed as PASS/FAIL lines, and kept in R.out.
 *
 * Not covered here (done by hand, see the test plan): NF-3 dark mode, NF-4 keyboard-only,
 * NF-6 network/offline, NF-7 other browsers. The clipboard rows (S-6.2b, S-6.3b, S-6.5,
 * S-6.6) replace navigator.clipboard with a recording stand-in.
 */
(() => {
  const R = (window.R = { rows: [], out: [] });

  R.fresh = (width = 1024) =>
    new Promise((res) => {
      let f = document.getElementById('rf');
      if (f) f.remove();
      f = document.createElement('iframe');
      f.id = 'rf';
      f.style.cssText = `width:${width}px;height:900px;position:fixed;left:-3000px;top:0;border:0`;
      f.onload = () => setTimeout(() => res(f.contentWindow), 30);
      f.src = '/?r=' + Math.random();
      document.body.appendChild(f);
    });

  R.H = (w) => {
    const d = w.document;
    const q = (s) => d.querySelector(s);
    const ev = (e, t) => e.dispatchEvent(new w.Event(t, { bubbles: true }));
    const vis = (e) => !!e && !e.hidden && e.offsetParent !== null;
    const h = {
      w, d, q, vis,
      set(sel, v) { const e = typeof sel === 'string' ? q(sel) : sel; e.value = v; ev(e, 'input'); ev(e, 'change'); },
      tip(v) { const r = [...d.querySelectorAll('input[name=tip]')].find((r) => r.value === String(v)); r.checked = true; ev(r, 'change'); },
      custom(v) { h.tip('custom'); h.set('#tip-custom', v); },
      tab(t) { q('#tab-' + t).click(); },
      even(sub, tax, people, tipv) {
        if (tipv !== undefined) (typeof tipv === 'string' && tipv.startsWith('c:')) ? h.custom(tipv.slice(2)) : h.tip(tipv);
        h.set('#even-subtotal', sub); h.set('#tax', tax); h.set('#even-people', people);
      },
      pin() { return [...d.querySelectorAll('#people-list input[type=text]')]; },
      premove(i) { [...d.querySelectorAll('#people-list button')][i].click(); },
      people(names) { h.tab('item'); while (h.pin().length < names.length) q('#add-person').click(); names.forEach((n, i) => h.set(h.pin()[i], n)); },
      rows() { return [...d.querySelectorAll('#items-list > [data-item-row]')]; },
      addItem(name, price, sharers) { q('#add-item').click(); const r = h.rows().at(-1); h.fill(r, name, price, sharers); return r; },
      fill(r, name, price, sharers) {
        const id = r.dataset.itemRow;
        h.set(q('#iname-' + id), name); h.set(q('#iprice-' + id), price);
        r.querySelectorAll('input[type=checkbox]').forEach((c) => {
          const want = sharers === 'all' || sharers.includes(c.closest('label').textContent.trim());
          if (c.checked !== want) { c.checked = want; ev(c, 'change'); }
        });
      },
      res() { return q('#results').innerText.replace(/\s*\n\s*/g, ' | ').trim(); },
      errs() { return [...d.querySelectorAll('[id^=err-]')].filter((e) => e.textContent.trim() && vis(e)).map((e) => e.id.replace('err-', '').replace(/-i\d+$/, '') + ': ' + e.textContent.trim()); },
      hint() { const p = q('#hint'); return vis(p) ? p.textContent.trim() : ''; },
      table() { return [...d.querySelectorAll('#results table tr')].map((r) => [...r.cells].map((c) => c.innerText.trim().replace(/\s+/g, ' ')).join(' / ')); },
      body() { return h.table().slice(1); },
      summary() { const p = q('#results .summary'); return p ? p.innerText : null; },
      bill() {
        const m = h.res().match(/Subtotal \| (\$[\d,.]+) \| Tax \| (\$[\d,.]+) \| Tip \(([\d.]+%)\) \| (\$[\d,.]+) \| Bill total \| (\$[\d,.]+)/);
        return m ? `Subtotal ${m[1]}, Tax ${m[2]}, Tip (${m[3]}) ${m[4]}, Bill total ${m[5]}` : '';
      },
      has(...s) { const r = h.res(); return s.every((x) => r.includes(x)); },
      act() {
        const p = []; const e = h.errs(); if (e.length) p.push('Errors: ' + e.join('; '));
        const hi = h.hint(); if (hi) p.push('Hint: "' + hi + '"');
        const b = h.bill(); if (b) p.push(b);
        const t = h.body(); if (t.length) p.push(t.length > 6 ? `${t.length} rows: ${t.slice(0, 2).join('; ')} … ${t.at(-1)}` : 'Rows: ' + t.join('; '));
        return p.join(' · ') || '(nothing shown)';
      },
    };
    return h;
  };

  R.add = (id, fn, width) => R.rows.push({ id, fn, width });
  R.run = async (pred = () => true) => {
    const out = [];
    for (const r of R.rows.filter((x) => pred(x.id))) {
      const w = await R.fresh(r.width);
      const h = R.H(w);
      try { const x = await r.fn(h, w); out.push({ id: r.id, actual: x.actual ?? h.act(), pass: !!x.pass }); }
      catch (e) { out.push({ id: r.id, actual: 'SCRIPT ERROR ' + e.message, pass: false }); }
    }
    R.out = R.out.filter((o) => !out.some((n) => n.id === o.id)).concat(out);
    const fails = out.filter((o) => !o.pass).length;
    return `${out.length - fails}/${out.length} pass\n` + out.map((o) => `${o.pass ? 'PASS' : 'FAIL'} ${o.id}: ${o.actual}`).join('\n');
  };

  // ---------------------------------------------------------------- shared data
  const A = R.add;
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const rep = (v, n) => Array(n).fill(v);
  const HE = 'Enter the subtotal and number of people to see each share.';
  const FIX = 'Fix the highlighted fields to see the split.';
  const owes = (h, arr) => eq(h.body(), arr.map((v, i) => `Person ${i + 1} / ${v}`));
  const noShares = (h) => h.body().length === 0 && h.hint() === FIX;
  const show = (s) => (s === null ? '(no summary)' : '"' + s.replace(/\n/g, ' ⏎ ') + '"');
  const s13 = (h) => h.even('80.00', '6.40', '4', 18);
  const d41 = (h) => { h.people(['Ali', 'Sara']); h.addItem('Burger', '30.00', ['Ali']); h.addItem('Salad', '10.00', ['Sara']); h.set('#tax', '4.00'); h.tip(0); };
  const d43 = (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('Wine', '20.00', ['Ali', 'Sara']); h.addItem('Soda', '5.00', ['Omar']); h.set('#tax', ''); h.tip(20); };
  const d44 = (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('Pizza', '20.00', ['Ali', 'Sara']); h.set('#tax', '2.00'); h.tip(18); };
  const R41 = ['Ali / $30.00 / $3.00 / $0.00 / $33.00', 'Sara / $10.00 / $1.00 / $0.00 / $11.00', 'Total / $40.00 / $4.00 / $0.00 / $44.00'];
  const R43 = ['Ali / $10.00 / $0.00 / $2.00 / $12.00', 'Sara / $10.00 / $0.00 / $2.00 / $12.00', 'Omar / $5.00 / $0.00 / $1.00 / $6.00', 'Total / $25.00 / $0.00 / $5.00 / $30.00'];
  const R44 = ['Ali / $10.00 / $1.00 / $1.80 / $12.80', 'Sara / $10.00 / $1.00 / $1.80 / $12.80', 'Omar / $0.00 / $0.00 / $0.00 / $0.00', 'Total / $20.00 / $2.00 / $3.60 / $25.60'];
  const SUM62 = 'Bill total: $100.80\nSubtotal $80.00 + tax $6.40 + tip $14.40 (18%)\nPerson 1 owes $25.20\nPerson 2 owes $25.20\nPerson 3 owes $25.20\nPerson 4 owes $25.20';
  const SUM63 = 'Bill total: $44.00\nSubtotal $40.00 + tax $4.00 + tip $0.00 (0%)\nAli owes $33.00 (items $30.00, tax $3.00, tip $0.00)\nSara owes $11.00 (items $10.00, tax $1.00, tip $0.00)';
  const SUM71 = 'Bill total: $100.80\nSubtotal $80.00 + tax $6.40 + tip $14.40 (18%)\nPerson 1 paid the bill.\nPerson 2 owes Person 1 $25.20\nPerson 3 owes Person 1 $25.20\nPerson 4 owes Person 1 $25.20\nPerson 1 gets back $75.60 in total.';
  const sharesLine = (h) => (h.res().match(/Shares add up to the bill total: \$[\d,.]+/) || [''])[0];

  // ---------------------------------------------------------------- S-1
  A('S-1.1', (h) => { h.even('100.00', '', '4', 0); return { pass: owes(h, rep('$25.00', 4)) && h.has('Bill total | $100.00') }; });
  A('S-1.2', (h) => { h.even('100.00', '', '3', 0); return { pass: owes(h, ['$33.34', '$33.33', '$33.33']) && h.has('Shares add up to the bill total: $100.00') }; });
  A('S-1.3', (h) => { s13(h); return { pass: h.has('Tip (18%) | $14.40', 'Bill total | $100.80') && owes(h, rep('$25.20', 4)) }; });
  A('S-1.4', (h) => { h.even('80.00', '6.40', '1', 18); return { pass: owes(h, ['$100.80']) }; });
  A('S-1.5', (h) => { h.even('0.01', '', '3', 0); return { pass: owes(h, ['$0.01', '$0.00', '$0.00']) }; });
  A('S-1.6', (h) => { h.even('1000000', '', '3', 20); return { pass: h.has('Tip (20%) | $200,000.00', 'Bill total | $1,200,000.00') && owes(h, rep('$400,000.00', 3)) }; });
  A('S-1.7', (h) => { s13(h); h.set('#even-people', '5'); return { pass: owes(h, rep('$20.16', 5)) }; });
  for (const [id, v] of [['S-1.8a', '2.5'], ['S-1.8b', 'abc'], ['S-1.8c', '-3']])
    A(id, (h) => { s13(h); h.set('#even-people', v); return { pass: eq(h.errs(), ['even-people: Enter a whole number of people, like 4.']) && noShares(h) }; });
  A('S-1.9a', (h) => { s13(h); h.set('#even-people', '0'); return { pass: eq(h.errs(), ['even-people: There must be at least 1 person.']) && noShares(h) }; });
  A('S-1.9b', (h) => { s13(h); h.set('#even-people', '51'); return { pass: eq(h.errs(), ['even-people: Up to 50 people can share a bill.']) && noShares(h) }; });
  A('S-1.9c', (h) => { h.even('100.00', '', '50', 0); return { pass: h.errs().length === 0 && owes(h, rep('$2.00', 50)) }; });
  A('S-1.10', (h) => { s13(h); h.set('#even-people', 'abc'); const b = h.errs().length; h.set('#even-people', '2'); return { pass: b === 1 && h.errs().length === 0 && owes(h, rep('$50.40', 2)) }; });
  A('S-1.11', (h) => ({ pass: h.errs().length === 0 && h.hint() === HE && !h.res().includes('Who owes what') }));

  // ---------------------------------------------------------------- S-2
  const tipLabels = (h) => [...h.d.querySelectorAll('input[name=tip]')].map((r) => r.labels[0].textContent.trim() + (r.checked ? '*' : ''));
  A('S-2.1a', (h) => { const l = tipLabels(h); return { actual: 'Options: ' + l.join(', ') + ' (* = selected)', pass: eq(l, ['No tip', '15%', '18%*', '20%', 'Custom']) }; });
  A('S-2.1b', (h) => { h.tab('item'); const l = tipLabels(h); const v = h.vis(h.q('#tip-radios')); return { actual: `Item tab, tip controls visible=${v}. Options: ${l.join(', ')}`, pass: v && eq(l, ['No tip', '15%', '18%*', '20%', 'Custom']) }; });
  A('S-2.2a', (h) => { h.even('50.00', '4.00', '1', 20); return { pass: h.has('Tip (20%) | $10.00', 'Bill total | $64.00') }; });
  A('S-2.2b', (h) => { h.people(['Ali', 'Sara']); h.addItem('', '50.00', ['Ali']); h.set('#tax', '4.00'); h.tip(20); const st = h.q('#items-subtotal').innerText.trim(); return { actual: h.act() + ' · ' + st, pass: h.has('Tip (20%) | $10.00', 'Bill total | $64.00') && st === 'Items subtotal: $50.00' }; });
  A('S-2.3', (h) => { h.even('10.25', '', '1', 18); return { pass: h.has('Tip (18%) | $1.85', 'Bill total | $12.10') }; });
  A('S-2.4', (h) => { h.even('0.02', '', '1', 15); return { pass: h.has('Tip (15%) | $0.00', 'Bill total | $0.02') }; });
  A('S-2.5', (h) => { h.even('40.00', '', '1', 'c:17.5'); return { pass: h.has('Tip (17.5%) | $7.00', 'Bill total | $47.00') }; });
  A('S-2.6', (h) => { h.even('40.00', '', '1', 0); return { pass: h.has('Tip (0%) | $0.00', 'Bill total | $40.00') }; });
  A('S-2.7', (h) => { h.even('40.00', '', '2', 'c:100'); return { pass: h.errs().length === 0 && h.has('Tip (100%) | $40.00', 'Bill total | $80.00') && owes(h, rep('$40.00', 2)) }; });
  for (const [id, v, m] of [['S-2.8a', '100.01', "Tip can't be more than 100%."], ['S-2.8b', '-5', "Tip can't be negative."], ['S-2.8c', 'abc', 'Enter a tip percentage like 18.'], ['S-2.8d', '', 'Enter a tip percentage like 18.'], ['S-2.8e', '17.555', 'Use no more than 2 decimal places.']])
    A(id, (h) => { h.even('40.00', '', '2', 'c:' + v); return { pass: eq(h.errs(), ['tip-custom: ' + m]) && noShares(h) }; });
  A('S-2.9', (h) => { h.even('40.00', '', '2', 'c:abc'); const b = h.errs().length; h.tip(15); return { pass: b === 1 && h.errs().length === 0 && h.has('Tip (15%) | $6.00', 'Bill total | $46.00') && owes(h, rep('$23.00', 2)) }; });

  // ---------------------------------------------------------------- S-3
  const s3 = (h, sub, tax = '') => h.even(sub, tax, '1', 0);
  const item1 = (h, price) => { h.people(['Ali']); h.addItem('', price, ['Ali']); };
  const msgs = { dec: 'Use no more than 2 decimal places.', neg: "Amount can't be negative.", fmt: 'Enter an amount like 42.50.', big: 'Amount must be $1,000,000.00 or less.' };
  for (const [id, v, exp] of [['S-3.1a', '1234.5', '$1,234.50'], ['S-3.1b', '$1,234.50', '$1,234.50'], ['S-3.1c', ' 1234.50 ', '$1,234.50'], ['S-3.1d', '1,234.5', '$1,234.50'], ['S-3.1e', '.5', '$0.50']])
    A(id, (h) => { s3(h, v); return { pass: h.errs().length === 0 && h.has('Subtotal | ' + exp) && (id !== 'S-3.1a' || eq(h.body(), ['Person 1 / $1,234.50'])) }; });
  A('S-3.1f', (h) => { s3(h, '2000.00', '1234.5'); return { pass: h.errs().length === 0 && h.has('Tax | $1,234.50') }; });
  A('S-3.1g', (h) => { item1(h, '1234.5'); const st = h.q('#items-subtotal').innerText.trim(); return { actual: h.act() + ' · ' + st, pass: h.errs().length === 0 && st === 'Items subtotal: $1,234.50' }; });
  for (const [p, k, v] of [['S-3.2', 'dec', '12.345'], ['S-3.3', 'neg', '-5']]) {
    A(p + 'a', (h) => { s3(h, v); return { pass: eq(h.errs(), ['even-subtotal: ' + msgs[k]]) && noShares(h) }; });
    A(p + 'b', (h) => { s3(h, '100.00', v); return { pass: eq(h.errs(), ['tax: ' + msgs[k]]) && noShares(h) }; });
    A(p + 'c', (h) => { item1(h, v); return { pass: eq(h.errs(), ['iprice: ' + msgs[k]]) && noShares(h) }; });
  }
  for (const [id, v] of [['S-3.4a', 'abc'], ['S-3.4b', '12.3.4'], ['S-3.4c', '1,23'], ['S-3.4d', '1e5'], ['S-3.4e', 'Infinity']])
    A(id, (h) => { s3(h, v); return { pass: eq(h.errs(), ['even-subtotal: ' + msgs.fmt]) && noShares(h) }; });
  A('S-3.4f', (h) => { s3(h, '100.00', 'abc'); return { pass: eq(h.errs(), ['tax: ' + msgs.fmt]) && noShares(h) }; });
  A('S-3.4g', (h) => { item1(h, 'abc'); return { pass: eq(h.errs(), ['iprice: ' + msgs.fmt]) && noShares(h) }; });
  A('S-3.5a', (h) => { s3(h, '1000000.01'); return { pass: eq(h.errs(), ['even-subtotal: ' + msgs.big]) && noShares(h) }; });
  A('S-3.5b', (h) => { s3(h, '99999999999999999999'); return { pass: eq(h.errs(), ['even-subtotal: ' + msgs.big]) && noShares(h) }; });
  A('S-3.5c', (h) => { s3(h, '1000000.00'); return { pass: h.errs().length === 0 && h.has('Subtotal | $1,000,000.00') && eq(h.body(), ['Person 1 / $1,000,000.00']) }; });
  A('S-3.5d', (h) => { s3(h, '100.00', '1000000.01'); return { pass: eq(h.errs(), ['tax: ' + msgs.big]) && noShares(h) }; });
  A('S-3.5e', (h) => { item1(h, '1000000.01'); return { pass: eq(h.errs(), ['iprice: ' + msgs.big]) && noShares(h) }; });
  A('S-3.6', (h) => { s3(h, '0'); return { pass: eq(h.errs(), ['even-subtotal: Subtotal must be more than $0.00.']) && noShares(h) }; });
  A('S-3.7', (h) => { h.even('50.00', '', '2', 0); return { pass: h.errs().length === 0 && h.has('Tax | $0.00', 'Bill total | $50.00') && eq(h.body(), ['Person 1 / $25.00', 'Person 2 / $25.00']) }; });
  A('S-3.8a', (h) => { h.even('20.00', '25.00', '2', 0); return { pass: eq(h.errs(), ["tax: Tax can't be more than the subtotal."]) && noShares(h) }; });
  A('S-3.8b', (h) => { h.even('20.00', '20.00', '2', 0); return { pass: h.errs().length === 0 && h.has('Bill total | $40.00') && eq(h.body(), ['Person 1 / $20.00', 'Person 2 / $20.00']) }; });
  // The invalid style fades in over a short CSS transition, and a hidden or background browser
  // pane may not advance it. To read the final style deterministically, switch the transition
  // off on the two fields being compared before reading (the pass condition is unchanged).
  const settle = () => new Promise((r) => setTimeout(r, 50));
  const finalStyle = (h, e) => { const prev = e.style.transition; e.style.transition = 'none'; const c = h.w.getComputedStyle(e).borderColor; e.style.transition = prev; return c; };
  const marked = (h, sel) => { const e = h.q(sel), ref = h.q('#even-people'); return e.getAttribute('aria-invalid') === 'true' && finalStyle(h, e) !== finalStyle(h, ref); };
  const unmarked = (h, sel) => h.q(sel).getAttribute('aria-invalid') !== 'true';
  A('S-3.9a', async (h) => { h.even('100.00', '', '4', 0); const ok0 = h.body().length === 4; h.set('#even-subtotal', 'abc'); await settle(); const m = marked(h, '#even-subtotal'); return { actual: h.act() + ` · Subtotal aria-invalid + red border: ${m}`, pass: ok0 && m && eq(h.errs(), ['even-subtotal: ' + msgs.fmt]) && noShares(h) }; });
  A('S-3.9b', async (h) => { h.even('100.00', '', '4', 0); const ok0 = h.body().length === 4; h.set('#tax', 'abc'); await settle(); const m = marked(h, '#tax'); return { actual: h.act() + ` · Tax aria-invalid + red border: ${m}`, pass: ok0 && m && eq(h.errs(), ['tax: ' + msgs.fmt]) && noShares(h) }; });
  A('S-3.10a', (h) => { h.even('100.00', '', '4', 0); h.set('#even-subtotal', 'abc'); h.set('#even-subtotal', '200.00'); const u = unmarked(h, '#even-subtotal'); return { actual: h.act() + ` · Marking cleared: ${u}`, pass: u && h.errs().length === 0 && owes(h, rep('$50.00', 4)) }; });
  A('S-3.10b', (h) => { h.even('100.00', '', '4', 0); h.set('#tax', 'abc'); h.set('#tax', '8.00'); const u = unmarked(h, '#tax'); return { actual: h.act() + ` · Marking cleared: ${u}`, pass: u && h.errs().length === 0 && h.has('Bill total | $108.00') && owes(h, rep('$27.00', 4)) }; });
  // S-3.11 – S-3.13 (field hints and adornments)
  const field = (h, input) => input.closest('.field') || input.parentElement;
  const adorn = (h, input, sym) => [...field(h, input).querySelectorAll('[aria-hidden=true]')].some((e) => e.textContent.trim() === sym && h.vis(e));
  const hintEl = (h, scope, text) => [...scope.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === text && h.vis(e));
  A('S-3.11a', (h) => {
    const sub = h.q('#even-subtotal'), tax = h.q('#tax');
    const r = { subDollar: adorn(h, sub, '$'), subPh: sub.placeholder, taxDollar: adorn(h, tax, '$'), taxPh: tax.placeholder };
    return { actual: `Subtotal "$" shown: ${r.subDollar}, placeholder "${r.subPh}". Tax "$" shown: ${r.taxDollar}, placeholder "${r.taxPh}"`, pass: r.subDollar && r.subPh === '0.00' && r.taxDollar && r.taxPh === '0.00' };
  });
  A('S-3.11b', (h) => {
    const want = [['#even-subtotal', 'Before tax and tip, in dollars.'], ['#tax', 'The tax amount in dollars from your receipt, not a percentage.'], ['#even-people', 'A whole number from 1 to 50.']];
    const got = want.map(([s, t]) => [s, !!hintEl(h, field(h, h.q(s)), t)]);
    const tipHint = hintEl(h, h.d, 'A percentage of the subtotal before tax.');
    return { actual: got.map(([s, ok]) => `${s} hint shown: ${ok}`).join('; ') + `; Tip hint shown: ${!!tipHint}`, pass: got.every((g) => g[1]) && !!tipHint };
  });
  A('S-3.11c', (h) => { h.tab('item'); const r = h.addItem('', '', []); const p = h.q('#iprice-' + r.dataset.itemRow); const ok = adorn(h, p, '$'); return { actual: `Item Price "$" shown: ${ok}, placeholder "${p.placeholder}"`, pass: ok && p.placeholder === '0.00' }; });
  A('S-3.11d', (h) => { h.tip('custom'); const c = h.q('#tip-custom'); const ok = adorn(h, c, '%'); return { actual: `Custom tip "%" shown: ${ok}`, pass: ok }; });
  A('S-3.12', (h) => {
    const sub = h.q('#even-subtotal');
    const hid = hintEl(h, field(h, sub), 'Before tax and tip, in dollars.')?.id || '(no id)';
    const ids = () => (sub.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    const a = ids(); h.set(sub, 'abc'); const b = ids(); h.set(sub, '20.00'); const c = ids();
    const tipHint = hintEl(h, h.d, 'A percentage of the subtotal before tax.');
    const group = h.q('#tip-radios').closest('[role=radiogroup], fieldset') || h.q('#tip-radios');
    const tipOk = !!tipHint && (group.getAttribute('aria-describedby') || h.q('#tip-radios').getAttribute('aria-describedby') || '').split(/\s+/).includes(tipHint.id);
    return { actual: `Subtotal describedby: empty=[${a}] error=[${b}] fixed=[${c}] (hint id ${hid}); tip group describedby includes tip hint: ${tipOk}`, pass: hid !== '(no id)' && eq(a, [hid]) && b.includes(hid) && b.includes('err-even-subtotal') && eq(c, [hid]) && tipOk };
  });
  A('S-3.13', (h) => { s3(h, '$12.50'); return { pass: h.errs().length === 0 && h.has('Subtotal | $12.50') && eq(h.body(), ['Person 1 / $12.50']) }; });
  A('S-3.14', (h, w) => {
    // Simulate an internal failure: make the BigInt function the calculation relies on throw.
    const MSG = 'Something went wrong working out this split. Your entries are kept. Try changing a value.';
    d41(h); const okBefore = eq(h.body(), R41);
    const real = w.BigInt; w.BigInt = () => { throw new Error('simulated failure'); };
    let threw = false; try { h.set('#tax', '5.00'); } catch { threw = true; }
    const during = { hint: h.hint(), rows: h.body().length, summary: h.summary(), tax: h.q('#tax').value, names: h.pin().map((i) => i.value).join(','), items: h.rows().length };
    w.BigInt = real; h.set('#tax', '4.00');
    const after = eq(h.body(), R41);
    return { actual: `During failure: hint "${during.hint}", rows ${during.rows}, summary ${during.summary === null ? 'none' : 'shown'}, inputs kept (tax "${during.tax}", people ${during.names}, ${during.items} items), page threw: ${threw}. After restoring and editing: normal result ${after}`, pass: okBefore && !threw && during.hint === MSG && during.rows === 0 && during.summary === null && during.tax === '5.00' && during.names === 'Ali,Sara' && during.items === 2 && after };
  });

  // ---------------------------------------------------------------- S-4
  A('S-4.1', (h) => { d41(h); return { pass: eq(h.body(), R41) && h.has('Bill total | $44.00') }; });
  A('S-4.2', (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('Nachos', '10.00', 'all'); h.set('#tax', ''); h.tip(0); return { pass: eq(h.body().map((r) => r.split(' / ').at(-1)), ['$3.34', '$3.33', '$3.33', '$10.00']) }; });
  A('S-4.3', (h) => { d43(h); return { pass: h.has('Tip (20%) | $5.00') && eq(h.body(), R43) }; });
  A('S-4.4', (h) => { d44(h); return { pass: eq(h.body(), R44) && h.has('Bill total | $25.60') }; });
  A('S-4.5', (h) => { h.people(['Ali', 'Sara']); h.addItem('', '30.00', []); return { pass: eq(h.errs(), ['ishared: Choose who shared this item.']) && noShares(h) }; });
  A('S-4.6a', (h) => { h.people(['Ali', 'Sara']); h.addItem('', '0', ['Ali']); return { pass: eq(h.errs(), ['iprice: Price must be more than $0.00.']) && noShares(h) }; });
  A('S-4.6b', (h) => { h.people(['Ali', 'Sara']); h.addItem('', '12.345', ['Ali']); return { pass: eq(h.errs(), ['iprice: Use no more than 2 decimal places.']) }; });
  A('S-4.7', (h) => { h.people(['Ali', ' ali ']); return { pass: eq(h.errs(), ['name-p2: Each person needs a different name.']) }; });
  A('S-4.8', (h) => { h.people(['ABCDEFGHIJKLMNOPQRSTUVWXYZabcde']); return { pass: eq(h.errs(), ['name-p1: Keep names to 30 characters or fewer.']) }; });
  A('S-4.8b', (h) => {
    h.tab('item');
    const r = [];
    for (const [nm, ok] of [['🍕'.repeat(16), true], ['🍕'.repeat(31), false], ['é'.repeat(30), true]]) {
      h.set(h.pin()[0], nm);
      const rejected = h.errs().some((x) => x.startsWith('name-p1'));
      r.push({ nm: nm.slice(0, 4) + '… (' + [...new Intl.Segmenter().segment(nm)].length + ' chars)', err: rejected, ok });
    }
    return { actual: r.map((x) => `${x.nm}: ${x.err ? 'rejected' : 'accepted'}`).join('; '), pass: r.every((x) => x.err === !x.ok) };
  });
  A('S-4.9', (h) => { h.tab('item'); h.addItem('Soup', '10.00', 'all'); h.tip(0); const a = h.body().map((r) => r.split(' / ')[0]); h.set(h.pin()[1], 'Sara'); const b = h.body().map((r) => r.split(' / ')[0]); return { actual: `Before: ${a.join(', ')}. After naming Person 2 "Sara": ${b.join(', ')}`, pass: eq(a, ['Person 1', 'Person 2', 'Total']) && eq(b, ['Person 1', 'Sara', 'Total']) }; });
  A('S-4.10', (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('Pizza', '20.00', ['Omar']); h.premove(2); const n = h.pin().map((i) => i.value); return { actual: `People left: ${n.join(', ')} · ` + h.act(), pass: eq(n, ['Ali', 'Sara']) && eq(h.errs(), ['ishared: Choose who shared this item.']) && noShares(h) }; });
  A('S-4.11a', (h) => { h.tab('item'); h.premove(1); const b = [...h.d.querySelectorAll('#people-list button')]; return { actual: `People: ${h.pin().length}; remaining Remove disabled: ${b.map((x) => x.disabled)}`, pass: h.pin().length === 1 && b.length === 1 && b[0].disabled }; });
  A('S-4.11b', (h) => { h.tab('item'); const add = h.q('#add-person'); for (let i = 0; i < 25; i++) add.click(); const m = h.vis(h.q('#people-max')) ? h.q('#people-max').innerText.trim() : ''; return { actual: `People after 25 clicks: ${h.pin().length}; Add person disabled: ${add.disabled}; message: "${m}"`, pass: h.pin().length === 20 && add.disabled && m === 'Up to 20 people can split by item.' }; });
  A('S-4.11c', (h) => { h.tab('item'); const add = h.q('#add-item'); for (let i = 0; i < 105; i++) add.click(); const m = h.vis(h.q('#items-max')) ? h.q('#items-max').innerText.trim() : ''; return { actual: `Items after 105 clicks: ${h.rows().length}; Add item disabled: ${add.disabled}; message: "${m}"`, pass: h.rows().length === 100 && add.disabled && m === 'Up to 100 items.' }; });
  A('S-4.12', (h) => { h.people(['Ali', 'Sara']); h.addItem('A', '600000.00', ['Ali']); h.addItem('B', '400000.01', ['Ali']); return { pass: eq(h.errs(), ['item-items: Items add up to more than $1,000,000.00.']) && noShares(h) }; });
  A('S-4.13', (h) => { h.people(['Ali', 'Sara']); h.addItem('A', '20.00', ['Ali']); h.set('#tax', '25.00'); return { pass: eq(h.errs(), ["tax: Tax can't be more than the subtotal."]) && noShares(h) }; });
  A('S-4.14', (h) => { h.tab('item'); return { pass: h.hint() === 'Add at least one item to see each share.' && h.errs().length === 0 }; });
  A('S-4.15', (h) => { h.even('50.00', '8.00', '3', 20); h.tab('item'); const t = h.q('#tax').value, tip = [...h.d.querySelectorAll('input[name=tip]')].find((r) => r.checked).value; h.tab('even'); const s = h.q('#even-subtotal').value, p = h.q('#even-people').value; return { actual: `On Split by item: tax "${t}", tip ${tip}%. Back on Split evenly: subtotal "${s}", people "${p}"`, pass: t === '8.00' && tip === '20' && s === '50.00' && p === '3' }; });
  A('S-4.16', (h) => { d41(h); const snap = () => JSON.stringify({ n: h.pin().map((i) => i.value), it: h.rows().map((r) => [r.querySelector('[data-role=i-name]').value, r.querySelector('[data-role=i-price]').value, [...r.querySelectorAll('input[type=checkbox]')].map((c) => c.checked)]) }); const a = snap(); h.tab('even'); h.tab('item'); const b = snap(); return { actual: 'After switching away and back: ' + b, pass: a === b && b.includes('Burger') && b.includes('Salad') }; });
  A('S-4.17', (h) => { h.tab('item'); h.addItem('', '', []); return { pass: h.errs().length === 0 && h.hint() === 'Enter a price for each item to see each share.' }; });

  // ---------------------------------------------------------------- S-5
  A('S-5.1', (h) => { h.even('80.00', '6.40', '4', 18); const e = h.bill(); d41(h); const i = h.bill(); return { actual: `Even: ${e}. Item: ${i}`, pass: e === 'Subtotal $80.00, Tax $6.40, Tip (18%) $14.40, Bill total $100.80' && i === 'Subtotal $40.00, Tax $4.00, Tip (0%) $0.00, Bill total $44.00' }; });
  const rowsAdd = (h) => h.body().every((r) => { const c = r.split(' / ').slice(1).map((x) => Math.round(parseFloat(x.replace(/[$,]/g, '')) * 100)); return c[0] + c[1] + c[2] === c[3]; });
  A('S-5.2', (h) => { d43(h); const head = h.table()[0]; return { actual: `Header: ${head}. Rows: ${h.body().join('; ')}. Every row items+tax+tip = total: ${rowsAdd(h)}`, pass: head === 'Person / Items / Tax / Tip / Total' && eq(h.body(), R43) && rowsAdd(h) }; });
  A('S-5.3', (h) => { d44(h); return { pass: eq(h.body(), R44) }; });
  A('S-5.4', (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('', '10.00', 'all'); h.set('#tax', '1.00'); h.tip(0); return { pass: eq(h.body(), ['Ali / $3.34 / $0.33 / $0.00 / $3.67', 'Sara / $3.33 / $0.34 / $0.00 / $3.67', 'Omar / $3.33 / $0.33 / $0.00 / $3.66', 'Total / $10.00 / $1.00 / $0.00 / $11.00']) }; });
  A('S-5.6', (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('', '10.00', 'all'); h.set('#tax', '1.00'); h.tip(20); return { pass: h.has('Bill total | $13.00') && eq(h.body(), ['Ali / $3.34 / $0.34 / $0.66 / $4.34', 'Sara / $3.33 / $0.33 / $0.67 / $4.33', 'Omar / $3.33 / $0.33 / $0.67 / $4.33', 'Total / $10.00 / $1.00 / $2.00 / $13.00']) }; });
  A('S-5.8', (h) => { h.people(['Ali', 'Sara', 'Omar', 'Lena']); h.addItem('Item 1', '22.14', ['Omar', 'Lena']); h.addItem('Item 2', '1.21', ['Ali', 'Sara', 'Lena']); h.addItem('Item 3', '36.80', ['Sara']); h.set('#tax', '4.33'); h.tip(15); return { pass: h.has('Bill total | $73.50') && eq(h.body(), ['Ali / $0.41 / $0.03 / $0.06 / $0.50', 'Sara / $37.20 / $2.68 / $5.58 / $45.46', 'Omar / $11.07 / $0.80 / $1.66 / $13.53', 'Lena / $11.47 / $0.82 / $1.72 / $14.01', 'Total / $60.15 / $4.33 / $9.02 / $73.50']) }; });
  A('S-5.7', (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('Margherita pizza', '18.50', ['Ali', 'Sara']); h.addItem('Caesar salad', '12.00', ['Omar']); h.addItem('Lemonade jug', '9.00', 'all'); h.set('#tax', '3.55'); h.tip(18); return { pass: h.has('Bill total | $50.16') && eq(h.body(), ['Ali / $12.25 / $1.11 / $2.20 / $15.56', 'Sara / $12.25 / $1.10 / $2.21 / $15.56', 'Omar / $15.00 / $1.34 / $2.70 / $19.04', 'Total / $39.50 / $3.55 / $7.11 / $50.16']) }; });
  A('S-5.5', (h) => { h.even('80.00', '6.40', '4', 18); const a = sharesLine(h); d44(h); const b = sharesLine(h); return { actual: `Even: "${a}". Item: "${b}"`, pass: a === 'Shares add up to the bill total: $100.80' && b === 'Shares add up to the bill total: $25.60' }; });

  // ---------------------------------------------------------------- S-6
  const copyBtn = (h) => [...h.d.querySelectorAll('#results button')].find((b) => /copy summary/i.test(b.textContent));
  const status = (h) => { const sec = copyBtn(h).closest('section,div'); return [...sec.querySelectorAll('[aria-live],[role=status]')].map((e) => e.textContent.trim()).filter(Boolean).join(' '); };
  const stub = (w, fn) => Object.defineProperty(w.navigator, 'clipboard', { configurable: true, value: { writeText: fn } });
  const order = (h) => { const res = h.q('#results'); const hs = [...res.querySelectorAll('h2,h3,h4')]; const hd = hs.find((x) => x.textContent.trim() === 'Who owes what'); if (!hd) return 'no heading'; const sum = h.q('#results .summary'), b = copyBtn(h); const f = (a, c) => !!(a.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING); return sum && b && f(hd, sum) && f(sum, b) && hs.at(-1) === hd ? 'ok' : 'bad order'; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  A('S-6.1a', (h) => { s13(h); const o = order(h); return { actual: `Heading "Who owes what" → summary → Copy summary button, last section: ${o}`, pass: o === 'ok' }; });
  A('S-6.1b', (h) => { d41(h); const o = order(h); return { actual: `Heading "Who owes what" → summary → Copy summary button, last section: ${o}`, pass: o === 'ok' }; });
  A('S-6.2a', (h) => { s13(h); return { actual: show(h.summary()), pass: h.summary() === SUM62 }; });
  A('S-6.2b', async (h, w) => { s13(h); let got = null; stub(w, async (t) => { got = t; }); copyBtn(h).click(); await wait(50); return { actual: 'Clipboard API stubbed; text written: ' + show(got), pass: got === SUM62 }; });
  A('S-6.3a', (h) => { d41(h); return { actual: show(h.summary()), pass: h.summary() === SUM63 }; });
  A('S-6.3b', async (h, w) => { d41(h); let got = null; stub(w, async (t) => { got = t; }); copyBtn(h).click(); await wait(50); return { actual: 'Clipboard API stubbed; text written: ' + show(got), pass: got === SUM63 }; });
  A('S-6.4', (h) => { s13(h); h.set('#even-people', '5'); const exp = 'Bill total: $100.80\nSubtotal $80.00 + tax $6.40 + tip $14.40 (18%)\n' + [1, 2, 3, 4, 5].map((i) => `Person ${i} owes $20.16`).join('\n'); return { actual: show(h.summary()), pass: h.summary() === exp }; });
  A('S-6.5', async (h, w) => { s13(h); stub(w, async () => {}); copyBtn(h).click(); await wait(50); const s = status(h); return { actual: `Clipboard API stubbed to succeed; status shown: "${s}"`, pass: s === 'Copied to clipboard' }; });
  A('S-6.6', async (h, w) => { s13(h); stub(w, async () => { throw new w.DOMException('denied', 'NotAllowedError'); }); copyBtn(h).click(); await wait(50); const s = status(h); return { actual: `Clipboard API stubbed to reject; status: "${s}"; summary still visible: ${h.summary() === SUM62}`, pass: s === "Couldn't copy automatically. Select the text above and copy it." && h.summary() === SUM62 }; });
  A('S-6.7a', (h) => ({ actual: '"Who owes what" shown: ' + h.res().includes('Who owes what'), pass: !h.res().includes('Who owes what') }));
  A('S-6.7b', (h) => { s13(h); h.set('#even-people', 'abc'); return { actual: '"Who owes what" shown: ' + h.res().includes('Who owes what'), pass: !h.res().includes('Who owes what') }; });

  // ---------------------------------------------------------------- S-7
  const opts = (s) => [...s.options].map((o) => o.text);
  A('S-7.0', (h) => { const e0 = opts(h.q('#even-payer')), es = h.q('#even-payer').selectedOptions[0].text, i0 = opts(h.q('#item-payer')), is = h.q('#item-payer').selectedOptions[0].text; s13(h); const e1 = opts(h.q('#even-payer')); const ok = h.summary() === SUM62; return { actual: `Even (empty): [${e0}] selected "${es}". Item: [${i0}] selected "${is}". Even with 4 people: [${e1}]. Summary as S-6: ${ok}`, pass: eq(e0, ['Not chosen']) && es === 'Not chosen' && eq(i0, ['Not chosen', 'Person 1', 'Person 2']) && is === 'Not chosen' && eq(e1, ['Not chosen', 'Person 1', 'Person 2', 'Person 3', 'Person 4']) && ok }; });
  A('S-7.1', (h) => { s13(h); h.set('#even-payer', '0'); return { actual: show(h.summary()), pass: h.summary() === SUM71 }; });
  A('S-7.2', (h) => { d41(h); h.set('#item-payer', 'p1'); const exp = 'Bill total: $44.00\nSubtotal $40.00 + tax $4.00 + tip $0.00 (0%)\nAli paid the bill.\nSara owes Ali $11.00 (items $10.00, tax $1.00, tip $0.00)\nAli gets back $11.00 in total.'; return { actual: show(h.summary()), pass: h.summary() === exp }; });
  A('S-7.3', (h) => { s13(h); h.set('#even-payer', '0'); const b = h.body(); const add = sharesLine(h); return { actual: `Rows: ${b.join('; ')}. "${add}"`, pass: b[0] === 'Person 1 Paid the bill / $25.20' && b.slice(1).every((r) => !r.includes('Paid')) && add === 'Shares add up to the bill total: $100.80' }; });
  A('S-7.4', (h) => { h.even('100.00', '', '1', 0); h.set('#even-payer', '0'); const exp = 'Bill total: $100.00\nSubtotal $100.00 + tax $0.00 + tip $0.00 (0%)\nPerson 1 paid the bill.\nNobody else owes anything.'; return { actual: show(h.summary()), pass: h.summary() === exp }; });
  A('S-7.5', (h) => { s13(h); h.set('#even-payer', '3'); const before = h.q('#even-payer').selectedOptions[0].text; h.set('#even-people', '3'); const s = h.q('#even-payer'); const exp = 'Bill total: $100.80\nSubtotal $80.00 + tax $6.40 + tip $14.40 (18%)\nPerson 1 owes $33.60\nPerson 2 owes $33.60\nPerson 3 owes $33.60'; return { actual: `Before: "${before}". After people→3: "${s.selectedOptions[0].text}". Summary: ${show(h.summary())}`, pass: before === 'Person 4' && s.value === '' && h.summary() === exp }; });
  const d76 = (h) => { h.people(['Ali', 'Sara', 'Omar']); h.addItem('Nachos', '10.00', 'all'); h.tip(0); const id = h.pin()[2].id.replace('name-', ''); h.set('#item-payer', id); h.set(h.pin()[2], 'Omar K'); return id; };
  A('S-7.6a', (h) => { const id = d76(h); const s = h.q('#item-payer'); return { actual: `Selected value ${s.value} (Omar's id ${id}), shown as "${s.selectedOptions[0].text}"`, pass: s.value === id && s.selectedOptions[0].text === 'Omar K' }; });
  A('S-7.6b', (h) => { d76(h); h.premove(2); const s = h.q('#item-payer'); return { actual: `After removing Omar K: "${s.selectedOptions[0].text}"; options [${opts(s)}]`, pass: s.value === '' && s.selectedOptions[0].text === 'Not chosen' && !opts(s).includes('Omar K') }; });
  A('S-7.8', (h) => {
    s13(h); h.set('#even-payer', '1');
    const sel = h.q('#even-payer'); const before = sel.selectedOptions[0].text;
    h.set('#even-people', ''); const whileEmpty = { disabled: sel.disabled };
    h.set('#even-people', '5');
    const after = sel.selectedOptions[0].text; const line = (h.summary() || '').split('\n')[2];
    return { actual: `Before: "${before}". People cleared: select disabled ${whileEmpty.disabled}. After typing 5: "${after}"; summary line 3 "${line}"`, pass: before === 'Person 2' && whileEmpty.disabled && after === 'Person 2' && line === 'Person 2 paid the bill.' };
  });
  A('S-7.9', (h) => {
    // Same event sequence the browser fires when 12 is typed one key at a time over a selected 4.
    s13(h); h.set('#even-payer', '2');
    const sel = h.q('#even-payer'); const before = sel.selectedOptions[0].text;
    h.set('#even-people', '1'); const at1 = { shown: sel.selectedOptions[0].text, line: (h.summary() || '').split('\n')[2] };
    h.set('#even-people', '12');
    const after = sel.selectedOptions[0].text; const line = (h.summary() || '').split('\n')[2];
    return { actual: `Before: "${before}". At 1: shows "${at1.shown}", summary line 3 "${at1.line}". At 12: "${after}", summary line 3 "${line}"`, pass: before === 'Person 3' && at1.shown === 'Not chosen' && !/paid the bill/.test(at1.line || '') && after === 'Person 3' && line === 'Person 3 paid the bill.' };
  });
  A('S-7.5b', (h) => {
    s13(h); h.set('#even-payer', '3');
    h.set('#even-people', '3'); const at3 = h.q('#even-payer').selectedOptions[0].text;
    h.set('#even-people', '4'); const at4 = h.q('#even-payer').selectedOptions[0].text;
    h.set('#even-payer', ''); h.set('#even-people', '3'); h.set('#even-people', '4'); const cleared = h.q('#even-payer').selectedOptions[0].text;
    return { actual: `Person 4 → people 3: "${at3}" → people 4: "${at4}". After choosing "Not chosen" and 3 → 4: "${cleared}"`, pass: at3 === 'Not chosen' && at4 === 'Person 4' && cleared === 'Not chosen' };
  });
  A('S-7.7', (h) => { s13(h); h.set('#even-payer', '0'); h.set('#tax', '10.00'); const exp = 'Bill total: $104.40\nSubtotal $80.00 + tax $10.00 + tip $14.40 (18%)\nPerson 1 paid the bill.\nPerson 2 owes Person 1 $26.10\nPerson 3 owes Person 1 $26.10\nPerson 4 owes Person 1 $26.10\nPerson 1 gets back $78.30 in total.'; return { actual: show(h.summary()), pass: h.summary() === exp }; });

  // ---------------------------------------------------------------- Edge cases
  A('E-1', (h) => { h.even('   ', '', '2', 18); return { pass: h.errs().length === 0 && h.hint() === HE }; });
  A('E-2', (h) => { h.even('007.50', '', '1', 0); return { pass: h.has('Subtotal | $7.50') && eq(h.body(), ['Person 1 / $7.50']) }; });
  A('E-3a', (h) => { h.even('$', '', '1', 18); return { pass: eq(h.errs(), ['even-subtotal: ' + msgs.fmt]) && noShares(h) }; });
  A('E-3b', (h) => { h.even('.', '', '1', 18); return { pass: eq(h.errs(), ['even-subtotal: ' + msgs.fmt]) && noShares(h) }; });
  A('E-4', (h) => { h.even('5.', '', '1', 0); return { pass: eq(h.body(), ['Person 1 / $5.00']) }; });
  A('E-5', (h) => { h.even('50.00', '', '1', 'c:18%'); return { pass: h.errs().length === 0 && h.has('Tip (18%) | $9.00', 'Bill total | $59.00') }; });
  A('E-6', (h) => { h.even('100.00', '', '04', 0); return { pass: owes(h, rep('$25.00', 4)) }; });
  A('E-7', (h) => { h.even('', '5.00', '2', 18); return { pass: h.errs().length === 0 && h.hint() === HE }; });
  A('E-8', (h) => { h.even('abc', '', '', 18); return { pass: eq(h.errs(), ['even-subtotal: ' + msgs.fmt]) && h.hint() === FIX }; });
  A('E-9', (h) => { h.even('abc', '', '0', 18); return { pass: eq(h.errs().sort(), ['even-people: There must be at least 1 person.', 'even-subtotal: ' + msgs.fmt]) && h.hint() === FIX }; });
  A('E-10', (h) => { h.tab('item'); h.tip(0); h.addItem('', '10.00', 'all'); return { pass: h.errs().length === 0 && eq(h.body(), ['Person 1 / $5.00 / $0.00 / $0.00 / $5.00', 'Person 2 / $5.00 / $0.00 / $0.00 / $5.00', 'Total / $10.00 / $0.00 / $0.00 / $10.00']) }; });
  A('E-11', (h) => { h.people(['Person 2', '']); return { pass: eq(h.errs(), ['name-p2: Each person needs a different name.']) }; });
  A('E-12', (h) => { h.people(['Ali']); h.premove(1); h.tip(0); for (let i = 0; i < 100; i++) h.addItem('', '10000.00', ['Ali']); const st = h.q('#items-subtotal').innerText.trim(), e1 = h.errs(); h.fill(h.rows()[99], '', '10000.01', ['Ali']); const e2 = h.errs(); return { actual: `100 items × 10000.00: errors [${e1}], "${st}". After one → 10000.01: errors [${e2}], shares shown: ${h.body().length > 0}`, pass: e1.length === 0 && st === 'Items subtotal: $1,000,000.00' && eq(e2, ['item-items: Items add up to more than $1,000,000.00.']) && noShares(h) }; });
  A('E-13', (h) => { h.tab('item'); for (let i = 0; i < 18; i++) h.q('#add-person').click(); h.tip(0); h.addItem('', '0.01', 'all'); const tot = h.body().map((r) => r.split(' / ').at(-1)); const add = sharesLine(h); return { actual: `${h.pin().length} people. Totals: ${tot.slice(0, 3).join(', ')} … (Total row ${tot.at(-1)}). "${add}"`, pass: h.pin().length === 20 && tot[0] === '$0.01' && tot.slice(1, 20).every((t) => t === '$0.00') && add === 'Shares add up to the bill total: $0.01' }; });
  A('E-14', (h) => { h.even('0.30', '', '1', 'c:15'); return { pass: h.has('Tip (15%) | $0.05', 'Bill total | $0.35') }; });
  A('E-15', (h) => { h.people(['Ali']); h.tip(0); h.addItem('', '.99', ['Ali']); return { pass: h.body()[0] === 'Ali / $0.99 / $0.00 / $0.00 / $0.99' }; });
  A('E-16', (h) => { h.even('100.00', '', '3', 18); h.set('#even-payer', '1'); h.set('#even-people', 'x'); const dis = h.q('#even-payer').disabled; return { actual: h.act() + ` · Summary: ${show(h.summary())} · Who paid? disabled: ${dis}`, pass: eq(h.errs(), ['even-people: Enter a whole number of people, like 4.']) && h.summary() === null && dis }; });
  A('E-17', (h) => { d44(h); const id = h.pin()[2].id.replace('name-', ''); h.set('#item-payer', id); const exp = 'Bill total: $25.60\nSubtotal $20.00 + tax $2.00 + tip $3.60 (18%)\nOmar paid the bill.\nAli owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)\nSara owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)\nOmar gets back $25.60 in total.'; const omar = h.body()[2]; return { actual: `Omar row: "${omar}". Summary: ${show(h.summary())}`, pass: h.summary() === exp && omar.includes('Paid the bill') }; });
  A('E-18', (h) => { h.people(['<b>Ali</b>']); h.tip(0); h.addItem('', '10.00', ['<b>Ali</b>']); h.set('#item-payer', 'p1'); const bold = h.d.querySelectorAll('#results b, #items-list b, #people-list b').length; const lbl = h.rows()[0].querySelector('label.check').textContent.trim(); const opt = h.q('#item-payer').selectedOptions[0].text; const row = h.body()[0]; const s = h.summary(); return { actual: `<b> elements created: ${bold}. Checkbox label "${lbl}". Who paid? "${opt}". Row "${row}". Summary line 3: "${s && s.split('\n')[2]}"`, pass: bold === 0 && lbl === '<b>Ali</b>' && opt === '<b>Ali</b>' && row.startsWith('<b>Ali</b>') && s.split('\n')[2] === '<b>Ali</b> paid the bill.' }; });
  A('E-19', (h) => { h.people(['ABCDEFGHIJKLMNOPQRSTUVWXYZabcd']); h.addItem('', '10.00', ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcd']); const sw = h.d.documentElement.scrollWidth, vw = h.w.innerWidth; const tc = h.d.querySelector('#results tbody tr td.col-total'); const r = tc.getBoundingClientRect(); return { actual: `Viewport ${vw}px, page scrollWidth ${sw}px. First-row Total "${tc.innerText.trim()}" at x=${Math.round(r.left)}–${Math.round(r.right)}px`, pass: sw <= vw && r.right <= vw && r.left >= 0 && r.width > 0 }; }, 375);
  A('E-20', (h) => { h.set('#even-people', '0'); h.people(['Ali', 'Sara']); h.tip(0); h.addItem('', '10.00', ['Ali']); const ie = h.errs(), rows = h.body(); h.tab('even'); const ee = h.errs(); return { actual: `Item tab errors: [${ie}]; rows: ${rows.join('; ')}. Back on Split evenly errors: [${ee}]`, pass: ie.length === 0 && rows[0] === 'Ali / $10.00 / $0.00 / $0.00 / $10.00' && rows[1] === 'Sara / $0.00 / $0.00 / $0.00 / $0.00' && eq(ee, ['even-people: There must be at least 1 person.']) }; });
  A('E-21', (h) => { h.set('#tax', 'abc'); const a = [h.errs(), h.hint()]; h.tab('item'); const b = [h.errs(), h.hint()]; return { actual: `Split evenly: [${a[0]}], hint "${a[1]}". Split by item: [${b[0]}], hint "${b[1]}"`, pass: eq(a[0], ['tax: ' + msgs.fmt]) && a[1] === FIX && eq(b[0], ['tax: ' + msgs.fmt]) && b[1] === FIX }; });
  A('E-22', async (h, w) => { h.even('80.00', '6.40', '4', 20); h.people(['Ali', 'Sara']); h.addItem('X', '5.00', ['Ali']); const f = document.getElementById('rf'); await new Promise((r) => { f.onload = () => setTimeout(r, 30); w.location.reload(); }); const h2 = R.H(f.contentWindow); const st = { tab: h2.q('#tab-even').getAttribute('aria-selected'), sub: h2.q('#even-subtotal').value, ppl: h2.q('#even-people').value, tax: h2.q('#tax').value, tip: [...h2.d.querySelectorAll('input[name=tip]')].find((r) => r.checked).value, people: h2.pin().map((i) => i.value), items: h2.rows().length }; return { actual: 'After reload: ' + JSON.stringify(st), pass: st.tab === 'true' && st.sub === '' && st.ppl === '' && st.tax === '' && st.tip === '18' && eq(st.people, ['', '']) && st.items === 0 }; });
  A('E-23', (h) => { h.even('100.00', '', '1', 'c:0'); return { pass: h.errs().length === 0 && h.has('Tip (0%) | $0.00') && eq(h.body(), ['Person 1 / $100.00']) }; });

  // ---------------------------------------------------------------- Non-functional (scriptable parts)
  const screens = async (width) => {
    const scen = [
      ['even result', (h) => h.even('80.00', '6.40', '4', 18)],
      ['even errors', (h) => h.even('abc', '', '0', 18)],
      ['item result + payer + 30-char name', (h) => { h.people(['ABCDEFGHIJKLMNOPQRSTUVWXYZabcd', 'Sara', 'Omar']); h.addItem('Banquet', '999999.99', ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcd', 'Sara']); h.addItem('Soda', '0.01', ['Omar']); h.set('#item-payer', 'p1'); h.tip(20); }],
      ['item errors', (h) => { h.people(['Ali', ' ali ']); h.addItem('', '12.345', []); h.custom('abc'); }],
    ];
    const out = [];
    for (const [name, fn] of scen) {
      const w = await R.fresh(width); const h = R.H(w); fn(h);
      const targets = [...h.d.querySelectorAll('button, [role=tab], label.check, label.radio, input[type=text], select')].filter(h.vis);
      const small = targets.filter((t) => { const r = t.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((t) => `${(t.textContent.trim() || t.id).slice(0, 15)} ${Math.round(t.getBoundingClientRect().width)}×${Math.round(t.getBoundingClientRect().height)}`);
      const tot = [...h.d.querySelectorAll('#results td.col-total')].every((c) => { const r = c.getBoundingClientRect(); return r.right <= w.innerWidth && r.width > 0; });
      out.push({ name, sw: h.d.documentElement.scrollWidth, vw: w.innerWidth, tot, small });
    }
    return out;
  };
  A('NF-1', async () => { const s = await screens(375); return { actual: s.map((x) => `${x.name}: width ${x.sw}/${x.vw}px, Total visible ${x.tot}, targets <44px: ${x.small.length ? x.small.join(', ') : 'none'}`).join('; '), pass: s.every((x) => x.sw <= x.vw && x.tot && x.small.length === 0) }; });
  A('NF-2', async () => { const s = await screens(320); return { actual: s.map((x) => `${x.name}: width ${x.sw}/${x.vw}px, Total visible ${x.tot}`).join('; '), pass: s.every((x) => x.sw <= x.vw && x.tot) }; });
  A('NF-5', (h) => { h.even('abc', '', '2', 18); const s = h.q('#even-subtotal'); const db = (s.getAttribute('aria-describedby') || '').split(/\s+/); const err = db.map((i) => h.d.getElementById(i)).find((e) => e && e.id.startsWith('err-')); const live = h.q('#results').getAttribute('aria-live'); return { actual: `Subtotal aria-invalid="${s.getAttribute('aria-invalid')}", aria-describedby="${db.join(' ')}" → error "${err && err.textContent.trim()}". #results aria-live="${live}"`, pass: s.getAttribute('aria-invalid') === 'true' && !!err && err.textContent.trim() === msgs.fmt && live === 'polite' }; });

  console.log(`UI plan runner loaded: ${R.rows.length} rows. Run: await R.run()`);
})();
