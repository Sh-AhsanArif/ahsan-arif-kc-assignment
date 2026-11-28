# Subagent 20: Tests for review fixes

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 21:05 UTC

Add unit tests for code-review fixes in a bill-splitter project. Project root: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment. Edit only files under test/. INDEPENDENCE RULE: do not open, read or grep anything under src/ (another agent is changing src/calc.js now); write from docs only. No git.

Read: docs/calc-interface.md (formatMoney now throws RangeError for anything but a non-negative safe integer; "Tip input shape" — choice must be one of TIP_PRESETS numbers or 'custom', anything else makes the calculator return the R-8 error result, never a silent 18%; "Name errors" — characters counted as graphemes; "Final self-check"), docs/user-stories.md (R-8; S-4 criterion 8 extended; S-3.14). Then the existing tests in test/.

Add a new describe block 'code-review regressions' (new file test/review-regressions.test.js is fine) with tests named by ID:
- 'R-8 tip choice …': calculateEven and calculateItemized with valid other inputs and tip = { choice: undefined }, { choice: 'abc' }, { choice: 150 }, { choice: -50 }, { choice: '15' } (string, not number), and with the tip property omitted → each returns status 'error', hint === MESSAGES.internalError, bill/shares/summary null, and does not throw. Also assert each preset 0/15/18/20 (numbers) and { choice: 'custom', customText: '17.5' } still give status 'ok' with the right tipBp.
- 'formatMoney guards …': assert.throws(…, RangeError) for -5, NaN, null, undefined, 1.5, '100', Infinity; and exact outputs for 0 → '$0.00', 5 → '$0.05', 123456 → '$1,234.56', 100000000 → '$1,000,000.00'.
- 'S-4.8 names counted as seen …': itemized with one person named '🍕'.repeat(16) → no name error (status ok with a valid item); '🍕'.repeat(31) → errors[`name:<id>`] === MESSAGES.nameTooLong; 'é' in NFD ('é').repeat(30) → accepted; 'A'.repeat(30) accepted; 'A'.repeat(31) rejected; a family emoji '👨‍👩‍👧' × 30 accepted, × 31 rejected.
Don't modify existing tests unless one now contradicts the docs (e.g. a test that expected an unknown tip choice to fall back to 18%) — if so, change it, quote the doc line that justifies it, and list it in your report.

Run `node --test` from the project root and paste the REAL summary; report failures with messages (the src change may land during your run — re-run once at the end). Never weaken a test to make it pass.

*2026-11-27 21:05 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; ls test docs; cat docs/calc-interface.md; grep -n -B2 -A8 "R-8\|S-3.14\|S-4" docs/user-stories.md | head -150
```

<details><summary>Result: Bash</summary>

```
docs:
app-roles.md
calc-interface.md
jobs-to-be-done.md
screenshots
test-plan.md
unit-test-output.txt
user-stories.md

test:
calc.test.js
edge-and-random.test.js
# Calculation module interface (engineering contract)

This is the contract between `src/calc.js` (the calculation logic, with no DOM), `src/app.js`
(the interface) and `test/calc.test.js` (the tests). The behaviour it describes comes from
[user-stories.md](user-stories.md), and the story IDs below point back to it. If this file and
the user stories disagree, **the user stories win**.

## General

- **Plain ES modules, no dependencies.** `src/calc.js` must run unchanged in the browser
  (`<script type="module">`) and in Node 20+ (`import … from '../src/calc.js'`).
- **Whole cents only.** All money is held as integer cents (`Number`, safe because of the
  $1,000,000.00 limit). Never parse money with `parseFloat` or `Number(text)`, and never
  multiply decimals. Parse strings with a regex into dollars and cents. Any proportional
  split uses `BigInt` exact arithmetic (see `distribute`).
- **Tip percentages** are held as integer **basis points** (hundredths of a percent).
  `18` → `1800`, `17.5` → `1750`, `17.55` → `1755`.
