# TrackWheels — Clinical Blue

A shared visual system for equipment operations in a hospital demonstration workspace.

## Foundation

| Token | Value | Role |
| --- | --- | --- |
| Background | `#F5F7FB` | Low-glare workspace canvas |
| Surface | `#FFFFFF` | Tables, panels and forms |
| Foreground | `#172B45` | Primary text |
| Ink / navigation | `#14263E` / `#12243A` | Persistent wayfinding |
| Primary | `#3C5EDB` | Main actions and selected views |
| Success | `#157D5A` on `#EDF8F2` | Healthy / verified states |
| Warning | `#9B680B` on `#FFF8E9` | At-risk / in-transit states |
| Danger | `#CC3E48` on `#FEF0F1` | Critical risk / security holds |
| Border | `#E5EAF2` | Quiet grouping and separation |

Typography uses Inter, with tabular operational figures, sentence-case headings, and smaller metadata. Panels share a 13px radius, restrained shadows, and consistent spacing. Status is communicated with text as well as color.

## Sources

- `src/app/globals.css`: semantic Tailwind tokens, component styles, density and contrast variants, responsive layout, print and reduced-motion rules.
- `src/components/ui/clinical.tsx`: shared panels, headings, buttons, badges, native dialogs and brand mark.
- `src/store/useWorkspaceStore.ts`: shared display preferences and workspace panels.
- `src/components/AppShell.tsx`: navigation, search, alert center, and display preferences.

Use semantic utilities such as `text-foreground`, `text-muted`, `bg-primary`, and `border-border` on new screens instead of hard-coded colors. Reserve red and amber for status, not decorative emphasis. Do not imply medical certification or real 5G connectivity through visual badges.

## Display preferences

Appearance settings provide Comfortable and Compact density and a Higher contrast option. Preferences persist in browser storage on the current device. They do not change operational data. The browser's reduced-motion preference is respected automatically.

## Interaction and accessibility

- Named icon controls and a skip-to-content link.
- Native dialogs for keyboard focus trapping, Escape dismissal, and focus restoration.
- Visible keyboard focus rings, labeled filters, and textual risk states.
- Responsive navigation, horizontally scrollable data tables, and a touch-oriented porter workspace.
- Print rules remove navigation and action controls.

These are accessibility-oriented design choices, not a claim of completed WCAG certification.
