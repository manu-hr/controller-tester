# CLAUDE.md

Controller tester: a static web page that auto-detects a game controller with the browser Gamepad API, draws it, and verifies every input. A duck shooting game comes later.

## Read first
All planning lives in `docs/`. Start with `docs/README.md`, then:
- `docs/04-plan.md` for the current phase and its acceptance criteria. Work one phase at a time.
- `docs/03-gamepad-api.md` for input indexes and detection rules.
- `docs/02-theme.md` for the look (Console dashboard). Do not invent new colours.
- `docs/decisions.md` before changing any tech choice; add a row when a new decision is made.

## Stack (decided, don't change without asking)
- TypeScript (strict) + Vite, **no UI framework**, no back end.
- Plain CSS with variables from `src/styles/theme.css`.
- Vitest for unit tests. Hosting on GitHub Pages.

## Commands
- `npm run dev` start dev server
- `npm run typecheck` / `npm test` / `npm run build`

## Rules
- Keep `src/gamepad/` free of DOM code; `src/gamepad/state.ts` stays pure and unit-tested.
- Only `src/ui/` touches the DOM. Input ids (`s0`..`s3`, `l1`, `r2`, `ls`, ...) are shared by mapping, SVG `data-k` and checklist.
- Use only CSS variables for colours, fonts, radii, durations.
- Original design only: generic controller shape, no console brand names, logos or button symbols.
- Respect `prefers-reduced-motion`.

## About the owner
Back-end Java / Spring Boot developer, new to front end and to gaming, on a Mac with an Ant GP400 controller in Chrome. Explain front-end concepts briefly, with Java comparisons where they help.
