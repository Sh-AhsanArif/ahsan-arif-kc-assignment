# App Roles

The app is a bill splitter for one situation: **a group has eaten out together, one person
paid the whole bill, and everyone else now has to pay that person back.**

Two kinds of people care about the result, and they want different things from the same
numbers. The Payer wants to recover the full bill. A Diner wants to pay only their fair share.
When people ordered different amounts, these goals pull against each other, and the app has
to satisfy both at once.

The app has no accounts or sign-in. Roles are not enforced by a login. In practice the Payer
usually types the bill into their own phone, and Diners either look at the screen or receive
the summary the Payer sends. The "must never" rules below are therefore enforced by how the
app calculates and validates, not by permissions.

---

## Payer

A **Payer** is the person who put the whole restaurant bill on their own card and now has to
collect the money back from everyone else at the table. They have the receipt in front of
them, they are often in a hurry (at the table or on the way home), and they will be out of
pocket for any amount they forget to ask for.

**They can** enter the bill's subtotal, the tax and the tip, choose how many people are
splitting it or list who ordered which items, see what every person owes, and copy a
plain-text summary to send to the group.

**They must never** be left short. The amounts the app tells people to pay must always add
up to exactly the bill total, including tax and tip, with no cent lost to rounding. The app
must also never show a result while any input is invalid, so the Payer can't send out
amounts based on a typo.

**How their needs differ from a Diner's:** the Payer cares about the *total*. They need every
cent of the bill accounted for, quickly, in a form they can send.

---

## Diner

A **Diner** is someone who ate at the meal but did not pay, and now owes the Payer money.
What they ordered may differ a lot from what others ordered. They may have skipped drinks,
ordered only a starter, or shared one dish with one other person. They did not see the
receipt being entered, so they rely on the numbers they are given.

**They can** see the amount they owe and how it was worked out: the total of their items,
including their part of any item they shared, then their part of the tax and the tip. A
list of the individual items behind that total is not shown yet (S-9, Not implemented).

**They must never** be charged for an item that was not assigned to them, or pay tax or tip
on other people's items. A Diner who ordered nothing owes $0.00.

**How their needs differ from the Payer's:** the Diner cares about *their own share*. They
want it to be fair, and they want to be able to check it before they pay.
