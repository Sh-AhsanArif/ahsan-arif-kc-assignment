# Manual Test Plan: Bill Splitter

**Purpose.** Verify by hand that the app meets every acceptance criterion in
[user-stories.md](user-stories.md) (the source of truth), plus extra edge cases and
non-functional checks. Exact messages and summary formats come from
[calc-interface.md](calc-interface.md). Roles are described in [app-roles.md](app-roles.md).

**How to start the app.** Requires Node 20+. In the project root run `npm start`, then open
http://localhost:3000.

## Run record

| Field | Value |
|-------|-------|
| Date | |
| Tester | |
| Browser + version | |
| OS | |
| Viewport | |

**Legend.** `Pass` = Actual matches Expected exactly. `Fail` = anything differs. `Not run` = not
tried in this run. Any mismatch with Expected counts as Fail, including a different message
wording, a different amount, or a missing or extra line. Record results in the **Actual** and
**Pass/Fail** columns.

## Conventions used in the steps

- **Fresh page load** means reload the page so every field is at its default. Nothing is saved
  between reloads. Defaults: tab "Split evenly", tip **18%**, all text fields empty.
- Labels on screen: tabs "Split evenly" and "Split by item"; fields "Subtotal (before tax)",
  "Number of people", "Who paid?", "Tax", "Custom tip (%)"; tip options "No tip", "15%", "18%",
  "20%", "Custom". On "Split by item": "Add person", "Remove", "Add item", "Remove item", and per
  item "Name", "Price" and "Shared by" (one checkbox per person). Results show "Subtotal", "Tax",
  "Tip (N%)", "Bill total", a table, "Shares add up to the bill total: $X", then "Who owes
  what" with "Copy summary".
- On "Split by item" the tip defaults to 18%. Rows below say "No tip" whenever the test needs
  no tip. The tax and tip are shared between both tabs.
- "No error" means no red message appears next to any field.
- Values are typed exactly as written, without the surrounding quotes.
- Multi-line summaries are given in fenced blocks under each table.

---

## S-1: Split the bill evenly

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| S-1.1 | Fresh page load. Split evenly. Subtotal `100.00`, Tax empty, tip "No tip", people `4`. | Person 1 to Person 4 each owe $25.00. Bill total $100.00. | | |
| S-1.2 | Fresh page load. Subtotal `100.00`, Tax empty, "No tip", people `3`. | Person 1 owes $33.34, Person 2 owes $33.33, Person 3 owes $33.33. "Shares add up to the bill total: $100.00". | | |
| S-1.3 | Fresh page load. Subtotal `80.00`, Tax `6.40`, tip "18%", people `4`. | Tip (18%) $14.40. Bill total $100.80. Each person owes $25.20. | | |
| S-1.4 | Fresh page load. Subtotal `80.00`, Tax `6.40`, tip "18%", people `1`. | Person 1 owes $100.80 (the whole bill total). | | |
| S-1.5 | Fresh page load. Subtotal `0.01`, Tax empty, "No tip", people `3`. | Shares are $0.01, $0.00, $0.00 for Person 1, 2, 3. | | |
| S-1.6 | Fresh page load. Subtotal `1000000`, Tax empty, tip "20%", people `3`. | Tip (20%) $200,000.00. Bill total $1,200,000.00. Each person owes $400,000.00. | | |
| S-1.7 | Enter the S-1.3 inputs so the result is shown. Change Number of people from `4` to `5`. Press no button. | Without any button press, each of 5 people owes $20.16. | | |
| S-1.8a | S-1.3 inputs, then set Number of people to `2.5`. | "Enter a whole number of people, like 4." shown next to Number of people. No shares shown. | | |
| S-1.8b | S-1.3 inputs, then set Number of people to `abc`. | "Enter a whole number of people, like 4." next to the field. No shares shown. | | |
| S-1.8c | S-1.3 inputs, then set Number of people to `-3`. | "Enter a whole number of people, like 4." next to the field. No shares shown. | | |
| S-1.9a | S-1.3 inputs, Number of people `0`. | "There must be at least 1 person." No shares shown. | | |
| S-1.9b | S-1.3 inputs, Number of people `51`. | "Up to 50 people can share a bill." No shares shown. | | |
| S-1.9c | Subtotal `100.00`, "No tip", Number of people `50`. | No error. 50 shares shown (Person 1 to Person 50), each $2.00. | | |
| S-1.10 | Enter S-1.3 inputs, set people to `abc` so the S-1.8 message shows, then change people to `2`. | The message disappears. Each person owes $50.40 (bill total $100.80 / 2). | | |
| S-1.11 | Fresh page load. Do not type anything. | No error shown. Results area says "Enter the subtotal and number of people to see each share." No "Who owes what" section. | | |

