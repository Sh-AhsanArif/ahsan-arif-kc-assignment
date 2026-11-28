# Subagent 16: App shows error, never crashes

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 20:53 UTC

Small robustness change in /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/app.js (edit ONLY this file; no git). Read docs/user-stories.md rule R-8 and criterion S-3.14, and docs/calc-interface.md "Never throw (R-8)".

Requirement (R-8 / S-3.14): if the calculation ever fails, the app must show the message "Something went wrong working out this split. Your entries are kept. Try changing a value." in the results area instead of crashing or showing a wrong result; no shares, table, "Shares add up…" line or "Who owes what" summary; every input keeps its value; the page keeps working; the next input/change tries again and, if the failure is gone, shows the normal result.

Implement:
1. calc.js (being updated in parallel by another agent) will return `{ status: 'error', hint: <message> }` for internal failures. Make sure renderResults treats status 'error' like 'incomplete'/'invalid': show only result.hint, no numbers. Do not show field errors for it.
2. Defence in depth: wrap the compute step and the results rendering in update() in try/catch. On any exception (from calc or from rendering), log it with console.error and render the results area as hint-only with the exact message above. Use the string from MESSAGES.internalError if it exists in the import, otherwise the literal string (calc.js may not export it yet when you run — import it defensively, e.g. `import * as calc from './calc.js'` usage, or keep a local fallback constant). Make sure a failure while rendering can't leave a half-built table/summary on screen (clear the results content first, or build into a fragment and swap in at the end).
3. Do not change any other behaviour, text, ids, classes or DOM structure.

Verify: `node --check src/app.js`. Report the exact changes (line numbers).

*2026-11-27 20:53 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; grep -n "R-8\|S-3.14" docs/user-stories.md | head; grep -n -A15 "Never throw" docs/calc-interface.md | head -40; grep -n "import\|function update\|renderResults\|calc\.\|compute\|status" src/app.js
```

<details><summary>Result: Bash</summary>

````
56:- **R-8 Never crash.** If the calculation ever fails because of a bug, the app shows a
184:    changing a value." (R-8). No shares or summary are shown, every input keeps its value,
193:- **Never throw (R-8):** `calculateEven` and `calculateItemized` catch any internal
194-  exception and return `{ status: 'error', hint: MESSAGES.internalError, errors: {}, bill:
195-  null, shares: null, summary: null }`, with
196-  `MESSAGES.internalError = 'Something went wrong working out this split. Your entries are
197-  kept. Try changing a value.'`. The UI also wraps its compute-and-render step in try/catch
198-  and shows the same message in the results area.
199-
200-## Return value (both functions)
201-
202-```js
203-{
204-  status: 'ok' | 'incomplete' | 'invalid' | 'error',
205-  hint: string | null,        // incomplete: hintEven / hintNoItems / hintItemPrice; invalid: hintFix; error: internalError; ok: null
206-  errors: { [fieldKey]: message },   // empty object unless invalid
207-  bill: { subtotalCents, taxCents, tipBp, tipCents, totalCents } | null,   // only when ok
208-  shares: [{ key, name, itemsCents, taxCents, tipCents, totalCents, isPayer }] | null, // ok only, list order
… [shortened here: 439 more characters in the raw export]
````

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; sed -n 1,12p src/app.js; sed -n 235,320p src/app.js; grep -n "internalError" src/calc.js | head -3
```

<details><summary>Result: Bash</summary>

```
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
    if (okBox.parent
… [shortened here: 2,736 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; python3 - <<'E'
p='src/app.js'
s=open(p).read()
a=s.index("function update() {")
b=s.index("/* ---------- events")
new='''const INTERNAL_ERROR_MESSAGE = (MESSAGES && MESSAGES.internalError)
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
  syncLabels();
  syncPayers();
  $('custom-tip-wrap').hidden = state.tipChoice !== 'custom';
  try {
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

'''
s=s[:a]+new+s[b:]
open(p,'w').write(s)
E
node --check src/app.js && grep -n "INTERNAL_ERROR_MESSAGE\|function renderFailure\|^function update" src/app.js
```

<details><summary>Result: Bash</summary>

```
292:const INTERNAL_ERROR_MESSAGE = (MESSAGES && MESSAGES.internalError)
296:function renderFailure() {
301:  renderResults({ status: 'error', hint: INTERNAL_ERROR_MESSAGE, errors: {}, bill: null, shares: null, summary: null });
303:function update() {
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "I changed only `/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/app.js`, and `node --check src/app.js` passes. I haven't run the app, and `calc.js` doesn't export `MESSAGES.internalError` yet, so the exact message comes from the local fallback for now.\n\n**What changed**\n- **Lines 292-294:** a new `INTERNAL_ERROR_MESSAGE` constant. It uses `MESSAGES.internalError` if `calc.js` exports it, otherwise the literal \"Something went wrong working out this split. Your entries are kept. Try changing a value.\" `MESSAGES` was already in the import, so no import change was needed.\n- **Lines 296-302:** a new `renderFailure()` helper. It clears field errors with `applyErrors({})` and hides and empties `#items-subtotal`. It then calls `renderResults` with a hint-only error result.\n- **Lines 303-319:** `update()` now wraps the compute, `applyErrors`, subtotal and `renderResults` steps in try/catch. On any exception it calls `console.error(err)` and then `renderFailure()`. If `renderFailure()` also throws, that is logged and swallowed, so the page keeps working.\n\n**`renderResults` needed no edit.** Its existing non-`'ok'` branch already treats `status: 'error'` like `'incomplete'` and `'invalid'`. It shows only `result.hint`, removes `okBox` and `whoBox` (so no table, \"Shares add up…\" line or \"Who owes what\" summary stays on screen), and resets the copy state. A half-built table or summary left by a failed render is removed the same way when the failure path r
… [shortened here: 254 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

