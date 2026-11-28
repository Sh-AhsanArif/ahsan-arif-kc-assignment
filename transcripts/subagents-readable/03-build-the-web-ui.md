# Subagent 03: Build the web UI

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 19:54 UTC

You are building the user interface of a bill-splitter web app (take-home assignment). Project root: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment

READ FIRST, fully:
- docs/app-roles.md, docs/user-stories.md (acceptance criteria — source of truth), docs/calc-interface.md (the API you call).
- server.js (serves ./src at http://localhost:3000 via `npm start`).

Another agent is writing src/calc.js in parallel. Code strictly against the contract in docs/calc-interface.md; do not modify src/calc.js (you may read it if it already exists). Do NOT touch test/, docs/, server.js or package.json. Do NOT run git.

YOUR TASK: create src/index.html, src/styles.css, src/app.js (app.js is an ES module: `import { ... } from './calc.js'`). Zero dependencies, no external fonts/CDNs/network requests at all — it must work fully offline. Must work in current Chrome, Edge, Firefox and Safari.

ALL calculation, validation, messages and summary text come from calc.js (calculateEven / calculateItemized / formatMoney / formatPercent / MESSAGES / LIMITS / TIP_PRESETS / DEFAULT_TIP_PERCENT). app.js must not re-implement any money math or validation; it only gathers raw input text into the contract's input shape, calls the calc function for the active tab, and renders the returned object. The only arithmetic allowed in app.js is summing the shares for the totals row and the "Shares add up to the bill total" line (both purely from returned share values).

Layout and behaviour:
1. Header: app name "Bill Splitter" and the line "Work out who owes what after a group meal."
2. Tabs (R-7): "Split evenly" (selected on load) and "Split by item". Proper ARIA tabs: role=tablist/tab/tabpanel, aria-selected, aria-controls, roving tabindex, Left/Right/Home/End keys. Switching tabs only hides/shows panels — never reset any state. Results always reflect the active tab.
3. "Split evenly" panel: "Subtotal (before tax)" money field; "Number of people" field; "Who paid?" <select> with "Not chosen" + "Person 1".."Person N" where N = current valid people count (if the count isn't valid, only "Not chosen", and the select is disabled). If the people count changes so the selected payer no longer exists, reset to "Not chosen" (S-7.5).
4. "Split by item" panel: starts with 2 people (blank names, placeholders "Person 1", "Person 2") and no items.
   - People list: name input (placeholder "Person N" by position) + "Remove" button (disabled when only 1 person). "Add person" button; when there are LIMITS.ITEM_MAX_PEOPLE people it is disabled and MESSAGES.peopleMaxItem is shown next to it.
   - Items list: each item has Name (placeholder "Item N"), Price (money field), a "Shared by" group of checkboxes (one per person, labelled with the person's display name — trimmed name or "Person N"), and "Remove item". "Add item" button; at LIMITS.MAX_ITEMS items it is disabled and MESSAGES.itemsMax is shown. New items start with nobody checked and an empty price.
   - Removing a person also removes their id from every item's sharedBy, and re-labels later people's placeholders/positions. Renaming a person immediately updates the checkbox labels and the "Who paid?" option text, keeping the selection (S-7.6). Removing the selected payer resets "Who paid?" to "Not chosen".
   - "Who paid?" <select>: "Not chosen" + each person's display name, value = person id.
   - When all prices are valid, show "Items subtotal: $X" using bill.subtotalCents from the result.
5. Shared "Tax and tip" section (below the tab panels, visibly marked "Applies to both tabs"): "Tax" money field (empty = $0.00); "Tip" radio group: "No tip", "15%", "18%", "20%", "Custom" — 18% (DEFAULT_TIP_PERCENT) checked on load; when Custom is chosen, a "Custom tip (%)" text field appears (hidden otherwise).
6. Results section (aria-live="polite"):
   - status 'incomplete' or 'invalid': show only result.hint as a paragraph. No numbers, no table, no summary.
   - status 'ok': bill lines — Subtotal, Tax, Tip (formatPercent) and Bill total. Then a table: even tab columns Person | Owes; item tab columns Person | Items | Tax | Tip | Total plus a totals row (sum of each column). The payer's row shows a small "Paid the bill" badge. Then a line "Shares add up to the bill total: $X" (X = sum of share totals, formatted).
   - Then a section with heading "Who owes what": the summary text (white-space: pre-line, selectable) followed by a "Copy summary" button and a status message area (aria-live). On click: navigator.clipboard.writeText(summary); on success show "Copied to clipboard" (clear after ~3 s); on failure or when navigator.clipboard is unavailable show exactly "Couldn't copy automatically. Select the text above and copy it." and leave the text visible. The whole "Who owes what" section is not rendered unless status is 'ok' (S-6.7).
7. Errors: map result.errors by field key (subtotal, tax, tipCustom, people, items, name:<id>, price:<id>, sharedBy:<id>) to the right field. Each field has its own error element right below it, the input gets aria-invalid="true" and aria-describedby pointing to the error, and a visible invalid style. When the error goes away, clear all of that. The `people` key on the item tab and `items` key show near the people list / items list respectively.
8. Live recalculation (R-5): recompute and re-render results on every `input` and `change` event. CRITICAL: never rebuild an input element that the user is typing in — focus and caret must be preserved while typing. Build person/item rows only on structural changes (add/remove); on other events update labels, options, error messages and the results area in place.
9. Inputs: use type="text" with inputmode="decimal" for money and tip, inputmode="numeric" for people count, autocomplete="off". Do not use type="number" (browsers differ in how they report invalid text; calc.js owns validation). Every input has a visible <label>.
10. No localStorage/sessionStorage (story S-8 is deliberately not implemented).
11. Design: clean, calm, mobile-first. Must work at 360px width with 16px side gutters and no horizontal page scroll (the item-tab results table may scroll horizontally inside its own container, or reflow — your choice). Max content width ~720px centered on desktop. System font stack, comfortable spacing, tap targets ≥ 44px, visible focus rings, sufficient colour contrast, light and dark themes via prefers-color-scheme using CSS custom properties. Money in results right-aligned with tabular-nums.

Verification you must do: `node --check src/app.js`; then start the server in the background on another port (`PORT=3100 node server.js &`), curl / , /styles.css, /app.js and /calc.js (if present) to confirm 200s, then kill the server. You cannot view the page — so carefully desk-check app.js against each acceptance criterion in S-1 to S-7 that involves the UI (tabs, state kept per tab, payer select behaviour, add/remove limits, errors next to fields, summary/copy behaviour, focus preserved while typing).

Final report (concise): files created, a short description of structure (state model, render functions), the desk-check against each UI-relevant criterion, and any ambiguity in the docs plus the decision you made.

*2026-11-27 19:54 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; ls src docs; cat docs/app-roles.md docs/user-stories.md docs/calc-interface.md server.js
```

<details><summary>Result: Bash</summary>

```
<persisted-output>
Output too large (32KB). Full output saved to: /Users/ahsanarif/.claude/projects/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/tool-results/bu0vqziqy.txt

Preview (first 2KB):
docs:
app-roles.md
calc-interface.md
jobs-to-be-done.md
user-stories.md

src:
# App Roles

The app is a bill splitter for one situation: **a group has eaten out together, one person
paid the whole bill, and everyone else now has to pay that person back.**

Two kinds of people care about the result, and they want different things from the same
numbers. The Payer wants to recover the full bill. A Diner wants to pay only their fair share.
When people ordered different amounts, these goals pull against each other, and the app has
to satisfy both at once.

The app has no accounts or sign-in. Roles are not enforced by a login. In practice the Payer
usually types the bill into their own phone, and Diners either look at the screen or receive
the summary the Payer sends. The "must never" rules below are therefore enforced by how the
app calculates and validates, not by permissions.

---

## Payer

A **Payer** is the person who put the whole restaurant bill on their own card and now ha
… [shortened here: 1,032 more characters in the raw export]
```

</details>

> **Tool call: Read**

```json
{
  "file_path": "/Users/ahsanarif/.claude/projects/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/tool-results/bu0vqziqy.txt",
  "limit": 700
}
```

<details><summary>Result: Read</summary>

```
1	docs:
2	app-roles.md
3	calc-interface.md
4	jobs-to-be-done.md
5	user-stories.md
6	
7	src:
8	# App Roles
9	
10	The app is a bill splitter for one situation: **a group has eaten out together, one person
11	paid the whole bill, and everyone else now has to pay that person back.**
12	
13	Two kinds of people care about the result, and they want different things from the same
14	numbers. The Payer wants to recover the full bill. A Diner wants to pay only their fair share.
15	When people ordered different amounts, these goals pull against each other, and the app has
16	to satisfy both at once.
17	
18	The app has no accounts or sign-in. Roles are not enforced by a login. In practice the Payer
19	usually types the bill into their own phone, and Diners either look at the screen or receive
20	the summary the Payer sends. The "must never" rules below are therefore enforced by how the
21	app calculates and validates, not by permissions.
22	
23	---
24	
25	## Payer
26	
27	A **Payer** is the person who put the whole restaurant bill on their own card and now has to
28	collect the money back from everyone else at the table. They have the receipt in front of
29	them, they are often in a hurry (at t
… [shortened here: 34,004 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
mkdir -p /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && cat > index.html <<'EOF'
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>Bill Splitter</title>
  <link rel="stylesheet" href="styles.css">
  <script type="module" src="app.js"></script>
</head>
<body>
  <main class="page">
    <header class="app-header">
      <h1>Bill Splitter</h1>
      <p class="lead">Work out who owes what after a group meal.</p>
    </header>

    <div class="tabs" role="tablist" aria-label="Split method">
      <button type="button" role="tab" id="tab-even" class="tab" aria-selected="true" aria-controls="panel-even" tabindex="0">Split evenly</button>
      <button type="button" role="tab" id="tab-item" class="tab" aria-selected="false" aria-controls="panel-item" tabindex="-1">Split by item</button>
    </div>

    <section role="tabpanel" id="panel-even" class="card panel" aria-labelledby="tab-even">
      <div class="field">
        <label for="even-subtotal">Subtotal (before tax)</label>
        <input type="text" id="even-subtotal" data-role="even-subtotal" inputmode="decimal" autocomplete="off">
        <p class="error" id="err-even-subtotal" hidden></p>
      </div>
      <div class="field">
        <label for="even-people">Number of people</label>
        <input type="text" id="eve
… [shortened here: 9,278 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
(Bash completed with no output)
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && cat > app.js <<'EOF'
// Interface only. All calculation, validation and wording come from calc.js.
import {
  calculateEven, calculateItemized, formatMoney, formatPercent,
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
function register(scope, key, control, err) {
  fields.set(`${scope}|${key}`, { scope, key, control, err });
}
function unregister(
… [shortened here: 15,201 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
app.js
calc.js
index.html
styles.css
app.js
calc.js
index.html
styles.css
```

</details>

> **Tool call: Bash**

```bash
python3 - <<'EOF'
p='src/app.js'
s=open(p).read()
s=s.replace("    results.append(okBox, whoBox);","    if (okBox.parentNode !== results) results.append(okBox, whoBox);")
open(p,'w').write(s)
EOF
node --check src/app.js && grep -n "^export" src/calc.js | head -20
(PORT=3100 node server.js >/dev/null 2>&1 & echo $! > /tmp/srv.pid); sleep 1
for f in / /styles.css /app.js /calc.js; do curl -s -o /dev/null -w "$f %{http_code}\n" localhost:3100$f; done
kill $(cat /tmp/srv.pid)
```

<details><summary>Result: Bash</summary>

```
5:export const LIMITS = {
13:export const TIP_PRESETS = [0, 15, 18, 20];
14:export const DEFAULT_TIP_PERCENT = 18;
16:export const MESSAGES = {
48:export function parseMoney(text) {
66:export function parseTipPercent(text) {
80:export function parsePeopleCount(text, max) {
94:export function tipCents(subtotalCents, tipBp) {
98:export function distribute(amountCents, weights) {
121:export function formatMoney(cents) {
127:export function formatPercent(bp) {
182:export function calculateEven(input) {
241:export function calculateItemized(input) {
/ 200
/styles.css 200
/app.js 200
/calc.js 200
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "I created the three UI files in `/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/`: `index.html`, `styles.css` and `app.js` (an ES module). `node --check app.js` passes, and a server on port 3100 returned 200 for `/`, `/styles.css`, `/app.js` and `/calc.js`; I then killed it. I never loaded the page in a browser, so none of the behaviour below has been run. It is desk-checked only.\n\n**Structure**\n- **State:** one `state` object. It holds the active tab, the shared tax text, the tip choice and custom text, the even-tab fields (subtotal, people, payer index), and the item-tab people, items and payer id. Raw input text goes to calc untouched. There is no storage and no network use.\n- **Events:** delegated `input` and `change` listeners on `document` read a changed control into `state` through `readInto()`, then call `update()`. Clicks are delegated the same way for add, remove and copy.\n- **`update()`:** it runs `syncLabels()` (placeholders, labels, checkbox text, disabled and limit states), `syncPayers()`, `compute()`, `applyErrors()` and `renderResults()` in that order.\n- **Error registry:** every field has its own error element. `applyErrors()` sets or clears the message, `aria-invalid` and `aria-describedby` for each, using calc's field keys scoped to the active tab (even, item or shared). The item-tab `people` and `items` errors show beside their lists and have no input to mark invalid.\n- **Results:** the container is static. `renderOk()` builds 
… [shortened here: 3,378 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

