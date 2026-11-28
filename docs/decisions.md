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
