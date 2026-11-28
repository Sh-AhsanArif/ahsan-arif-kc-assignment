# Subagent 09: Redesign UI and add field hints

Subagent started by the main session. The main session's messages and the subagent's replies are verbatim. Tool inputs and outputs are shortened where marked, and internal records (thinking, telemetry, file snapshots) are left out. The raw log of this subagent, unedited, is in `../subagents/`.

## Main session (brief or follow-up) · 2026-11-27 20:23 UTC

Visual redesign + field hints for a bill-splitter web app. Project root: /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment. Edit only src/index.html, src/styles.css and (minimally, see below) src/app.js. Do NOT touch src/calc.js, test/, docs/, server.js. No git. No dependencies, no external fonts/CDNs/images/network requests (must work offline) — system font stack only; inline SVG is fine.

Read first: src/index.html, src/styles.css, src/app.js, and docs/user-stories.md (especially S-3 criteria 11–13, which are NEW and which you must implement exactly).

The app works and passes a 145-row browser test plan that drives the DOM. So the redesign must NOT change behaviour, and must preserve every hook the app and the tests rely on:
- Keep every existing id, name, value, data-* attribute and class that app.js reads or writes, and keep the elements they are on (inputs stay inputs of the same type; radios stay `input[type=radio][name=tip]` with values 0/15/18/20/custom; "Shared by" stays real checkboxes inside `label.check`; people/item rows keep their structure: `#people-list` contains the name inputs and their Remove buttons (only Remove buttons are <button>s inside #people-list), `#items-list > [data-item-row]` rows, etc.).
- Keep all visible text EXACTLY as it is now (labels, button text, headings, messages, "Paid the bill", "Applies to both tabs", "Who owes what", "Copy summary", hints in the results area). You may only ADD the new hint texts below.
- Results: keep the real <table> with thead/tbody/tfoot, `th scope`, `td.col-total`, `td.minor`, `data-label`, `table.stackable` on the item tab, the summary element (`.summary`), `#hint`, error elements `[id^=err-]`, aria-live etc. Keep the < 480px stacked layout working (Total always visible, no horizontal scroll at 320px).
- app.js: the ONLY logic change allowed is how `aria-describedby` is composed, so it includes the field's hint id (and the error id too while an error is shown) — S-3.12. You may also add class names on elements app.js creates, purely for styling. Nothing else.

PART 1 — field hints (S-3.11–13, exact text):
- Subtotal, Tax and every item Price: a visual "$" adornment at the start inside the field (a non-interactive span, aria-hidden="true", input padded so text never overlaps), placeholder "0.00". Typing "$12.50" must still work (calc accepts a leading $ — no change needed).
- Hint text under the field (before its error element), each with its own id:
  - Subtotal: "Before tax and tip, in dollars."
  - Tax: "The tax amount in dollars from your receipt, not a percentage."
  - Tip (under the "Tip" group label, describing the radio group; attach via aria-describedby on the radiogroup/fieldset): "A percentage of the subtotal before tax."
  - Number of people: "A whole number from 1 to 50."
- Custom tip field: a "%" adornment at the end inside the field.
- Item Price fields are created by app.js — add the "$" adornment and placeholder there (markup/class only). No hint text is required under item prices.
- aria-describedby: hint id always; hint id + error id while an error shows; back to hint id only when the error clears.

PART 2 — visual redesign: "clean, modern mobile app".
- Design tokens as CSS custom properties on :root; light + dark themes via `@media (prefers-color-scheme: dark)` (refine the existing dark theme so it looks as polished as light — deep neutral background, slightly lifted card surfaces, not pure black).
- Soft cards: generous radius (~18–20px), subtle layered shadow in light mode (border/elevation tint in dark), comfortable padding, clear section headings.
- Tabs as a segmented control (pill track, selected segment raised). Keep ARIA tabs semantics and keyboard behaviour.
- Inputs: ~48px tall, 12px radius, soft filled background, clear focus ring (accent, 3px, visible on invalid fields too), invalid state = red border + subtle red tint + message in red with good contrast. Hints in muted small text.
- Tip options as tappable chips: pill-shaped, the native radio visually hidden but still focusable/accessible (not display:none), selected chip filled with the accent colour, focus-visible ring on the chip, arrow keys still move between them. Chips wrap at narrow widths.
- "Shared by" checkboxes as toggle chips (selected = tinted accent with a check mark), same accessibility rules (real checkbox, visually hidden, focus ring on chip, Space toggles). Long unbroken names must still wrap (keep overflow-wrap:anywhere / min-width:0 fixes).
- Buttons: primary (filled accent: Add item / Copy summary), secondary (tonal: Add person), destructive text style (Remove, Remove item). Disabled state clearly visible.
- Results: make the per-person amount BIG and easy to spot — the Owes column (even tab) and the Total column (item tab) noticeably larger (≈1.25–1.5rem), bold, tabular-nums, accent or strong colour; Bill total prominent. Item rows minor columns muted. Totals row visually distinct. "Paid the bill" badge as a small pill. "Who owes what" in its own soft inset card, Copy summary full-width on phones.
- Layout: mobile-first single column; on wide screens (≥ 960px) a two-column layout (inputs left, results right) is welcome. Max width ~1100px centered. 16px side gutters on phones. No horizontal page scroll at 320px.
- Accessibility must not regress: text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI borders) in BOTH themes, visible focus on every control, tap targets ≥ 44×44px, `prefers-reduced-motion` disables transitions. Subtle transitions (≤150ms) otherwise.

Verify before reporting: `node --check src/app.js`; `npm test` passes; start `PORT=3100 node server.js &`, curl / /styles.css /app.js to confirm 200, kill it. You cannot view the page — I (the orchestrator) will re-run the full browser test plan and take screenshots myself. Report concisely: the files changed, the design tokens/palette, the exact app.js lines changed, and anything you were unsure of.

*2026-11-27 20:23 UTC · System message:* <system-reminder> Your final report is delivered through SubagentHandback: when your work is complete, call SubagentHandback({message: <your full report>}). The call ends your run, so make it your last step. Only a SubagentHandback call reaches your caller as your result; plain text you write at the end is not delivered. Do not also send the report with SendMessage: your caller would get it twice. … [shortened here: 19 more characters in the raw export]

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment; cat src/index.html; cat src/app.js; wc -l src/styles.css; grep -n "S-3" -A40 docs/user-stories.md | sed -n 1,90p
```

> **Tool call: Read**

```json
{
  "file_path": "/Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src/styles.css"
}
```

<details><summary>Result: Read</summary>

```
1	:root {
2	  --bg: #f4f6f9;
3	  --surface: #ffffff;
4	  --surface-2: #eef2f7;
5	  --text: #1a2230;
6	  --muted: #4f5b6d;
7	  --border: #c5cdd8;
8	  --accent: #1d5fd1;
9	  --accent-text: #ffffff;
10	  --danger: #b3261e;
11	  --danger-bg: #fdeceb;
12	  --ok-bg: #e6f4ea;
13	  --ok-text: #14532d;
14	  --focus: #0b57d0;
15	  --radius: 10px;
16	}
17	@media (prefers-color-scheme: dark) {
18	  :root {
19	    --bg: #11151b;
20	    --surface: #1a212b;
21	    --surface-2: #232c38;
22	    --text: #e9eef5;
23	    --muted: #a9b4c4;
24	    --border: #3d4858;
25	    --accent: #7db0ff;
26	    --accent-text: #0a1a33;
27	    --danger: #ff9a92;
28	    --danger-bg: #3a1f1e;
29	    --ok-bg: #173324;
30	    --ok-text: #a8e6bd;
31	    --focus: #9cc2ff;
32	  }
33	}
34	* { box-sizing: border-box; }
35	html { -webkit-text-size-adjust: 100%; }
36	body {
37	  margin: 0;
38	  background: var(--bg);
39	  color: var(--text);
40	  font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
41	}
42	.page { max-width: 720px; margin: 0 auto; padding: 16px 16px 48px; }
43	h1 { margin: 8px 0 4px; font-size: 1.75rem; line-height: 1.2; }
44	h2 { margin: 0; }
45	.lead { margin: 0 0 1
… [shortened here: 7,892 more characters in the raw export]
```

</details>

<details><summary>Result: Bash</summary>

```
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>Bill Splitter</title>
  <link rel="stylesheet" href="styles.css">
  <script type="module" src="app.js"></script>
</head>
<body>
  <main class="page">
    <header class="app-header">
      <h1>Bill Splitter</h1>
      <p class="lead">Work out who owes what after a group meal.</p>
    </header>

    <div class="tabs" role="tablist" aria-label="Split method">
      <button type="button" role="tab" id="tab-even" class="tab" aria-selected="true" aria-controls="panel-even" tabindex="0">Split evenly</button>
      <button type="button" role="tab" id="tab-item" class="tab" aria-selected="false" aria-controls="panel-item" tabindex="-1">Split by item</button>
    </div>

    <section role="tabpanel" id="panel-even" class="card panel" aria-labelledby="tab-even">
      <div class="field">
        <label for="even-subtotal">Subtotal (before tax)</label>
        <input type="text" id="even-subtotal" data-role="even-subtotal" inputmode="decimal" autocomplete="off">
        <p class="error" id="err-even-su
… [shortened here: 25,199 more characters in the raw export]
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && python3 - <<'EOF'
import re
h=open('index.html').read()
def money(id_, extra=''):
    return f'<div class="input-wrap money"><span class="adorn" aria-hidden="true">$</span><input type="text" id="{id_}" data-role="{id_}" inputmode="decimal" autocomplete="off" placeholder="0.00" aria-describedby="hint-{id_}"></div>\n        <p class="field-hint" id="hint-{id_}">{extra}</p>'
h=h.replace('<input type="text" id="even-subtotal" data-role="even-subtotal" inputmode="decimal" autocomplete="off">\n',
 money('even-subtotal','Before tax and tip, in dollars.')+'\n')
h=h.replace('<input type="text" id="tax" data-role="tax" inputmode="decimal" autocomplete="off">\n',
 money('tax','The tax amount in dollars from your receipt, not a percentage.')+'\n')
h=h.replace('<input type="text" id="even-people" data-role="even-people" inputmode="numeric" autocomplete="off">',
 '<input type="text" id="even-people" data-role="even-people" inputmode="numeric" autocomplete="off" aria-describedby="hint-even-people">\n        <p class="field-hint" id="hint-even-people">A whole number from 1 to 50.</p>')
h=h.replace('<input type="text" id="tip-custom" data-role="tip-custom" inputmode="decimal" autocomplete="off">',
 '<div class="input-wrap pct"><input type="text" id="tip-custom" data-role="tip-custom" inputmode="decimal" autocomplete="off"><span class="adorn end" aria-hidden="true">%</span></div>')
h=h.replace('<fieldset class="field tip-group">\n     
… [shortened here: 2,289 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
35:function register(scope, key, control, err, hint) {
36:  fields.set(`${scope}|${key}`, { scope, key, control, err, hint });
46:      f.control.setAttribute('aria-describedby', [f.hint, f.err.id].filter(Boolean).join(' '));
53:      if (f.hint) f.control.setAttribute('aria-describedby', f.hint);
65:register('even', 'subtotal', $('even-subtotal'), $('err-even-subtotal'), 'hint-even-subtotal');
66:register('even', 'people', $('even-people'), $('err-even-people'), 'hint-even-people');
67:register('shared', 'tax', $('tax'), $('err-tax'), 'hint-tax');
126:        el('div', { class: 'input-wrap money' }, el('span', { class: 'adorn', 'aria-hidden': 'true', text: '$' }), priceIn), priceErr)),
247:  const hint = $('hint');
249:    hint.hidden = true;
250:    hint.textContent = '';
254:    hint.hidden = false;
255:    hint.textContent = result.hint || '';
```

</details>

> **Tool call: Bash**

```bash
cd /Users/ahsanarif/Git/KC/ahsan-arif-kc-assignment/src && grep -n "0.00" app.js | head -3; cat > styles.css <<'EOF'
:root {
  --bg: #f1f3f9;
  --surface: #ffffff;
  --surface-2: #eceff7;
  --field: #f3f5fb;
  --text: #171c2c;
  --muted: #566074;
  --border: #7d879c;
  --line: #dde2ee;
  --accent: #3347c9;
  --accent-strong: #2433a8;
  --accent-text: #ffffff;
  --accent-soft: #e4e8ff;
  --danger: #b3261e;
  --danger-bg: #fdecec;
  --ok-bg: #dff3e6;
  --ok-text: #14532d;
  --focus: #3347c9;
  --shadow: 0 1px 2px rgba(23, 28, 44, .06), 0 6px 20px rgba(23, 28, 44, .07);
  --radius: 18px;
  --radius-field: 12px;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #12151f;
    --surface: #1b2030;
    --surface-2: #232a3d;
    --field: #232a3d;
    --text: #eceff8;
    --muted: #a6b0c6;
    --border: #75809a;
    --line: #2f374d;
    --accent: #8ea2ff;
    --accent-strong: #c4cfff;
    --accent-text: #0e1436;
    --accent-soft: #2c3763;
    --danger: #ff9d96;
    --danger-bg: #3b2025;
    --ok-bg: #1c3a2a;
    --ok-text: #a8e6bd;
    --focus: #8ea2ff;
    --shadow: 0 0 0 1px rgba(255, 255, 255, .04);
  }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0; background: var(--bg); color: var(--text);
  font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}
.page { max-width: 1100px; margin: 0 auto; padding: 16px 16px 48px; }
h1 { margin: 8px 0 4px; font-size: 1.75rem; line-height: 1.2; letter
… [shortened here: 10,628 more characters in the raw export]
```

<details><summary>Result: Bash</summary>

```
114:  const priceIn = el('input', { type: 'text', id: `iprice-${it.id}`, 'data-role': 'i-price', 'data-id': it.id, inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00' });
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 157.877
Bill splitter running at http://localhost:3100
Press Ctrl+C to stop.
/ 200
/styles.css 200
/app.js 200
```

</details>

> **Tool call: SubagentHandback**

```json
{
  "message": "The redesign and field hints are in. `node --check src/app.js` and `npm test` pass (fail 0). With `PORT=3100 node server.js`, `/`, `/styles.css` and `/app.js` all returned 200, and I stopped the server afterwards. I haven't viewed the page or run the browser plan.\n\n**Files changed:** `src/index.html`, `src/styles.css` (full rewrite) and `src/app.js`.\n\n**index.html**\n- **Money fields:** Subtotal and Tax now sit in `<div class=\"input-wrap money\">` with a `<span class=\"adorn\" aria-hidden=\"true\">$</span>` and `placeholder=\"0.00\"`. Each has a `<p class=\"field-hint\" id=\"hint-…\">` after the input and before its `err-*` element.\n  - Hint ids are `hint-even-subtotal`, `hint-tax`, `hint-even-people` and `hint-tip`, with the exact texts from the spec.\n  - Each input has a static `aria-describedby` pointing at its hint.\n- **Tip:** the Tip fieldset has `aria-describedby=\"hint-tip\"`, with the hint placed right after the legend.\n- **Custom tip:** the input is wrapped in `.input-wrap.pct` with a `<span class=\"adorn end\" aria-hidden=\"true\">%</span>` after it.\n- **Layout wrappers:** I added `.layout > .inputs-col` (tabs, panels, tax/tip card) and `.results-col` (the results card). The two-column layout at 960px and up uses these.\n- **Add item class:** the button is now `class=\"btn secondary primary\"` so it styles as primary, and `secondary` is kept in case a test selects it.\n\n**app.js (the only logic change is the aria-describedby composition):*
… [shortened here: 3,106 more characters in the raw export]
```

<details><summary>Result: SubagentHandback</summary>

```
{"success":true,"message":"Report delivered to your caller."}
```

</details>

