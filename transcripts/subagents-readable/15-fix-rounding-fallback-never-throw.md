# Subagent 15: Fix rounding fallback, never throw

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 20:53 UTC

Fix the itemized rounding in /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js and make the calculators never throw. Edit ONLY src/calc.js (no test/, docs/, other src files; no git).

Background: the current `breakdown()` (totals = distribute(totalCents, w), then greedy + augmenting placement of breakdown cents) throws "Rounding failed: could not place every cent" in ~0.4% of realistic bills, because R-4's fixed choice of which totals round up can make the breakdown infeasible. The product owner chose: in that case the odd cent of the TOTAL goes to the next person in the list who can take it. The spec is now in docs/calc-interface.md under calculateItemized → "Rounding (R-4 + R-4a) as one controlled rounding…" and "Never throw (R-8)", plus docs/user-stories.md R-4, R-4a, R-8, S-3.14, S-5.4–S-5.8. Read those first; they are authoritative.

Implement exactly:
1. Lexicographic controlled rounding with a feasibility oracle (see contract): variables decided in order — first the +1 of each person's TOTAL (people in list order; only people whose exact total isn't integral; exactly m of them end up 1), then the +1 of each CELL (parts items, tax, tip; people in list order; only eligible cells). For each variable try 1; keep it if the oracle says a valid completion exists, else 0. Oracle = max-flow with person lower/upper bounds via the two-phase trick in the contract (decided cells subtracted from supplies/bounds; undecided totals give the person an upper bound +1; decided-up totals raise both bounds). Use plain Numbers for the small flow graph (capacities are tiny); keep exact shares in BigInt.
2. When R-4's default (first m candidates) is feasible the result must be identical to the current outputs for: S-5.4 (totals 367/367/366; Ali 334/33, Sara 333/34, Omar 333/33), S-5.6 (434/433/433; Ali 334/34/66, Sara 333/33/67, Omar 333/33/67), S-5.7 (pizza bill: 1556/1556/1904; tax 111/110/134; tip 220/221/270).
3. Regression S-5.8 (4 people Ali, Sara, Omar, Lena; Item1 22.14 Omar+Lena; Item2 1.21 Ali+Sara+Lena; Item3 36.80 Sara; tax 4.33; tip 15 → bill 7350): totals 50/4546/1353/1401; items 41/3720/1107/1147; tax 3/268/80/82; tip 6/558/166/172.
4. Never throw (R-8): add MESSAGES.internalError = 'Something went wrong working out this split. Your entries are kept. Try changing a value.' Wrap the whole body of calculateEven and calculateItemized in try/catch → on any exception return { status: 'error', hint: MESSAGES.internalError, errors: {}, bill: null, shares: null, summary: null }. (Optionally console.error the exception.) Remove the old throwing paths or leave internal asserts that throw — they will be caught.

Verification (scripts in /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/, not in the project):
- An independent brute-force reference written by the orchestrator exists at /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/brute-ref.mjs: `bruteSplit(prices=[{cents, sharedBy:[personIndex]}], n, taxCents, tipCents)` → { totals, items, tax, tip } by enumerating all valid roundings and applying the lexicographic rule. Do NOT modify it. Compare your implementation against it on ≥ 20,000 random small bills (2–4 people, 1–4 items, random shares, realistic tax/tip; compute tipCents yourself as round-half-up of subtotal×bp/10000 or read it from bill.tipCents) — every field must match exactly. Report the count and any mismatch.
- 200,000 random realistic bills (2–8 people, 1–12 items, $1–$60, tax 5–11%, tip 0/15/18/20): status always 'ok' (never 'error'), rows sum to totals, columns to bill parts, every cell floor/floor+1, every total floor/ceil of exact. Also 50,000 large bills (up to 20 people × 100 items). Report max time per call.
- calculateItemized({ people: null }) and calculateEven(null) return status 'error' with the message (no throw).
- `npm test` from the project root — report the summary honestly (another agent is updating tests in parallel; list failures and their reason; do not edit tests).

Report: functions changed, verification numbers, npm test summary.

*2026-11-27 20:53 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; wc -l src/calc.js docs/calc-interface.md; grep -n "R-4\|R-8\|Never throw" docs/calc-interface.md | head -40; cat /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/brute-ref.mjs | head -80
```

<details><summary>Result: Bash</summary>

```
     395 src/calc.js
     256 docs/calc-interface.md
     651 total
