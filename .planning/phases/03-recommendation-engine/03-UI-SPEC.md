---
phase: 3
slug: recommendation-engine
status: draft
shadcn_initialized: false
preset: none
created: 2026-12-09
---

# Phase 3 — UI Design Contract

> Visual and interaction contract for the Recommendation Engine views.
> Generated inline in autonomous (yolo) mode; self-checked against the 6 dimensions.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none — hand-rolled primitives in `frontend/src/components/ui/` (`button.tsx`, `badge.tsx`, `card.tsx`) |
| Preset | not applicable |
| Component library | none (no Radix/base-ui); local `Button`, `Badge`, `Card`, `CardHeader`, `CardBody` |
| Icon library | `lucide-react` |
| Font | Inter (Google Fonts, weights 400/500/600/700) with `ui-sans-serif` fallback; `--font-sans` in `globals.css` |

New components must reuse these primitives. No new UI dependency is installed in this phase.

---

## Spacing Scale

Tailwind CSS 4 default 4px scale (declared values used by this phase):

| Token | Value | Usage |
|-------|-------|-------|
| 1 | 4px | Icon gaps, badge inner spacing |
| 1.5 | 6px | Inline chip gaps |
| 2 | 8px | Compact element spacing |
| 2.5 | 10px | Card inner rhythm |
| 3 | 12px | Default element spacing |
| 3.5 | 14px | Compact card padding |
| 4 | 16px | Card padding, section gaps |
| 5 | 20px | Page header spacing |
| 6 | 24px | Section separation |

Exceptions: none. Grid layout uses `gap-3`/`gap-4` consistent with `page.tsx`.

---

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Micro label (uppercase) | 9–10px | 600 | 1.2 (`tracking-wide`/`tracking-widest`) |
| Body / rationale | 11–12px | 400–500 | relaxed |
| Card title | 13–14px | 600 | snug |
| Metric | 14–16px | 600 | none (`num` = tabular nums) |
| Page title | 20px (PageHeader, existing) | 600 | tight |

Rule: numbers always carry the `num` class (tabular figures). Labels are uppercase micro-caps; prose is sentence case.

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#f5f6f8` (`--color-canvas`) | App background |
| Secondary (30%) | `#ffffff` (`--color-surface`) | Cards, sidebar, panels |
| Accent (10%) | `#2563eb` (`--color-brand`) | AI sparkle icon, primary CTA only, active nav |
| Destructive | `#dc2626` (`--color-critical`) | Critical risk values and P1 priority badge only |

Supporting semantic tokens: `--color-healthy #22c55e`, `--color-warn #f59e0b`, their `-soft` variants, `--color-ink #111111`, `--color-ink-soft #52525b`, `--color-ink-muted #7c7c87`, `--color-line #e6e8ec`.

Accent reserved for: the sparkle/AI glyph, the single primary action, and the active navigation item. Never for body text or every interactive element.

Risk is never colour alone: every percentage sits next to a text label ("Risk now", "After move", "Donor after") and a badge word (`healthy` / `at risk` / `critical`).

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | None in Phase 3 — the view is read-only. "Dispatch task" is deliberately withheld until Phase 4 owns the workforce loop. |
| Empty state heading | No open recommendations |
| Empty state body | Plans appear here when a zone's risk crosses the alert threshold. Trigger the Ward B surge to see the AI plan a transfer. |
| Error state | Recommendation list unavailable — the last snapshot is shown read-only. Reconnect the API to refresh. |
| Destructive confirmation | Not applicable — no destructive action in this phase. |
| Offline pill | Offline snapshot (existing `DemoBar` label) |

Micro-copy on the card: `Risk now` / `After move` / `Donor after` / `confidence` / `handling` / `forecast`.

---

## Component Contracts

### RecommendationCard (extend existing `frontend/src/components/recommendation-card.tsx`)

| Slot | Content | Source field |
|------|---------|--------------|
| Header | priority badge + category + title | `priority`, `category_name`, `title` |
| Confidence | right-aligned `NN%` under a `confidence` micro label | `confidence` |
| Impact strip | `Risk now` → `After move` with coverage `NN% → NN% cover` | `risk_before`, `risk_after`, `coverage_before`, `coverage_after` |
| Donor strip (new) | `{donor} → {target}` + `Donor after: NN% risk · N → N available` | `donor_location_name`, `target_location_name`, `donor_risk_after`, `donor_available_before/after` |
| Rationale | up to 3 bullet lines with check icon | `rationale` |
| Footer | quantity/unit, available before→after, forecast | `quantity`, `unit`, `available_before/after`, `expected_demand` |
| Dispatch | hidden (`onDispatch` unset) in Phase 3 | — |

Layout: single column card, `rounded-xl border border-line bg-white p-4`, `animate-rise` entry, no nested scroll.

### Recommendations page (`frontend/src/app/recommendations/page.tsx`)

- `"use client"`; reads `useOps()`; `if (!state) return null` guard (repo convention).
- `PageHeader` eyebrow "AI planning", title "Recommendations", description "Safe redistribution plans with projected impact on both zones."
- List: `space-y-3`, one full `RecommendationCard` per `state.recommendations` (already priority-sorted by the backend).
- Empty state: `Card` + `CardBody` centered, Sparkles glyph, copy above.
- Optional secondary card: "Recently actioned" list from `state.history` (max 3) with status badge — only if it stays read-only.
- Offline mode: render cached snapshot; no mutation controls.

### Dashboard (`frontend/src/app/page.tsx`)

Replace the "AI recommendations" `Placeholder` with the top `state.recommendations[0]` in `compact` mode, or the same empty state when none. No new maths.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required |
| third-party | none | not required |

No registry components are installed. All UI is local.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS — every user-visible string is specified, no lorem/placeholder text, empty and error states have next steps
- [x] Dimension 2 Visuals: PASS — component slots, layout and data sources are specified per element
- [x] Dimension 3 Color: PASS — semantic tokens only, accent explicitly reserved, risk never colour-only
- [x] Dimension 4 Typography: PASS — roles, sizes and weights match the existing scale, `num` rule stated
- [x] Dimension 5 Spacing: PASS — 4px scale, declared values only, no arbitrary pixel values
- [x] Dimension 6 Registry Safety: PASS — no third-party registry blocks used

**Approval:** approved 2026-12-09 (autonomous mode)
