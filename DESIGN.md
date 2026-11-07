# K. design system

The reference for every screen in the frontend. Change this file when a
decision changes, so the next change stays consistent.

## Idea: ink and highlighter

K. is a student's planner that plans itself. The visual language borrows
from the paper version: navy fountain-pen ink on cool white paper, and
highlighter strokes for the work on the page.

- **Ink** (`--ink`, deep navy) is text, primary actions and focus rings.
  It is never a decorative accent.
- **Highlighter** encodes category: yellow for work, mint for personal.
  Highlighter yellow (`--hl`) also marks "now / today / just planned".
- `--hl-mark` is the stroke behind text (the K. mark, today's date):
  solid on paper, translucent in dark mode so white text stays legible.
- Nothing else gets a hue. Red is only for errors, destructive actions
  and the current-time line.

## How the calendar encodes a task

| Meaning | Treatment |
| --- | --- |
| Fixed commitment (K. won't move it) | Solid highlighter fill, solid edge, lock icon |
| Flexible work K. scheduled | Lighter fill with a faint diagonal pencil hatch |
| Recurring occurrence | Repeat icon before the title |
| All-day item (no time; never blocks time) | A one-line bar in the all-day row (across the day cells in month view), in its category's highlighter with the same fixed/flexible fill; no time label. In the agenda, listed first in its day with "All day" in the time column |
| Completed | Neutral grey fill, check icon, title stays readable (no strike) |
| Just planned by K. | A yellow highlight that fades out once |
| Asleep (outside wake–sleep from the profile) | Shaded lane background |
| Free time | Plain paper |

## Tokens

All tokens live in `src/styles/tokens.css`; components only use tokens.
Dark mode redefines the same names.

- **Colour:** `--paper`, `--canvas`, `--sunken`, `--ink`…`--ink-4`,
  `--line`, `--line-2`, `--work-*`, `--personal-*`, `--done-*`, `--hl`,
  `--danger*`, `--now`.
- **Type:** `--font-display` (Bricolage Grotesque: dates, page titles, the
  composer) and `--font-ui` (Instrument Sans: everything else). Scale:
  12 / 13 / 14 / 15 / 17 / 20 / 26 / 34 px (`--fs-xs` … `--fs-3xl`).
  Numbers that line up (times, counts) use `.tabular`.
- **Space:** 4px grid, `--s-1` (4) to `--s-10` (56).
- **Radius:** hierarchy, not one value: 4 events/badges, 8 controls,
  12 popovers and the composer, 16 dialogs and sheets.
- **Elevation:** only floating layers (menus, sheets, dialogs, toasts)
  have shadows. Lists and the calendar are flat.
- **Motion:** 120 / 180 / 260 ms, `--ease-out`. Motion only answers an
  action (opening, completing, planning). `prefers-reduced-motion`
  removes it.

## Components

Shared building blocks in `src/components/ui/`: `Dialog` (centred or
side `sheet`), `Toast` (provider + `useToast`), `Menu`, `Segmented`,
`Switch`, `Field`, `EmptyState`, `Spinner`. CSS classes for buttons
(`.btn`, `.btn-primary|secondary|ghost|danger`, `.btn-sm|lg`,
`.icon-btn`), inputs (`.input`, `.select`, `.textarea`), `.badge`,
`.kbd`, `.skeleton`.

Icon-only buttons always carry `aria-label`, and `data-tip` for the CSS
tooltip.

K.'s replies to a request sit under the composer as one card family
(`.plan`, canvas fill), told apart by their left edge: highlighter for a
finished plan, ink when K. asks a question, a danger fill for an error. A
question reads as K.'s turn: the question in the display face, the request
quoted under it, suggested answers as pills (the composer's example-chip
shape, with an edge because they send at once), and a typed answer in a
small composer frame with the composer's focus ring and an "Answer" button
inside it. Dismissing is the card's × button, as on a result.

## Layout

There is no sidebar. Navigation is one slim bar and everything else is
workspace.

- **Top bar** (`--header-h`, 52px, sticky): the K. mark and the two primary
  destinations (Inbox, Calendar) on the left, the current one on a
  highlighter stroke; the "Tell K." field in the centre (⌘K / Ctrl+K, and
  it shows K. at work while planning); Settings and the account menu on
  the right, kept apart from the primary tabs.
- **Phones** (<768px): a 48px bar with the mark and account menu, plus a
  bottom tab bar (Inbox, Calendar, Tell K., Settings).
- **Page controls live in the page**, not in the global bar: the
  calendar toolbar, the Settings section index.
- **Inbox:** two columns from 1024px (composer, results and the week on
  the left; a sticky "Today" timeline panel on the right), within a
  1400px frame. One column below.
- **Calendar:** edge to edge under the bar; the full 24-hour day scrolls,
  opening near now. Week on desktop, day with a date strip on phones.
- **Settings:** a sticky section index beside the sections at ≥900px; a
  scrolling tab strip under the bar below that.
- **Task details** open in a 520px side sheet (bottom sheet on phones)
  and are edited in place.

## Phones and the iOS app

The iPhone build (Capacitor) is the phone layout above, plus these rules.

- **Safe areas:** `--safe-top/bottom/left/right` wrap `env(safe-area-inset-*)`.
  The top bar grows by `--safe-top` (`--bar-h` is its full height; use it
  for every sticky offset, never `--header-h`); the tab bar, toasts, the
  save bar and bottom sheets clear `--safe-bottom`; `--page-x` clears the
  side insets in landscape.
- **Keyboard:** `--kb-inset` is the keyboard's height (`src/lib/viewport.js`).
  Anything pinned to the bottom sits above it, and the tab bar hides while
  a field in the page has focus.
- **Touch** (`pointer: coarse`): `--control` is 44px, `--control-sm` 36px
  with a 44px hit area on icon buttons; menu rows are 44px. Fields are
  16px text so iOS never zooms into them. Hover styles become pressed
  (`:active`) styles, since a hover sticks after a tap.
- **Type on phones:** page titles 26px, section headings 17px, sheet
  titles 20px; tighter vertical rhythm than desktop (24px between days).
- **Zoom:** off in the iOS app only (native apps don't zoom); the website
  keeps pinch zoom.

## Writing

Sentence case, plain verbs, no all-caps labels. Buttons say what happens
("Save changes", "Delete task"), and the toast repeats the verb
("Task deleted"). Errors say what failed and what to do next.
