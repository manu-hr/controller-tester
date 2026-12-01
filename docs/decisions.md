# Decision log

Newest at the bottom. Add a row whenever something is decided.

| # | Date | Decision | Why |
|---|---|---|---|
| 1 | 2026-11-28 | Build a web page, not a native app | The browser Gamepad API reads controllers directly; nothing to install; easy to share. |
| 2 | 2026-11-28 | **TypeScript + Vite, no framework** | Type safety feels familiar coming from Java. Vite gives a dev server with hot reload and a one-command build. The UI is one screen, so React/Vue would add more to learn than it saves. |
| 3 | 2026-11-28 | **No back end** | Everything happens in the browser. A Spring Boot service would add nothing for this. |
| 4 | 2026-11-28 | **Console dashboard theme** (not Retro arcade) | Cleaner and easier to read. Graphite + electric blue + amber (pressed) + mint (verified); Sora + Inter fonts; rounded corners. Spec in 02-theme.md. |
| 5 | 2026-11-28 | Theme lives in CSS variables on a body class (`theme-dash`) | Components read only variables, so another theme later is one extra class. |
| 6 | 2026-11-28 | Host on **GitHub Pages** via GitHub Actions | Free, static, deploys on every push to `main`. |
| 7 | 2026-11-28 | Target **Chrome on macOS** first | Safari's controller support is narrower; Chrome handles most pads in standard mapping. Firefox/Safari are "nice to have". |
| 8 | 2026-11-28 | Generic controller drawing, inputs labelled by index/position | Keep it original; no console brand symbols. |
| 9 | 2026-11-28 | Duck game is Phase 5, on `<canvas>`, same theme | Tester first. The game reuses the same gamepad module. |
| 10 | 2026-11-28 | Vitest for unit tests of pure logic | Same config as Vite; like JUnit for the state module. |
| 11 | 2026-11-28 | Added `--fs-h1: 24px` token for the page title | The theme had no title size and colours/fonts must come from variables. |
| 12 | 2026-11-28 | Watcher also polls `getGamepads()` every 250ms while nothing is connected | `gamepadconnected` does not always fire (e.g. pad already unlocked after a hot reload). |
| 13 | 2026-11-28 | Radial dead zone 0.15, rescaled so the knob starts smoothly at its edge | No jitter at rest, no jump when leaving the dead zone. |
| 14 | 2026-11-28 | Drift hint: stick steady (±0.05) between 0.15 and 0.5 for 2s | Simple rule from 03-gamepad-api.md; "steady" avoids flagging a stick that is being moved. Holding a stick half-way still triggers it, hence "possible". |
| 15 | 2026-11-28 | Only Home can be skipped; skipped inputs leave the total (19 → 18) | Many pads have no usable Home button in the browser. |
| 16 | 2026-11-28 | Progress kept in `sessionStorage` (per tab) | Survives reloads while testing; a new tab starts fresh. |
| 17 | 2026-11-28 | Rumble button shown only if `vibrationActuator.playEffect` exists; hidden if the effect fails | Matches Phase 3 "vibrates or is hidden". |
| 18 | 2026-11-30 | Game rules in `src/game/engine.ts` (pure, tested); canvas drawing in `src/ui/gameView.ts` | Keeps the "only `src/ui/` touches the DOM" rule; same split as state.ts / testerView.ts. |
| 19 | 2026-11-30 | One watcher feeds whichever view is open; the game pauses when Play is hidden or the pad disconnects | No frames reach the game, so its clock stops; frame gaps are capped at 50ms. |
| 20 | 2026-11-30 | Game canvas colours read from the theme's CSS variables at runtime | No new colours; sky = `--accent`, hit = `--pressed`, score = `--ok`. |
| 21 | 2026-11-30 | Shoot fires once per pull (rising edge); round restart locked for 1s after it ends | Holding R2 must not machine-gun or instantly restart. |
| 22 | 2026-11-30 | Light rumble (90ms) on hit when the pad supports it | Optional Phase 5 item; reuses the watcher's rumble. |
| 23 | 2026-12-01 | Deploy workflow runs `npm test` before `build`; keep `base: './'` | Broken tests never reach Pages; built asset paths are relative so the `/controller-tester/` sub-path works. |
