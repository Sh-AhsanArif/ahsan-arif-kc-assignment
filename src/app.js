// Interface only. All calculation, validation and wording come from calc.js.
import {
  calculateEven, calculateItemized, parsePeopleCount, formatMoney, formatPercent,
  MESSAGES, LIMITS, TIP_PRESETS, DEFAULT_TIP_PERCENT,
} from './calc.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids);
  return n;
};

/* ---------- state ---------- */
const state = {
  tab: 'even',
  tax: '',
  tipChoice: String(DEFAULT_TIP_PERCENT), // '0' | '15' | '18' | '20' | 'custom'
  tipCustom: '',
  even: { subtotal: '', people: '', payer: null }, // payer: 0-based index or null
  item: { people: [], items: [], payerId: null },   // people {id,name}; items {id,name,price,sharedBy[]}
};
let seq = 0;
const newId = (p) => `${p}${++seq}`;
const personName = (i) => state.item.people[i].name.trim() || `Person ${i + 1}`;

/* ---------- error registry: one entry per field that can show an error ---------- */
const fields = new Map(); // `${scope}|${key}` -> { scope, key, control, err }
function register(scope, key, control, err, hint) {
  fields.set(`${scope}|${key}`, { scope, key, control, err, hint });
}
function unregister(scope, key) { fields.delete(`${scope}|${key}`); }
function makeErr(id) { return el('p', { class: 'error', id: `err-${id}`, hidden: true }); }
function setErr(f, msg) {
  if (msg) {
    f.err.textContent = msg;
    f.err.hidden = false;
    if (f.control) {
      f.control.setAttribute('aria-invalid', 'true');
      f.control.setAttribute('aria-describedby', [f.hint, f.err.id].filter(Boolean).join(' '));
    }
  } else {
    f.err.textContent = '';
    f.err.hidden = true;
    if (f.control) {
      f.control.removeAttribute('aria-invalid');
      if (f.hint) f.control.setAttribute('aria-describedby', f.hint);
      else f.control.removeAttribute('aria-describedby');
    }
  }
}
function applyErrors(errors) {
  for (const f of fields.values()) {
    const live = f.scope === 'shared' || f.scope === state.tab;
    setErr(f, live ? errors[f.key] : undefined);
  }
}

register('even', 'subtotal', $('even-subtotal'), $('err-even-subtotal'), 'hint-even-subtotal');
register('even', 'people', $('even-people'), $('err-even-people'), 'hint-even-people');
register('shared', 'tax', $('tax'), $('err-tax'), 'hint-tax');
register('shared', 'tipCustom', $('tip-custom'), $('err-tip-custom'));
register('item', 'people', null, $('err-item-people'));
register('item', 'items', null, $('err-item-items'));

/* ---------- tip radios ---------- */
for (const p of TIP_PRESETS.concat('custom')) {
  const value = String(p);
  const text = p === 0 ? 'No tip' : p === 'custom' ? 'Custom' : `${p}%`;
  $('tip-radios').append(el('label', { class: 'radio' },
    el('input', { type: 'radio', name: 'tip', value, 'data-role': 'tip', checked: value === state.tipChoice }),
    el('span', { text })));
}

/* ---------- item tab: people ---------- */
function addPerson() {
  const p = { id: newId('p'), name: '' };
  state.item.people.push(p);
  const input = el('input', { type: 'text', id: `name-${p.id}`, 'data-role': 'p-name', 'data-id': p.id, autocomplete: 'off' });
  const err = makeErr(`name-${p.id}`);
  const label = el('label', { for: input.id, 'data-label-for': p.id });
  const remove = el('button', { type: 'button', class: 'btn danger', 'data-role': 'p-remove', 'data-id': p.id, text: 'Remove' });
  const row = el('div', { class: 'field', 'data-person-row': p.id }, label, el('div', { class: 'inline' }, input, remove), err);
  $('people-list').append(row);
  register('item', `name:${p.id}`, input, err);
  return input;
}
function removePerson(id) {
  const { people, items } = state.item;
  if (people.length <= 1) return;
  const idx = people.findIndex((p) => p.id === id);
  if (idx < 0) return;
  people.splice(idx, 1);
  for (const it of items) it.sharedBy = it.sharedBy.filter((x) => x !== id);
  if (state.item.payerId === id) state.item.payerId = null;
  unregister('item', `name:${id}`);
  document.querySelector(`[data-person-row="${id}"]`).remove();
  rebuildChecks();
  const next = people[Math.min(idx, people.length - 1)];
  $(`name-${next.id}`).focus();
}