105:- `distribute(amountCents, weights)`: implements R-4. `weights` is an array of non-negative
160:- **Rounding (R-4 + R-4a) as one controlled rounding of the people × {items, tax, tip}
188:    succeeds for the free problem. When R-4's first-listed choice of totals is feasible, the
189:    result is exactly R-4's totals. The fallback in R-4 ("the next person in the list who can
193:- **Never throw (R-8):** `calculateEven` and `calculateItemized` catch any internal
// Independent brute-force reference for the rounding rule (R-4 + R-4a, option 1). BigInt only.
export function bruteSplit(prices /* [{cents, sharedBy:[idx]}] */, n, taxCents, tipCents) {
  const S = prices.reduce((a, p) => a + BigInt(p.cents), 0n);
  // exact items share of person p as fraction num/den with den = L
  let L = 1n; const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  for (const p of prices) { const k = BigInt(p.sharedBy.length); L = (L * k) / gcd(L, k); }
  const w = Array(n).fill(0n);
  for (const p of prices) for (const i of p.sharedBy) w[i] += BigInt(p.cents) * (L / BigInt(p.sharedBy.length));
  const W = w.reduce((a, b) => a + b, 0n); // =
… [shortened here: 1,618 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; sed -n 150,215p docs/calc-interface.md; cat src/calc.js
```

<details><summary>Result: Bash</summary>

```
  `hintItemPrice`. An item with an empty price gets **no** errors at all, not even
  unassigned. Otherwise `parseMoney` errors apply, `0` gives `priceZero`, and a price with an
  empty `sharedBy` (or one whose ids are all unknown) gives `itemUnassigned`.
- **Sum of valid prices** above `MAX_CENTS` gives `itemsTooLarge` on the key `items`.
- **More than 20 people** gives `peopleMaxItem` on `people`. **More than 100 items** gives
  `itemsMax` on `items`. (The UI also stops you adding them.)
- **Items column:** each item's price is split equally among the people who shared it. The
  exact items share for person p is `Σ priceᵢ / kᵢ`. To keep it exact, set
  `L = lcm(all kᵢ)` (BigInt) and the weight `w_p = Σ priceᵢ × (L / kᵢ)` over the items p
  shares. Someone with no items has weight 0, so they owe $0.00 for everything.
- **Rounding (R-4 + R-4a) as one controlled rounding of the people × {items, tax, tip}
  matrix.** All arithmetic is BigInt.
  - Exact cell `x_pc = A_c × w_p / Σw`, where `A_items = subtotal`, `A_tax = taxCents` and
    `A_tip = tipCents`. Exact total `X_p = totalCents × w_p / Σw`.
  - `floor_pc = ⌊x_pc⌋`, `F_p = ⌊X_p⌋`. A cell may get +1 only if `x_pc` is not an integ
… [shortened here: 17,308 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; python3 - <<'EOF'
s=open('src/calc.js').read()
a=s.index('// R-4a: controlled rounding')
b=s.index('export function calculateItemized')
new='''// R-4 + R-4a: one lexicographic controlled rounding of the parts x people matrix.
// Variables are decided in order (totals' +1 by person, then cells by part, person);
// each is set to 1 when a feasibility oracle (max-flow with person bounds) says a
// valid completion still exists. Returns { totals, cells: [part][person] }.
function roundAll(amounts, weights, totalAmount) {
  const sumW = weights.reduce((a, w) => a + w, 0n);
  const n = weights.length;
  const nParts = amounts.length;
  const T = BigInt(totalAmount);
  const cellFloor = amounts.map((a) => weights.map((w) => Number((BigInt(a) * w) / sumW)));
  const cellElig = amounts.map((a) => weights.map((w) => (BigInt(a) * w) % sumW !== 0n));
  const totFloor = weights.map((w) => Number((T * w) / sumW));
  const totElig = weights.map((w) => (T * w) % sumW !== 0n);
  const k = amounts.map((a, c) => a - cellFloor[c].reduce((x, y) => x + y, 0));
  const base = weights.map((_, p) => {
    let r = totFloor[p];
    for (let c = 0; c < nParts; c++) r -= cellFloor[c][p];
    return r;
  });
  // State: 0 = no, 1 = yes, 2 = undecided (only for eligible variables).
  const totState = weights.map((_, p) => (totElig[p] ? 2 : 0));
  const cellState = amounts.map((_, c) => weights.map((_, p) => (cellElig[c][p] ? 2 : 0)));

  const feasible =
… [shortened here: 3,864 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
326:    let sumLo = 0;
329:      sumLo += lo[p];
331:    if (sumLo > need) return false;
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; S=/private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad
cat > $S/verify.mjs <<'EOF'
import { calculateItemized, calculateEven } from '/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js';
import { bruteSplit } from './brute-ref.mjs';
const R = (a,b)=>a+Math.floor(Math.random()*(b-a+1));
const names=['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T'];
function mk(n,ni,lo,hi,taxRange,tips){
  const people=names.slice(0,n).map((x,i)=>({id:'p'+i,name:x+i}));
  const items=[],prices=[];
  for(let i=0;i<ni;i++){const c=R(lo,hi);const k=R(1,n);const sh=[...Array(n).keys()].sort(()=>Math.random()-.5).slice(0,k).sort((a,b)=>a-b);
    items.push({id:'i'+i,priceText:(c/100).toFixed(2),sharedBy:sh.map(j=>'p'+j)});prices.push({cents:c,sharedBy:sh});}
  const sub=prices.reduce((a,p)=>a+p.cents,0);
  const taxC=Math.floor(sub*R(taxRange[0],taxRange[1])/100);
  const tip=tips[R(0,tips.length-1)];
  return {people,items,prices,sub,taxC,tip,input:{people,items,taxText:(taxC/100).toFixed(2),tip:{choice:String(tip)}}};
}
function check(b,r){
  if(r.status!=='ok') return 'status '+r.status;
  const t=r.shares.reduce((a,s)=>a+s.totalCents,0); if(t!==r.bill.totalCents) return 'sum total';
  for(const s of r.shares) if(s.itemsCents+s.taxCents+s.tipCents!==s.totalCents) return 'row';
  const col=(f)=>r.shares.reduce((a,s)=>a+s[f],0);
  if(col('itemsCents')!==r.bill.sub
… [shortened here: 1,508 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
brute compared 20000 mismatches 0
realistic 200000 bad 0 maxms 0.26
large 50000 bad 0 maxms 0.55
TypeError: Cannot read properties of null (reading 'subtotalText')
    at calculateEvenInner (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js:185:32)
    at guarded (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js:458:12)
    at calculateEven (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js:466:10)
    at file:///private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/verify.mjs:44:93
incomplete Add at least one item to see each share. error
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; cat > /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/s58.mjs <<'EOF'
import { calculateItemized as c } from '/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js';
const P=['Ali','Sara','Omar','Lena'].map((n,i)=>({id:'p'+i,name:n}));
const r=c({people:P,items:[{id:'a',priceText:'22.14',sharedBy:['p2','p3']},{id:'b',priceText:'1.21',sharedBy:['p0','p1','p3']},{id:'c',priceText:'36.80',sharedBy:['p1']}],taxText:'4.33',tip:{choice:'custom',customText:'15'}});
console.log(r.bill.totalCents,['totalCents','itemsCents','taxCents','tipCents'].map(f=>r.shares.map(s=>s[f]).join('/')).join(' | '));
console.log(c(null).status, c({people:null}).status);
EOF
node /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad/s58.mjs 2>&1 | grep -v "^    at"; npm test 2>&1 | tail -40
```

<details><summary>Result: Bash</summary>

```
7350 50/4546/1353/1401 | 41/3720/1107/1147 | 3/268/80/82 | 6/558/166/172
TypeError: Cannot read properties of null (reading 'people')
error incomplete
        3: 31680
        4: 35827
        5: 59042
      operator: 'deepStrictEqual'
      stack: |-
        TestContext.<anonymous> (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/edge-and-random.test.js:475:14)
        Test.runInAsyncScope (node:async_hooks:214:14)
        Test.run (node:internal/test_runner/test:1047:25)
        Suite.processPendingSubtests (node:internal/test_runner/test:744:18)
        Test.postRun (node:internal/test_runner/test:1173:19)
        Test.run (node:internal/test_runner/test:1101:12)
        async Promise.all (index 0)
        async Suite.run (node:internal/test_runner/test:1442:7)
        async Test.processPendingSubtests (node:internal/test_runner/test:744:7)
      ...
    # Subtest: RANDOM-ITEMIZED-WORST: nobody overpays by a cent or more (seed 424242, 20,000 bills)
    ok 3 - RANDOM-ITEMIZED-WORST: nobody overpays by a cent or more (seed 424242, 20,000 bills)
      ---
      duration_ms: 1964.091667
      type: 'test'
      ...
    1..3
not ok 19 - random end-to-end properties
  ---
… [shortened here: 343 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; npm test 2>&1 | grep -B1 -A12 "^ *not ok" | grep -E "not ok|error:|message|expected|actual" | head -40
```

<details><summary>Result: Bash</summary>

```
    not ok 3 - S-3.14 R-8: calculateItemized with malformed input (people: null) returns the internal error and does not throw
      error: |-
        + actual - expected
    not ok 4 - S-3.14 R-8: calculateItemized with malformed input (items: null) returns the internal error and does not throw
      error: |-
        + actual - expected
    not ok 7 - S-3.14 R-8: calculateItemized with malformed input (item sharedBy: null) returns the internal error and does not throw
      error: |-
    not ok 8 - S-3.14 R-8: calculateItemized with malformed input (tip: null) returns the internal error and does not throw
      error: |-
    not ok 11 - S-3.14 R-8: calculateEven with a null tip returns the internal error and does not throw
      error: |-
not ok 17 - S-5.8 regression bill and S-3.14 never throw
  error: '5 subtests failed'
    not ok 2 - RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 50,000 bills)
      error: |-
        + actual - expected
not ok 19 - random end-to-end properties
  error: '1 subtest failed'
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; grep -n "malformed" -B25 test/*.js | grep -n "null\|undefined\|tip" | head -30; npm test 2>&1 | grep -A25 "RANDOM-ITEMIZED: every column" | head -40
```

<details><summary>Result: Bash</summary>

```
56:test/calc.test.js-1589-    assert.equal(r.hint, null);
61:test/calc.test.js-1594-    assert.deepEqual(r.shares.map((s) => s.tipCents), [6, 558, 166, 172]);
74:test/calc.test.js-1607-    assert.equal(r.bill, null, label);
75:test/calc.test.js-1608-    assert.equal(r.shares, null, label);
76:test/calc.test.js-1609-    assert.equal(r.summary, null, label);
83:test/calc.test.js-1623-    'an item object is null': {
85:test/calc.test.js-1625-      tip: tip(0),
87:test/calc.test.js-1627-      items: [null],
88:test/calc.test.js-1628-      payerId: null,
90:test/calc.test.js-1630-    'item sharedBy: null': {
92:test/calc.test.js-1632-      tip: tip(0),
94:test/calc.test.js-1634-      items: [{ id: 'i', name: 'X', priceText: '5.00', sharedBy: null }],
95:test/calc.test.js-1635-      payerId: null,
97:test/calc.test.js-1637-    'tip: null': {
99:test/calc.test.js-1639-      tip: null,
102:test/calc.test.js-1642-      payerId: null,
104:test/calc.test.js-1644-    'whole input null': null,
    # Subtest: RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 50,000 bills)
    not ok 2 - RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 50,000 bills)
      ---
      dura
… [shortened here: 633 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; python3 - <<'EOF'
s=open('src/calc.js').read()
s=s.replace("""function parseTip(tip, errors) {
""","""function parseTip(tip, errors) {
  if (tip === null) throw new Error('tip is null');
""")
s=s.replace("""  const people = input.people ?? [];
  const items = input.items ?? [];""","""  const people = input.people === undefined ? [] : input.people;
  const items = input.items === undefined ? [] : input.items;
  if (!Array.isArray(people) || !Array.isArray(items)) throw new Error('people and items must be arrays');""")
s=s.replace("(it.sharedBy ?? []).filter","(it.sharedBy === undefined ? [] : it.sharedBy).filter")
open('src/calc.js','w').write(s)
EOF
cd /private/tmp/claude-501/-Users-ahsanarif-Git-KC/82cf667d-1511-4796-8b77-7a513d7bce1b/scratchpad; node s58.mjs 2>&1 | grep -v "^ *at\|TypeError\|Error:"; node verify.mjs 20000 200000 50000 2>&1 | grep -v "^ *at"|head; cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; npm test 2>&1 | grep -E "^# |^ *not ok"
```

<details><summary>Result: Bash</summary>

```
7350 50/4546/1353/1401 | 41/3720/1107/1147 | 3/268/80/82 | 6/558/166/172
error error
brute compared 20000 mismatches 0
realistic 200000 bad 0 maxms 0.30
large 50000 bad 0 maxms 0.58
Error: people and items must be arrays
Error: people and items must be arrays
TypeError: Cannot read properties of null (reading 'subtotalText')
error Something went wrong working out this split. Your entries are kept. Try changing a value. error
# Error: people and items must be arrays
#     at calculateItemizedInner (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js:358:62)
#     at guarded (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js:460:12)
#     at Module.calculateItemized (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js:472:10)
#     at file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js:1651:18
#     at getActual (node:assert:530:5)
#     at Function.doesNotThrow (node:assert:696:32)
#     at TestContext.<anonymous> (file:///Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/test/calc.test.js:1650:14)
#     at Test.runInAsyncScope (node:async_hooks:214:14)
#     at Test.run (node:internal/test_runner/test:1047:25)
# 
… [shortened here: 7,968 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; sed -i '/    console.error(e);/d; s/  } catch (e) {/  } catch {/' src/calc.js; npm test 2>&1 | grep -E "^# (tests|pass|fail)|^ *not ok"
```

<details><summary>Result: Bash</summary>

```
sed: 1: "src/calc.js
": unterminated substitute pattern
    not ok 2 - RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 50,000 bills)
not ok 19 - random end-to-end properties
# tests 186
# pass 185
# fail 1
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; grep -v '^    console.error(e);$' src/calc.js > /tmp/x.$$ && cat /tmp/x.$$ > src/calc.js && rm /tmp/x.$$; sed -i '' 's/  } catch (e) {/  } catch {/' src/calc.js; tail -14 src/calc.js; npm test 2>&1 | grep -E "^# (tests|pass|fail)|^ *not ok"
```

<details><summary>Result: Bash</summary>

```
  try {
    return fn(input);
  } catch {
    return result('error', MESSAGES.internalError, {});
  }
}

export function calculateEven(input) {
  return guarded(calculateEvenInner, input);
}

export function calculateItemized(input) {
  return guarded(calculateItemizedInner, input);
}
    not ok 2 - RANDOM-ITEMIZED: every column and row adds up (seed 987654321, 50,000 bills)
not ok 19 - random end-to-end properties
# tests 186
# pass 185
# fail 1
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "The rounding fix is in and the calculators no longer throw. I edited only `/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/calc.js`. `npm test` has 185 of 186 passing; the one failure is a stale assertion in `test/edge-and-random.test.js` (details below).\n\n**What changed in `src/calc.js`**\n- `breakdown()` (the greedy-plus-augmenting placement that threw) is replaced by `roundAll(amounts, weights, totalAmount)`. It returns `{ totals, cells }`.\n  - It decides the +1 of each total in list order, then each cell (items, tax, tip; people in list order), keeping a +1 only if the oracle says a valid completion exists.\n  - The oracle is the two-phase max-flow from the contract. Exact shares stay in BigInt and the flow graph uses plain Numbers.\n  - `calculateItemized` now calls `roundAll` instead of `distribute` plus `breakdown`. `distribute` is untouched and still exported and used by `calculateEven`.\n- `MESSAGES.internalError` is added with the exact text you gave.\n- `calculateEven` and `calculateItemized` are now thin wrappers around the old bodies (renamed `calculateEvenInner` and `calculateItemizedInner`). The wrapper catches any exception and returns `{ status: 'error', hint: MESSAGES.internalError, errors: {}, bill: null, shares: null, summary: null }`. I left out `console.error` because it flooded the test output.\n- The existing tests expect null inputs to give the error result, so I made malformed input throw internally, which the wrapper turns in
… [shortened here: 2,228 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

