---
name: SaaS Kit V3
description: A multi-tenant SaaS starter drawn as an architect's drawing set — ink on paper by day, a night blueprint by dark.
colors:
  signal-green: "oklch(72.887% 0.21192 147.841)"
  signal-green-night: "oklch(0.696 0.17 162.48)"
  signal-green-ink: "oklch(0.3 0.095 152.535)"
  signal-green-night-ink: "oklch(0.26 0.06 160)"
  focus-green: "oklch(0.723 0.219 149.579)"
  drafting-ink: "oklch(14.077% 0.0044 285.776)"
  drafting-paper: "oklch(1 0 0)"
  night-blueprint: "oklch(0.141 0.005 285.823)"
  night-sheet: "oklch(0.21 0.006 285.885)"
  chalk: "oklch(0.985 0 0)"
  graphite: "oklch(0.552 0.016 285.938)"
  graphite-night: "oklch(0.705 0.015 286.067)"
  tracing-wash: "oklch(0.967 0.001 286.375)"
  tracing-wash-night: "oklch(0.274 0.006 286.033)"
  hairline: "oklch(0.92 0.004 286.32)"
  hairline-night: "oklch(1 0 0 / 10%)"
  redline: "oklch(0.577 0.245 27.325)"
  redline-night: "oklch(0.704 0.191 22.216)"
  neutral-ink: "oklch(0.205 0 0)"
  neutral-chalk: "oklch(0.922 0 0)"
typography:
  display:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, sans-serif"
    fontSize: "clamp(3rem, 6vw, 5.25rem)"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, sans-serif"
    fontSize: "clamp(2.25rem, 4vw, 3rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  accent:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontWeight: 400
    letterSpacing: "normal"
  label:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 400
    letterSpacing: "0.18em"
rounded:
  sm: "calc(0.65rem - 4px)"
  md: "calc(0.65rem - 2px)"
  lg: "0.65rem"
  xl: "calc(0.65rem + 4px)"
spacing:
  gutter-sm: "1rem"
  gutter-md: "1.5rem"
  gutter-lg: "2rem"
  sheet-grid-minor: "24px"
  sheet-grid-major: "120px"
  section: "6rem"
  section-lg: "8rem"
components:
  button-primary:
    backgroundColor: "{colors.signal-green}"
    textColor: "{colors.signal-green-ink}"
    rounded: "{rounded.md}"
    height: "2.25rem"
    padding: "0 1rem"
  button-primary-marketing:
    backgroundColor: "{colors.signal-green}"
    textColor: "{colors.signal-green-ink}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 1.5rem"
  button-outline:
    backgroundColor: "{colors.drafting-paper}"
    textColor: "{colors.drafting-ink}"
    rounded: "{rounded.md}"
    height: "2.25rem"
    padding: "0 1rem"
  chip-filter:
    backgroundColor: "{colors.drafting-paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.sm}"
    height: "2.25rem"
    padding: "0 0.75rem"
  chip-filter-active:
    backgroundColor: "{colors.drafting-ink}"
    textColor: "{colors.drafting-paper}"
    rounded: "{rounded.sm}"
    height: "2.25rem"
    padding: "0 0.75rem"
  input:
    backgroundColor: "{colors.drafting-paper}"
    textColor: "{colors.drafting-ink}"
    rounded: "{rounded.md}"
    height: "2.25rem"
    padding: "0.25rem 0.75rem"
  card:
    backgroundColor: "{colors.drafting-paper}"
    textColor: "{colors.drafting-ink}"
    rounded: "{rounded.xl}"
    padding: "1.5rem"
  keynote:
    backgroundColor: "{colors.drafting-paper}"
    textColor: "{colors.drafting-ink}"
    size: "1.5rem"
---

# Design System: SaaS Kit V3

## Overview

**Creative North Star: "The Architect's Drawing Set"**

The product is a building kit for SaaS, so the interface is drawn like one. Every marketing page is a numbered sheet in a set (A-101 on the landing page through A-501 at sign-in, S-01/S-02 for the legal documents, A-900 for the closing sheet in the footer). Sheets sit on engineering paper, carry rulers, sheet numbers and title blocks, and annotate themselves in small monospace capitals the way a draftsperson labels a drawing. The landing hero is the building itself: a live 3D architectural model in which each floor is an organization, rooms are workspaces, and lit points are members.