/* ---------- item tab: items ---------- */
function addItem() {
  const it = { id: newId('i'), name: '', price: '', sharedBy: [] };
  state.item.items.push(it);
  const nameIn = el('input', { type: 'text', id: `iname-${it.id}`, 'data-role': 'i-name', 'data-id': it.id, autocomplete: 'off' });
  const priceIn = el('input', { type: 'text', id: `iprice-${it.id}`, 'data-role': 'i-price', 'data-id': it.id, inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00' });
  const priceErr = makeErr(`iprice-${it.id}`);
  const sharedErr = makeErr(`ishared-${it.id}`);
  const checks = el('div', { class: 'checks', 'data-checks': it.id });
  const shared = el('fieldset', { class: 'field', 'data-shared': it.id },
    el('legend', { text: 'Shared by' }), checks, sharedErr);
  const legend = el('legend', { 'data-item-legend': it.id });
  const remove = el('button', { type: 'button', class: 'btn danger', 'data-role': 'i-remove', 'data-id': it.id, text: 'Remove item' });
  const row = el('fieldset', { class: 'mini', 'data-item-row': it.id }, legend,
    el('div', { class: 'item-fields' },
      el('div', { class: 'field' }, el('label', { for: nameIn.id, text: 'Name' }), nameIn),
      el('div', { class: 'field' }, el('label', { for: priceIn.id, text: 'Price' }),
        el('div', { class: 'input-wrap money' }, el('span', { class: 'adorn', 'aria-hidden': 'true', text: '$' }), priceIn), priceErr)),
    shared, remove);
  $('items-list').append(row);
  register('item', `price:${it.id}`, priceIn, priceErr);
  register('item', `sharedBy:${it.id}`, shared, sharedErr);
  buildChecks(it);
  return nameIn;
}
function removeItem(id) {
  const idx = state.item.items.findIndex((i) => i.id === id);
  if (idx < 0) return;
  state.item.items.splice(idx, 1);
  unregister('item', `price:${id}`);
  unregister('item', `sharedBy:${id}`);
  document.querySelector(`[data-item-row="${id}"]`).remove();
  $('add-item').focus();
}
function buildChecks(it) {
  const box = document.querySelector(`[data-checks="${it.id}"]`);
  box.replaceChildren(...state.item.people.map((p, i) => el('label', { class: 'check' },
    el('input', { type: 'checkbox', 'data-role': 'i-share', 'data-item': it.id, 'data-person': p.id, checked: it.sharedBy.includes(p.id) }),
    el('span', { 'data-person-label': p.id, text: personName(i) }))));
}
function rebuildChecks() { state.item.items.forEach(buildChecks); }

/* ---------- in-place label/option/limit sync (never rebuilds text inputs) ---------- */
function syncLabels() {
  const { people, items } = state.item;
  people.forEach((p, i) => {
    $(`name-${p.id}`).placeholder = `Person ${i + 1}`;
    document.querySelector(`[data-label-for="${p.id}"]`).textContent = `Person ${i + 1} name`;
    document.querySelectorAll(`[data-person-label="${p.id}"]`).forEach((s) => { s.textContent = personName(i); });
  });
  document.querySelectorAll('[data-role="p-remove"]').forEach((b) => { b.disabled = people.length <= 1; });
  items.forEach((it, i) => {
    $(`iname-${it.id}`).placeholder = `Item ${i + 1}`;
    document.querySelector(`[data-item-legend="${it.id}"]`).textContent = `Item ${i + 1}`;
  });
  const maxP = people.length >= LIMITS.ITEM_MAX_PEOPLE;
  $('add-person').disabled = maxP;
  $('people-max').hidden = !maxP;
  $('people-max').textContent = maxP ? MESSAGES.peopleMaxItem : '';
  const maxI = items.length >= LIMITS.MAX_ITEMS;
  $('add-item').disabled = maxI;
  $('items-max').hidden = !maxI;
  $('items-max').textContent = maxI ? MESSAGES.itemsMax : '';
}

function fillSelect(sel, entries, selected) { // entries: [value, text]
  const existing = [...sel.options].slice(1);
  const same = existing.length === entries.length && existing.every((o, i) => o.value === entries[i][0]);
  if (same) existing.forEach((o, i) => { if (o.textContent !== entries[i][1]) o.textContent = entries[i][1]; });
  else sel.replaceChildren(el('option', { value: '', text: 'Not chosen' }),
    ...entries.map(([v, t]) => el('option', { value: v, text: t })));
  sel.value = selected;
}
function effectiveEvenPayer() {
  const parsed = parsePeopleCount(state.even.people, LIMITS.EVEN_MAX_PEOPLE);
  return parsed.status === 'ok' && state.even.payer !== null && state.even.payer < parsed.value ? state.even.payer : null;
}
function syncPayers() {
  const parsed = parsePeopleCount(state.even.people, LIMITS.EVEN_MAX_PEOPLE);
  const valid = parsed.status === 'ok';
  const n = valid ? parsed.value : 0;
  // S-7.5/8/9: state.even.payer is the remembered choice, changed only by the user's select change; here we only decide what to show.
  const evenSel = $('even-payer');
  fillSelect(evenSel, Array.from({ length: n }, (_, i) => [String(i), `Person ${i + 1}`]),
    effectiveEvenPayer() !== null ? String(effectiveEvenPayer()) : '');
  evenSel.disabled = n === 0;

  const { people } = state.item;
  if (state.item.payerId && !people.some((p) => p.id === state.item.payerId)) state.item.payerId = null;
  fillSelect($('item-payer'), people.map((p, i) => [p.id, personName(i)]), state.item.payerId || '');
}

/* ---------- results ---------- */
const okBox = el('div');
const whoBox = el('div', { class: 'who' });
const summaryEl = el('p', { class: 'summary', id: 'summary' });
const copyStatus = el('span', { class: 'copy-status', 'aria-live': 'polite' });
const copyBtn = el('button', { type: 'button', class: 'btn', 'data-role': 'copy', text: 'Copy summary' });
whoBox.append(el('h3', { class: 'sub-h', id: 'who-h', text: 'Who owes what' }), summaryEl,
  el('div', { class: 'copy-row' }, copyBtn, copyStatus));
const tableWrap = el('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Shares per person' });
let copyTimer = null;
let lastSummary = null;

const num = (text, label, cls = 'minor') => el('td', { text, 'data-label': label, class: cls });
function renderOk(result) {
  const b = result.bill;
  const bill = el('dl', { class: 'bill' });
  const line = (k, v, cls) => bill.append(el('dt', { text: k, class: cls }), el('dd', { text: v, class: cls }));
  line('Subtotal', formatMoney(b.subtotalCents));
  line('Tax', formatMoney(b.taxCents));
  line(`Tip (${formatPercent(b.tipBp)})`, formatMoney(b.tipCents));
  line('Bill total', formatMoney(b.totalCents), 'total');

  const itemized = state.tab === 'item';
  const cols = itemized ? ['Person', 'Items', 'Tax', 'Tip', 'Total'] : ['Person', 'Owes'];
  const thead = el('thead', {}, el('tr', {}, ...cols.map((c) => el('th', { scope: 'col', text: c }))));
  const tbody = el('tbody');
  for (const s of result.shares) {
    const who = el('th', { scope: 'row', text: s.name });
    if (s.isPayer) who.append(' ', el('span', { class: 'badge', text: 'Paid the bill' }));
    tbody.append(el('tr', {}, who, ...(itemized
      ? [num(formatMoney(s.itemsCents), 'Items'), num(formatMoney(s.taxCents), 'Tax'), num(formatMoney(s.tipCents), 'Tip'),
        num(formatMoney(s.totalCents), 'Total', 'col-total')]
      : [num(formatMoney(s.totalCents), 'Owes', 'col-total')])));
  }
  const table = el('table', itemized ? { class: 'stackable' } : {}, thead, tbody);
  const sum = (f) => result.shares.reduce((a, s) => a + s[f], 0);
  if (itemized) {
    table.append(el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', text: 'Total' }),
      num(formatMoney(sum('itemsCents')), 'Items'), num(formatMoney(sum('taxCents')), 'Tax'),
      num(formatMoney(sum('tipCents')), 'Tip'), num(formatMoney(sum('totalCents')), 'Total', 'col-total'))));
  }
  tableWrap.replaceChildren(table);
  okBox.replaceChildren(bill, tableWrap,
    el('p', { class: 'sum-line', text: `Shares add up to the bill total: ${formatMoney(sum('totalCents'))}` }));

  if (result.summary !== lastSummary) { copyStatus.textContent = ''; clearTimeout(copyTimer); }
  lastSummary = result.summary;
  summaryEl.textContent = result.summary;
}
function renderResults(result) {
  const results = $('results');
  const hint = $('hint');
  if (result.status === 'ok') {
    hint.hidden = true;
    hint.textContent = '';
    renderOk(result);
    if (okBox.parentNode !== results) results.append(okBox, whoBox);
  } else {
    hint.hidden = false;
    hint.textContent = result.hint || '';
    okBox.remove();
    whoBox.remove(); // the "Who owes what" section only exists for a valid result (S-6.7)
    lastSummary = null;
    copyStatus.textContent = '';
    clearTimeout(copyTimer);
  }
}

