# Bill Splitter

A web calculator for one situation: **a group has eaten out, one person paid the whole bill,
and everyone else needs to pay them back.** You can split the bill evenly or item by item,
with tax and tip shared fairly. The app then gives you a "Who owes what" summary to paste
into the group chat.

| Desktop | Phone |
|---|---|
| ![Desktop, light theme](docs/screenshots/desktop-light.jpg) | ![Phone, results](docs/screenshots/phone-light-results.jpg) |

Dark theme: [desktop](docs/screenshots/desktop-dark.jpg) · [phone](docs/screenshots/phone-dark-inputs.jpg)

**Try it live:** https://ahsan-arif-kc-assignment.vercel.app/ (or run it locally, below).

---

## Quick start

**Prerequisite:** [Node.js](https://nodejs.org/) **20 or later** (check with `node --version`).
Nothing else: there are no dependencies, so there is no install step.

1. **Get the code.** Clone this repository, or download it as a ZIP and unzip it. Then open
   a terminal in the project folder, the one that contains `package.json`. For example:

   ```bash
   git clone <this repository's URL>
   cd <the cloned folder>
   ```

2. **Start the app:**

   ```bash
   npm start
   ```

   Then open **http://localhost:3000**. Stop it with `Ctrl+C`.

   If port 3000 is already in use, the app says so and exits. Start it on another port:
   - macOS / Linux: `PORT=3001 npm start`
   - Windows (PowerShell): `$env:PORT=3001; npm start`
   - Windows (Command Prompt): `set PORT=3001 && npm start`

3. **Run the tests** (in the same folder):

   ```bash
   npm test
   ```

   This runs 209 automated tests with Node's built-in test runner, in about 15 seconds.

(`npm install` is not needed. Running it is harmless and installs nothing.)

---

## Who it is for, and why this calculator

The product documents are in [`docs/`](docs). Read them in this order, because each builds on
the one before:
1. [App roles](docs/app-roles.md)
2. [Jobs to be done](docs/jobs-to-be-done.md)
3. [User stories with acceptance criteria](docs/user-stories.md)

**Two roles:**
- **Payer:** put the whole bill on their card and must get every cent back. They care about
  the total being complete, quick to work out and easy to send.
- **Diner:** owes the Payer and wants to pay only their fair share. They care that they're
  not charged for other people's food, tax or tip, and that they can check their amount.

These goals pull against each other most at rounding. You can't split $100.00 three ways
exactly, so the rules below make sure the Payer is never short and no Diner pays more than a
cent above their exact share.

**Why a bill splitter.** I considered a basic, scientific, loan or learning-related
calculator. A bill splitter won because it has:
- **Two real roles with conflicting needs.** A loan or scientific calculator really has one.
- **The richest set of error cases**, especially money rounding, where a naive split
  silently loses or invents a cent. That matches the brief's demand that errors "never [give]
  a wrong result".
- **A problem everyone already understands**, so a reviewer can check results by hand.

The risk was that "total ÷ people" is too thin. So the depth is in:
- splitting by item, including shared items;
- sharing tax and tip in proportion to what each person ordered;
- exact-cent rounding;
- thorough validation;
- a summary that names who paid.

## What it does

| Story | Status |
|---|---|
| S-1 Split the bill evenly (1–50 people) | Implemented |
| S-2 Tip on the pre-tax subtotal (No tip / 15 / 18 / 20 % / custom) | Implemented |
| S-3 Clear messages for invalid amounts; fields say what to enter ($, %) | Implemented |
| S-4 Split by item, including items shared by some people (up to 20 people, 100 items) | Implemented |
| S-5 See how each share was worked out (items, tax, tip, total; columns add up) | Implemented |
| S-6 "Who owes what" summary, copy to clipboard | Implemented |
| S-7 Say who paid, so the summary reads "Sara owes Ali $11.00" | Implemented |
| S-8 Keep entries after a page reload | Not implemented |
| S-9 See which items make up my share | Not implemented |
| S-10 Fill in items from a photo of the receipt | Not implemented |

"Implemented" means every acceptance criterion of that story passed in the running app (see
[Testing](#testing)).

### How the numbers work

The full rules are in [user-stories.md](docs/user-stories.md#rules-that-apply-to-every-story).
In short:
- **Money:** everything is whole cents (US dollars, shown as `$1,234.56`), so floating-point
  errors can't appear.
- **Tip:** a percentage of the pre-tax subtotal, rounded half-up ($1.845 → $1.85).
- **Odd cents (R-4):** each person's total is rounded down, and the leftover cents go to the
  first people listed. $100 / 3 = **$33.34 / $33.33 / $33.33**. Every total is within one
  cent of the exact share and the totals always add up to the bill.
- **Breakdown (R-4a):** on "Split by item", each total is broken into items, tax and tip, so
  that every row and every column adds up.
  - In rare bills (234 of 100,000 in our tests), giving the cent to the first person would
    make that impossible, so it goes to the next person who can take it.
  - Tax and tip are shared in proportion to each person's items. Someone who ordered nothing
    owes $0.00.
- **Never a wrong result:**
  - Results update as you type. If any input is invalid, no numbers are shown, only the
    message next to the field.
  - If the calculation ever fails internally, the app says "Something went wrong working
    out this split…" instead of crashing (R-8).

---

## Testing

| What | Result |
|---|---|
| Unit tests (`npm test`): 209 tests named by acceptance-criterion ID | **209 pass, 0 fail** ([output](docs/unit-test-output.txt)) |
| Manual test plan: every acceptance criterion, 24 edge cases, 13 non-functional checks | **157 pass, 0 fail, 2 not run** ([test plan](docs/test-plan.md)) |

**The unit tests** ([`test/`](test)) were written by a separate agent from the docs only,
without reading the implementation, so they test the specification rather than mirror the
code. Besides one test per criterion, they include:
- seeded random tests: 50,000 even bills, 50,000 item bills, 20,000 worst-case bills and
  100,000 realistic restaurant bills;
- an exhaustive brute-force comparison of the rounding rule;
- the regression bill that crashed an earlier version (S-5.8).

**The test plan** lists the input, expected result, actual result and pass/fail for every row.
- **Scripted rows (149):** [`tools/ui-plan-runner.js`](tools/ui-plan-runner.js) drives the
  real UI, with each row on a fresh page load. To re-run them:
  1. Run `npm start` and open http://localhost:3000.
  2. Open the browser's developer console and paste the whole file. Chrome, Edge and
     Firefox block pasting until you type `allow pasting` and press Enter, the first time.
  3. Run `await R.run()`. It prints PASS/FAIL for each row, in about 10 seconds.
- **Manual rows:** dark mode, keyboard-only use and network checks were done by hand on the
  final code.
- **Defects log:** the plan records every defect found (D-0 to D-10), with how it was found,
  fixed and re-tested.

**Checked by hand afterwards**, outside the scripted test plan (which ran in a
Chromium-based browser with emulated phone widths):
- Firefox and Safari.
- A physical phone.
- "Copy summary" with the real system clipboard.

**Not checked** (details in the test plan):
- Edge. It uses the same engine as Chrome, but was not tested separately.
- Offline use. No requests beyond the app's own four files were seen, but there was no
  offline toggle to test it.
- Screen-reader output. The ARIA attributes were checked, but no screen reader was run.

---

## Project structure

```
README.md
package.json            npm start / npm test, Node 20+, no dependencies
server.js               small static server (Node built-ins only) that serves src/
src/
  index.html, styles.css, app.js   interface (no framework)
  calc.js                          all calculation, validation and wording (pure functions)
test/                   unit tests (node:test)
tools/ui-plan-runner.js browser runner for the scripted test-plan rows
docs/
  app-roles.md, jobs-to-be-done.md, user-stories.md   the three product documents
  calc-interface.md     contract between calc.js, the UI and the tests
  test-plan.md          manual test plan with results and defects log
  unit-test-output.txt  output of the last npm test run
  screenshots/
transcripts/            AI session transcripts (main session + 22 subagents, verification session), raw and readable
```

**Why plain HTML/CSS/JavaScript and not Vite + React + TypeScript.** A framework setup would
look more like production code. But it adds an `npm install`, a build step, and more
moving parts for a reviewer to run and explain, without making a one-screen calculator any
better.

Instead:
- **No dependencies:** `npm start` and `npm test` work on a clean machine with only Node.
- **One shared module:** `calc.js` is a single ES module used unchanged by the browser and by
  the Node tests.
- **Logic kept apart from the page:** all calculation sits in pure functions, separate from
  the DOM, which is the part a framework would mainly have helped organise.

---

## AI tool and model

- **Tool:** Claude Code.
- **Main session: Claude Opus 5.5** (`claude-opus-5-5`). It handled:
  - product framing and the three product documents;
  - the `calc-interface.md` contract;
  - `server.js` and `package.json`;
  - the browser test runner;
  - code review and verification in the browser;
  - test-plan results, commits and this README.
- **Subagents: Claude Sonnet 5.5.** They wrote:
  - `src/calc.js`, `src/app.js`, `src/index.html` and `src/styles.css`;
  - the unit tests;
  - the first draft of `docs/test-plan.md`.

  Parallel subagents always worked on separate files. The main session reviewed, tested and
  committed their work, and wrote the briefs they were given.
- **Transcripts:** [`transcripts/`](transcripts) holds the raw records and a readable copy:
  - `session-01-raw/transcript.jsonl`: the main session, exactly as exported with the
    tool's export feature (JSON Lines).
  - `subagents/`: the raw logs (JSON Lines) of all 22 subagents, copied unchanged from
    Claude Code's session logs in `~/.claude/projects/`.
  - [`session-01.md`](transcripts/session-01.md): a readable version of the main session,
    converted from the raw export. Prompts and replies are verbatim. Long tool inputs and
    outputs are shortened where marked, and internal records are left out.
  - `subagents-readable/`: the same readable conversion for each subagent, linked from the
    end of `session-01.md`.
  - `session-02-raw/transcript.jsonl` and [`session-02.md`](transcripts/session-02.md): a
    separate verification session (Claude Opus 5.5, no subagents). It reviewed the finished
    repository, ran the tests and checked the app in the browser from a fresh clone. It
    changed no files.

  The raw files are the complete record. Nothing was edited apart from checking for
  passwords, keys and tokens; none were found.

**Code changed by hand:** none. All code was written by the AI tool and directed through
prompts; the transcripts show each instruction.

---

## Assumptions

- **Currency:** US dollars only, 2 decimal places, US number format (`$1,234.56`). There is
  no currency picker.
- **One bill at a time:** nothing is saved, and reloading the page starts over (S-8 is not
  implemented).
- **No accounts:** the Payer normally uses their own phone, and Diners see the screen or the
  pasted summary. The roles' "must never" rules are enforced by the calculation and
  validation, not by logins.
- **Tax:** entered as the dollar amount from the receipt, not as a rate. It is shared in
  proportion to each person's items, so there are no item-specific tax rates.
- **Tip:** a percentage of the pre-tax subtotal, rounded half-up. The default is 18%, the
  common US level. A service charge already on the bill should be entered with "No tip" or
  included in the items.
- **Shared items:** split equally among the people who shared them. Uneven shares, like
  two-thirds of a pizza, aren't supported.
- **Limits:** $1,000,000.00 per amount, 1–50 people when splitting evenly, and 1–20 people
  and 100 items when splitting by item.
- **Names:** at most 30 characters, counted as you see them. Names must be different,
  ignoring case and surrounding spaces. A blank name shows as "Person N".
- **Browsers:** current Chrome, Edge, Firefox or Safari, with JavaScript and ES modules.
  Tested in Chromium, Firefox and Safari, and on a physical phone. Edge was not tested
  separately; it uses the same engine as Chrome (see [Testing](#testing)).

## Deployment

Live at **https://ahsan-arif-kc-assignment.vercel.app/**, deployed on Vercel.

The app is static: Vercel serves the files in `src/` as they are, with no build step. The
same files run locally with `npm start`, so the live version and the local version are
identical.
