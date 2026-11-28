# Subagent 06: Add edge-case and random tests

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 20:01 UTC

Add unit tests to a bill-splitter project. Project root: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment

Read first: docs/user-stories.md (source of truth), docs/calc-interface.md (API contract of src/calc.js), and the existing test/calc.test.js (148 passing tests named by AC ID — keep its style and helpers in mind). INDEPENDENCE RULE: do not open, read or grep anything under src/ — write tests from the docs only.

Create one NEW file: test/edge-and-random.test.js (Node built-ins only: node:test, node:assert/strict; import * as calc from '../src/calc.js'). Do not modify test/calc.test.js, src/, docs/. Do NOT run git.

Part A — edge cases (test names must start with the ID). Test these at the calc API level (field keys/messages/status/hint/cents/summary as the contract defines):
- E-1 subtotalText "   " with people "2" → status incomplete, hint hintEven, no errors.
- E-2 "007.50", people 1, tip choice 0 → total 750 cents.
- E-3a "$" and E-3b "." as subtotal → errors.subtotal === moneyFormat.
- E-4 "5." → 500 cents.
- E-5 custom tip "18%" with subtotal "50.00" → tipBp 1800, tipCents 900.
- E-6 people "04" → 4 shares.
- E-7 tax "5.00", subtotal "", people "2" → incomplete, hintEven, no errors.
- E-8 subtotal "abc", people "" → invalid, hintFix, errors.subtotal === moneyFormat.
- E-9 subtotal "abc", people "0" → errors has both subtotal (moneyFormat) and people (peopleMin).
- E-10 itemized: two people with blank names, one item "10.00" shared by both → ok, names "Person 1"/"Person 2", 500 each, no name errors.
- E-11 itemized: first name "Person 2", second blank → errors['name:<secondId>'] === nameDuplicate, and NO error on the first.
- E-12 itemized: 100 items of "10000.00" all for one person → ok, subtotal 100000000; then one changed to "10000.01" → errors.items === itemsTooLarge.
- E-13 itemized: 20 people, one item "0.01" shared by all, no tax, tip 0 → first person total 1, others 0, sum 1.
- E-14 half-up: subtotal "0.30", custom tip "15" → tipCents 5 (exact 4.5 cents rounds up, not banker's 4).
- E-15 item price ".99" → 99 cents.
- E-17 itemized S-4.4 data (Ali, Sara, Omar; Pizza 20.00 shared by Ali and Sara; tax 2.00; tip 18) with payerId = Omar's id → summary exactly:
  "Bill total: $25.60\nSubtotal $20.00 + tax $2.00 + tip $3.60 (18%)\nOmar paid the bill.\nAli owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)\nSara owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)\nOmar gets back $25.60 in total."
- E-18 name "<b>Ali</b>" → name returned unchanged as plain text in shares[0].name and in the summary (calc must not strip or escape — escaping is the UI's job).
- E-23 custom tip "0" → tipCents 0, status ok.

Part B — random end-to-end property tests (seeded deterministic PRNG such as mulberry32, fixed seed, print the seed in the test name):
- "RANDOM-EVEN: shares always add up to the bill total" — at least 2,000 random valid even bills: subtotal 1..100000000 cents, tax 0..subtotal, tip choice from TIP_PRESETS or custom percent with 0–2 decimals in 0..100, people 1..50, optional random payerIndex. Build the TEXT inputs the way a user would type them (format cents as "1234.56", sometimes with "$", thousands commas, or a missing trailing zero like "12.5"). Assert: status 'ok'; Σ shares.totalCents === bill.totalCents; bill.totalCents === subtotal + tax + tip; tipCents equals the half-up value computed independently with BigInt; max share − min share ≤ 1; shares are non-increasing in list order (first-listed get the odd cents).
- "RANDOM-ITEMIZED: every column and row adds up" — at least 1,000 random valid itemized bills: 1..20 people (random names, unique), 1..30 items with random prices (keep the item sum ≤ 100000000), each item shared by a random non-empty subset, tax 0..subtotal, random tip, optional payer. Assert: status 'ok'; Σ itemsCents === subtotal; Σ taxCents === taxCents; Σ tipCents === tipCents; Σ totalCents === bill.totalCents; each row items+tax+tip === total; a person in no item's sharedBy has all zeros; each person's itemsCents, taxCents and tipCents are each within 1 cent of their exact rational share (compute exact shares independently with BigInt fractions from the docs' definition: items share = Σ price/k over the items they share; tax/tip share = tax × itemsShare / subtotal).
- Also: when a payer is set, the "gets back" amount in the summary equals bill total − payer's total (parse it from the summary line).

Run `node --test` from the project root and paste the REAL final output summary (tests/pass/fail counts) plus the full message of any failing test. If a test fails, do NOT change the test to make it pass and do not touch src/ — report the failure, the criterion/rule it encodes, and a minimal reproducing input. Only fix a test if you can show the TEST itself computed the expectation wrongly (explain the arithmetic).

*2026-11-27 20:01 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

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

> **Tool call: Read**

```json
{
  "file_path": "/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js",
  "limit": 120
}
```

<details><summary>Result: Read</summary>

```
1	import { test, describe } from 'node:test';
2	import assert from 'node:assert/strict';
3	import * as calc from '../src/calc.js';
4	
5	const { MESSAGES: M, LIMITS } = calc;
6	
7	// ---------------------------------------------------------------------------
8	// Builders
9	// ---------------------------------------------------------------------------
10	
11	const tip = (choice, customText = '') => ({ choice, customText });
12	
13	function even(o = {}) {
14	  return calc.calculateEven({
15	    subtotalText: '',
16	    taxText: '',
17	    tip: tip(0),
18	    peopleText: '',
19	    payerIndex: null,
20	    ...o,
21	  });
22	}
23	
24	// people: array of names. items: [name, priceText, sharedBy] where sharedBy is an
25	// array of person indexes (numbers) or names; an unknown string is passed through as-is.
26	function itemizedInput({ people, items = [], tax = '', tipVal = tip(0), payer = null }) {
27	  const ps = people.map((name, i) => ({ id: `p${i}`, name }));
28	  const resolve = (ref) => {
29	    if (typeof ref === 'number') return ps[ref].id;
30	    const idx = people.indexOf(ref);
31	    return idx < 0 ? ref : ps[idx].id;
32	  };
33	  return {
34	    taxText: tax,
35	    tip: tip
… [shortened here: 3,670 more characters in the raw export]
```

</details>

> **Tool call: Write**

`/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js`

```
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
  r
… [shortened here: 15,626 more characters in the raw export]
```

> **Tool call: Bash**

```bash
node --test 2>&1 | tail -60
```

<details><summary>Result: Write</summary>

```
File created successfully at: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js (file state is current in your context — no need to Read it back)
```

</details>

<details><summary>Result: Bash</summary>

```
      operator: 'strictEqual'
      stack: |-
        TestContext.<anonymous> (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js:310:14)
        Test.runInAsyncScope (node:async_hooks:214:14)
        Test.run (node:internal/test_runner/test:1047:25)
        Test.start (node:internal/test_runner/test:944:17)
        node:internal/test_runner/test:1440:71
        node:internal/per_context/primordials:483:82
        new Promise (<anonymous>)
        new SafePromise (node:internal/per_context/primordials:451:29)
        node:internal/per_context/primordials:483:9
        Array.map (<anonymous>)
      ...
    # Subtest: RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 1500 bills)
    not ok 2 - RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 1500 bills)
      ---
      duration_ms: 4.307125
      type: 'test'
      location: '/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js:340:3'
      failureType: 'testCodeFailure'
      error: |-
        status invalid {"tax":"Enter an amount like 42.50."} {"iter":44,"nPeople":8,"nItems":26,"subtotal":55180115,"taxC":0,"bp":1174,"payerId":null}
        
     
… [shortened here: 1,202 more characters in the raw export]
```

</details>

> **Tool call: Edit**

`/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js`

Replace:
```
  if (d === 0 && rng.chance(0.3))
```

With:
```
  if (d === 0 && c !== 0 && rng.chance(0.3))
```

> **Tool call: Bash**

```bash
node --test 2>&1 | grep -v "^\s*at \|^\s*\(Test\|node:\|new \|async\|Array\|Suite\)" | tail -50
```

<details><summary>Result: Edit</summary>

```
The file /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js has been updated successfully. (file state is current in your context — no need to Read it back)
```

</details>

<details><summary>Result: Bash</summary>

```
      ---
      duration_ms: 0.049791
      type: 'test'
      ...
    # Subtest: E-18 names are returned as plain text, not stripped or escaped
    ok 18 - E-18 names are returned as plain text, not stripped or escaped
      ---
      duration_ms: 0.033959
      type: 'test'
      ...
    # Subtest: E-23 custom tip "0" is a valid zero tip
    ok 19 - E-23 custom tip "0" is a valid zero tip
      ---
      duration_ms: 0.035
      type: 'test'
      ...
    1..19
ok 17 - edge cases
  ---
  duration_ms: 4.306333
  type: 'suite'
  ...
# Subtest: random end-to-end properties
    # Subtest: RANDOM-EVEN: shares always add up to the bill total (seed 20240611, 3000 bills)
    ok 1 - RANDOM-EVEN: shares always add up to the bill total (seed 20240611, 3000 bills)
      ---
      duration_ms: 34.932833
      type: 'test'
      ...
    # Subtest: RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 1500 bills)
    ok 2 - RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 1500 bills)
      ---
      duration_ms: 71.87775
      type: 'test'
      ...
    1..2
ok 18 - random end-to-end properties
  ---
  duration_ms: 106.88375
  type: 'suite'
  ...
1..18
# tests 169
# suite
… [shortened here: 84 more characters in the raw export]
```

</details>

> **Tool call: SubagentHandback**

````json
{
  "message": "I created `/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js`, and `node --test` from the project root now passes everything. No criterion or rule failed on `src/calc.js`. I did not open `src/`, did not touch `test/calc.test.js` or `docs/`, and did not run git.\n\nFinal output from `node --test`:\n```\n# tests 169\n# suites 18\n# pass 169\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n```\nThat is the 148 existing tests plus 21 new ones: 19 edge cases (E-3 is split into 3a and 3b) and 2 random tests.\n\n**Part A.** All the listed edge cases (E-1 to E-23) are covered, with names starting with the ID. This includes the exact E-17 summary with Omar as payer, E-12 (100 items of 10000.00, then one at 10000.01), and E-14 half-up (0.30 at 15% gives 5 cents).\n\n**Part B.** The random tests use a seeded mulberry32 generator, and the seed is in each test name.\n- **RANDOM-EVEN (seed 20240611, 3000 bills):** checks status ok, shares summing to the bill total, total = subtotal + tax + tip, and tip against an independent BigInt half-up calculation. It also checks spread of at most 1 cent, non-increasing shares in list order, and the \"gets back\" line (or \"Nobody else owes anything.\" for one person).\n- **RANDOM-ITEMIZED (seed 987654321, 1500 bills):** checks that every column sums to the bill figure and every row adds up. People in no item get all zeros, and each person's items, tax and tip are within 1 cent of exact BigInt fraction shares
… [shortened here: 480 more characters in the raw export]
````

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