## S-2: Add a tip on the pre-tax subtotal

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| S-2.1a | Fresh page load, Split evenly tab. Look at the tip options. | Options in order: No tip, 15%, 18%, 20%, Custom. "18%" is selected. | | |
| S-2.1b | Fresh page load, then select the "Split by item" tab. Look at the tip options. | Same options in the same order. "18%" is selected. | | |
| S-2.2a | Fresh page load. Split evenly. Subtotal `50.00`, Tax `4.00`, tip "20%", people `1`. | Tip (20%) $10.00 (20% of $50.00, not of $54.00). Bill total $64.00. | | |
| S-2.2b | Fresh page load. Split by item. Names Ali, Sara. Item Name blank, Price `50.00`, Shared by Ali only. Tax `4.00`, tip "20%". | Tip (20%) $10.00. Bill total $64.00. Items subtotal $50.00. | | |
| S-2.3 | Fresh page load. Subtotal `10.25`, Tax empty, tip "18%", people `1`. | Tip (18%) $1.85 ($1.845 rounded half-up). Bill total $12.10. | | |
| S-2.4 | Fresh page load. Subtotal `0.02`, tip "15%", people `1`. | Tip (15%) $0.00 ($0.003 rounds down). Bill total $0.02. | | |
| S-2.5 | Fresh page load. Subtotal `40.00`, tip "Custom", Custom tip (%) `17.5`, people `1`. | Tip (17.5%) $7.00. Bill total $47.00. | | |
| S-2.6 | Fresh page load. Subtotal `40.00`, tip "No tip", people `1`. | Tip line shows $0.00 ("Tip (0%)"). Bill total $40.00. | | |
| S-2.7 | Fresh page load. Subtotal `40.00`, tip "Custom", Custom tip (%) `100`, people `2`. | No error. Tip (100%) $40.00, equal to the subtotal. Bill total $80.00. Each owes $40.00. | | |
| S-2.8a | Subtotal `40.00`, people `2`, tip "Custom", Custom tip (%) `100.01`. | "Tip can't be more than 100%." shown next to Custom tip. No shares shown. | | |
| S-2.8b | Same, Custom tip (%) `-5`. | "Tip can't be negative." No shares shown. | | |
| S-2.8c | Same, Custom tip (%) `abc`. | "Enter a tip percentage like 18." No shares shown. | | |
| S-2.8d | Same, Custom tip (%) left empty. | "Enter a tip percentage like 18." No shares shown. | | |
| S-2.8e | Same, Custom tip (%) `17.555`. | "Use no more than 2 decimal places." No shares shown. | | |
| S-2.9 | Subtotal `40.00`, people `2`, Custom tip `abc` (error shown). Then choose "15%". | The message disappears. Shares shown with a 15% tip: Tip (15%) $6.00, bill total $46.00, each owes $23.00. | | |

## S-3: Clear messages for invalid amounts

