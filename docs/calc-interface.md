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
- **Pure functions only**, with no globals and no I/O.

## Exported constants

```js
export const LIMITS = {
  MAX_CENTS: 100_000_000,      // $1,000,000.00 per amount and for the item total
  EVEN_MAX_PEOPLE: 50,
  ITEM_MAX_PEOPLE: 20,
  MAX_ITEMS: 100,
  MAX_NAME_LENGTH: 30,
  MAX_TIP_BP: 10_000,          // 100%
};
export const TIP_PRESETS = [0, 15, 18, 20];   // percent; 0 is labelled "No tip"
export const DEFAULT_TIP_PERCENT = 18;

export const MESSAGES = {
  moneyFormat:      'Enter an amount like 42.50.',
  moneyNegative:    "Amount can't be negative.",
  tooManyDecimals:  'Use no more than 2 decimal places.',
  moneyTooLarge:    'Amount must be $1,000,000.00 or less.',
  subtotalZero:     'Subtotal must be more than $0.00.',
  taxOverSubtotal:  "Tax can't be more than the subtotal.",
  priceZero:        'Price must be more than $0.00.',
  itemsTooLarge:    'Items add up to more than $1,000,000.00.',
  tipFormat:        'Enter a tip percentage like 18.',
  tipNegative:      "Tip can't be negative.",
  tipTooLarge:      "Tip can't be more than 100%.",
  peopleFormat:     'Enter a whole number of people, like 4.',
  peopleMin:        'There must be at least 1 person.',
  peopleMaxEven:    'Up to 50 people can share a bill.',
  peopleMaxItem:    'Up to 20 people can split by item.',
  itemsMax:         'Up to 100 items.',
  itemUnassigned:   'Choose who shared this item.',
  nameDuplicate:    'Each person needs a different name.',
  nameTooLong:      'Keep names to 30 characters or fewer.',
  hintEven:         'Enter the subtotal and number of people to see each share.',
  hintNoItems:      'Add at least one item to see each share.',
  hintItemPrice:    'Enter a price for each item to see each share.',
  hintFix:          'Fix the highlighted fields to see the split.',
  internalError:    'Something went wrong working out this split. Your entries are kept. Try changing a value.',
};
```

## Parsing

Every parser returns one of the following:

```js
{ status: 'empty' }
{ status: 'ok', value }
{ status: 'error', message }   // message is one of MESSAGES
```

### `parseMoney(text) → cents`  (S-3)
- Trim surrounding whitespace. An empty result gives `empty`.
- A leading `-` (after trimming, optionally after `$`) gives `moneyNegative`.
- An optional leading `$` is allowed.
- The number is either plain digits (`1234`) or correctly grouped thousands
  (`1,234` and `12,345,678`, where every group after the first has exactly 3 digits). It may be
  followed by `.` and decimals. `.5` and `5.` are allowed. There must be at least one digit.
- More than 2 decimal digits (on an otherwise well-formed number) gives `tooManyDecimals`.
- Anything else gives `moneyFormat`. This includes `abc`, `12.3.4`, `1,23`, `1e5`,
  `Infinity`, `NaN`, `0x10` and `1 000`.
- A value above `MAX_CENTS` gives `moneyTooLarge`. This must also work for huge digit strings
  like `99999999999999999999`, so compare by digit count or with BigInt, never with floats.
- `0` is valid (cents `0`). Callers apply the "must be more than $0.00" rules.

### `parseTipPercent(text) → basis points`  (S-2)
- Trim. An empty result gives `error` with `tipFormat`, because a Custom tip must be filled in.
- A leading `-` gives `tipNegative`.
- Digits with an optional `.` and decimals are allowed. More than 2 decimals gives
  `tooManyDecimals`. Anything else gives `tipFormat`. A `%` suffix is allowed and stripped.
- A value above 100 gives `tipTooLarge`. `0` and `100` are valid.

### `parsePeopleCount(text, max) → integer`  (S-1)
- Trim. An empty result gives `empty`.
- Anything that is not a whole number gives `peopleFormat`. This covers `2.5`, `abc`, `-3`,
  `1e1` and `+4`. (`-3` gives `peopleFormat`, as stated in S-1 criterion 8.)
- `0` gives `peopleMin`. A value above `max` gives `peopleMaxEven` if `max === 50`, otherwise
  `peopleMaxItem`. Leading zeros like `04` are accepted as 4.

## Arithmetic helpers