The same drawing works in two lights. In light mode it is ink on white drafting paper; in dark mode it is a night blueprint, near-black with chalk-white line work. Everything is drawn from the scheme tokens, so the Green scheme inks the accents in signal green, Green Extended and Orange ink them in forest green and burnt orange on cool slate neutrals, and the Neutral scheme renders the whole set in monochrome graphite. Four schemes × two modes = eight valid renderings of every screen; none may be treated as an afterthought.

The set has two registers. The **marketing site is the expressive layer**: large display type, an italic-serif accent word per headline, hatching, dimension lines, keynotes, a 3D model. The **product (dashboard and admin) is the operational layer**: the same tokens and type, shadcn/ui components at a dense 14px root, no drafting ornament. Brand shows up in the product through precise details, not decoration.

**Key Characteristics:**
- Numbered sheets, rulers, title blocks and keynotes on marketing surfaces
- Hairline rules and ruled grids instead of floating cards and heavy shadows
- One italic-serif accent word per headline; everything else is Bricolage or Inter
- Small monospace capitals for annotations, never for sentences
- Every color comes from a scheme token; eight renderings (Green/Green Extended/Orange/Neutral × light/dark) are all first-class
- Dense operational product UI (14px root) beneath an airy, editorial marketing site

## Colors

A restrained ink-and-paper neutral base with a single accent per scheme (signal green, forest green, burnt orange, or graphite in Neutral), used for highlights, not for surfaces.

Four color schemes ship, selected per user (`User.colorScheme`, default `theme-green`, applied as a class on `<body>`), each with light and dark modes (`.dark` on `<html>`, default dark). The list lives in `COLOR_SCHEMES` (`lib/constants.ts`), which drives the settings picker and the API's validation; adding a scheme means a `.theme-*` / `.dark .theme-*` pair in `app/globals.css` plus an entry there. The tokens in the frontmatter are the Green scheme's light values plus their `-night` counterparts; the Neutral scheme swaps the accent for `neutral-ink` (light) and `neutral-chalk` (dark) and uses pure-gray neutrals. Green Extended and Orange are described below. The normative source is `app/globals.css`.

### Primary
- **Signal Green** (`--primary`, light): the accent. Primary buttons, the 3D model's lit rooms and members, keynote rings, accent-word underlines, icons in schedules, timeline dots. Its night variant **Signal Green Night** is a cooler, deeper green that holds up on the blueprint.
- **Signal Green Ink** / **Signal Green Night Ink** (`--primary-foreground`): dark green-black text on Signal Green in both modes (5.8:1 light, 6.2:1 dark). Never white: white on the night green is only 2.35:1.
- **Focus Green** (`--ring`): focus rings and the sidebar's active accent.

### Neutral
- **Drafting Ink** / **Chalk**: primary text in light / dark mode. Also the line work of the 3D model and the active state of filter chips.
- **Drafting Paper** / **Night Blueprint**: page background in light / dark. **Night Sheet** is the raised card surface in dark mode.
- **Graphite** / **Graphite Night** (`--muted-foreground`): secondary text, annotations, metadata, the grid of the 3D model.
- **Tracing Wash** / **Tracing Wash Night** (`--muted`, `--accent`, `--secondary`): hover fills, schedule row hovers, secondary surfaces.
- **Hairline** / **Hairline Night** (`--border`): every rule, ruled grid, card edge and divider. The night variant is 10% white.
- **Redline** / **Redline Night** (`--destructive`): errors and destructive actions only.

### Green Extended and Orange
Both share a cool slate neutral base (ink `oklch(0.148 0.004 228.8)`, night sheet `oklch(0.218 0.008 223.9)`, slate muted text) and a near-white `--primary-foreground`. White text passes on both accents: Green Extended 4.7:1 light / 6.8:1 dark, Orange 4.9:1 / 6.9:1.
- **Green Extended**: forest green (`oklch(0.527 0.154 150.069)` light, `oklch(0.448 0.119 151.328)` dark). Its charts run in an amber-to-rust ramp.
- **Orange**: burnt orange (`oklch(0.553 0.195 38.402)` light, `oklch(0.47 0.157 37.304)` dark). Its charts run in a slate ramp.
- Their `--sidebar-primary` is a brighter tint that fails with the near-white foreground (2.1–3.4:1). Nothing uses that token today; if a component starts filling with it, retune its foreground first (The Ink-On-Signal Rule).