async function copySummary() {
  clearTimeout(copyTimer);
  try {
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('unavailable');
    await navigator.clipboard.writeText(lastSummary);
    copyStatus.textContent = 'Copied to clipboard';
    copyTimer = setTimeout(() => { copyStatus.textContent = ''; }, 3000);
  } catch {
    copyStatus.textContent = "Couldn't copy automatically. Select the text above and copy it.";
  }
}

/* ---------- main update ---------- */
function compute() {
  const tip = { choice: state.tipChoice === 'custom' ? 'custom' : Number(state.tipChoice), customText: state.tipCustom };
  if (state.tab === 'even') {
    return calculateEven({
      subtotalText: state.even.subtotal, taxText: state.tax, tip,
      peopleText: state.even.people,
      payerIndex: effectiveEvenPayer(),
    });
  }
  return calculateItemized({
    taxText: state.tax, tip,
    people: state.item.people.map(({ id, name }) => ({ id, name })),
    items: state.item.items.map((i) => ({ id: i.id, name: i.name, priceText: i.price, sharedBy: [...i.sharedBy] })),
    payerId: state.item.payerId,
  });
}
const INTERNAL_ERROR_MESSAGE = (MESSAGES && MESSAGES.internalError)
  || 'Something went wrong working out this split. Your entries are kept. Try changing a value.';