Unless stated, S-3 rows use the Split evenly tab, people `1`, tip "No tip", Tax empty.

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| S-3.1a | Subtotal `1234.5`. | Accepted, no error. Subtotal $1,234.50. Person 1 owes $1,234.50. | | |
| S-3.1b | Subtotal `$1,234.50`. | Accepted, no error. Subtotal $1,234.50. | | |
| S-3.1c | Subtotal ` 1234.50 ` (one space before and after). | Accepted, no error. Subtotal $1,234.50. | | |
| S-3.1d | Subtotal `1,234.5`. | Accepted, no error. Subtotal $1,234.50. | | |
| S-3.1e | Subtotal `.5`. | Accepted, no error. Subtotal $0.50. | | |
| S-3.1f | Subtotal `2000.00`, Tax `1234.5`. | Tax accepted, no error. Tax $1,234.50. | | |
| S-3.1g | Split by item. Person 1 named Ali. Item Price `1234.5`, Shared by Ali. | Price accepted, no error. Items subtotal $1,234.50. | | |
| S-3.2a | Subtotal `12.345`. | "Use no more than 2 decimal places." next to Subtotal. | | |
| S-3.2b | Subtotal `100.00`, Tax `12.345`. | "Use no more than 2 decimal places." next to Tax. | | |
| S-3.2c | Split by item, Ali. Item Price `12.345`. | "Use no more than 2 decimal places." next to that item's Price. | | |
| S-3.3a | Subtotal `-5`. | "Amount can't be negative." next to Subtotal. | | |
| S-3.3b | Subtotal `100.00`, Tax `-5`. | "Amount can't be negative." next to Tax. | | |
| S-3.3c | Split by item, Ali. Item Price `-5`. | "Amount can't be negative." next to that item's Price. | | |
| S-3.4a | Subtotal `abc`. | "Enter an amount like 42.50." | | |
| S-3.4b | Subtotal `12.3.4`. | "Enter an amount like 42.50." | | |
| S-3.4c | Subtotal `1,23`. | "Enter an amount like 42.50." | | |
| S-3.4d | Subtotal `1e5`. | "Enter an amount like 42.50." | | |
| S-3.4e | Subtotal `Infinity`. | "Enter an amount like 42.50." | | |
| S-3.4f | Subtotal `100.00`, Tax `abc`. | "Enter an amount like 42.50." next to Tax. | | |
| S-3.4g | Split by item, Ali. Item Price `abc`. | "Enter an amount like 42.50." next to that item's Price. | | |
| S-3.5a | Subtotal `1000000.01`. | "Amount must be $1,000,000.00 or less." | | |
| S-3.5b | Subtotal `99999999999999999999`. | "Amount must be $1,000,000.00 or less." | | |
| S-3.5c | Subtotal `1000000.00`. | No error. Subtotal $1,000,000.00. Person 1 owes $1,000,000.00. | | |
| S-3.5d | Subtotal `100.00`, Tax `1000000.01`. | "Amount must be $1,000,000.00 or less." next to Tax. | | |
| S-3.5e | Split by item, Ali. Item Price `1000000.01`. | "Amount must be $1,000,000.00 or less." next to that item's Price. | | |
| S-3.6 | Subtotal `0`. | "Subtotal must be more than $0.00." next to Subtotal. No shares. | | |
| S-3.7 | Subtotal `50.00`, people `2`, Tax left empty. | No error. Tax shows $0.00. Bill total $50.00. Each owes $25.00. | | |
| S-3.8a | Subtotal `20.00`, Tax `25.00`, people `2`. | "Tax can't be more than the subtotal." next to Tax. No shares. | | |
| S-3.8b | Subtotal `20.00`, Tax `20.00`, people `2`. | No error. Bill total $40.00. Each owes $20.00. | | |
| S-3.9a | Subtotal `100.00`, people `4` (each owes $25.00 is shown). Change Subtotal to `abc`. | Message appears next to Subtotal. Subtotal field is marked invalid (red outline). All shares disappear. Results area says "Fix the highlighted fields to see the split." | | |
| S-3.9b | Same valid result, then change Tax to `abc`. | Message next to Tax, Tax field marked invalid, shares gone, "Fix the highlighted fields to see the split." | | |
| S-3.10a | From S-3.9a, change Subtotal to `200.00`. | Message and invalid marking disappear. Shares return: each of 4 owes $50.00 (from the corrected value). | | |
| S-3.10b | From S-3.9b, clear Tax or change it to `8.00`. | Message and marking disappear. Shares return worked out from the corrected value (Subtotal $100.00, tax $8.00, bill total $108.00, each $27.00). | | |

## S-4: Split by item, including shared items

