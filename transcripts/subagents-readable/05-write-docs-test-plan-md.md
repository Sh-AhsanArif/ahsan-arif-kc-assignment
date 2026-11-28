# Subagent 05: Write docs/test-plan.md

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 20:01 UTC

Write a manual test plan for a bill-splitter web app. Project root: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment

Read first: docs/user-stories.md (acceptance criteria — the source of truth), docs/app-roles.md, docs/calc-interface.md (exact messages and summary formats). You may read src/index.html to use the real on-screen labels in steps, but do not edit anything in src/. Create exactly one file: docs/test-plan.md. Do NOT run git. Do NOT edit other files.

Structure of docs/test-plan.md:
1. Short header: purpose, how to start the app (`npm start`, open http://localhost:3000, Node 20+), a "Run record" block with blank fields (Date, Tester, Browser + version, OS, Viewport), and a legend: Pass / Fail / Not run. State that any mismatch with Expected counts as Fail, and that results are recorded in the Actual and Pass/Fail columns.
2. One section per story S-1 … S-7, one table per section with columns exactly:
   | ID | Input / steps | Expected result | Actual | Pass/Fail |
   - One row per acceptance criterion, ID = story.criterion (e.g. S-1.2, S-4.15). EVERY criterion in S-1 to S-7 must appear — no merging, no skipping. Criteria with several sub-cases (e.g. S-1.9, S-2.8, S-3.1, S-3.4, S-3.5, S-4.11) may be split into lettered rows (S-2.8a, S-2.8b, …) so each row has one input and one expected result.
   - Input/steps: concrete values exactly as typed, which tab, which tip option, and starting state (say "fresh page load" where it matters). Expected: exact amounts as formatted on screen ($1,234.56) and exact message strings / exact summary text (use <br> for line breaks inside table cells, or put multi-line summaries in a fenced block under the table referenced by the row).
   - Actual and Pass/Fail cells left BLANK.
3. Section "Edge cases not covered by the acceptance criteria" using the same table format, with exactly these IDs and cases (expected results derived from the docs' rules — work the arithmetic out carefully and show it briefly in Expected):
   - E-1 Subtotal of only spaces "   " (Split evenly, people 2) → treated as empty: hint "Enter the subtotal and number of people to see each share.", no error.
   - E-2 Subtotal "007.50", people 1, No tip → $7.50.
   - E-3a Subtotal "$" → "Enter an amount like 42.50."; E-3b subtotal "." → same message.
   - E-4 Subtotal "5." , people 1, No tip → $5.00.
   - E-5 Custom tip "18%" with subtotal 50.00 → tip $9.00, shown as (18%).
   - E-6 People "04" → treated as 4 people.
   - E-7 Tax "5.00" with subtotal empty, people 2 → hint "Enter the subtotal and number of people to see each share.", no tax error.
   - E-8 Subtotal "abc" with people empty → subtotal error shown and results say "Fix the highlighted fields to see the split." (errors beat the empty hint).
   - E-9 Subtotal "abc" and people "0" at once → both messages shown, each under its own field.
   - E-10 Split by item, both names left blank, one item 10.00 shared by both → no duplicate-name error; rows "Person 1" $5.00 and "Person 2" $5.00.
   - E-11 Split by item, first person named "Person 2", second left blank → second person shows "Each person needs a different name."
   - E-12 Split by item, 100 items × 10000.00 assigned to one person → accepted, items subtotal $1,000,000.00; changing one to 10000.01 → "Items add up to more than $1,000,000.00."
   - E-13 Split by item, 20 people, one item 0.01 shared by all → first person $0.01, all others $0.00, shares add up to $0.01.
   - E-14 Half-up vs banker's rounding: subtotal 0.30, Custom tip 15 → tip $0.05 (exact $0.045 rounds half-up to $0.05, not $0.04).
   - E-15 Item price ".99" for one person, No tip, no tax → $0.99.
   - E-16 Split evenly, Who paid? = Person 2, then people changed to "x" → no summary shown, Who paid? disabled.
   - E-17 Split by item (S-4.4 data: Ali, Sara, Omar; Pizza 20.00 shared by Ali and Sara; tax 2.00; 18%), Who paid? = Omar → summary: Omar paid the bill; Ali owes Omar $12.80 (…); Sara owes Omar $12.80 (…); "Omar gets back $25.60 in total."
   - E-18 Person name "<b>Ali</b>" → shown literally as the text <b>Ali</b> (not bold), in rows, checkbox labels, Who paid? and summary.
   - E-19 A 30-character name at phone width (375px) → wraps or fits; no horizontal page scroll; Total still visible.
   - E-20 Error only on the inactive tab: Split evenly has people "0"; switch to Split by item with a valid split → item tab results are shown normally.
   - E-21 Shared tax error affects both tabs: tax "abc" → both tabs show the tax error and "Fix the highlighted fields to see the split."
   - E-22 Reload the page after entering values → all inputs return to defaults (S-8 is deliberately Not implemented; this confirms the docs are honest).
   - E-23 Custom tip "0" → tip $0.00, no error.
4. Section "Non-functional checks" same table format:
   - NF-1 Phone width 375px: every screen and the item-tab results show all columns (Total visible) with no horizontal page scroll; tap targets ≥ 44px.
   - NF-2 Narrow 320px: no horizontal page scroll.
   - NF-3 Dark mode (prefers-color-scheme: dark): all text, inputs, errors, badges, focus rings readable; no white flashes/panels left light.
   - NF-4 Keyboard only (no mouse) — split into rows: NF-4a Tab order follows visual order; NF-4b Left/Right/Home/End switch tabs; NF-4c arrow keys move between tip radios; NF-4d Space toggles "Shared by" checkboxes; NF-4e Enter/Space activates Add person / Add item / Remove / Copy summary; NF-4f a visible focus ring on every focused control; NF-4g complete S-4.1 end-to-end with keyboard only.
   - NF-5 Errors are announced accessibly: invalid input has aria-invalid="true" and aria-describedby pointing to its message; results region is aria-live.
   - NF-6 Works offline / no network requests other than the page's own files (check DevTools network).
   - NF-7 Other browsers (Firefox, Safari, Edge) — same S-1.3, S-4.1 and S-6 checks.
5. A final "Summary" table with blank counts: Total rows, Pass, Fail, Not run.

Keep wording plain and precise. Report back: number of rows per section, and any acceptance criterion you found ambiguous to write as a test (quote it).

*2026-11-27 20:01 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

> **Tool call: Read**

```json
{
  "file_path": "/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/docs/user-stories.md"
}
```

<details><summary>Result: Read</summary>

```
1	# User Stories with Acceptance Criteria
2	
3	Every story names the job it serves ([jobs-to-be-done.md](jobs-to-be-done.md)), and every job
4	names its role ([app-roles.md](app-roles.md)).
5	
6	| Story | Role  | Serves | Summary | Status |
7	|-------|-------|--------|---------|--------|
8	| S-1 | Payer | J-2      | Split the bill evenly | _pending verification_ |
9	| S-2 | Payer | J-1      | Add a tip on the pre-tax subtotal | _pending verification_ |
10	| S-3 | Payer | J-1      | Clear messages for invalid amounts | _pending verification_ |
11	| S-4 | Diner | J-4      | Split by item, including shared items | _pending verification_ |
12	| S-5 | Diner | J-5      | See how each share was worked out | _pending verification_ |
13	| S-6 | Payer | J-3      | "Who owes what" summary, ready to copy and send | _pending verification_ |
14	| S-7 | Payer | J-1, J-3 | Say who paid, so the summary reads "owes Ali" | _pending verification_ |
15	| S-8 | Payer | J-1      | Keep my entries if the page reloads | Not implemented |
16	| S-9 | Diner | J-5      | See which items make up my share | Not implemented |
17	| S-10 | Payer | J-2     | Fill in items from a photo of the receipt | Not implemente
… [shortened here: 17,636 more characters in the raw export]
```

</details>

> **Tool call: Read**

```json
{
  "file_path": "/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/docs/app-roles.md"
}
```

<details><summary>Result: Read</summary>

```
1	# App Roles
2	
3	The app is a bill splitter for one situation: **a group has eaten out together, one person
4	paid the whole bill, and everyone else now has to pay that person back.**
5	
6	Two kinds of people care about the result, and they want different things from the same
7	numbers. The Payer wants to recover the full bill. A Diner wants to pay only their fair share.
8	When people ordered different amounts, these goals pull against each other, and the app has
9	to satisfy both at once.
10	
11	The app has no accounts or sign-in. Roles are not enforced by a login. In practice the Payer
12	usually types the bill into their own phone, and Diners either look at the screen or receive
13	the summary the Payer sends. The "must never" rules below are therefore enforced by how the
14	app calculates and validates, not by permissions.
15	
16	---
17	
18	## Payer
19	
20	A **Payer** is the person who put the whole restaurant bill on their own card and now has to
21	collect the money back from everyone else at the table. They have the receipt in front of
22	them, they are often in a hurry (at the table or on the way home), and they will be out of
23	pocket for any amount they forget to ask f
… [shortened here: 1,612 more characters in the raw export]
```

</details>

> **Tool call: Read**

```json
{
  "file_path": "/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/docs/calc-interface.md"
}
```

<details><summary>Result: Read</summary>

````
1	# Calculation module interface (engineering contract)
2	
3	This is the contract between `src/calc.js` (the calculation logic, with no DOM), `src/app.js`
4	(the interface) and `test/calc.test.js` (the tests). The behaviour it describes comes from
5	[user-stories.md](user-stories.md), and the story IDs below point back to it. If this file and
6	the user stories disagree, **the user stories win**.
7	
8	## General
9	
10	- **Plain ES modules, no dependencies.** `src/calc.js` must run unchanged in the browser
11	  (`<script type="module">`) and in Node 20+ (`import … from '../src/calc.js'`).
12	- **Whole cents only.** All money is held as integer cents (`Number`, safe because of the
13	  $1,000,000.00 limit). Never parse money with `parseFloat` or `Number(text)`, and never
14	  multiply decimals. Parse strings with a regex into dollars and cents. Any proportional
15	  split uses `BigInt` exact arithmetic (see `distribute`).
16	- **Tip percentages** are held as integer **basis points** (hundredths of a percent).
17	  `18` → `1800`, `17.5` → `1750`, `17.55` → `1755`.
18	- **Pure functions only**, with no globals and no I/O.
19	
20	## Exported constants
21	
22	```js
23	export const LIMITS
… [shortened here: 10,250 more characters in the raw export]
````

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && ls && grep -nE "<label|<button|<legend|<h[1-3]|role=|placeholder|aria-label|<option|>[A-Za-z][^<]{2,}<" index.html | head -120
```

<details><summary>Result: Bash</summary>

```
app.js
calc.js
index.html
styles.css
7:  <title>Bill Splitter</title>
14:      <h1>Bill Splitter</h1>
15:      <p class="lead">Work out who owes what after a group meal.</p>
18:    <div class="tabs" role="tablist" aria-label="Split method">
19:      <button type="button" role="tab" id="tab-even" class="tab" aria-selected="true" aria-controls="panel-even" tabindex="0">Split evenly</button>
20:      <button type="button" role="tab" id="tab-item" class="tab" aria-selected="false" aria-controls="panel-item" tabindex="-1">Split by item</button>
23:    <section role="tabpanel" id="panel-even" class="card panel" aria-labelledby="tab-even">
25:        <label for="even-subtotal">Subtotal (before tax)</label>
26:        <input type="text" id="even-subtotal" data-role="even-subtotal" inputmode="decimal" autocomplete="off">
30:        <label for="even-people">Number of people</label>
31:        <input type="text" id="even-people" data-role="even-people" inputmode="numeric" autocomplete="off">
35:        <label for="even-payer">Who paid?</label>
36:        <select id="even-payer" data-role="even-payer"><option value="">Not chosen</option></select>
40:    <section role="tabpanel" id="panel-item"
… [shortened here: 1,170 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && grep -nE "textContent|placeholder|aria-label|'Remove|Remove|Name|Price|Shared by|Paid the bill|Totals|Total" app.js | head -60
```

<details><summary>Result: Bash</summary>

```
12:    if (k === 'class') n.className = v;
13:    else if (k === 'text') n.textContent = v;
31:const personName = (i) => state.item.people[i].name.trim() || `Person ${i + 1}`;
42:    f.err.textContent = msg;
49:    f.err.textContent = '';
87:  const remove = el('button', { type: 'button', class: 'btn danger', 'data-role': 'p-remove', 'data-id': p.id, text: 'Remove' });
118:    el('legend', { text: 'Shared by' }), checks, sharedErr);
120:  const remove = el('button', { type: 'button', class: 'btn danger', 'data-role': 'i-remove', 'data-id': it.id, text: 'Remove item' });
123:      el('div', { class: 'field' }, el('label', { for: nameIn.id, text: 'Name' }), nameIn),
124:      el('div', { class: 'field' }, el('label', { for: priceIn.id, text: 'Price' }), priceIn, priceErr)),
145:    el('span', { 'data-person-label': p.id, text: personName(i) }))));
153:    $(`name-${p.id}`).placeholder = `Person ${i + 1}`;
154:    document.querySelector(`[data-label-for="${p.id}"]`).textContent = `Person ${i + 1} name`;
155:    document.querySelectorAll(`[data-person-label="${p.id}"]`).forEach((s) => { s.textContent = personName(i); });
159:    $(`iname-${it.id}`).placeholder = `Item ${i + 1}`;
160:  
… [shortened here: 1,625 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && sed -n 60,135p app.js; sed -n 270,330p app.js; sed -n 72,84p index.html
```

<details><summary>Result: Bash</summary>

```
    setErr(f, live ? errors[f.key] : undefined);
  }
}

register('even', 'subtotal', $('even-subtotal'), $('err-even-subtotal'));
register('even', 'people', $('even-people'), $('err-even-people'));
register('shared', 'tax', $('tax'), $('err-tax'));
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
  co
… [shortened here: 5,457 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && sed -n 196,262p app.js; sed -n 84,110p index.html; grep -n "disabled" app.js
```

<details><summary>Result: Bash</summary>

```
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
  const cols = itemized 
… [shortened here: 2,563 more characters in the raw export]
```

</details>

> **Tool call: Write**

`/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/docs/test-plan.md`

```
# Manual Test Plan: Bill Splitter

**Purpose.** Verify by hand that the app meets every acceptance criterion in
[user-stories.md](user-stories.md) (the source of truth), plus extra edge cases and
non-functional checks. Exact messages and summary formats come from
[calc-interface.md](calc-interface.md). Roles are described in [app-roles.md](app-roles.md).

**How to start the app.** Requires Node 20+. In the project root run `npm start`, then open
http://localhost:3000.

## Run record

| Field | Value |
|-------|-------|
| Date | |
| Tester | |
| Browser + version | |
| OS | |
| Viewport | |

**Legend.** `Pass` = Actual matches Expected exactly. `Fail` = anything differs. `Not run` = not
tried in this run. Any mismatch with Expected counts as Fail, including a different message
wording, a different amount, or a missing or extra line. Record results in the **Actual** and
**Pass/Fail** columns.

## Conventions used in the steps

- **Fresh page load** means reload the page so every field is at its default. Nothing is saved
  between reloads. Defaults: tab "Split evenly", tip **18%**, all text fields empty.
- Labels on screen: tabs "Split evenly" and "Split by item"; fields "Subtotal (before tax)",
  "Number of people", "Who paid?", "Tax", "Custom tip (%)"; tip options "No tip", "15%", "18%",
  "20%", "Custom". On "Split by item": "Add person", "Remove", "Add item", "Remove item", and per
  item "Name", "Price" and "Shared by" (one checkbox per person). Results show "Subtotal", "Ta
… [shortened here: 28,280 more characters in the raw export]
```

<details><summary>Result: Write</summary>

```
File created successfully at: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/docs/test-plan.md (file state is current in your context — no need to Read it back)
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/docs && for p in S-1 S-2 S-3 S-4 S-5 S-6 S-7 E- NF-; do echo "$p $(grep -c "^| $p" test-plan.md)"; done
```

<details><summary>Result: Bash</summary>

```
S-1 16
S-2 16
S-3 34
S-4 21
S-5 6
S-6 12
S-7 10
E- 24
NF- 13
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "I wrote the test plan to `/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/docs/test-plan.md`. I touched nothing else and did not run git. I read `src/index.html` and `src/app.js` for the real on-screen labels.\n\n**Rows per section** (counted with grep, excluding the Summary table):\n\n| Section | Rows |\n|---|---|\n| S-1 | 15 |\n| S-2 | 15 |\n| S-3 | 33 |\n| S-4 | 20 |\n| S-5 | 5 |\n| S-6 | 11 |\n| S-7 | 9 |\n| Edge cases (E-1 to E-23, with E-3a and E-3b) | 24 |\n| Non-functional (NF-1 to NF-7, with NF-4a to NF-4g) | 13 |\n| Total | 145 |\n\nEvery criterion in S-1 to S-7 has at least one row. The Summary table is included with blank counts.\n\n**Extras you didn't ask for:**\n- S-3.1 to S-3.5 also have rows for the Tax field and an item Price, since the story says the rules apply to every money field.\n- S-2.2b and S-7.0 are additions. S-7.0 covers the \"Who paid? / Not chosen\" preamble, which isn't a numbered criterion.\n- The multi-line summaries sit in fenced blocks under their tables, and E-17's arithmetic is shown under the edge-case table.\n\n**Criteria that were ambiguous or awkward to write as a test:**\n- **S-6.6** \"Given the browser blocks clipboard access…\" doesn't say how to block it. I wrote it as setting the site's Clipboard permission to Block in browser settings and reloading. That may behave differently per browser.\n- **S-7 preamble** The \"Who paid? choices\" rule is a preamble, not a numbered criterion, so I added S-7.0 for it.\n- **S-3
… [shortened here: 1,200 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

