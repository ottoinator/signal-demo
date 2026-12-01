# Signal – specification

Signal is a small, offline-first prioritization workspace for product managers: capture customer evidence,
link it to opportunities, score opportunities with RICE, and plan them on a Now / Next / Later board and an
impact-vs-effort matrix. Static site, vanilla HTML/CSS/JS, no server, no accounts, no tracking. Data stays in
the browser (`localStorage`).

Published as one site: the one-pager at `/` (`index.html`) and the app at `/app/`. All paths relative (the site
lives under a sub-path, `/signal-demo/`).

## Design source (Stitch)

Project `13339900840959207139`, design system "Signal Workspace". Local copies in `design/stitch/`:
`roadmap.{png,html}` (desktop board + detail panel), `matrix.{png,html}` (desktop scatter + ranked table),
`evidence-mobile.{png,html}` (mobile evidence inbox + bottom tab bar), `onepager.{png,html}` (showcase page).
Tokens: `assets/tokens.css` (warm paper `#F7F6F2`, white hairline cards `#E6E3DC`, ink `#14161F`, indigo
`#4F46E5`, amber `#F59E0B`, emerald `#10B981`; Newsreader serif for titles and customer quotes, Inter for UI with
`font-variant-numeric: tabular-nums`). Fonts self-hosted in `assets/fonts/` (OFL). Icons: inline SVG, 24×24
viewBox, 1.75 stroke, no icon webfont. Stitch's invented sample content (real company names, revenue figures, made-up
users, third-party links, version badges) is NOT copied: sample data uses fictional
companies and people; elements without a real function are left out.

## Data (`localStorage` key `signal.v1`)

```json
{ "version": 1,
  "opportunities": [ { "id": "o_…", "title": "SSO for enterprise teams", "theme": "Enterprise",
     "stage": "now|next|later", "reach": 1200, "impact": 2, "confidence": 80, "effort": 3,
     "note": "short description", "created": "2026-12-01" } ],
  "evidence": [ { "id": "e_…", "quote": "…", "who": "Maya Okafor", "company": "Northwind Logistics",
     "segment": "Enterprise|SMB|Self-serve", "source": "Sales call|Support ticket|Interview|Survey",
     "date": "2026-11-27", "opportunityId": "o_…" | null } ],
  "seeded": true }
```

- Themes: Growth, Retention, Enterprise, Expansion, Innovation.
- Unknown or corrupt data: app shows a calm notice "Saved data could not be read" with "Start fresh" and keeps the
  raw string untouched under `signal.v1.broken` (never silently overwritten). Storage blocked (private mode,
  quota): app still works in memory and shows a small notice "Changes won't be saved in this browser".
- All user text rendered with `textContent` (never `innerHTML` with user data).

## Rules

- **RICE score** = reach × impact × (confidence / 100) ÷ effort, shown with one decimal and thousands separators
  (`640.0`, `1,240.0`). Formula shown in mono: `(1,200 × 2 × 80%) ÷ 3`.
- Reach: integer 0–1,000,000 (users per quarter). Impact: one of 0.25, 0.5, 1, 2, 3 (labels Minimal, Low, Medium,
  High, Massive). Confidence: 10–100 in steps of 10 (%). Effort: 0.5–52 in steps of 0.5 (person-weeks); effort
  is never 0.
- **Signals** of an opportunity = number of evidence items linked to it.
- **Matrix:** x = effort, y = value = reach × impact × confidence/100. Quadrant split lines at the median effort
  and median value of the opportunities shown (median of an even count = mean of the two middle values).
  "High value" means value > median. Quadrants: high value + effort ≤ median = Quick wins; high value + effort > median = Big bets; value ≤ median +
  effort ≤ median = Fill-ins; otherwise Money pits. A point exactly on a split line belongs to the lower /
  left side. Bubble area grows with signals (radius 7 + 3·√signals px), fill by stage (Now solid indigo, Next
  indigo ring, Later slate). Fewer than 2 opportunities: chart shows an empty-state message instead of quadrants.
- **Board ordering:** within a column by the raw (unrounded) score descending, ties by title A–Z. Scores are
  computed as reach × impact × confidence ÷ 100 ÷ effort; rounding (`toFixed(1)`) only for display.
- **Validation:** opportunity title trimmed, 1–80 chars, unique case-insensitively (after collapsing inner
  whitespace); at most 50 opportunities. Evidence quote trimmed 1–500 chars; at most 300 evidence items.
  Invalid input shows an inline message next to the field; nothing is saved.
- Deleting an opportunity asks for confirmation and unlinks (does not delete) its evidence.
- **Import** accepts only `version: 1` files that pass the same validation; otherwise nothing changes and a
  message explains why. **Export** downloads `signal-export-YYYY-MM-DD.json` (local date).

## Screens