- `tipCents(subtotalCents, tipBp)`: the tip rounded half-up,
  `Math.floor((subtotalCents * tipBp + 5000) / 10000)`. Use BigInt if the product could pass
  2^53. The maximum is 1e8 × 1e4 = 1e12, so `Number` is safe. (R-2)
- `distribute(amountCents, weights)`: implements R-4. `weights` is an array of non-negative
  `BigInt`s with a sum above 0. The exact share is `amount × wᵢ / Σw`. Take the floor of each
  share. Then hand out the leftover cents, one each, to the **first listed** entries whose
  exact share is not a whole number of cents. The result is an array of integer cents that
  adds up exactly to `amountCents`. An entry with weight 0 always gets 0.
- `formatMoney(cents)` → `"$1,234.56"`. Thousands get commas and there are always 2 decimals.
  `cents` must be a non-negative safe integer. Anything else (negative, fractional, `NaN`,
  `null`, a string) **throws a `RangeError`**, so a bad value can never be displayed as a
  garbled amount like `$-50.-99`. Inside the calculators this becomes the R-8 error result.
- `formatPercent(bp)` → `"18%"`, `"17.5%"`, `"17.55%"` or `"0%"`, with no trailing zeros.

## Tip input shape (shared by both tabs)

```js
tip = { choice: 0 | 15 | 18 | 20 | 'custom', customText: string }
```

`choice` must be exactly one of `TIP_PRESETS` (a number) or the string `'custom'`. A missing
tip object, a missing choice, or any other value (`'abc'`, `150`, `-50`, `'15'`) is a
programming error. It **throws internally**, so the calculator returns the R-8 error result.
It is never silently replaced with 18%.

## `calculateEven(input)`  (S-1, S-2, S-3, S-5, S-6, S-7)

```js
input = {
  subtotalText: string,
  taxText: string,
  tip,                       // see above
  peopleText: string,
  payerIndex: number | null, // 0-based; ignored (treated as null) if >= the number of people
}
```

## `calculateItemized(input)`  (S-2 to S-7)

```js
input = {
  taxText: string,
  tip,
  people: [{ id: string, name: string }],                  // in list order
  items:  [{ id: string, name: string, priceText: string, sharedBy: string[] /* person ids */ }],
  payerId: string | null,    // ignored if it doesn't match a person
}
```

- **Display name** for person i (0-based) is `name.trim()` if that is not empty, otherwise
  `Person ${i + 1}`.
- **Name errors:** if the trimmed name is longer than 30 characters, `nameTooLong`.
  Characters are counted as the user sees them (grapheme clusters, using `Intl.Segmenter`;
  if that is unavailable, Unicode code points via `[...name].length`). An emoji or an
  accented letter typed as a letter plus a combining mark counts as one. If the
  display name matches an *earlier* person's display name, ignoring case, `nameDuplicate` (on
  the later person only).
- **Price per item:** empty is not an error, but the result is `incomplete` with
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
  - `floor_pc = ⌊x_pc⌋`, `F_p = ⌊X_p⌋`. A cell may get +1 only if `x_pc` is not an integer, and
    a total may get +1 only if `X_p` is not an integer.
  - Leftover cents per part are `k_c = A_c − Σ_p floor_pc`. The number of totals to round up
    is `m = totalCents − Σ_p F_p`.
  - **Choice rule (lexicographic):** among all valid roundings (every cell `floor_pc` or
    `floor_pc+1`, columns summing to `A_c`, each row summing to its total, each total `F_p`
    or `F_p+1`), choose the one whose rounded-up *totals* come first in list order. If
    there are several, choose the one whose bumped *cells* come first, in the order items
    (people in list order), then tax, then tip.
  - **Algorithm:** decide one variable at a time, in that order: first each total's +1,
    for people in list order; then each cell's +1, for parts items, tax, tip and people in
    list order. Set each variable to 1 if a valid completion still exists, otherwise 0. The
    feasibility oracle is a max-flow:
    - source → part c, capacity = the part's remaining leftover cents;
    - part c → person p, capacity 1 for each still-undecided eligible cell;
    - person p → sink, with a lower bound of the cents p must still receive and an upper
      bound of what p may still receive.
    - Handle cells already decided as 1 by subtracting them from both the part's supply
      and the person's bounds.
    - Check the lower bounds in two phases: first max-flow with person → sink capacity set
      to the lower bound, which must saturate. Then raise the capacities to the upper bound
      and keep augmenting until the flow equals `Σ k_c`. Edges into the sink never lose
      flow when augmenting, so the lower bounds stay met.
  - A valid rounding always exists (controlled-rounding theorem), so the oracle always
    succeeds for the free problem. When R-4's first-listed choice of totals is feasible, the
    result is exactly R-4's totals. The fallback in R-4 ("the next person in the list who can
    take it") is the lexicographic rule above.
  - Sizes are tiny (≤ 20 people × 3 parts), so ~80 oracle calls cost well under a
    millisecond.