Unless stated, S-4 rows start from a fresh page load and then select "Split by item". Tab starts
with two people with blank names and no items. Use Add person and Add item as needed.

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| S-4.1 | People Ali, Sara. Item "Burger" Price `30.00` Shared by Ali. Item "Salad" Price `10.00` Shared by Sara. Tax `4.00`, tip "No tip". | Ali owes $33.00 (items $30.00, tax $3.00). Sara owes $11.00 (items $10.00, tax $1.00). Bill total $44.00. | | |
| S-4.2 | People Ali, Sara, Omar. One item "Nachos" Price `10.00` Shared by all three. Tax empty, tip "No tip". | Ali owes $3.34, Sara owes $3.33, Omar owes $3.33. | | |
| S-4.3 | People Ali, Sara, Omar. Item "Wine" `20.00` Shared by Ali and Sara. Item "Soda" `5.00` Shared by Omar. Tax empty, tip "20%". | Tip (20%) $5.00. Ali owes $12.00, Sara owes $12.00, Omar owes $6.00. | | |
| S-4.4 | People Ali, Sara, Omar. Item "Pizza" `20.00` Shared by Ali and Sara. Tax `2.00`, tip "18%". | Omar owes $0.00 with $0.00 items, $0.00 tax, $0.00 tip. Ali and Sara each owe $12.80. Bill total $25.60. | | |
| S-4.5 | People Ali, Sara. Add an item with Price `30.00` and tick no one under "Shared by". | "Choose who shared this item." shown on that item. No shares shown. | | |
| S-4.6a | People Ali, Sara. Item Price `0`, Shared by Ali. | "Price must be more than $0.00." next to that Price. No shares. | | |
| S-4.6b | Item Price `12.345`, Shared by Ali. | "Use no more than 2 decimal places." (S-3 message). | | |
| S-4.7 | Person 1 name `Ali`, Person 2 name ` ali ` (space before and after, lower case). | "Each person needs a different name." shown on the second person (Person 2). The first person has no error. | | |
| S-4.8 | Person 1 name `ABCDEFGHIJKLMNOPQRSTUVWXYZabcde` (31 characters). | "Keep names to 30 characters or fewer." next to that name. | | |
| S-4.9 | Leave both names blank. Item "Soup" `10.00` Shared by both, "No tip". Then name only Person 2 "Sara" and leave Person 1 blank. | Results rows are labelled "Person 1" and "Person 2". After naming, rows are "Person 1" and "Sara". | | |
| S-4.10 | People Ali, Sara, Omar (Add person, name the third Omar). Item "Pizza" `20.00` Shared by Omar only. Click Remove on Omar. | Omar is removed. Pizza shows "Choose who shared this item." No shares shown. | | |
| S-4.11a | With 2 people, click Remove on one. Look at the Remove button of the remaining person. | After one removal there is one person, and their Remove button is disabled (cannot remove the last person). | | |
| S-4.11b | Click Add person until there are 20 people. | At 20 people the Add person button is disabled and "Up to 20 people can split by item." is shown. A 21st person cannot be added. | | |
| S-4.11c | Click Add item until there are 100 items. | At 100 items the Add item button is disabled and "Up to 100 items." is shown. A 101st item cannot be added. | | |
| S-4.12 | People Ali, Sara. Item "A" Price `600000.00` Shared by Ali. Item "B" Price `400000.01` Shared by Ali. | "Items add up to more than $1,000,000.00." shown. No shares shown. | | |
| S-4.13 | People Ali, Sara. Item "A" Price `20.00` Shared by Ali. Tax `25.00`. | "Tax can't be more than the subtotal." next to Tax. No shares shown. | | |
| S-4.14 | Fresh page load, select "Split by item", add no items. | Results area says "Add at least one item to see each share." | | |
| S-4.15 | Fresh page load. Split evenly: Subtotal `50.00`, people `3`, Tax `8.00`, tip "20%". Select "Split by item". Then select "Split evenly" again. | On "Split by item": Tax is still `8.00` and tip is still "20%". Back on "Split evenly": Subtotal `50.00` and people `3` are still there. | | |
| S-4.16 | On "Split by item": people Ali, Sara; item "Burger" `30.00` Shared by Ali; item "Salad" `10.00` Shared by Sara. Select "Split evenly", then "Split by item". | Same people names, same items (names and prices) and the same "Shared by" ticks are still there. | | |
| S-4.17 | Fresh page load, "Split by item". Click Add item and do not type a price. | No error shown on that item. Results area says "Enter a price for each item to see each share." | | |

