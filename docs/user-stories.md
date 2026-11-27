# User Stories with Acceptance Criteria

Every story names the job it serves ([jobs-to-be-done.md](jobs-to-be-done.md)), and every job
names its role ([app-roles.md](app-roles.md)).

| Story | Role  | Serves | Summary | Status |
|-------|-------|--------|---------|--------|
| S-1 | Payer | J-2      | Split the bill evenly | Implemented |
| S-2 | Payer | J-1      | Add a tip on the pre-tax subtotal | Implemented |
| S-3 | Payer | J-1      | Clear messages for invalid amounts | Implemented |
| S-4 | Diner | J-4      | Split by item, including shared items | Implemented |
| S-5 | Diner | J-5      | See how each share was worked out | Implemented |
| S-6 | Payer | J-3      | "Who owes what" summary, ready to copy and send | Implemented |
| S-7 | Payer | J-1, J-3 | Say who paid, so the summary reads "owes Ali" | Implemented |
| S-8 | Payer | J-1      | Keep my entries if the page reloads | Not implemented |
| S-9 | Diner | J-5      | See which items make up my share | Not implemented |
| S-10 | Payer | J-2     | Fill in items from a photo of the receipt | Not implemented |

## Rules that apply to every story

These rules are referenced by the acceptance criteria below.

- **R-1 Money.** All amounts are US dollars with 2 decimal places, shown as `$1,234.56`. All
  calculations are done in whole cents, so floating-point rounding never shows up in a result.
- **R-2 Tip.** The tip is a percentage of the **pre-tax subtotal**, rounded half-up to the
  nearest cent (for example, $1.845 becomes $1.85).
- **R-3 Bill total** = subtotal + tax + tip.
- **R-4 Odd cents.** When an amount can't be divided exactly, each person's share is first
  rounded down to the cent. The cents left over go, one each, to the **first people listed**
  (skipping anyone whose share was already an exact number of cents). Splitting $100.00 three
  ways therefore gives $33.34 / $33.33 / $33.33. Every share is within one cent of the exact
  share, and the shares always add up to exactly the amount being split.
- **R-5 Results update as you type.** There is no Calculate button. If any input is invalid,
  no shares are shown, so a result never appears next to an error.
- **R-6 Limits.** Any single amount (subtotal, tax, item price) can be at most $1,000,000.00.
  "Split evenly" allows 1 to 50 people. "Split by item" allows 1 to 20 people and up to
  100 items.
- **R-7 Two tabs, one bill.** The app has two tabs: **Split evenly** (selected when the app
  opens) and **Split by item**. Both describe the same bill, so the tax and tip are shared
  between the tabs. Everything else (the subtotal and number of people in "Split evenly", the
  people and items in "Split by item") belongs to its own tab and is kept when you switch
  away and back. The results always show the tab that is currently selected.

---

## S-1: Split the bill evenly

**Serves J-2 · Role: Payer · Status: Implemented**

> As a Payer, I want to enter the subtotal, tax, tip and number of people and see an equal
> share for each person, so that I can settle a simple meal in seconds.

Acceptance criteria (the "Split evenly" tab, which is selected when the app opens):

1. Given subtotal `100.00`, tax empty, tip "No tip" and people `4`, then Person 1 to
   Person 4 each owe **$25.00** and the bill total is **$100.00**.
2. Given subtotal `100.00`, tax empty, tip "No tip" and people `3`, then Person 1 owes
   **$33.34**, Person 2 owes **$33.33** and Person 3 owes **$33.33**, and the shares add up to
   **$100.00** (R-4).
3. Given subtotal `80.00`, tax `6.40`, tip "18%" and people `4`, then the tip is
   **$14.40**, the bill total is **$100.80**, and each person owes **$25.20**.
4. Given people `1`, then Person 1 owes the whole bill total.
5. Given subtotal `0.01`, tax empty, tip "No tip" and people `3`, then the shares are
   **$0.01**, **$0.00** and **$0.00**.
6. Given subtotal `1000000`, tax empty, tip "20%" and people `3`, then the tip is
   **$200,000.00**, the bill total is **$1,200,000.00**, and each person owes **$400,000.00**.
7. Given the result from criterion 3 is shown, when I change people from `4` to `5`, then
   without pressing any button each person owes **$20.16**.
