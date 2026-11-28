# Subagent 02: Write spec-driven unit tests

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 19:54 UTC

You are writing the automated tests for a bill-splitter web app (take-home assignment). Project root: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment

READ FIRST, fully:
- docs/user-stories.md   — acceptance criteria (source of truth).
- docs/calc-interface.md — the API contract of src/calc.js (exports, input/return shapes, exact messages, field keys, summary format).

INDEPENDENCE RULE (important, deliberate): another agent is implementing src/calc.js at the same time. You must NOT open, read, or grep anything under src/. Write the tests purely from the two documents above, so the tests check the specification rather than mirroring the implementation.

YOUR TASK: create test/calc.test.js (you may split into several files under test/ if it reads better, all named *.test.js).

Requirements:
- Use only Node built-ins: `import { test, describe } from 'node:test'` and `import assert from 'node:assert/strict'`. Import the module with `import * as calc from '../src/calc.js'`. No dependencies. Must run with `node --test` from the project root on Node 20+.
- Name every acceptance-criterion test with its ID so failures trace to the docs, e.g. `test('S-1.2 $100.00 split 3 ways gives 33.34 / 33.33 / 33.33', ...)`.
- Cover every acceptance criterion that is observable through the calc API: all of S-1, S-2, S-3, S-5, S-6 (summary text, criteria 2–4, 7 via status), S-7 (summary text and the calc-level parts of 5 and 6: payerIndex beyond people count is treated as no payer; payerId that matches no person is treated as no payer; renamed payer appears under the new name), and S-4 except purely UI behaviour (adding/removing rows via buttons and tab switching — for S-4.10 you can still test that an item whose sharedBy references only a removed/unknown person id yields the unassigned error). Assert exact cents, exact message strings, error field keys, status and hint values as the contract defines them.
- Also unit-test the helpers: parseMoney (every accepted and rejected form listed in S-3 and the contract), parseTipPercent, parsePeopleCount (both max 50 and max 20), tipCents half-up, formatMoney (0, 1, 100, 123456, 100000000 cents), formatPercent (1800, 1750, 1755, 0), and distribute: specific cases plus a deterministic pseudo-random property test (seeded simple PRNG, a few hundred cases) asserting the sum equals the amount, each share is within 1 cent of the exact share (compare with BigInt/rational math, not floats), zero weights get 0, and leftover cents go to the earliest eligible entries.
- Boundaries: 1 and 50 people (even), 20 people itemized, 51/21 rejected, $1,000,000.00 accepted vs $1,000,000.01 rejected, 100 items accepted vs 101 rejected, tip 0 and 100 accepted, 100.01 rejected, subtotal 0.01.
- Invariant tests: for several valid itemized scenarios, assert each column of shares sums to the matching bill field, each row's total equals items+tax+tip, and Σ totals === bill.totalCents. For even scenarios Σ totals === bill.totalCents.
- Helper builders for inputs are fine (e.g. tip = { choice: 18, customText: '' }).
- Do NOT modify anything outside test/. Do NOT run git.

When finished: if src/calc.js exists, run `node --test` from the project root and include the summary (pass/fail counts and the names + messages of any failures). Do NOT change a test just to make it pass — if a test fails, state which acceptance criterion it encodes and why you believe the docs require the asserted behaviour; leave fixing to the orchestrator. If src/calc.js doesn't exist yet, just run `node --check` on your test files.

Final report (concise): test files created, count of tests per story, run results, and any place where the docs were ambiguous and what you assumed.

*2026-11-27 19:54 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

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

> **Tool call: Write**

`/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js`

```
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as calc from '../src/calc.js';

const { MESSAGES: M, LIMITS } = calc;

// ---------------------------------------------------------------------------
// Builders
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

// people: array of names. items: [name, priceText, sharedBy] where sharedBy is an
// array of person indexes (numbers) or names; an unknown string is passed through as-is.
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

function itemized(spec) {
  return calc.calculateItemized(itemizedInput(spec));
}

const totalsOf = (r) => r.shares.map((s) => s.totalCents);
const sum = (arr
… [shortened here: 55,975 more characters in the raw export]
```

> **Tool call: Bash**

```bash
node --check test/calc.test.js && echo SYNTAX_OK; ls src 2>&1 | head
```

<details><summary>Result: Write</summary>

```
File created successfully at: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js (file state is current in your context — no need to Read it back)
```

</details>

<details><summary>Result: Bash</summary>

```
SYNTAX_OK
app.js
calc.js
index.html
styles.css
```

</details>

> **Tool call: Bash**

```bash
node --test 2>&1 | grep -vE '^\s+(duration_ms|type:|\.\.\.|---)' | grep -E "^# |not ok|error:|expected|actual|message" | head -60; for s in S-1 S-2 S-3 S-4 S-5 S-6 S-7; do echo -n "$s: "; grep -cE "test\('$s[.\s]" test/calc.test.js; done; grep -c "^\s*test(" test/calc.test.js
```

<details><summary>Result: Bash</summary>