## S-5: See how each share was worked out

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| S-5.1 | Split evenly: Subtotal `80.00`, Tax `6.40`, tip "18%", people `4`. Also repeat on "Split by item" with S-4.1 data. | Even: Subtotal $80.00, Tax $6.40, Tip (18%) $14.40, Bill total $100.80. Item (S-4.1): Subtotal $40.00, Tax $4.00, Tip (0%) $0.00, Bill total $44.00. | | |
| S-5.2 | Split by item, S-4.3 data (Ali, Sara, Omar; Wine 20.00 Ali+Sara; Soda 5.00 Omar; tip "20%", no tax). Read each row of the table. | Columns Person, Items, Tax, Tip, Total. Ali $10.00 / $0.00 / $2.00 / $12.00. Sara $10.00 / $0.00 / $2.00 / $12.00. Omar $5.00 / $0.00 / $1.00 / $6.00. Each row total equals items + tax + tip. | | |
| S-5.3 | Split by item, S-4.4 data (Pizza 20.00 Ali+Sara; tax 2.00; 18%). Read the "Total" row at the bottom of the table. | Rows: Ali $10.00 / $1.00 / $1.80 / $12.80, Sara $10.00 / $1.00 / $1.80 / $12.80, Omar $0.00 / $0.00 / $0.00 / $0.00. Total row: $20.00 / $2.00 / $3.60 / $25.60. Items column equals subtotal, tax column equals tax, tip column equals tip, total column equals bill total. | | |
| S-5.4 | Split by item: Ali, Sara, Omar. One item `10.00` Shared by all three. Tax `1.00`, tip "No tip". | Items: $3.34 / $3.33 / $3.33. Tax: $0.34 / $0.33 / $0.33. Totals: $3.68 / $3.66 / $3.66. Totals add up to $11.00. | | |
| S-5.5 | S-1.3 data on Split evenly; then S-4.4 data on Split by item. | Even: "Shares add up to the bill total: $100.80". Item: "Shares add up to the bill total: $25.60". Each equals the Bill total shown. | | |

## S-6: "Who owes what" summary, ready to copy and send

Summary S-6.2 (Split evenly, S-1.3 data, Who paid? "Not chosen"):

```
Bill total: $100.80
Subtotal $80.00 + tax $6.40 + tip $14.40 (18%)
Person 1 owes $25.20
Person 2 owes $25.20
Person 3 owes $25.20
Person 4 owes $25.20
```

Summary S-6.3 (Split by item, S-4.1 data, Who paid? "Not chosen"):

```
Bill total: $44.00
Subtotal $40.00 + tax $4.00 + tip $0.00 (0%)
Ali owes $33.00 (items $30.00, tax $3.00, tip $0.00)
Sara owes $11.00 (items $10.00, tax $1.00, tip $0.00)
```

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| S-6.1a | Split evenly, S-1.3 data. Scroll to the end of the results. | The results end with a section headed "Who owes what", showing the summary text (one line per person in list order) and a "Copy summary" button below it. | | |
| S-6.1b | Split by item, S-4.1 data. Scroll to the end of the results. | Same: heading "Who owes what", summary text, "Copy summary" button below. | | |
| S-6.2a | Split evenly, S-1.3 data. Read the summary text. | Summary reads exactly as "Summary S-6.2" above. | | |
| S-6.2b | Same. Press "Copy summary", then paste into a plain-text field. | Pasted text is exactly the same as "Summary S-6.2" (no extra lines or trailing newline). | | |
| S-6.3a | Split by item, S-4.1 data. Read the summary text. | Summary reads exactly as "Summary S-6.3" above. | | |
| S-6.3b | Same. Press "Copy summary", then paste into a plain-text field. | Pasted text is exactly the same as "Summary S-6.3". | | |
| S-6.4 | Split evenly, S-1.3 data, summary shown. Change Number of people from `4` to `5`. | Summary updates at once, with no button: Bill total $100.80, same second line, then Person 1 to Person 5 each "owes $20.16". | | |
| S-6.5 | Press "Copy summary" with clipboard access allowed. | "Copied to clipboard" appears next to the button. | | |
| S-6.6 | Block clipboard access for the page (browser site settings, set Clipboard to Block, reload). Enter S-1.3 data and press "Copy summary". | "Couldn't copy automatically. Select the text above and copy it." appears. The summary text stays visible and can be selected. | | |
| S-6.7a | Fresh page load (required fields empty). | "Who owes what" section is not shown. | | |
| S-6.7b | S-1.3 data, then set Number of people to `abc`. | "Who owes what" section is not shown. | | |