8. Given people is `2.5`, `abc` or `-3`, then I see "Enter a whole number of people, like 4."
   next to the field, and no shares are shown.
9. Given people is `0`, then I see "There must be at least 1 person." Given people is `51`,
   then I see "Up to 50 people can share a bill." Given people is `50`, then 50 shares are
   shown with no error.
10. Given the error from criterion 8 is shown, when I change people to `2` (with the inputs
    from criterion 3), then the message disappears and each person owes **$50.40**.
11. Given the app has just opened, with subtotal and people empty, then no error is shown,
    and the results area says "Enter the subtotal and number of people to see each share."

---

## S-2: Add a tip on the pre-tax subtotal

**Serves J-1 · Role: Payer · Status: Implemented**

> As a Payer, I want to add a tip as a percentage, either a common one or my own, so that the
> amount I collect covers the tip I left as well as the meal.

Acceptance criteria (both tabs):

1. Given the app has just opened, then the tip choices are No tip, 15%, 18%, 20% and
   Custom, and **18%** is selected.
2. Given subtotal `50.00`, tax `4.00` and tip "20%", then the tip is **$10.00**, worked
   out on the $50.00 subtotal and not on $54.00, and the bill total is **$64.00** (R-2).
3. Given subtotal `10.25`, tax empty and tip "18%", then the tip is **$1.85**
   ($1.845 rounded half-up) and the bill total is **$12.10**.
4. Given subtotal `0.02` and tip "15%", then the tip is **$0.00** ($0.003 rounds down).
5. Given subtotal `40.00`, tip "Custom" and custom percentage `17.5`, then the tip is
   **$7.00**.
6. Given tip "No tip", then the tip line shows **$0.00**.
7. Given tip "Custom" and custom percentage `100`, then the tip equals the subtotal and no
   error is shown.
8. Given tip "Custom" and custom percentage:
   - `100.01`, then I see "Tip can't be more than 100%."
   - `-5`, then I see "Tip can't be negative."
   - `abc` or empty, then I see "Enter a tip percentage like 18."
   - `17.555`, then I see "Use no more than 2 decimal places."

   In every case, no shares are shown.
9. Given an error from criterion 8 is shown, when I choose "15%", then the message disappears
   and the shares are shown with a 15% tip.

---

## S-3: Clear messages for invalid amounts

**Serves J-1 · Role: Payer · Status: Implemented**

> As a Payer, I want the app to tell me clearly when an amount I typed is wrong, so that I
> never send people amounts that were based on a typo.

These rules apply to every money field: the subtotal, the tax, and each item price in
"Split by item".

1. Given an amount of `1234.5`, `$1,234.50`, ` 1234.50 ` (with spaces) or `1,234.5`, then it is
   accepted as **$1,234.50**. Given `.5`, then it is accepted as **$0.50**.
2. Given an amount of `12.345`, then I see "Use no more than 2 decimal places."
3. Given an amount of `-5`, then I see "Amount can't be negative."
4. Given an amount of `abc`, `12.3.4`, `1,23`, `1e5` or `Infinity`, then I see
   "Enter an amount like 42.50."
5. Given an amount of `1000000.01` or `99999999999999999999`, then I see
   "Amount must be $1,000,000.00 or less." Given `1000000.00`, then no error is shown.
6. Given subtotal `0`, then I see "Subtotal must be more than $0.00."
7. Given tax is empty, then the tax counts as **$0.00** and no error is shown.
8. Given subtotal `20.00` and tax `25.00`, then I see "Tax can't be more than the subtotal."
   Given tax `20.00`, then no error is shown.
9. Given a valid result is shown, when I change any field to an invalid value, then the
   message appears next to that field, the field is marked as invalid, all shares disappear,
   and the results area says "Fix the highlighted fields to see the split." (R-5)
10. Given the state from criterion 9, when I correct the field, then the message and the
    marking disappear and the shares come back, worked out from the corrected value.
11. Given the app has just opened, then every field says what kind of value it expects
    before I type anything:
    - Subtotal, Tax and each item Price show a `$` sign at the start of the field and the
      placeholder `0.00`.
    - Under Subtotal: "Before tax and tip, in dollars."
    - Under Tax: "The tax amount in dollars from your receipt, not a percentage."
    - Under Tip: "A percentage of the subtotal before tax."
    - Under Number of people: "A whole number from 1 to 50."
    - The Custom tip field shows a `%` sign at the end.