1. **Board** (default): sidebar (desktop ≥ 1024 px) with logo, nav Roadmap/Matrix/Evidence with counts, Export,
   Import, "Reset sample data", "Clear all"; top bar with title, Board|Matrix switch, search (filters cards by title,
   theme, note), "+ Opportunity". Three columns Now / Next / Later with count. Cards: theme tag, title, score pill,
   R/I/C/E mini meters, signals chip. Top-scored card overall has the indigo glow. Moving cards: drag and drop
   on desktop plus always-available "Move to…" control (keyboard and touch). Selecting a card opens the detail
   panel (right column on desktop, bottom sheet on mobile): title (editable), theme, note, four sliders/inputs for
   R, I, C, E with live score and formula, linked evidence quotes, stage buttons, delete.
2. **Matrix:** SVG scatter as described (axes labels, gridlines, quadrant tints and small-caps labels, bubble
   labels, tooltip/selection card with score, signals, stage and "Move to Now"), legend card, and ranked table
   "Top opportunities by RICE" (rank, title + stage, theme, R, I, C, E, score, bar).
3. **Evidence:** capture card (quote textarea, who/company optional, segment chips, source select, "Capture signal"),
   filter chips All / Unlinked / per segment with counts, stream of evidence cards (quote in Newsreader italic, who
   + company, segment, source, date, link select "Link to…" or amber "Unlinked" chip).
- Mobile (< 1024 px): no sidebar; bottom tab bar Board / Matrix / Evidence (unlinked count badge) / More (export,
  import, reset, clear). Board columns stack vertically with a segmented Now/Next/Later switch.
- **First start:** a sample workspace is loaded (≈ 10 opportunities, ≈ 16 evidence items, fictional) with a
  dismissible banner "This is sample data – clear it to start your own". "Reset sample data" restores it.
  Pinned seed facts (tests rely on them): "SSO for enterprise teams" is in **Next** with R 1,200 · I 2 · C 80 · E 3
  (score 640.0) and exactly 2 linked evidence items; at least 3 evidence items are unlinked; at least one
  opportunity is in each column. Fictional companies and people only; no ARR, revenue or dollar figures anywhere
  in the seed.

## Quality

- Works offline after first visit (service worker, versioned cache, old caches removed). No request leaves
  the site's own origin. No console errors.
- 390 px wide: no horizontal scroll, all tap targets ≥ 44×44 px, readable text (≥ 13 px). Text contrast ≥ 4.5:1.
- Keyboard: all actions reachable; visible focus ring; dialogs/sheets trap focus and close with Escape; the
  board switch and stage buttons use `aria-pressed`; chart has `role="img"` with an `aria-label` summary and the
  ranked table is the accessible equivalent.
- `prefers-reduced-motion` respected.

## Known answers (acceptance)

Positive:
1. R 1200, I 2, C 80, E 3 → score `640.0`, formula `(1,200 × 2 × 80%) ÷ 3`.
2. Values 4 opportunities with effort [1, 2, 6, 8] and value [100, 900, 800, 50] → medians effort 4, value 450 →
   quadrants Fill-ins, Quick wins, Big bets, Money pits.
3. Capture a quote, link it to "SSO for enterprise teams" → that card's signals +1, unlinked count unchanged;
   after reload everything is still there.
4. Move a card Next → Now via "Move to…" → appears in Now; persists after reload.
Negative:
5. Empty title or a duplicate title (" sso FOR  enterprise teams ") → rejected with a message, count unchanged.
6. Effort 0 or confidence 0 cannot be entered (clamped to the minimum / rejected).
7. Importing a file with `version: 2` or a malformed opportunity → rejected, data unchanged.
8. Corrupt `signal.v1` string → notice shown, raw data preserved under `signal.v1.broken`.

## Test notes

- Tests move cards with "Move to…", never drag and drop (drag is a manual check).
- Known answer 2 is tested through **Import** of a valid `version: 1` file with four opportunities (impact 1,
  confidence 100, reach 100/900/800/50, effort 1/2/6/8), then reading quadrant membership from the matrix
  (each bubble carries `data-quadrant`).
- Automated: computed-style loop for text ≥ 13 px and contrast ≥ 4.5:1 on visible text; 44 × 44 px targets at
  390 px on Board, Matrix, Evidence, the bottom tab bar and the open bottom sheet; an 80-character title does not
  overflow its card; the empty state after "Clear all" renders without errors; offline reload of `/app/` still
  has the self-hosted fonts and styles (the app service worker precaches `../assets/` too).
- The one-pager is online-only (accepted gap); the app works offline.
- Screenshots at 1280 px and 390 px of the app screens and the one-pager are saved to `tests/.out/` for the
  side-by-side review against Stitch.
- One-pager honesty: every number that states a fact about this build sits in `<span data-fact="key">` and must
  equal `facts.json[key]`. Other visible digits are allowed only from an explicit list in the test (the RICE
  example `1,200 × 2 × 80% ÷ 3 = 640.0`, the year in the footer). The page says it was built by AI agents under
  one owner's direction and is not yet tested with real users. The comparison section is descriptive, without
  numbers. No person from the design tool's sample content and no real company names appear.

## Acceptance command

`tests/run.sh` (Docker, Playwright) locally, and `SIGNAL_URL=https://ottoinator.github.io/signal-demo/ tests/run.sh`
against the published site. Every check is reported once; `facts.json.checks` must equal the number of checks.
