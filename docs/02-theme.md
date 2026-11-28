# Theme: Console dashboard

Source of truth for colours, type and behaviour. The variables are already in `src/styles/theme.css`, and the controller state rules are in `src/styles/app.css`. Live preview: https://claude.ai/artifact/R4wajEpmJGGGmaEEumDQFq (Console dashboard tab).

## Feel
A calm, modern dashboard: dark graphite ground, one electric-blue accent, amber when something is pressed right now, mint when it has been verified. Glow is used **only** for "pressed" and the live status light.

## Colour tokens
| Token | Value | Used for |
|---|---|---|
| `--bg` | `#0e1116` | Page background |
| `--surface` | `#161b22` | Panels, status bar, tabs |
| `--shell` | `#1d242e` | Controller body |
| `--ink` | `#e8edf3` | Main text |
| `--muted` | `#93a1b2` | Secondary text, labels, index numbers |
| `--line` | `#2a3340` | Borders (1px) |
| `--idle` | `#222a35` | Input that is waiting |
| `--accent` | `#4c8dff` | Focus rings, primary action, progress bar start |
| `--on-accent` | `#0e1116` | Text on accent or pressed fills |
| `--pressed` | `#ffb547` | Input held right now |
| `--ok` | `#3ddc97` | Input verified |

Effects: `--glow-pressed: 0 0 14px 2px rgba(255,181,71,.55)`, `--glow-ok: 0 0 12px rgba(61,220,151,.5)`, `--glow-filter: drop-shadow(0 0 8px rgba(255,181,71,.7))` (for SVG).

## Type
- **Sora 600** for headings and the progress count ("12 of 19 verified").
- **Inter 400/500** for body text, 14 to 16px.
- Sizes: `--fs-h2` 18px, `--fs-label` 14px, `--fs-body` 15px, `--fs-small` 14px, `--fs-chip` 12px.
- Fonts come from Google Fonts (link already in `index.html`).

## Shape and spacing
Panels 14px radius, buttons and chips 10px, status dot round. Spacing scale 4 / 8 / 16 / 24px. Touch targets at least 44px tall.

## The three input states
Used identically on the diagram and in the checklist.

| State | Meaning | Diagram | Checklist chip |
|---|---|---|---|
| Waiting | Not pressed yet | Fill `--idle`, stroke `--line` | "Waiting", muted border |
| Pressed | Held right now | Fill `--pressed` + amber glow, 1.06 pop over 120ms ease-out | "Pressed", amber fill |
| Verified | Worked at least once | Fill `color-mix(--ok 30%, --idle)`, stroke `--ok` | "OK", mint text and border |

Pressed wins over Verified while held. Triggers also show a pressure fill (`.lvl` rect) that grows with the analog value. Stick knobs move with the axes (max offset 14px in the SVG).

## Page layout
```
┌──────────────────────────────────────────────────────────────┐
│ Controller check                                             │
│ Press every input once. Each one turns green when it works.  │
├──────────────────────────────────────────────────────────────┤
│ ● Controller connected  Ant GP400 · standard · 17 btn, 4 axes│
│   [████████░░░░]  12 of 19 verified                          │
├───────────────────────────────────────┬──────────────────────┤
│  Controller diagram (SVG)  ~60%       │  Input checklist     │
│                                       │  name · index · chip │
│  Legend: Waiting / Pressed / Verified │  [Reset checklist]   │
└───────────────────────────────────────┴──────────────────────┘
```
- Desktop (900px and up): two columns, `minmax(0,1.55fr) minmax(0,1fr)`, diagram is sticky.
- Phone: stack title, status, diagram, checklist. 16px side gutter, no sideways scroll. Legend becomes one column under 600px.
- Max content width 1240px, side padding `max(5vw, 16px)`.
- Status bar: breathing status dot (green when connected; show a grey/amber dot and "Press any button" when not), controller name from `gamepad.id`, mapping, button/axis counts, progress bar (blue to mint gradient, grows over 400ms), count text.

Before detection, show a centered panel instead of the stage: "Press any button on your controller", a pulsing outline of the controller, and a collapsible "Not detected?" tips list (see 03-gamepad-api.md).

## Motion
Ease-out only, nothing longer than 400ms. Status light "breathes" (opacity pulse, 2s). Everything off under `prefers-reduced-motion: reduce`.

## Accessibility
- Visible focus ring: 2px `--accent`, 2px offset.
- Status bar has `role="status"` so screen readers hear connect/disconnect.
- State is never colour-only: the checklist chip carries the word.

## Later: duck game palette
Blue (`--accent`) for the sky band, amber (`--pressed`) for hits, mint (`--ok`) for the score.