12. Given a field has a hint, then a screen reader reads the hint with the field
    (`aria-describedby` includes the hint), and when the field also has an error, it reads
    both the hint and the error.
13. Given the `$` sign shown in a money field, when I also type `$` myself (for example
    `$12.50`), then the amount is still accepted as **$12.50**.

---

## S-4: Split by item, including shared items

**Serves J-4 · Role: Diner · Status: Implemented**

> As a Diner, I want each person to pay for the items they had, with shared items split only
> among the people who shared them, so that I don't pay for other people's orders.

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
5. Given an item with a price but no one chosen, then I see "Choose who shared this item."
   on that item, and no shares are shown.
6. Given an item price of `0`, then I see "Price must be more than $0.00." Other invalid
   prices show the messages from S-3.
7. Given two people named `Ali` and ` ali ` (case and spaces differ), then I see
   "Each person needs a different name."
8. Given a name of 31 characters, then I see "Keep names to 30 characters or fewer."
9. Given a person's name is left blank, then they appear in the results as "Person N",
   where N is their position in the list.
10. Given only Omar was chosen for Pizza, when I remove Omar, then Pizza shows
    "Choose who shared this item."
11. Given there is only one person, then I can't remove them. Given there are 20 people,
    then I can't add another, and I see "Up to 20 people can split by item." Given there are
    100 items, then I can't add another, and I see "Up to 100 items."
12. Given items that add up to more than $1,000,000.00, then I see
    "Items add up to more than $1,000,000.00." and no shares are shown.
13. Given items that add up to `20.00` and tax `25.00`, then I see
    "Tax can't be more than the subtotal."
14. Given no items have been added yet, then the results area says
    "Add at least one item to see each share."
15. Given I entered subtotal `50.00`, people `3`, tax `8.00` and tip "20%" on the
    "Split evenly" tab, when I select the "Split by item" tab, then tax is still `8.00` and
    tip is still "20%" (R-7). When I select "Split evenly" again, subtotal `50.00` and people
    `3` are still there.
16. Given people and items entered on the "Split by item" tab, when I select "Split evenly"
    and then "Split by item" again, then the same people, items and choices of who shared
    each item are still there.
17. Given I have just added an item and not yet entered its price, then no error is shown on
    that item, and the results area says "Enter a price for each item to see each share."

---

## S-5: See how each share was worked out

**Serves J-5 · Role: Diner · Status: Implemented**

> As a Diner, I want to see my share broken down into items, tax and tip, with totals that
> match the bill, so that I can check the amount before I pay it.

1. Given any valid split, then the results show the bill's subtotal, tax, tip (with its
   percentage) and bill total.
2. Given a valid "Split by item" result, then each person's row shows their items share,
   tax share, tip share and total, and each row's total equals the sum of its three parts.
3. Given a valid "Split by item" result, then a totals row shows the sum of each column. The
   items column adds up to the subtotal, the tax column to the tax, the tip column to the tip,
   and the total column to the bill total.
4. Given people Ali, Sara and Omar, one item `10.00` shared by all three, tax `1.00` and tip
   "No tip", then the items shares are **$3.34 / $3.33 / $3.33**, the tax shares are
   **$0.34 / $0.33 / $0.33**, and the totals are **$3.68 / $3.66 / $3.66**, which add up to
   **$11.00**. Each column is rounded on its own under R-4.
5. Given any valid result, then the results show "Shares add up to the bill total: $X", where
   $X equals the bill total.

---

## S-6: "Who owes what" summary, ready to copy and send

**Serves J-3 · Role: Payer · Status: Implemented**

> As a Payer, I want a short "Who owes what" summary at the end of the results that I can
> copy in one go, so that I can paste it into the group chat instead of messaging each person.

1. Given a valid result on either tab, then the results end with a section headed
   "Who owes what". It shows the summary text, one line per person in list order, and a
   "Copy summary" button below it.