- 
… [shortened here: 17,292 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; sed -n 198,235p docs/user-stories.md; head -40 test/calc.test.js; grep -n "choice" test/*.js | head -40; ls; cat package.json
```

<details><summary>Result: Bash</summary>

```
Acceptance criteria (the "Split by item" tab). In this tab the subtotal is the sum of the
item prices, and tax and tip are shared in proportion to each person's items. The tab starts
with two people, whose names are blank, and no items:

1. Given people Ali and Sara, item Burger `30.00` for Ali, item Salad `10.00` for Sara,
   tax `4.00` and tip "No tip", then Ali owes **$33.00** (items $30.00 + tax $3.00) and Sara
   owes **$11.00** (items $10.00 + tax $1.00). The bill total is **$44.00**.
2. Given people Ali, Sara and Omar, one item Nachos `10.00` shared by all three, no tax and
   tip "No tip", then Ali owes **$3.34**, Sara owes **$3.33** and Omar owes **$3.33** (R-4).
3. Given people Ali, Sara and Omar, item Wine `20.00` shared by Ali and Sara, item Soda
   `5.00` for Omar, no tax and tip "20%", then the tip is **$5.00**. Ali owes **$12.00**,
   Sara owes **$12.00** and Omar owes **$6.00**.
4. Given people Ali, Sara and Omar, item Pizza `20.00` shared by Ali and Sara, tax `2.00`
   and tip "18%", then Omar owes **$0.00**, with $0.00 for items, tax and tip. Ali and Sara
   each owe **$12.80**, and the bill total is **$25.60**.
5. Given an item with a price but no one chosen, the
… [shortened here: 4,127 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; grep -n "formatMoney\|fallback\|falls back\|undefined\|unknown\|default" test/*.js | head -40
```

<details><summary>Result: Bash</summary>

```
test/edge-and-random.test.js:139:    assert.equal(r.errors['name:p0'], undefined);
test/edge-and-random.test.js:476:      // Plain first-listed R-4 totals are NOT always achievable (S-5.8 fallback), so exact
test/edge-and-random.test.js:477:      // equality with plain R-4 is only required when the bill needs no fallback; the BRUTE-FORCE
test/edge-and-random.test.js:672:    let fallbacks = 0;
test/edge-and-random.test.js:693:      if (ref.totals.some((t, i) => t !== ref.plain[i])) fallbacks++;
test/edge-and-random.test.js:714:    console.log(`BRUTE-FORCE: ${fallbacks} of 6000 bills needed the fallback (totals differ from plain R-4)`);
test/edge-and-random.test.js:715:    assert.ok(fallbacks > 0, 'generator should produce at least one fallback bill');
test/edge-and-random.test.js:722:    let fallbacks = 0;
test/edge-and-random.test.js:782:        // Plain first-listed R-4 total for the informational fallback count.
test/edge-and-random.test.js:791:      if (differs) fallbacks++;
test/edge-and-random.test.js:793:    console.log(`RANDOM-RESTAURANT: ${fallbacks} of 100000 bills needed the R-4 fallback`);
test/calc.test.js:25:// array of person indexes (numbers) or names; an unknown str
… [shortened here: 842 more characters in the raw export]
```

</details>

### Claude · 2026-11-27 21:05 UTC

No contradictions. Write the new file.

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; cat > test/review-regressions.test.js <<'EOF'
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
        assert.equal(r
… [shortened here: 2,648 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
          duration_ms: 0.037167
          type: 'test'
          ...
        # Subtest: S-4.8 names counted as seen: 31 family emoji rejected with nameTooLong
        ok 7 - S-4.8 names counted as seen: 31 family emoji rejected with nameTooLong
          ---
          duration_ms: 0.028458
          type: 'test'
          ...
        1..7
    ok 17 - S-4.8 names counted as seen
      ---
      duration_ms: 0.3775
      type: 'suite'
      ...
    1..17
ok 21 - code-review regressions
  ---
  duration_ms: 5.6215
  type: 'suite'
  ...
1..21
# tests 209
# suites 22
# pass 209
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 13604.5385
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; node --test 2>&1 | grep -E "^# (tests|suites|pass|fail|cancelled|skipped)"; node --test test/review-regressions.test.js 2>&1 | grep -E "^# (tests|pass|fail)"
```

<details><summary>Result: Bash</summary>

```
# tests 209
# suites 22
# pass 209
# fail 0
# cancelled 0
# skipped 0
# tests 23
# pass 23
# fail 0
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "I added `test/review-regressions.test.js` (a `describe('code-review regressions')` block, 23 tests). All 209 tests in the project pass, so the `src/calc.js` change appears to have landed already. I never opened `src/`, I touched nothing else, and I used no git.\n\n**What the new tests cover**\n- **R-8 tip choice:** `calculateEven` and `calculateItemized` each get the six bad tips: `{choice: undefined}`, `'abc'`, `150`, `-50`, the string `'15'`, and the `tip` property omitted. Every case is asserted not to throw, with status `'error'`, `hint === MESSAGES.internalError`, and `bill`, `shares` and `summary` all null. Those are 12 tests.\n- **R-8 valid tips:** presets 0/15/18/20 give status `ok` with tipBp 0/1500/1800/2000, and `{choice: 'custom', customText: '17.5'}` gives `ok` with 1750. Each is checked on both calculators.\n- **formatMoney guards:** a `RangeError` for -5, NaN, null, undefined, 1.5, `'100'` and Infinity. Exact outputs for 0, 5, 123456 and 100000000 are `$0.00`, `$0.05`, `$1,234.56` and `$1,000,000.00`.\n- **S-4.8 names counted as seen:** these are itemized tests with one person and a valid item. These names are accepted: 16 pizza emoji, 30 NFD `é` (`e` plus combining acute), 30 `A`, 30 family emoji. These are rejected: 31 pizza emoji, 31 `A`, 31 family emoji. A rejected name gives `errors['name:p0'] === MESSAGES.nameTooLong` and status `invalid`.\n\n**Existing tests:** I changed none. No existing test contradicted the docs: none expected an 18% f
… [shortened here: 336 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