// R-8: hint-only results area; clears any half-built content first.
function renderFailure() {
  try { applyErrors({}); } catch (e) { console.error(e); }
  const sub = $('items-subtotal');
  sub.hidden = true;
  sub.textContent = '';
  renderResults({ status: 'error', hint: INTERNAL_ERROR_MESSAGE, errors: {}, bill: null, shares: null, summary: null });
}
function update() {
  try {
    syncLabels();
    syncPayers();
    $('custom-tip-wrap').hidden = state.tipChoice !== 'custom';
    const result = compute();
    applyErrors(result.errors || {});
    const sub = $('items-subtotal');
    const showSub = state.tab === 'item' && result.bill;
    sub.hidden = !showSub;
    sub.textContent = showSub ? `Items subtotal: ${formatMoney(result.bill.subtotalCents)}` : '';
    renderResults(result);
  } catch (err) {
    console.error(err);
    try { renderFailure(); } catch (err2) { console.error(err2); }
  }
}

/* ---------- events ---------- */
function readInto(t) {
  const role = t.dataset.role;
  const byId = (list) => list.find((x) => x.id === t.dataset.id);
  switch (role) {
    case 'even-subtotal': state.even.subtotal = t.value; break;
    case 'even-people': state.even.people = t.value; break;
    case 'even-payer': state.even.payer = t.value === '' ? null : Number(t.value); break;
    case 'tax': state.tax = t.value; break;
    case 'tip': if (t.checked) state.tipChoice = t.value; break;
    case 'tip-custom': state.tipCustom = t.value; break;
    case 'p-name': byId(state.item.people).name = t.value; break;
    case 'item-payer': state.item.payerId = t.value || null; break;
    case 'i-name': byId(state.item.items).name = t.value; break;
    case 'i-price': byId(state.item.items).price = t.value; break;
    case 'i-share': {
      const it = state.item.items.find((x) => x.id === t.dataset.item);
      const pid = t.dataset.person;
      it.sharedBy = it.sharedBy.filter((x) => x !== pid);
      if (t.checked) it.sharedBy.push(pid);
      break;
    }
    default: return false;
  }
  return true;
}
function onEdit(e) {
  if (e.target.dataset && e.target.dataset.role && readInto(e.target)) update();
}
document.addEventListener('input', onEdit);
document.addEventListener('change', onEdit);

document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-role]');
  if (!b || b.disabled) return;
  switch (b.dataset.role) {
    case 'add-person':
      if (state.item.people.length < LIMITS.ITEM_MAX_PEOPLE) { const i = addPerson(); rebuildChecks(); update(); i.focus(); }
      break;
    case 'p-remove': removePerson(b.dataset.id); update(); break;
    case 'add-item':
      if (state.item.items.length < LIMITS.MAX_ITEMS) { const i = addItem(); update(); i.focus(); }
      break;
    case 'i-remove': removeItem(b.dataset.id); update(); break;
    case 'copy': copySummary(); break;
  }
});

/* ---------- tabs ---------- */
const tabs = [$('tab-even'), $('tab-item')];
function selectTab(name, focus) {
  state.tab = name;
  tabs.forEach((t) => {
    const on = t.id === `tab-${name}`;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
    if (on && focus) t.focus();
  });
  update();
}
tabs.forEach((t) => t.addEventListener('click', () => selectTab(t.id.slice(4), false)));
$('tab-even').parentElement.addEventListener('keydown', (e) => {
  const i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  let n;
  if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') n = (i + tabs.length - 1) % tabs.length;
  else if (e.key === 'Home') n = 0;
  else if (e.key === 'End') n = tabs.length - 1;
  else return;
  e.preventDefault();
  selectTab(tabs[n].id.slice(4), true);
});

/* ---------- start ---------- */
addPerson();
addPerson();
rebuildChecks();
update();