Charts use the scheme's `--chart-1…5` categorical palette (dashboard only).

### Named Rules
**The Token-Only Rule.** No raw palette colors (`emerald-500`, `#58a6ff`, `rgba(...)`) in components. Every color resolves from a scheme token or a `color-mix()` of tokens, because anything else breaks in most of the eight renderings. Exceptions are third-party brand marks (the Google logo) and raster assets.

**The Signal-Not-Surface Rule.** Signal Green marks things; it does not fill areas. Buttons and small markers only. No green section backgrounds, no green body text.

**The Accent-Is-Not-Text Rule.** Never set text in `text-primary`, in any scheme. Every accent fails 4.5:1 against the page in one of the modes: Green is ≈2.2:1 on paper, and Green Extended and Orange are ≈2.7:1 on the night blueprint. Text is `text-foreground` or `text-muted-foreground`. The accent carries the signal next to the text: link underlines (`underline decoration-primary`), badge fills and borders (`bg-primary/10 border-primary/20` with `text-foreground`), rings, dots and icons. Hover states move toward `text-foreground`, not the accent.

**The Ink-On-Signal Rule.** Text on a Signal Green fill is always the dark Signal Green Ink, in both modes, at ≥ 4.5:1 (currently 5.8:1 light, 6.2:1 dark). Retune `--primary-foreground` rather than overriding colors on individual buttons. The sidebar's primary pair follows the same rule.

## Typography

**Display Font:** Bricolage Grotesque (with ui-sans-serif, sans-serif)
**Body Font:** Inter (with ui-sans-serif, system-ui)
**Accent Font:** Instrument Serif, italic (with Georgia, serif), marketing only
**Label/Mono Font:** IBM Plex Mono (with ui-monospace), marketing only

**Character:** A characterful, slightly quirky grotesque for headlines against a neutral, dense workhorse sans; an italic serif appears exactly once per headline like a hand-lettered note on a technical drawing, and small monospace capitals do the labelling.

Bricolage and Inter load globally (`app/layout.tsx`); Instrument Serif and IBM Plex Mono load only in the marketing layout (`app/(marketing)/_components/drafting/fonts.ts`), exposed as the `font-accent` and `font-annotation` utilities. The root font size is **87.5%** (`html { font-size: 87.5% }`): 14px at the browser default, and still scaling with the visitor's font-size preference. Every rem-based size is therefore 87.5% of Tailwind's nominal value — deliberate, for dashboard density — so a nominal `h-11` is 38.5px, not 44px.

### Hierarchy
- **Display** (600, 3rem → 5.25rem, line-height 0.98, tracking −0.035em): the landing hero `<h1>` and secondary-page `<h1>`s. Balanced wrapping.
- **Headline** (600, 2.25rem → 3rem, line-height 1.05): section `<h2>`s inside sheet headers.
- **Title** (600, 1.25–1.5rem, tracking tight): `<h3>` for schedule rows, phases, cards, dashboard page titles.
- **Body** (400, 1rem = 14px, line-height ~1.6): paragraphs and ledes (`text-lg` on marketing). Keep ledes to ~40rem (`max-w-2xl`).
- **Accent** (Instrument Serif italic 400, inherits the heading size, underlined with a 2px Signal Green decoration): one word or short phrase per headline — "*weekend*", "*already drawn*", "*questions*".
- **Label** (IBM Plex Mono 400, 11px, tracking 0.18em, uppercase): sheet numbers, annotations, dt labels, table/metadata captions.

### Named Rules
**The One-Accent Rule.** At most one italic-serif accent per headline, and none in body copy, buttons or labels.

**The Label-Not-Sentence Rule.** Monospace capitals are for short labels (≤ 4 words). Never set a sentence, a button or an error message in them.

## Layout

A single centered measure: `max-w-6xl`, widening to `76rem` at `lg` (`MARKETING_SURFACE_MAX_WIDTH`), with gutters of 1rem / 1.5rem / 2rem at base / `sm` / `lg` (`DRAFTING_CONTAINER`). Marketing sections breathe (`py-24` → `md:py-32`); section headers use a **12-column sheet header**: sheet label in columns 1–3, headline and lede in 4–12, with a hairline rule above.

