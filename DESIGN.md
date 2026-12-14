# Spatial Duo design system

The Portal follows the project deck: white, ink and one blue, set in DM Sans. Every other color says something about the data.

- **Tokens:** [`tokens.css`](tokens.css). This is the only place colors, type sizes, spacing, radii, shadows and easing are defined.
- **Live reference:** [`design-system.html`](https://zoeyyyyyyyyyyy.github.io/spatial-duo-portal/design-system.html). Every example on that page uses the production CSS and JS.
- **Portal styles:** [`site.css`](site.css)
- **3D viewer styles:** [`viewer.css`](viewer.css)
- **Chart helpers:** [`viz.js`](viz.js)
- **Viewer chrome:** [`viewer-kit.js`](viewer-kit.js)
- **Location replay:** [`replay.js`](replay.js)
- **Interactive blocks:** [`bencho.js`](bencho.js), put to work in [`home.js`](home.js)

## Principles

1. **One accent.** Blue (`--blue`) marks our method, links and the active state. Nothing else is blue.
2. **Color is data.** Green means best, improved or done. Red means worse or failed. Amber means partial, in progress or unverified. Never use these colors for decoration.
3. **Every number has a direction.** Put "lower is better" or "higher is better" next to every metric, and mark the single best value.
4. **Show what is unverified.** A missing measurement gets a dashed "Not measured" or "Unverified" chip. Never leave it blank and never show it as 0.

## Page order

The homepage is written for someone who has never heard of the project. Each section only uses words the sections above it have explained.

1. **Title** (`.hero`): what the project is, over a real scan that draws itself.
2. **Problem** (`#why`): four steps and one picture, then how many deliveries this is about.
3. **System map** (`#stakeholders`): one film, the stakeholder map in five layers with the four tensions we found (burden, privacy, permission, partnership). It has no sound and starts only when the reader presses play: at rest the still and one `.cta` play button, the browser's controls while it plays, the still again when it ends (`stakeholder-map.js`). Film `story/stakeholder-map.mp4`, its still `story/stakeholder-map.jpg`, styles in `stakeholder-map.css`. This is a different drawing from the system map sheet in item 6 (`#system`).
4. **Reasoning** (`#watch`, the section titled “One test walk, from the street to inside”): one section for how we record and what the system makes of one walk. Nothing above this section may mention a phone by name.
   - Order inside: how we record comes first (`#setup`: why phones, why two, Phone A orange and Phone B pink, what LL2 is), because the colors in the map and the scans mean nothing without it. Then the floor model (`#floor-model`) with the 3D scan of the same walk right under the map (`#models`), then the November 29 replay (`#watch-walk`) and how far the directions work today (`.today`). Notes about what a walk leaves behind belong in Findings (`#reuse`). Under the map and the 3D scan there are no tables or method notes. The chosen walk's measurements (`#metrics`) sit under the Location replay in Evidence, and the model's method notes (`#model-notes`) in the Step by step notebook.
   - One replay only. It follows the walk chosen in the 3D scan, and it also carries its own Recording menu. Do not mount a second replay elsewhere on the page.
   - The map's dock has a Pan tool: with it on (or with Shift held) a drag moves the plan; otherwise a drag turns it. Reset view brings the plan back.
   - The map and the 3D scan change together. `floor-preview.js` sends `floor:view` when an entrance or a floor is picked, `portal.js` sends `scan:run` when a walk is picked, and each follows the other.
   - The map draws measured points (`.fm-points`), switched by the Point cloud button. FL1 uses `ll2-assets/floor-cloud.bin`, built by `tools/build-floor-cloud.py` from files the site already publishes. An LL2 walk is placed in the browser from its reference path. Points are never fitted to the walls.
   - Every replay starts at 4× (`speedInit` in `replay.js`).
5. **Findings** (`#progress`): three `.finding` rows. Each has a question, one answer, one figure and one next step. The first question is about hardware: which sensors, arranged how. Two iPhones are only the first setup, so write "a second LiDAR" or "a second camera" when that is what a test compares, and "Phone A" or "Phone B" only for a recording. The third row also carries what the next visitor can reuse from one walk (`#reuse`).
6. **System** (`#system`): off the page for now (`hidden`, not in the nav). Its six data steps are the first Q&A item, “What happens to the data from one walk?” (`#qa-data`). The system map code stays for the print sheet and the deck.
7. **Evidence** (`#evidence`): two views behind one tab strip (`#ev-tabs`): Step by step and Recordings. The page has one replay and it lives in Reasoning (`#replay`), so Evidence only holds what the replay does not show: the method, the chosen walk's table (`#metrics`), the mount comparison and the notes across all walks. A new tool for looking at the tests becomes a tab here. It does not go into System.
   - A view that is put away keeps its width and gives up its height (`.tab-panel`, `.tab-view` without `.on`). Never hide one with `display:none` or `[hidden]`: maps and 3D views measure themselves.
   - A link to anything inside a view opens that view first. `site.js` does this for every in-page link (`window.portalReveal(node)` for other scripts).
8. **Timeline** (`#timeline`): every experiment, first as blocks, then as a list, newest first.
9. **References.**

## Wording

- The project is called **Last Mile Semi-indoor Navigation**. Spatial Duo is the short name.
- Write for a newcomer first. Say what happened and to whom: "It noticed we were inside", not "entrance confirmation issued".
- Every experiment starts with a `.plain` paragraph: what we tried and what came out, without technical words. The details follow under "Technical details".
- Introduce a thing before using its name. If a technical word has to stay, add its meaning to `WORDS` in `home.js`; it is then underlined and explained wherever it first comes up.
- Sentence case everywhere. No all-caps labels, no small label above a heading, no "A · B · C" strings, no arrows at the end of links.

Two rules keep it readable:

- **An experiment lives in one place: its `.exp` row in the timeline.** Add new work there, under the date it was recorded, with `data-q` set to its question. Don't add a new section for it.
- **A conclusion links to its experiment** instead of repeating it. Change a finding or an evidence row only when the new result changes the answer.

Any link to an experiment's id opens its row. Figures that come from data go into `data-study` (`portal.js`) or `data-bench` (`benchmark.js`) slots.

## Color tokens

### Neutrals

| Token | Value | Use |
|---|---|---|
| `--ink` | #0b0b0c | Text, primary buttons, slider fill |
| `--muted` | #6b6b70 | Secondary text, captions |
| `--faint` | #9a9aa0 | Tertiary text, axis labels |
| `--idle` | #c9cbd1 | Inactive status dots |
| `--bar` | #b6bac3 | Neutral data bars |
| `--track` | #dcdde1 | Bar and slider tracks |
| `--line` | #e7e7ea | Borders, dividers |
| `--surface` | #f5f6f8 | Panels, segmented controls, table heads |
| `--surface-2` | #fafafa | Map and image backdrops |
| `--paper` | #fff | Page, cards |

### Brand

| Token | Value | Use |
|---|---|---|
| `--blue` | #0066dd | Our method, links, active state, our location estimate |
| `--blue-soft` | #e8f0fc | Hover on linked cards, "Next test" card |

The site icon (`favicon.svg`, with `favicon.ico` and `apple-touch-icon.png` exported from it) is a walked route: a blue path (`#3d8bff`) curving up to a white destination dot, on a near-black tile (`#0b0b0c`). It stands for the last mile, the walk that ends at the right door. Keep it as the tab icon only; it is not a logo for figures or slides.

### Semantic

These are only for what the data says.

| Token | Value | Use |
|---|---|---|
| `--green` / `--green-soft` | #14945a / #e6f5ed | Best value, improved, done, verified |
| `--amber` / `--amber-soft` / `--amber-ink` | #d98a04 / #fdf3e0 / #a86800 | In progress, partial, unverified |
| `--red` / `--red-soft` | #d64545 / #fcebeb | Worse, failed, wrong |
| `--gray-est` | #8a8f99 | Earlier estimate (dashed line) |

### Devices

Use the same pair everywhere: point clouds, walking paths, sensor traces, table headers and the rig diagram.

| Token | Value | Use |
|---|---|---|
| `--zoe` | #f2762e | Phone A |
| `--lisa` | #e0438f | Phone B |

### Scan dots

| Token | Value | Use |
|---|---|---|
| `--scan-floor` | #c3d3ea | Floor in the title scan |
| `--scan-wall` | #8fabd1 | Walls in the title scan; recognized things use `--blue` |

### 3D stage

| Token | Use |
|---|---|
| `--stage-1`, `--stage-2`, `--stage-3` | Radial gradient behind point clouds. This is the only dark surface. |
| `--stage-text`, `--stage-muted`, `--stage-icon`, `--stage-grid` | Text, captions, tool icons and the 1 m floor grid on the stage |

## Type

DM Sans, weights 400, 500 and 600. Headings use 500 with tight tracking (`--tracking-tight`). Numbers use `font-variant-numeric: tabular-nums`.

| Token | Size | Use |
|---|---|---|
| `--fs-display` | 46–104 px | Title of the page |
| `--fs-h2` | 32–52 px | Section titles |
| `--fs-h3` | 22–30 px | Card and study titles |
| `--fs-stat` | 32–52 px | Big numbers |
| `--fs-body` | 17 px | Body copy |
| `--fs-ui` | 15 px | Controls, table cells |
| `--fs-small` | 14 px | Secondary copy |
| `--fs-caption` | 13 px | Captions, sources, chart notes (muted) |
| `--fs-label` | 12.5 px | Small labels. Never all caps |

## Space, radius, shadow, motion

- **Spacing:** `--space-1`…`--space-8` (4, 8, 12, 16, 24, 32, 48, 64 px). Sections use `--section` and page gutters use `--pad`.
- **Radius:**
  - `--r-pill` for anything you click or filter.
  - `--r-xs` 10, `--r-sm` 12, `--r-md` 14, `--r-lg` 16, `--r-xl` 18 for containers, from small to large.
  - `--r-stage` 28 for `.stage`, the soft gray ground under something you can play with. Don't use it for plain text.
- **Shadow:** only three.
  - `--shadow-pill`: the selected pill.
  - `--shadow-pop`: popovers.
  - `--shadow-thumb`: slider thumbs.
- **Motion:**
  - Easing is `--ease`, with three durations: `--t-fast` 0.2 s for hovers, `--t-med` 0.45 s for panels, `--t-slow` 0.8 s for large moves.
  - Sections don't fade in on scroll. The title scan is the one thing that moves by itself; everything else answers the reader.
  - All motion stops under `prefers-reduced-motion`.

## Components

### Controls

| Class | Use |
|---|---|
| `.cta` | Primary link button (ink, blue on hover) |
| `.cta.ghost-cta` | Secondary link button |
| `.ghost` | Small utility button ("Open all") |
| `.vk-btn`, `.vk-btn.dark` | Toolbar buttons in viewers |
| `.seg`, `.vk-seg` | Segmented control: pick one of a few options. `liquid()` adds the droplet behind the choice. |
| `.seg.tabs` in `.tabbar` | The same control used as tabs (`role=tablist`). The bar stays under the nav while a long view scrolls. Arrow keys, Home and End move between tabs. |
| `select` | A plain `<select>` is all the markup. `dropdowns()` draws the open list (`.dd-card`): it unfolds from the pill's corner, a pad follows the pointer, the tick draws itself. Touch screens keep the system picker. |

**One type scale.** Every text size is a token in `tokens.css`: `--fs-display`, `--fs-h2`, `--fs-h3` (block titles and Q&A answers), `--fs-stat`, `--fs-lead` (ledes and panel titles), `--fs-body` (17px; `h4` is body size at 500), `--fs-small` (14px: controls, tables, secondary text) and `--fs-caption` (13px: labels, chips, captions, table heads). No raw pixel sizes, except labels drawn inside an SVG drawing. Two weights for text, 400 and 500, and 600 for `b`/`strong`.

**One vertical rhythm.** `--section` above each section, `--gap-head` from a section head to its first block, `--gap-block` between blocks in a section and `--gap-part` between parts of one block. Smaller gaps use `--space-*`.

**One naming scheme for walks.** Places: LL2 hall, LL2 atrium stair, LL2 courtyard corridor, Street to floor 1. Walks on LL2 are named by the mount, “30° apart, 75 mm”, “Side by side, 165 mm”, “Tilted up 15°, 165 mm”; street walks by date and door, “November 29, south door”. The same names appear in every picker, table and paragraph. No “Scene 1/2/3” and no “A · B” strings.

**Motion answers the reader.** Blue text links draw their underline in on hover. Whatever a new walk replaced (scan, replay, table) fades in. The route length counts to its new value. The data steps in Q&A arrive in order once. All of it stops under `prefers-reduced-motion`.

**One grid per section.** A section head puts the title in the left column and one sentence in the right. Every block inside uses the same two columns: `.block-head` with its `h3` left and one sentence right, then the content. Side-by-side content (drawing left, cards right) follows the same split. No block title on a line of its own.

**Numbers first, sentences on hover.** A finding shows its claim on a question card and its evidence as number cards (`.fact`): a short label and one big number. The sentence behind each number replaces it inside the same card on hover, keyboard focus, or a tap on a touch screen (`.open`); it never floats over a neighbour, and a click does not hold it open. Findings are three tabs (`.fq`), one open at a time; a link to anything inside a closed one opens it. Use the same pattern for any list whose items need more than a line.

**Step players play themselves.** A step player with `auto: true` plays and loops while half of it is on screen, pauses off screen, and stops for good once the reader picks a step or presses pause. No separate "Next step" button.

**One size for controls.** Every dropdown is `--control-h` (44px) tall with 14px medium text and the `--r-sm` corner. Its label sits to its left in muted 14px medium text, 8px away (`label:has(> select)` in `site.css`). A component may set a dropdown's width and nothing else: no own height, padding, font or corner. A segmented control is the same 44px tall (36px buttons inside a 4px rim), and on a desktop screen its buttons keep the base text and padding. Rows of controls keep `--space-4` above and below.
| Press | Every button, chip and expand icon sinks a little while pressed (`scale`, one rule at the end of `site.css`). Add a new button class to that rule. |
| `.vk-chip` | Toggle something on the canvas (checkbox inside) |
| `.rp-layer` | Toggle a replay line, with its line swatch `.sw.old` / `.sw.new` / `.sw.ref` |
| `.atlas-tools`, `.walk-nav` | Scene and recording pickers with previous/next |

### Status

| Class | Use |
|---|---|
| `chip(text, tone)` | `ok` / `warn` / `bad` / neutral. States the key result in a study header. |
| `.today` | The four stages of a first visit, drawn as a route: solid where it works (`ok`, `warn`), dashed where it doesn't (`open`). A link with `data-play` / `data-to` (seconds) plays that part of the walk. |
| `.log`, `.log-day`, `.exp` | The timeline. Days are `done` (green), `now` (amber) or `next` (outline). `.plan` holds the open and upcoming work. |
| `.rqfoot` | Two cards: "What we can conclude" (surface) and "Next test" (`.next`, blue) |
| `.verdict.ok` / `.warn` / `.bad` | Qualitative outcomes, with a colored dot |

### Interactive blocks (`bencho.js`)

Ported by hand from [Bencho](https://github.com/cabralorenzo/bencho) (© 2026 Lorenzo Cabra, MIT, see `licenses/bencho.txt`). Keep the credit at the top of the file.

| Function | Where it is used |
|---|---|
| `scan(canvas, url)` | The title. Dots of a real scan fly out from the walker, then give way to the pointer. Data: `hero-scan.bin`. |
| `stepPlayer(host, opts)` | The four steps of the problem |
| `compare(box, opts)` | One phone against two. Works with drag, flick and arrow keys. |
| `wakeSlider(input)` | The time control of every replay. The native range input stays on top for keyboard and screen readers. |
| `liquid(group)` | The droplet in the nav and in every `.seg` |
| `dropdowns()` | Called once in `home.js`. Opens our list for every `<select>` on the page, also those a script adds later. Ported from Bencho's Picker. |
| `stackedBars(host, opts)` | All experiments, one block each. It reads the list below it, so a new `.exp` row shows up by itself. |
| `rollNumber(host)` | The delivery counter |

### Data

Every function in `viz.js` returns an HTML string.

| Helper | Use |
|---|---|
| `compare(cols, rows, opts)` | Table with inline bars per numeric column. The best cell gets a green tint and a "Best" tag. `null` becomes a dashed chip. Columns declare `better: 'low' \| 'high'`. |
| `delta(a, b, opts)` | Old → new, with a badge: green (improved), red (worse) or gray (no change) |
| `bars(rows, opts)` | One metric across methods. Neutral gray bars; the best is green. |
| `stats(items)` | Before/after headline numbers with the % change |
| `timeline({from, to, spans, points})` | A ground-truth span (green) against system events (blue) |
| `.benchrow.best` / `.worst` / `.na` / `.cost` | Ranked rows in the live benchmark panels (`benchmark.js`) |

### Explanations

Use these to explain how a method works, not to report raw numbers.

| Class | Use |
|---|---|
| `.bigstats` | Three headline numbers with a one-line meaning. `.bad` / `.warn` tint the number. |
| `.fig3`, `.fig2`, `.figrow` | Equal-width figure rows. Put the claim in bold at the start of each `figcaption`. |
| `.howto` | Numbered method cards. `.was` names what the step replaced. |
| `.notebook` | Experiment log. Each `details` gets a `.sum-t` title with a `small` subtitle and a verdict `chip`. |
| `.lineup` | The sensor setups side by side, each with a drawing from above, one result and a status. Add a column when a new combination is tried. LiDARs use the phone colors, our own sensors `--blue`. The first column is always one LiDAR alone, so the others have something to be compared with. |
| `.reflist` | Reference links with a one-line note on why each matters. |
| `.alg-block` | A titled block inside a long section: `h3`, then content. |
| `.plain` | The first paragraph of an experiment, in plain words |
| `.term` | A technical word with its meaning on hover, focus or tap. Added by `home.js`. |
| `#sysmap` (`system-map.js`) | The system map, drawn as an architectural sheet: one semi-indoor building pulled apart in an exploded axonometric (plate C ground floor, plate B level 4, plate A our map on top), with the blue loop of six steps wrapped around it, detail bubbles, keynotes, callouts for who takes part, a legend, schedules and a title block. Walls are cut at 1.6 m in black; blue is only our loop and our map layer. One portrait sheet (1040 × 1470, A-series ratio) serves the page, the plotter print and the deck, so change the data in `system-map.js`, not a copy. `window.SystemMap.svg()` returns the drawing on its own. |

### 3D viewer

`stage(host, { camera, control, box | getBox, home })` from `viewer-kit.js` adds:

- **Smooth orbit:** damping, zoom toward the cursor, arrow-key pan.
- **Tool column:** reset, top-down view, zoom in/out, pan mode, full screen, help.
- **Gesture hint:** shown once per session, on the first canvas only.

`addGround(scene, box)` adds the 1 m floor grid. The canvas sits in `.vk-stage`, with `.vk-title` top-left and `.vk-legend` bottom-left (phone dots, point counts, grid).

### Questions and answers

Section `#qa`, after the timeline and before the references. Each question is a `.finding`: the question in blue, the answer as the heading.

- **`.weigh`:** data rows (`.wt`). Blue is what we keep, gray is what we drop. The wake slider (`#grow`) compares storing every scan with storing changes; its three constants in `home.js` come from the November 17 test.
- **`.peers`:** one street drawing (`#qa-street`) cut into four cards, so it stays whole on desktop and each card keeps its own part on a phone. Blue belongs to Spatial Duo only.
- **`.clues`:** one frame with numbered clues. A `.seg` removes one thing at a time. Clues that are gone are struck through.
- Say what a company does only when a page it or a named publication wrote says so, and link that page.

### Ask AI panel

- Files: `ask.js` (questions, evidence, answers), `ask-liquid.js` (how the panel opens and closes), `ask.css`.
- Nothing in the panel redraws while it is at rest. The warm light moves only while an answer is on its way, and only with `transform` and `opacity`. Never animate it with a canvas, a blur or a script that runs every frame.
- An answer never moves the page. "Show in page" closes the panel, scrolls to the evidence and frames it; the bar then reads "Back to answer".
- The frame (`#ask-spot`) sits in page coordinates and follows the size of what it marks. Don't make it `position: fixed`, and don't dim the rest of the page.
- Prepared questions are found by `data-ask`, not by the words on the button, because browsers translate those words. Each one names the part of the page its answer comes from.

### Location replay

`mountReplay(root, { out, dataset, base })` from `replay.js`. The page mounts it once, in `#replay` inside Reasoning, from `portal.js`, and it plays whichever walk the Place and Walk pickers hold. Links with `data-play` switch it to the November 29 walk and start it at a moment. It returns `play(from, to, rate)` and keeps the same object on `root.replayApi`:

- **Map:** greyed out and fitted to the walk.
- **Lines:** earlier estimate (gray, dashed), revised (blue) and offline reference (green, dotted).
- **Recording (`video: { src, label }`):** the walk's own video in the top-left corner of the map. Its radius (`--r-lg`) is the stage's minus the gap, so the two curves run parallel. While playing, the video is the clock and the map follows it; while paused or dragging, the video follows the slider. Press it to enlarge. On a phone it sits above the map. Blur people and nearby cars before adding a video.
- **Speed:** 1×, 4× or 16× (a `.seg`), only when there is a video. 16× is the fastest a browser plays.
- **Transport bar:** play/pause, the wake slider, and clickable event ticks (possible door, came in, found a turn, took the turn back).
- **Cards below the map:** current status for outdoor walks, and before/after metric bars for indoor walks.

## Do

- Mark one best value per metric and say which direction is better.
- Write units next to numbers (s, m, cm, %).
- Use `var(--token)` in CSS. In JS, read tokens with `getComputedStyle(document.documentElement).getPropertyValue('--blue')`. In SVG, use `style="stroke:var(--zoe)"` (presentation attributes cannot read variables).
- Keep imagery varied: charts, photos, scans. Avoid repeating street-and-building illustrations.
- Translate status strings from data files (some are in Chinese) into short English labels.

## Don't

- Don't color something green, red or amber for looks.
- Don't add a second brand color, or a gradient outside the 3D stage.
- Don't hide or zero-fill missing data.
- Don't let a sidebar or table scroll sideways on desktop.
- Don't hard-code hex values in CSS. Add a token instead.

## Adding a token

1. Add it to `tokens.css` with a one-line comment saying what it is for.
2. Add a swatch to `design-system.html` (`data-swatches="name:Use"`).
3. Add a row to the matching table in this file.