## S-7: Say who paid

Summary S-7.1 (Split evenly, S-1.3 data, Who paid? Person 1):

```
Bill total: $100.80
Subtotal $80.00 + tax $6.40 + tip $14.40 (18%)
Person 1 paid the bill.
Person 2 owes Person 1 $25.20
Person 3 owes Person 1 $25.20
Person 4 owes Person 1 $25.20
Person 1 gets back $75.60 in total.
```

Summary S-7.2 (Split by item, S-4.1 data, Who paid? Ali):

```
Bill total: $44.00
Subtotal $40.00 + tax $4.00 + tip $0.00 (0%)
Ali paid the bill.
Sara owes Ali $11.00 (items $10.00, tax $1.00, tip $0.00)
Ali gets back $11.00 in total.
```

Summary S-7.4 (Split evenly, Subtotal `100.00`, "No tip", people `1`, Who paid? Person 1):

```
Bill total: $100.00
Subtotal $100.00 + tax $0.00 + tip $0.00 (0%)
Person 1 paid the bill.
Nobody else owes anything.
```

Summary S-7.7 (S-7.1 state, then Tax changed from `6.40` to `10.00`):

```
Bill total: $104.40
Subtotal $80.00 + tax $10.00 + tip $14.40 (18%)
Person 1 paid the bill.
Person 2 owes Person 1 $26.10
Person 3 owes Person 1 $26.10
Person 4 owes Person 1 $26.10
Person 1 gets back $78.30 in total.
```

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| S-7.0 | Fresh page load. Check "Who paid?" on each tab (S-7 preamble). | On both tabs "Who paid?" shows "Not chosen". Its choices are "Not chosen" then each person (Person 1 to Person N on Split evenly with valid people; names or "Person N" on Split by item). With a valid result the summary is as in S-6. | | |
| S-7.1 | Split evenly, S-1.3 data. Set Who paid? to Person 1. | Summary reads exactly as "Summary S-7.1". | | |
| S-7.2 | Split by item, S-4.1 data. Set Who paid? to Ali. | Summary reads exactly as "Summary S-7.2". | | |
| S-7.3 | From S-7.1, look at the results table. | Person 1's row is marked "Paid the bill". Person 1's own share ($25.20) is still shown. The four shares still add up: "Shares add up to the bill total: $100.80". | | |
| S-7.4 | Split evenly, Subtotal `100.00`, "No tip", Number of people `1`, Who paid? Person 1. | Summary reads exactly as "Summary S-7.4". Last two lines are "Person 1 paid the bill." and "Nobody else owes anything." | | |
| S-7.5 | S-1.3 data, Who paid? Person 4. Change Number of people to `3`. | "Who paid?" goes back to "Not chosen". Summary has no "paid the bill" line (each of 3 owes $33.60). | | |
| S-7.6a | Split by item. People Ali, Sara, Omar. Item "Nachos" `10.00` shared by all, "No tip". Who paid? Omar. Rename Omar to `Omar K`. | "Who paid?" still selects him, now shown as "Omar K". | | |
| S-7.6b | Continue from S-7.6a. Click Remove on Omar K. | "Who paid?" goes back to "Not chosen". | | |
| S-7.7 | From S-7.1 state, change Tax from `6.40` to `10.00`. | The summary updates at once and reads exactly as "Summary S-7.7". | | |

---

## Edge cases not covered by the acceptance criteria

