# Subagent 01: Build calculation module calc.js

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 19:54 UTC

You are implementing the calculation module for a bill-splitter web app (take-home assignment). Project root: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment

READ FIRST, fully:
- docs/calc-interface.md  — the exact contract you must implement (exports, messages, parsing rules, rounding, return shape, summary text).
- docs/user-stories.md    — the acceptance criteria (source of truth; if it and the contract disagree, the user stories win — report any disagreement you find).

YOUR TASK: create exactly one file, src/calc.js.

Hard constraints:
- Plain ES module, zero dependencies, must work both in browsers (<script type="module">) and Node 20+. No DOM, no globals, no I/O, pure functions.
- Money is integer cents. NEVER use parseFloat/Number() on money/percent strings and never do decimal multiplication. Parse with regexes into integer parts. Proportional splits use BigInt exact arithmetic via `distribute(amountCents, weightsBigIntArray)` exactly as specified (floor each exact share, then leftover cents one each to the FIRST listed entries whose exact share is not a whole cent; zero-weight entries always get 0; result sums exactly to amount).
- Exports required: LIMITS, TIP_PRESETS, DEFAULT_TIP_PERCENT, MESSAGES, parseMoney, parseTipPercent, parsePeopleCount, tipCents, distribute, formatMoney, formatPercent, calculateEven, calculateItemized. Message strings must match the contract character-for-character (note the straight apostrophes in "can't").
- Huge inputs like "99999999999999999999" must yield the too-large message, not a format error and not a float comparison.
- Summary text must match docs exactly (lines joined with "\n", no trailing newline), including the payer variants from S-7 and the "Nobody else owes anything." case.
- Do NOT create or modify anything in test/ (an independent agent is writing tests from the docs only; keeping them independent is deliberate). Do NOT modify docs/, server.js, package.json, or other src/ files. Do NOT run any git commands.

Self-check before finishing: write throwaway check scripts ONLY in /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/ (not in the project) and run them with node, importing the module by absolute path. At minimum, reproduce by hand every numeric example in user-stories.md S-1 to S-7 (e.g. $100/3 → 33.34/33.33/33.33; 80 + 6.40 tax + 18% → tip 14.40, total 100.80, 25.20 each; 10.25 @18% → 1.85; S-4 criteria 1–4; S-5 criterion 4 → items 3.34/3.33/3.33, tax 0.34/0.33/0.33, totals 3.68/3.66/3.66; exact summary texts in S-6 criteria 2–3 and S-7 criteria 1, 2, 4), plus every invalid input listed in S-3, and a randomized check that distribute always sums to the amount with each share within 1 cent of exact.

Final report (keep it concise): list of exports with signatures, the checks you ran and their results, and any ambiguity or contradiction you found in the docs together with the decision you made (do not silently invent behaviour — call it out).

*2026-11-27 19:54 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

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

> **Tool call: Write**

`/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js`

```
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
  hintEven: 'Enter the subtotal and number of people to
… [shortened here: 10,600 more characters in the raw export]
```

<details><summary>Result: Write</summary>

```
File created successfully at: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js (file state is current in your context — no need to Read it back)
```

</details>

> **Tool call: Bash**

```bash
mkdir -p /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad && cd $_ && cat > check.mjs <<'EOF'
import * as C from '/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js';
import assert from 'node:assert/strict';
const {calculateEven:E,calculateItemized:I,parseMoney:pm,parseTipPercent:pt,parsePeopleCount:pp,MESSAGES:M,distribute,formatMoney:fm,formatPercent:fp}=C;
const t=(c,b='18')=>c===18?{choice:18,customText:''}:{choice:c,customText:''};
const tots=r=>r.shares.map(s=>fm(s.totalCents)).join('/');
const ev=(s,x,tip,p,pay=null)=>E({subtotalText:s,taxText:x,tip,peopleText:p,payerIndex:pay});
let r=ev('100','',t(0),'3');assert.equal(tots(r),'$33.34/$33.33/$33.33');
assert.equal(tots(ev('100','',t(0),'4')),'$25.00/$25.00/$25.00/$25.00');
r=ev('80','6.40',t(18),'4');assert.equal(fm(r.bill.tipCents),'$14.40');assert.equal(fm(r.bill.totalCents),'$100.80');assert.equal(tots(r),'$25.20/$25.20/$25.20/$25.20');
assert.equal(r.summary,`Bill total: $100.80\nSubtotal $80.00 + tax $6.40 + tip $14.40 (18%)\nPerson 1 owes $25.20\nPerson 2 owes $25.20\nPerson 3 owes $25.20\nPerson 4 owes $25.20`);
assert.equal(ev('80','6.40',t(18),'4',0).summary,`Bill total: $100.80\nSubtotal $80.00 + tax $6.40 + tip $14.40 (18%)\nPerson 1 paid the bill.\nPerson 2 owes Person 1 $25.20\nPerson 3 owes Person 1 $25.20\nPerson 4 owes Person 1 $25.20\nPerson 1 gets back $75.60 in total.`);
assert.equal(tots(ev('100','',t(0),'1')),'$100.00');
assert.equal(tots(ev
… [shortened here: 6,960 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
ALL OK
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "Created /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js (the only file touched; no git, no test/, docs/ or other src changes). Plain ES module, no dependencies, no DOM or globals. Money parsing uses regex plus BigInt (no parseFloat or Number() on text).\n\nExports:\n- Constants: LIMITS, TIP_PRESETS, DEFAULT_TIP_PERCENT, MESSAGES (strings copied from the contract).\n- parseMoney(text), parseTipPercent(text), parsePeopleCount(text, max): each returns {status:'empty'|'ok'|'error', value?, message?}. Money is in cents, tip in basis points.\n- tipCents(subtotalCents, tipBp): BigInt half-up.\n- distribute(amountCents, weightsBigInt[]): BigInt exact, per R-4.\n- formatMoney(cents), formatPercent(bp).\n- calculateEven({subtotalText, taxText, tip, peopleText, payerIndex}) and calculateItemized({taxText, tip, people, items, payerId}): both return {status, hint, errors, bill, shares, summary}.\n\nChecks, run from the scratchpad (check.mjs, all asserts passed, output \"ALL OK\"):\n- S-1 criteria 1–11, including the 4→5 and 4→2 people changes.\n- S-2 criteria 1–9.\n- S-3: every valid and invalid input listed, plus the cross-field and empty-tax cases.\n- S-4 criteria 1–14 and 17.\n- S-5 criterion 4: items 3.34/3.33/3.33, tax 0.34/0.33/0.33, totals 3.68/3.66/3.66.\n- Exact summary text from S-6 criteria 2 and 3 and S-7 criteria 1, 2 and 4, plus payer index out of range and no payer.\n- Extra edge cases: duplicate-name keys, the 21-people and 101-items limits, hu
… [shortened here: 2,251 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