2. Given the valid "Split evenly" result from S-1 criterion 3, then the summary reads exactly
   as follows, and when I press "Copy summary" the clipboard contains exactly the same text:
   ```
   Bill total: $100.80
   Subtotal $80.00 + tax $6.40 + tip $14.40 (18%)
   Person 1 owes $25.20
   Person 2 owes $25.20
   Person 3 owes $25.20
   Person 4 owes $25.20
   ```
3. Given the valid "Split by item" result from S-4 criterion 1, then the summary reads
   exactly as follows, and the clipboard receives the same text:
   ```
   Bill total: $44.00
   Subtotal $40.00 + tax $4.00 + tip $0.00 (0%)
   Ali owes $33.00 (items $30.00, tax $3.00, tip $0.00)
   Sara owes $11.00 (items $10.00, tax $1.00, tip $0.00)
   ```
4. Given the summary is shown, when I change any input to another valid value, then the
   summary updates at once to match the new shares.
5. Given the copy succeeded, then I see "Copied to clipboard" next to the button.
6. Given the browser blocks clipboard access, when I press "Copy summary", then I see the
   message "Couldn't copy automatically. Select the text above and copy it.", and the summary
   text stays visible so I can select it.
7. Given no valid result (an error, or required fields still empty), then the
   "Who owes what" section is not shown.

---

## S-7: Say who paid

**Serves J-1 and J-3 · Role: Payer · Status: Implemented**

> As a Payer, I want to mark which person paid, so that the summary reads "Sara owes Ali
> $11.00", my own share isn't listed as money to collect, and I can see the total I should
> get back.

Each tab has its own "Who paid?" choice, because the people differ between tabs. The
choices are "Not chosen" followed by each person: Person 1 to Person N on "Split evenly", and
each person's name (or "Person N" if blank) on "Split by item". "Not chosen" is selected
when the app opens, and the summary is then exactly as in S-6.

1. Given the valid "Split evenly" result from S-1 criterion 3 and "Who paid?" set to
   Person 1, then the summary reads exactly:
   ```
   Bill total: $100.80
   Subtotal $80.00 + tax $6.40 + tip $14.40 (18%)
   Person 1 paid the bill.
   Person 2 owes Person 1 $25.20
   Person 3 owes Person 1 $25.20
   Person 4 owes Person 1 $25.20
   Person 1 gets back $75.60 in total.
   ```
2. Given the valid "Split by item" result from S-4 criterion 1 and "Who paid?" set to Ali,
   then the summary reads exactly:
   ```
   Bill total: $44.00
   Subtotal $40.00 + tax $4.00 + tip $0.00 (0%)
   Ali paid the bill.
   Sara owes Ali $11.00 (items $10.00, tax $1.00, tip $0.00)
   Ali gets back $11.00 in total.
   ```
3. Given "Who paid?" is set, then the payer's row in the results is marked "Paid the bill",
   and their own share is still shown, so the columns still add up to the bill (S-5).
4. Given people `1` on "Split evenly" and "Who paid?" set to Person 1, then the summary's
   last two lines are "Person 1 paid the bill." and "Nobody else owes anything."
5. Given "Who paid?" is set to Person 4 on "Split evenly", when I change people to `3`, then
   "Who paid?" goes back to "Not chosen".
6. Given "Who paid?" is set to Omar on "Split by item", when I rename Omar to `Omar K`, then
   "Who paid?" still selects him, now shown as "Omar K". When I remove Omar, then "Who paid?"
   goes back to "Not chosen".
7. Given "Who paid?" is set, when I change any amount, then the "owes" lines and the
   "gets back" total update at once.

## Not implemented (next candidates)

### S-8: Keep my entries if the page reloads

**Serves J-1 · Role: Payer · Status: Not implemented**

> As a Payer, I want my entries kept if I accidentally refresh or close the page, so that I
> don't have to type the receipt in again.

### S-9: See which items make up my share

**Serves J-5 · Role: Diner · Status: Not implemented**

> As a Diner, I want to see the names of the items included in my share, so that I can check
> that I wasn't charged for someone else's order.

### S-10: Fill in items from a photo of the receipt

**Serves J-2 · Role: Payer · Status: Not implemented**

> As a Payer, I want to take a photo of the receipt and have the items filled in, so that
> splitting by item is as fast as splitting evenly.
