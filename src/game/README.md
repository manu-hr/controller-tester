Duck game rules (Phase 5). Pure TypeScript: no DOM, no canvas, no clock, no Math.random.

- `engine.ts`: `newGame()`, `tick(state, input, dtMs, rng)`, `gameInput(snapshot)`, `accuracy()`.
- `engine.test.ts`: unit tests with a seeded random source.

Drawing, the score bar and the best score (localStorage) live in `src/ui/gameView.ts`,
because only `src/ui/` may touch the DOM.
