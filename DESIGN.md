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

## Writing

Sentence case, plain verbs, no all-caps labels. Buttons say what happens
("Save changes", "Delete task"), and the toast repeats the verb
("Task deleted"). Errors say what failed and what to do next.