- **Final self-check:** before returning `status: 'ok'`, `calculateItemized` verifies:
  every row's items + tax + tip equals its total; each column sums to the subtotal, tax and
  tip; the totals sum to the bill total; and every amount is a non-negative integer. Any
  violation throws internally and becomes the R-8 error result, so a rounding bug can never
  show wrong numbers. `calculateEven` checks that its totals sum to the bill total.
- **Never throw (R-8):** `calculateEven` and `calculateItemized` catch any internal
  exception and return `{ status: 'error', hint: MESSAGES.internalError, errors: {}, bill:
  null, shares: null, summary: null }`, with
  `MESSAGES.internalError = 'Something went wrong working out this split. Your entries are
  kept. Try changing a value.'`. The UI also wraps its compute-and-render step in try/catch
  and shows the same message in the results area.

## Return value (both functions)

```js
{
  status: 'ok' | 'incomplete' | 'invalid' | 'error',
  hint: string | null,        // incomplete: hintEven / hintNoItems / hintItemPrice; invalid: hintFix; error: internalError; ok: null
  errors: { [fieldKey]: message },   // empty object unless invalid
  bill: { subtotalCents, taxCents, tipBp, tipCents, totalCents } | null,   // only when ok
  shares: [{ key, name, itemsCents, taxCents, tipCents, totalCents, isPayer }] | null, // ok only, list order
  summary: string | null,     // ok only; exact text per S-6 / S-7, lines joined with '\n', no trailing newline
}
```

**Field keys:** `subtotal`, `tax`, `tipCustom`, `people`, `items`, `name:<personId>`,
`price:<itemId>` and `sharedBy:<itemId>`.

**Status rules:**
1. Collect every error that applies. If there are any, the status is `invalid` with `hintFix`.
   Errors are shown even when other fields are empty.
2. If there are no errors and a required value is missing, the status is `incomplete`.
   - Even: subtotal or people is empty, giving `hintEven`.
   - Itemized: there are no items (`hintNoItems`), or some item price is empty
     (`hintItemPrice`). If both apply, `hintNoItems` takes priority.
3. Otherwise the status is `ok`.

**Cross-field checks** (run only when both values parsed correctly):
- Even: a subtotal of `0` gives `subtotalZero` on `subtotal`.
- Both tabs: tax above the subtotal gives `taxOverSubtotal` on `tax`. Tax equal to the
  subtotal is fine. On the itemized tab the subtotal is the sum of the prices, and this check
  is skipped unless every price is valid.
- Tax empty means 0. The tip is only parsed when `choice === 'custom'`, using
  `parseTipPercent(customText)` on the key `tipCustom`. Otherwise `tipBp = choice * 100`.

**Even shares:** `totals = distribute(totalCents, [1n, 1n, …])`, which distributes the bill
total directly, so $100.00 / 3 gives 33.34 / 33.33 / 33.33. The keys are `p1`, `p2`, … and
the names are `Person 1`, `Person 2`, …. On the even tab, `itemsCents`, `taxCents` and
`tipCents` are `null`, because only the total is split.

**Itemized shares:** the key is the person's `id`, and the name is their display name.

## Summary text (exact; see S-6 and S-7)

```
Bill total: {total}
Subtotal {subtotal} + tax {tax} + tip {tip} ({percent})
```
Then, **with no payer**, one line per person in list order:
- Even: `{name} owes {total}`
- Itemized: `{name} owes {total} (items {items}, tax {tax}, tip {tip})`

**With a payer:**
- `{payer} paid the bill.`
- One line per *other* person in list order: `{name} owes {payer} {total}` on the even tab,
  with ` (items …, tax …, tip …)` added on the itemized tab.
- Last line: `{payer} gets back {bill total − payer's total} in total.` If there are no other
  people, the last line is instead `Nobody else owes anything.`, and there is no "gets back"
  line.