Expected results are derived from the rules in the docs (R-1 to R-7 and calc-interface.md).

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| E-1 | Fresh page load. Split evenly. Subtotal `   ` (three spaces), people `2`. | Treated as empty. Results say "Enter the subtotal and number of people to see each share." No error. | | |
| E-2 | Subtotal `007.50`, people `1`, "No tip". | Accepted. Subtotal $7.50, Person 1 owes $7.50. | | |
| E-3a | Subtotal `$`, people `1`. | "Enter an amount like 42.50." (no digits). | | |
| E-3b | Subtotal `.`, people `1`. | "Enter an amount like 42.50." (no digits). | | |
| E-4 | Subtotal `5.`, people `1`, "No tip". | Accepted. Person 1 owes $5.00. | | |
| E-5 | Subtotal `50.00`, people `1`, tip "Custom", Custom tip (%) `18%`. | `%` suffix accepted. Tip (18%) $9.00 (18% of $50.00). Bill total $59.00. | | |
| E-6 | Subtotal `100.00`, "No tip", Number of people `04`. | Treated as 4 people. Each owes $25.00. | | |
| E-7 | Tax `5.00`, Subtotal empty, people `2`. | Results say "Enter the subtotal and number of people to see each share." No tax error (tax is only compared to the subtotal when both are valid). | | |
| E-8 | Subtotal `abc`, Number of people empty. | Subtotal error "Enter an amount like 42.50." shown. Results say "Fix the highlighted fields to see the split." (errors beat the empty hint). No error on people. | | |
| E-9 | Subtotal `abc` and Number of people `0` at once. | Under Subtotal: "Enter an amount like 42.50." Under Number of people: "There must be at least 1 person." Results say "Fix the highlighted fields to see the split." | | |
| E-10 | Split by item. Leave both names blank. "No tip". One item `10.00` Shared by both people. | No duplicate-name error. Rows "Person 1" $5.00 and "Person 2" $5.00. | | |
| E-11 | Split by item. Person 1 named `Person 2`, Person 2 left blank. | The second person's display name is "Person 2", the same as the first, so the second person shows "Each person needs a different name." | | |
| E-12 | Split by item, one person Ali, "No tip". Add 100 items, each Price `10000.00` Shared by Ali. Then change one price to `10000.01`. | First: accepted, no error, "Items subtotal: $1,000,000.00" (100 x $10,000.00). After the change the sum is $1,000,000.01: "Items add up to more than $1,000,000.00." and no shares. | | |
| E-13 | Split by item, 20 people, "No tip". One item Price `0.01` Shared by all 20. | First person owes $0.01, all other 19 owe $0.00. Shares add up to $0.01 (the odd cent goes to the first listed). | | |
| E-14 | Split evenly. Subtotal `0.30`, people `1`, tip "Custom", Custom tip (%) `15`. | Tip $0.05. 30 cents x 15% = 4.5 cents, which rounds half-up to 5 cents (not $0.04). Bill total $0.35. | | |
| E-15 | Split by item, Ali. Item Price `.99` Shared by Ali. "No tip", Tax empty. | Accepted. Ali owes $0.99. | | |
| E-16 | Split evenly. Subtotal `100.00`, people `3`, Who paid? Person 2. Then change people to `x`. | People error shown. No summary shown. "Who paid?" is disabled. | | |
| E-17 | Split by item, S-4.4 data (Ali, Sara, Omar; Pizza `20.00` shared by Ali and Sara; Tax `2.00`; tip "18%"). Who paid? Omar. | Summary is shown below this table. Omar's row is marked "Paid the bill". | | |
| E-18 | Split by item. Person 1 name `<b>Ali</b>`. Item Price `10.00` Shared by Person 1. Who paid? Person 1. | The name is shown literally as the text <b>Ali</b>, not as bold Ali, in the results row, in the "Shared by" checkbox label, in "Who paid?" and in the summary. | | |
| E-19 | Viewport 375px wide. Split by item. Person 1 name `ABCDEFGHIJKLMNOPQRSTUVWXYZabcd` (30 characters). Item `10.00` Shared by Person 1. | Name wraps or fits. No horizontal page scroll. Total is still visible. | | |
| E-20 | Split evenly: people `0` (error). Select "Split by item" and enter a valid split (Ali, Sara; Item `10.00` shared by Ali; "No tip"). | Item tab shows its results normally (Ali $10.00, Sara $0.00), no people error. Going back to "Split evenly" still shows the people error. | | |
| E-21 | Tax `abc` (either tab). Look at both tabs. | Both tabs show "Enter an amount like 42.50." under Tax, and results say "Fix the highlighted fields to see the split." | | |
| E-22 | Enter values on both tabs (subtotal, people, tax, tip, an item). Reload the page. | All inputs return to defaults: Split evenly selected, fields empty, tip 18%, Split by item has 2 blank people and no items. (S-8 is deliberately not implemented.) | | |
| E-23 | Subtotal `100.00`, people `1`, tip "Custom", Custom tip (%) `0`. | No error. Tip (0%) $0.00. Person 1 owes $100.00. | | |

