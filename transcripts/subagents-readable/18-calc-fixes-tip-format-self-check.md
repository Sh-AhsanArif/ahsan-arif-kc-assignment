# Subagent 18: Calc fixes: tip, format, self-check

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 21:05 UTC

Code-review fixes in /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js (edit ONLY this file; no test/, docs/, other src; no git). Another agent is updating tests from the docs in parallel.

Read first: docs/calc-interface.md — sections "formatMoney" (now throws RangeError), "Tip input shape" (strict choice), "Name errors" (count graphemes), "Final self-check", "Never throw (R-8)"; and docs/user-stories.md S-4 criterion 8.

Confirmed findings to fix:
A. parseTip silently treats a missing tip / missing or unknown choice as 18% and accepts non-preset numbers (150 → 150% tip; -50 → negative tip). Fix: `tip` must be an object; `choice` must be strictly 'custom' or a number that is in TIP_PRESETS (0,15,18,20; note the UI passes numbers). Anything else throws (→ the guarded wrapper returns the R-8 error result). Keep custom-tip validation unchanged.
B. formatMoney(-4999) returns "$-50.-99" and formatMoney(NaN) returns "$NaN.NaN"; formatMoney(null) returns "$0.00". Fix: throw RangeError unless `Number.isSafeInteger(cents) && cents >= 0`. Check every internal caller (buildSummary etc.) only passes valid integers — it must. Note app.js also calls formatMoney inside a try/catch, so a throw shows the R-8 message there.
C. No final invariant check: add a self-check at the end of calculateItemizedInner before returning ok — rows (items+tax+tip === total), columns (sum items === subtotal, sum tax === taxCents, sum tip === tipCents), sum totals === bill total, all values non-negative safe integers; throw on violation. In calculateEvenInner check sum of totals === total. Keep it cheap.
D. Name length counts UTF-16 code units, so 16 emoji (length 32) or 20 NFD accented letters (length 40) are rejected as "> 30 characters". Fix: count grapheme clusters via `new Intl.Segmenter(undefined, { granularity: 'grapheme' })` (create once; fall back to `[...s].length` if Intl.Segmenter is unavailable). 30 visible characters must pass, 31 must fail; the 'A'×31 test must still fail.

Do not change anything else (messages, rounding, return shapes).

Verify (scripts in /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/): calculateEven with tip {choice: undefined}, {choice:'abc'}, {choice:150}, {choice:-50}, {choice:'15'}, and tip omitted → status 'error' with MESSAGES.internalError; valid presets 0/15/18/20 and custom still work; formatMoney(-5), (NaN), (null), (1.5), ('100') throw RangeError, formatMoney(0) '$0.00', (100000000) '$1,000,000.00'; names '🍕'×16 accepted, '🍕'×31 rejected, 'é'(NFD)×30 accepted, 'A'×30 accepted, 'A'×31 rejected; then rerun the orchestrator's brute-force cross-check `node /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/xcheck.mjs` (must print 0 mismatches and 0 non-ok results) and `node /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/freq2.mjs` (must report 0). Finally `npm test` from project root — report the summary honestly (do not edit tests; if existing tests fail because they relied on the lenient tip/default behaviour, list them and explain).

Report the exact changes and verification output.

*2026-11-27 21:05 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; wc -l src/calc.js; grep -n "parseTip\|formatMoney\|function \|Segmenter\|\.length\|TIP_PRESETS" src/calc.js
```

<details><summary>Result: Bash</summary>

```
     472 src/calc.js
