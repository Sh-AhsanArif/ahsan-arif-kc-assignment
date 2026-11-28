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
- **R-4 Odd cents.** The rule is applied to **what each person pays in total**. Each
  person's exact total is rounded down to the cent, and the cents left over go, one each, to
  the **first people listed** (skipping anyone whose total was already an exact number of
  cents). Splitting $100.00 three ways therefore gives $33.34 / $33.33 / $33.33.
  - On "Split evenly" this is the whole rule.
  - On "Split by item" the totals must also break down into items, tax and tip that add up
    (R-4a). In a few bills (234 of 100,000 realistic bills in our tests, about 1 in 430)
    giving the cent to the first person
    listed would make that impossible. The cent then goes to **the next person in the list
    who can take it**. Criterion S-5.8 is one such bill.

  Either way, **every person's total is within one cent of their exact share**, and the
  totals add up to exactly the bill total.
- **R-4a Breakdown on "Split by item".** Each person's total is broken down into items, tax
  and tip:
  - Each part is first rounded down to the cent.
  - The cents left over in each part are handed out in the order items, then tax, then tip.
    Within each part they go to the earliest-listed people possible, but only to people who
    still need a cent to reach their total, and only to a part whose exact share isn't
    already a whole cent.

  As a result:
  - every row adds up to that person's total,
  - every column adds up to the bill's subtotal, tax or tip,
  - every figure on screen is within one cent of exact.

  (Before this rule, each part was rounded on its own. The first person listed could then
  collect a leftover cent from every part, and pay up to about 3¢ more than their exact
  share.)
- **R-8 Never crash.** If the calculation ever fails because of a bug, the app shows a
  message instead of crashing or showing a wrong result. The message is "Something went
  wrong working out this split. Your entries are kept. Try changing a value." Everything
  typed is kept, and the next change to any value tries again.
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
14. Given the calculation fails internally (a bug, simulated in testing), then the results
    area shows "Something went wrong working out this split. Your entries are kept. Try
    changing a value." (R-8). No shares or summary are shown, every input keeps its value,
    and the page keeps working. When the failure no longer happens and I change any value,
    then the normal result comes back.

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
   Characters are counted as you see them. A name of 16 emoji, or of 30 accented letters,
   is accepted. A name of 31 emoji is not.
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
   "No tip", then the totals are **$3.67 / $3.67 / $3.66**, which add up to **$11.00**
   (R-4: the exact total of $3.6667 is rounded down, and the 2 leftover cents go to Ali and
   Sara). The breakdown is Ali $3.34 + $0.33, Sara $3.33 + $0.34 and Omar $3.33 + $0.33
   (R-4a: the items cent goes to Ali, and the tax cent goes to Sara because Ali has already
   reached his total). The items column adds up to $10.00 and the tax column to $1.00.
5. Given any valid result, then the results show "Shares add up to the bill total: $X", where
   $X equals the bill total.
6. Given people Ali, Sara and Omar, one item `10.00` shared by all three, tax `1.00` and tip
   "20%", then the bill total is **$13.00** and the totals are **$4.34 / $4.33 / $4.33**. No
   one pays more than one cent above their exact share of $4.3333. The breakdown is:
   - Ali: $3.34 + $0.34 + $0.66
   - Sara: $3.33 + $0.33 + $0.67
   - Omar: $3.33 + $0.33 + $0.67

   (Under the old per-part rounding, Ali would have paid $4.35.)
7. Given any valid "Split by item" result, then every person's total is within one cent of
   their exact share (their exact items share × bill total ÷ subtotal), every row adds up to
   its total, and every column adds up to the bill's subtotal, tax and tip. Normally the
   people whose total was rounded up are the first listed people whose exact total isn't a
   whole cent (R-4).
8. Given people Ali, Sara, Omar and Lena, and these items:
   - "Item 1" `22.14`, shared by Omar and Lena
   - "Item 2" `1.21`, shared by Ali, Sara and Lena
   - "Item 3" `36.80`, Sara only

   with tax `4.33` and tip "15%", then the bill total is **$73.50**. The exact totals are
   $0.4929 / $45.4604 / $13.5269 / $14.0198, and the totals shown are
   **$0.50 / $45.46 / $13.53 / $14.01**.
   - R-4 would give the second leftover cent to Sara, but no breakdown adds up that way, so
     it goes to Omar, the next person who can take it.
   - The breakdown (items + tax + tip) is:
     - Ali: $0.41 + $0.03 + $0.06
     - Sara: $37.20 + $2.68 + $5.58
     - Omar: $11.07 + $0.80 + $1.66
     - Lena: $11.47 + $0.82 + $1.72
   - This is the regression case for a crash found in testing.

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
8. Given "Who paid?" is set to Person 2 on "Split evenly" with people `4`, when I clear the
   number of people and type `5`, then "Who paid?" still selects Person 2 and the summary
   still says "Person 2 paid the bill." While the number of people is empty or invalid,
   "Who paid?" is disabled.
9. Given "Who paid?" is set to Person 3 on "Split evenly" with people `4`, when I retype the
   number of people as `12` one key at a time (so it is briefly `1`), then "Who paid?" still
   selects Person 3 at `12`, and the summary says "Person 3 paid the bill." The app
   remembers the choice the whole time:
   - while the number of people doesn't include that person (criterion 5) or isn't valid,
     "Who paid?" shows "Not chosen" and the summary has no payer;
   - as soon as a valid number includes them again, the choice comes back.

   Choosing "Not chosen" yourself clears the remembered choice. So after criterion 5 (Person
   4, then people `3`), changing people back to `4` shows Person 4 again.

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