Expected summary for E-17:

```
Bill total: $25.60
Subtotal $20.00 + tax $2.00 + tip $3.60 (18%)
Omar paid the bill.
Ali owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)
Sara owes Omar $12.80 (items $10.00, tax $1.00, tip $1.80)
Omar gets back $25.60 in total.
```

Arithmetic for E-17: tip 18% of $20.00 = $3.60. Ali and Sara each: items $10.00, tax $1.00, tip $1.80, total $12.80. Omar's own share is $0.00, so he gets back $25.60 - $0.00 = $25.60.

---

## Non-functional checks

| ID | Input / steps | Expected result | Actual | Pass/Fail |
|----|---------------|-----------------|--------|-----------|
| NF-1 | Set viewport to 375px wide. Visit every screen: Split evenly with a result, Split by item with a result (people, items, table), error states. Measure buttons, tabs, radios and checkboxes. | Every screen and the item-tab results show all columns (Total visible) with no horizontal page scroll. Tap targets are at least 44px high and wide. | | |
| NF-2 | Set viewport to 320px wide. Repeat the screens from NF-1. | No horizontal page scroll on any screen. | | |
| NF-3 | Set the system or DevTools to prefers-color-scheme: dark. Visit all screens, including errors, the "Paid the bill" badge and focused controls. | All text, inputs, errors, badges and focus rings are readable. No white flashes. No panel is left light. | | |
| NF-4a | Keyboard only (no mouse). Press Tab from the top of the page on each tab. | Tab order follows the visual order (tabs, fields, tip options, results controls). | | |
| NF-4b | Focus a tab and use Left, Right, Home, End. | Left/Right/Home/End switch between "Split evenly" and "Split by item". | | |
| NF-4c | Focus the tip radios and use the arrow keys. | Arrow keys move the selection between No tip, 15%, 18%, 20%, Custom. | | |
| NF-4d | On Split by item, focus a "Shared by" checkbox and press Space. | Space toggles the checkbox. | | |
| NF-4e | Focus Add person, Add item, Remove, Remove item and Copy summary in turn. Press Enter, then repeat with Space. | Enter and Space both activate each control. | | |
| NF-4f | Tab through every control on both tabs. | A visible focus ring appears on every focused control. | | |
| NF-4g | With keyboard only, complete S-4.1 end to end (names, items, prices, Shared by, tax, tip). | All steps are possible without a mouse. Result matches S-4.1. | | |
| NF-5 | Enter an invalid value (for example Subtotal `abc`). Inspect the element in DevTools. Inspect the results region. | The invalid input has aria-invalid="true" and aria-describedby pointing to its message element. The results region has aria-live. | | |
| NF-6 | Open DevTools Network, reload, use the app. Then set Offline and keep using the app. | Only the page's own files are requested (no third-party or other network requests). After loading, the app keeps working offline. | | |
| NF-7 | Repeat S-1.3, S-4.1 and all S-6 checks in Firefox, Safari and Edge (record each in Actual). | Same Expected results as S-1.3, S-4.1 and S-6 in all three browsers. | | |

---

## Summary

| Section | Total rows | Pass | Fail | Not run |
|---------|-----------|------|------|---------|
| S-1 | | | | |
| S-2 | | | | |
| S-3 | | | | |
| S-4 | | | | |
| S-5 | | | | |
| S-6 | | | | |
| S-7 | | | | |
| Edge cases (E-) | | | | |
| Non-functional (NF-) | | | | |
| **All** | | | | |