13:export const TIP_PRESETS = [0, 15, 18, 20];
49:export function parseMoney(text) {
61:  if (dec.length > 2) return err(MESSAGES.tooManyDecimals);
67:export function parseTipPercent(text) {
75:  if (dec.length > 2) return err(MESSAGES.tooManyDecimals);
81:export function parsePeopleCount(text, max) {
95:export function tipCents(subtotalCents, tipBp) {
99:export function distribute(amountCents, weights) {
113:  for (let i = 0; i < floors.length && left > 0n; i++) {
122:export function formatMoney(cents) {
128:export function formatPercent(bp) {
136:function parseTip(tip, errors) {
140:    const r = parseTipPercent(tip.customText);
151:function result(status, hint, errors) {
155:function buildSummary(bill, shares, itemized) {
157:    `Bill total: ${formatMoney(bill.totalCents)}`,
158:    `Subtotal ${formatMoney(bill.subtotalCents)} + tax ${formatMoney(bill.taxCents)} + tip ${formatMoney(bill.tipCents)} (${formatPercent(bill.tipBp)})`,
162:      ? ` (items ${formatMoney(s.itemsCents)}, tax ${formatMoney(s.taxCents)}, tip ${formatMoney(s.tipCents)})`
166:    for (const s of shares) lines.push(`${s.name} owes ${formatMoney(s.totalCents)}${detail(s)}`);
171:      li
… [shortened here: 1,425 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; sed -n 1,48p src/calc.js; sed -n 118,150p src/calc.js; sed -n 184,236p src/calc.js; sed -n 354,375p src/calc.js; sed -n 410,472p src/calc.js
```

<details><summary>Result: Bash</summary>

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
  pe
… [shortened here: 6,592 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; python3 - <<'EOF'
p='src/calc.js'
s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
rep("""export function formatMoney(cents) {
  const c = Math.round(cents);
""","""export function formatMoney(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new RangeError('formatMoney expects a non-negative safe integer of cents');
  }
  const c = cents;
""")
rep("""  if (tip === null) throw new Error('tip is null');
  const choice = tip ? tip.choice : DEFAULT_TIP_PERCENT;
  if (choice === 'custom') {""","""  if (tip === null || typeof tip !== 'object') throw new Error('tip must be an object');
  const choice = tip.choice;
  if (choice === 'custom') {""")
rep("""  const n = Number(choice);
  return Number.isFinite(n) ? Math.round(n * 100) : DEFAULT_TIP_PERCENT * 100;
}""","""  if (typeof choice !== 'number' || !TIP_PRESETS.includes(choice)) {
    throw new Error('tip choice must be "custom" or a preset percentage');
  }
  return choice * 100;
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

function graphemeCount(s) {
  if (!graphemeSegmenter) return [...s].length;
  let n = 0;
  for (const _ of graphemeSegmenter.segment(s)) n++;
  return n;
}

function checkTotals(totals, total) {
  let sum = 0;
  for (const t of totals) {
    if (!Number.isSafeInteg
… [shortened here: 1,702 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
14:export const DEFAULT_TIP_PERCENT = 18;
brute-ref.mjs
brute-run.mjs
brute.mjs
check.mjs
cors-serve.mjs
fill-plan.mjs
freq.mjs
freq2.mjs
minfail.mjs
probe.mjs
proj
r4-check.mjs
s58.mjs
test-out.txt
verify.mjs
xcheck.mjs
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; S=/private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad
cat > $S/fixcheck.mjs <<'EOF'
import * as c from '/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js';
const base={subtotalText:'100',taxText:'8',peopleText:'3'};
for (const [l,t] of [['undef',{choice:undefined}],['abc',{choice:'abc'}],['150',{choice:150}],['-50',{choice:-50}],["'15'",{choice:'15'}],['omitted',undefined]]){
 const i={...base}; if(t!==undefined)i.tip=t; const r=c.calculateEven(i);
 console.log(l,r.status,r.hint===c.MESSAGES.internalError||r.message===c.MESSAGES.internalError);}
for(const p of [0,15,18,20]) console.log(p,c.calculateEven({...base,tip:{choice:p}}).status);
console.log('custom',c.calculateEven({...base,tip:{choice:'custom',customText:'12.5'}}).status);
for(const v of [-5,NaN,null,1.5,'100']){try{c.formatMoney(v);console.log('NOTHROW',v)}catch(e){console.log(e.constructor.name)}}
console.log(c.formatMoney(0),c.formatMoney(100000000));
const run=n=>c.calculateItemized({taxText:'',tip:{choice:0},people:[{id:'a',name:n}],items:[{id:'i',priceText:'1',sharedBy:['a']}]}).status;
console.log('🍕16',run('🍕'.repeat(16)),'🍕31',run('🍕'.repeat(31)),'é30',run('é'.repeat(30)),'A30',run('A'.repeat(30)),'A31',run('A'.repeat(31)));
EOF
node $S/fixcheck.mjs; node $S/xcheck.mjs 2>&1|tail -5; node $S/freq2.mjs 2>&1|tail -5; npm test 2>&1|tail -40
```

<details><summary>Result: Bash</summary>

```
undef error true
abc error true
150 error true
-50 error true
'15' error true
omitted error true
0 ok
15 ok
18 ok
20 ok
custom ok
RangeError
RangeError
RangeError
RangeError
RangeError
$0.00 $1,000,000.00
🍕16 ok 🍕31 invalid é30 ok A30 ok A31 invalid
Orchestrator brute force vs app: 30000 bills compared, 0 mismatches, 1 needed the fallback, 0 non-ok results
Restaurant-like (2-8 people, 1-12 items, $1-$60): 0 throws in 50000 bills (0.000%) 
Large (2-20 people, 1-30 items, $1-$300): 0 throws in 50000 bills (0.000%) 
          ...
        # Subtest: S-4.8 names counted as seen: 31 'A' rejected with nameTooLong
        ok 5 - S-4.8 names counted as seen: 31 'A' rejected with nameTooLong
          ---
          duration_ms: 0.028417
          type: 'test'
          ...
        # Subtest: S-4.8 names counted as seen: 30 family emoji accepted
        ok 6 - S-4.8 names counted as seen: 30 family emoji accepted
          ---
          duration_ms: 0.03475
          type: 'test'
          ...
        # Subtest: S-4.8 names counted as seen: 31 family emoji rejected with nameTooLong
        ok 7 - S-4.8 names counted as seen: 31 family emoji rejected with nameTooLong
          ---
          du
… [shortened here: 382 more characters in the raw export]
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "All four fixes (A–D) are in /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js, and nothing else was touched. `npm test` shows 209 tests, 209 pass, 0 fail. The tests now include \"code-review regressions\", so the other agent's tests are in place and none of them relied on the old lenient tip behaviour.\n\n**Changes**\n- **A, `parseTip`:** it now throws unless `tip` is a non-null object. `choice` must be `'custom'` or a number in `TIP_PRESETS`; the result is `choice * 100`. Custom-tip validation is unchanged. The old default-to-18% and `Number()` coercion are gone. `DEFAULT_TIP_PERCENT` is still exported but now unused in `calc.js`.\n- **B, `formatMoney`:** it throws `RangeError` unless `Number.isSafeInteger(cents) && cents >= 0`, and the `Math.round` is removed. Every internal caller (`buildSummary`) only passes integers from the bill, shares and totals, and the cross-check shows 0 throws.\n- **C, self-check:**\n  - A new helper `checkTotals(totals, total)` checks that each total is a non-negative safe integer and that the totals sum to the bill total.\n  - `calculateEvenInner` calls it after `distribute`.\n  - `calculateItemizedInner` runs the full check just before the ok return: every share value is a non-negative safe integer, each row's items+tax+tip equals its total, the column sums equal the bill's subtotal, tax and tip, and `checkTotals` passes.\n  - Any violation throws, so the guarded wrapper returns the R-8 error result.\n- **D, name leng
… [shortened here: 1,046 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