Content is arranged in **ruled schedules and grids** rather than card mosaics: features, values and FAQs are numbered rows separated by hairlines; contact channels and title blocks are bordered cell grids (`border-t border-l` on the grid, `border-r border-b` on each cell, so rules never double). The engineering-paper background (24px minor / 120px major grid) sits behind page headers and fades radially.

Responsive behavior: every multi-column layout collapses to one column below `md`; the hero stacks copy above the 3D model (square on mobile, 4:3 from `sm`); schedule rows drop their secondary columns (e.g. the FAQ discipline column) on small screens; 3D callouts hide below `sm`. The product UI uses the shadcn sidebar layout with a collapsible sidebar on mobile.

## Elevation & Depth

Flat by default, with depth expressed through **tonal layering and hairlines**. Light mode lifts cards by border alone (`--card` equals the paper). Dark mode lifts with Night Sheet against Night Blueprint. Shadows are rare and purposeful.

### Shadow Vocabulary
- **Sheet lift** (`box-shadow: 0 30px 60px -30px color-mix(in oklab, var(--foreground) 30%, transparent)`): the sign-in sheet and the plan-view drawing, which read as a sheet of paper lying on the table.
- **Component default** (shadcn `shadow-xs` / `shadow-sm`): buttons and cards in the product UI.
- **Featured edge** (a `border-primary` hairline, no shadow): the featured pricing plan on marketing surfaces.

### Named Rules
**The Paper-Not-Glass Rule.** Surfaces are paper or sheet, never frosted glass. Backdrop blur is limited to small overlays that sit on moving content (3D callouts, the fixed header on scroll).

## Shapes

Soft, small radii from a single token: `--radius` is 0.65rem (Green) or 0.625rem (Neutral, Green Extended, Orange), with `sm/md/lg/xl` derived from it. Buttons and inputs use `md`, cards `xl`, filter chips and keynote legends `sm`, keynotes are full circles. Marketing layouts favor **square-cornered ruled grids** (title blocks, contact channels, schedules) over rounded cards; rounding is kept for interactive controls and freestanding sheets.

Recurring geometry: hairline dimension lines with end ticks, tick-marked rulers aligned to the 24/120px grid, 45° hatching on "section cut" panels, and the isometric/orthographic axonometry of the 3D model.

## Components

### Buttons
Confident and plain: the shadcn button, not re-skinned.
- **Shape:** gently rounded (`{rounded.md}`).
- **Primary:** Signal Green fill with Signal Green Ink text; 2.25rem tall in the product, and at least 44px on marketing surfaces (`h-11 min-h-[44px] px-6`, semibold).
- **Outline:** paper fill, hairline border; the secondary action beside a primary ("View pricing", "Review FAQs").
- **Hover / Focus:** shadcn defaults: slight fill shift on hover; 3px `--ring` at 50% on `:focus-visible`.
- **Destructive / Ghost / Link:** shadcn variants for product UI only.

### Chips
- **Filter chips** (FAQ disciplines): `{rounded.sm}`, hairline border, IBM Plex Mono 11px caps, at least 44px tall. Active = inverted (ink fill, paper text). They are toggle buttons and expose `aria-pressed`.
- **Parts chips** (specification "Includes"): small bordered tags on paper, 12px Inter.

### Cards / Containers
- **Product cards:** shadcn Card: `{rounded.xl}`, `--card` fill, hairline border, `shadow-sm`, 1.5rem padding.
- **Sheets:** marketing panels (sign-in, footer closing sheet, plan-view frame) are `rounded-lg`/`rounded-xl` cards on the paper grid, optionally with the Sheet Lift shadow.
- **Ruled cells:** title blocks, contact channels and brief panels are square cells in a shared ruled grid, 1.5–2.5rem padding.

### Inputs / Fields
- **Style:** shadcn Input: hairline `--input` border, transparent fill, `{rounded.md}`, 2.25rem tall.
- **Focus:** border shifts to `--ring` with a 3px ring at 50%.
- **Error:** `aria-invalid` switches border and ring to `--destructive`.
- **Read-only values** (contact details): IBM Plex Mono value in a bordered field with a 44px icon-only copy button that has an `aria-label`.
- **Forms:** every field has a visible `<Label>`; errors render with `role="alert"` and are linked through `aria-describedby`; confirmations use `role="status"`, never destructive red.

