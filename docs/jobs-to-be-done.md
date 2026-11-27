# Jobs To Be Done

Each job describes what the person needs to get done **whether or not this app exists**.
None of them mentions the app, its screens or its buttons. Each job names the role it
belongs to (see [app-roles.md](app-roles.md)).

| ID  | Role  | Job |
|-----|-------|-----|
| J-1 | Payer | When I've paid the whole bill for a group meal, I want to know exactly how much each person owes me, tax and tip included, so I can get all of my money back without covering anyone's share myself. |
| J-2 | Payer | When everyone at the table had roughly the same thing, I want to settle the bill in seconds, so I can get on with the evening instead of going through the receipt line by line. |
| J-3 | Payer | When I ask people to pay me back, I want to give each of them a clear amount in writing, so I can collect quickly without repeating myself or chasing anyone. |
| J-4 | Diner | When people at the table ordered very different amounts, I want to pay only for what I had plus a fair part of what we shared, so I can settle up without paying for other people's orders. |
| J-5 | Diner | When someone tells me what I owe for a meal, I want to see how that amount was reached, so I can trust it before I pay. |

## Notes

- **J-1 and J-4 pull against each other.** The Payer wants nothing left uncollected, and the
  Diner wants nothing extra. Rounding is where they meet: splitting $100.00 three ways cannot
  give everyone exactly the same amount. Whatever rule is used, the shares must add up to the
  bill (J-1), and no one should pay more than a cent above their exact share of each part of
  the bill: items, tax and tip (J-4).
- **J-2 and J-4 describe two different meals.** At some meals an equal split is fair enough
  and speed matters most. At others, people ordered such different things that only going
  item by item is fair.
- Jobs that came up but are **not** supported, because neither role in this release has
  them: splitting a bill paid in a foreign currency, and tracking who owes whom across
  several meals (a running tab). They would need roles of their own, such as a traveller or a
  housemate.