```
# Subtest: constants
# Subtest: parseMoney
# Subtest: parseTipPercent
# Subtest: parsePeopleCount
# Subtest: tipCents
# Subtest: formatMoney / formatPercent
# Subtest: distribute
# Subtest: S-1 split evenly
# Subtest: S-2 tip on pre-tax subtotal
# Subtest: S-3 clear messages for invalid amounts
    # Subtest: S-3.4 malformed amounts -> format message
    ok 5 - S-3.4 malformed amounts -> format message
ok 10 - S-3 clear messages for invalid amounts
# Subtest: S-4 split by item
# Subtest: S-5 see how each share was worked out
# Subtest: S-6 who owes what summary
# Subtest: S-7 say who paid
# Subtest: boundaries
    not ok 2 - 50 people even, uneven cents still sum
      error: |-
      expected: true
      actual: false
not ok 15 - boundaries
  error: '1 subtest failed'
# Subtest: invariants
# tests 148
# suites 16
# pass 147
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 76.468542
S-1: (eval):1: bad floating point constant
```

</details>

> **Tool call: Bash**

```bash
sed -i 's/c === 236 || c === 235/c === 236 || c === 237/' test/calc.test.js && node --test 2>&1 | grep -E "^# (tests|pass|fail)|^\s*not ok"; for s in S-1 S-2 S-3 S-4 S-5 S-6 S-7; do echo "$s: $(grep -cE "test\('$s[. ]" test/calc.test.js)"; done
```

<details><summary>Result: Bash</summary>

```
sed: 2: "test/calc.test.js
": undefined label 'est/calc.test.js'
(eval):1: bad floating point constant
S-1: 
(eval):1: bad floating point constant
S-2: 
(eval):1: bad floating point constant
S-3: 
(eval):1: bad floating point constant
S-4: 
(eval):1: bad floating point constant
S-5: 
(eval):1: bad floating point constant
S-6: 
(eval):1: bad floating point constant
S-7:
```

</details>

### Claude · 2026-11-27 19:57 UTC

Odd shell quirks (BSD sed, zsh); use Edit instead.

> **Tool call: Edit**

`/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js`

Replace:
```
c === 236 || c === 235
```

With:
```
c === 236 || c === 237
```

> **Tool call: Bash**

```bash
node --test 2>&1 | grep -E "^# (tests|pass|fail)|^\s*not ok"; for s in 1 2 3 4 5 6 7; do echo "S-$s: $(grep -cE "test\('S-$s[. ]" test/calc.test.js)"; done
```

<details><summary>Result: Edit</summary>

```
The file /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js has been updated successfully. (file state is current in your context — no need to Read it back)
```

</details>

<details><summary>Result: Bash</summary>

```
# tests 148
# pass 148
# fail 0
(eval):1: bad floating point constant
S-1: 
(eval):1: bad floating point constant
S-2: 
(eval):1: bad floating point constant
S-3: 
(eval):1: bad floating point constant
S-4: 
(eval):1: bad floating point constant
S-5: 
(eval):1: bad floating point constant
S-6: 
(eval):1: bad floating point constant
S-7:
```

</details>

> **Tool call: Bash**

```bash
for s in 1 2 3 4 5 6 7; do n=$(grep -c "test('S-$s[. ]" test/calc.test.js); echo "S-$s $n"; done
```

<details><summary>Result: Bash</summary>

```
(eval):1: bad floating point constant
S-1 
(eval):1: bad floating point constant
S-2 
(eval):1: bad floating point constant
S-3 
(eval):1: bad floating point constant
S-4 
(eval):1: bad floating point constant
S-5 
(eval):1: bad floating point constant
S-6 
(eval):1: bad floating point constant
S-7
```

</details>

> **Tool call: Bash**

```bash
grep -o "test('S-[0-9]" test/calc.test.js | sort | uniq -c
```

<details><summary>Result: Bash</summary>

```
  14 test('S-1
  18 test('S-2
  20 test('S-3
  27 test('S-4
   6 test('S-5
   9 test('S-6
  16 test('S-7
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "I wrote `/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js`, a single file. `node --test` ran 148 tests with 148 passing and 0 failing. I never opened `src/`.\n\nThe file uses only `node:test`, `node:assert/strict` and `import * as calc from '../src/calc.js'`.\n\n**Tests per story** (tests whose names start with the story ID):\n\n| Group | Tests |\n|---|---|\n| S-1 | 14 |\n| S-2 | 18 |\n| S-3 | 20 |\n| S-4 | 27 |\n| S-5 | 6 |\n| S-6 | 9 |\n| S-7 | 16 |\n| Helper unit tests | 33 |\n| Constants | 3 |\n| Boundaries | 7 |\n| Invariants | 9 |\n\n- **Helpers:** `parseMoney`, `parseTipPercent`, `parsePeopleCount` (max 50 and 20), `tipCents`, `formatMoney`, `formatPercent` and `distribute`, including the seeded property test (400 cases, BigInt exact-share checks).\n- **Invariants:** eight itemized scenarios (including 20 people with 40 mixed items) and an even-split sum check.\n- **Not tested:** S-4.15 and S-4.16, S-6.5 and S-6.6, and the \"Copy summary\" button, because they are UI-only. S-6.4 and S-7.7 are covered only as \"different input gives a different summary\".\n\n**One failure on the first run, and it was my own mistake.** The boundary test \"50 people even\" expected shares of 235 or 236 cents. The correct values for $100.01 at 18% over 50 people are 236 or 237. I corrected the test's arithmetic, not any spec behaviour, and it now passes.\n\n**Where the docs were ambiguous, and what I assumed:**\n- **Zero subtotal cross-check:** `subtotalZe
… [shortened here: 1,425 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