### Navigation
- **Marketing header:** fixed, transparent over the page, gaining a blurred paper background and hairline border after 50px of scroll (no animated border). Logo mark in `--primary` + site name; center links in muted text with 44px hit areas, darkening to the foreground on hover; primary CTA on the right; mobile menu behind a toggle that exposes `aria-expanded` / `aria-controls`.
- **Footer:** the A-900 closing sheet (CTA), then a 12-column index: brand, link index, labelled social icon buttons.
- **Product:** shadcn sidebar with workspace/team switchers; active item uses the sidebar accent tokens. Collapsed to icons, it peeks open on hover at desktop widths with a mouse (≥1024px): it overlays the page with a shadow rather than reflowing it, stays open while one of its menus is open, and collapses when the pointer leaves. The toggle, the rail and Ctrl/⌘+B still pin it open or shut; tablets and phones use the toggle only.

### Sheet Header (signature)
Section intro: IBM Plex Mono label (`A-103 · SPECIFICATION`) in the first 3 columns, a Display/Headline heading with one Accent word and an optional lede in the remaining 9, all under a hairline rule. Secondary pages use the page variant: sheet label, tick ruler, `<h1>`, lede over the paper grid.

### Title Block & Keynotes (signature)
- **Title block:** a ruled 2-column `<dl>` of label/value cells (Project, Sheet, Methods…), purely informational or decorative (`aria-hidden` when decorative).
- **Keynote:** a 1.5rem circle with a Signal Green ring and a mono numeral, pinned over a screenshot, and repeated in a legend beneath it.

### Tenant Model (signature)
The landing hero's live 3D model (plain three.js, orthographic; a framework-free engine in `tenant-model-engine.ts` behind a thin React wrapper). Floors = organizations, rooms = workspaces, points = members; it slowly orbits, cycles through an exploded view, and leans toward the cursor. Colors are read live from the tokens, so it re-inks on scheme/mode change. DOM callouts with leader lines are pinned to 3D anchors. It is lazy-loaded client-side with an SVG line-drawing fallback, renders only while on screen, and holds a single still frame under `prefers-reduced-motion`. A visible Pause/Play control (outside the `role="img"` drawing, which carries a descriptive label) freezes it on its current frame.

### Schedules & RFI Log (signature)
Numbered, hairline-ruled rows: a mono index (`01`, `RFI-001`), an icon or discipline column, a title, and supporting text; the row fills with Tracing Wash on hover. The RFI log is an accordion: the heading wraps the button, which carries `aria-expanded` / `aria-controls`, and the answer is labelled "Response".

## Do's and Don'ts

### Do:
- **Do** draw every color from a scheme token (`bg-card`, `text-muted-foreground`, `border`, `color-mix(in oklab, var(--foreground) 8%, transparent)`), and check all eight renderings: four schemes × light/dark.
- **Do** number marketing sheets and label them in IBM Plex Mono 11px caps (`A-104 · CONSTRUCTION SEQUENCE`).
- **Do** use one italic-serif Accent word per headline, underlined in Signal Green.
- **Do** present lists of features, values and FAQs as numbered, hairline-ruled schedules.
- **Do** build shared grids with `border-t border-l` on the container and `border-r border-b` on cells.
- **Do** give every motion a `prefers-reduced-motion` alternative that keeps the final state (the 3D model freezes on a frame; page reveals render in place).
- **Do** give any decoration that moves for more than 5 seconds a visible Pause control (the 3D model, the testimonial marquee), and pause the marquee on hover and keyboard focus.
- **Do** make every interactive target on marketing surfaces at least 44px (`min-h-[44px]`): the 87.5% root makes nominal Tailwind sizes smaller than they read.
- **Do** keep the product UI on shadcn defaults at the 14px root; bring brand in through tokens and type, not drafting ornament.

### Don't:
- **Don't** use raw Tailwind palette colors or hex values in components.
- **Don't** set text in `text-primary` in any scheme. Put the accent on the underline, fill or border instead.
- **Don't** fill sections or large surfaces with Signal Green.
- **Don't** set sentences, buttons or errors in monospace capitals.
- **Don't** use frosted glass panels, gradient text, glow effects or animated shine borders; this set is paper and ink.
- **Don't** put drafting ornament (rulers, hatching, keynotes, sheet numbers) inside dashboard or admin screens.
- **Don't** render the site name as a heading; each page has exactly one `<h1>`.
