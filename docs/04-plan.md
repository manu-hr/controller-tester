# Plan

Each phase ends with something that runs. Do them in order. Tick acceptance criteria before moving on.

## Phase 0: Project setup
- `npm install`, `npm run dev` shows the blank page with the theme background.
- Git repo created, first commit pushed to GitHub.

**Done when:** `npm run dev`, `npm run build` and `npm run typecheck` all succeed.

## Phase 1: Detect the controller
- Connect screen: "Press any button on your controller", pulsing outline, "Not detected?" tips (03-gamepad-api.md).
- `src/gamepad/watcher.ts`: listen for `gamepadconnected` / `gamepaddisconnected`, plus a `getGamepads()` check on load.
- On connect, show the status bar: green breathing dot, `gamepad.id`, `mapping`, number of buttons and axes.
- On disconnect, return to the connect screen.

**Done when:**
- [ ] With the GP400 plugged in, pressing any button shows its name within a second.
- [ ] Unplugging shows the connect screen again; plugging back in and pressing a button reconnects.
- [ ] Works in Chrome on the Mac. Result in Safari noted in decisions.md.

## Phase 2: Controller diagram and checklist (the main goal)
- Copy `docs/assets/controller-layout.svg` into `src/ui/controllerSvg.ts` as a string and inject it.
- `src/gamepad/mapping.ts`: typed list of the 19 inputs (id, label, index or axes).
- `src/gamepad/state.ts`: pure functions that take a snapshot and return each input's state (waiting / pressed / verified) and the verified count. No DOM here.
- `requestAnimationFrame` loop: read snapshot, update state, toggle `.on` / `.ok` classes on `[data-k]` elements and checklist rows.
- L2/R2 pressure fill, stick knobs follow the axes with a 0.15 dead zone.
- Progress bar and "N of 19 verified". Reset checklist button.
- Legend under the diagram (Waiting / Pressed / Verified).

**Done when:**
- [ ] Each of the 19 inputs lights amber while held and stays mint after.
- [ ] Triggers show a smooth fill from 0 to 100%.
- [ ] Knobs follow the sticks and sit centred at rest (no jitter).
- [ ] Count reaches 19 of 19 (or 18 with Home skipped) and shows a "Controller looks good" message.
- [ ] Reset sets everything back to Waiting.
- [ ] Unit tests for `state.ts` pass (`npm test`): press → pressed, release → verified, dead zone, trigger threshold.
- [ ] Layout matches 02-theme.md on desktop and on a phone-width window.

## Phase 3: Polish and helpers
- Raw values panel (toggle): every `buttons[i].value` and `axes[i]` live, for non-standard pads.
- Non-standard mapping notice.
- Stick drift hint.
- Rumble test button (hidden when unsupported).
- "Skip" for Home.
- Remember progress in `sessionStorage` (optional).
- Accessibility pass: focus rings, `role="status"`, reduced motion.

**Done when:**
- [ ] Raw panel numbers change live for every input.
- [ ] Rumble button vibrates the GP400 in Chrome, or is hidden.
- [ ] With "Reduce motion" turned on in macOS settings, nothing animates.

## Phase 4: Deploy (workflow added; verify the public URL)
- GitHub Actions workflow builds and publishes to GitHub Pages on push to `main` (06-setup-and-deploy.md).
- Set `base` in `vite.config.ts` if needed.

**Done when:**
- [ ] Public URL loads and detects the controller exactly like localhost.

## Phase 5 (later): Duck shooting game
- New view "Play" next to "Test", reusing `src/gamepad/`.
- `<canvas>` game loop in `src/game/`: ducks fly across a blue sky band, left stick moves a crosshair, R2 (or bottom face button) shoots, amber flash on hit, mint score.
- Rounds of 60 seconds, high score in `localStorage`.
- Optional: rumble on hit.

**Done when:**
- [ ] Crosshair moves smoothly with the stick, shooting hits and misses register, score saves between visits.

## Learning notes for a Java developer
- `npm` + `package.json` is like Maven + `pom.xml`. `node_modules/` is like `~/.m2`.
- `npm run dev` is like running Spring Boot with devtools: saves reload instantly.
- TypeScript `interface` / `type` are compile-time only (gone at runtime), like generics erasure but for everything.
- `requestAnimationFrame` is the browser's frame timer (~60 per second).
