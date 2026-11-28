# Gamepad API notes

The browser has a built-in API for controllers. No library needed. MDN reference: https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API

## How detection works
1. **Nothing is visible until a button is pressed.** For privacy, browsers hide controllers until the user presses a button (or moves a stick) while the page has focus. So the first screen must say "Press any button".
2. The `gamepadconnected` event fires with `event.gamepad` (has `index`, `id`, `mapping`, `buttons`, `axes`).
3. `gamepaddisconnected` fires when it is unplugged or turned off. Go back to the prompt but keep the checklist progress.
4. Also check `navigator.getGamepads()` once on load: if the pad was already "unlocked" in this tab (e.g. after a hot reload), it is there without a new event.

## Reading input: poll, don't wait for events
There are no "button pressed" events. Each frame:
```ts
function frame() {
  const pad = navigator.getGamepads()[activeIndex]; // fresh snapshot every frame
  if (pad) { /* read pad.buttons[i].pressed / .value and pad.axes[i] */ }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```
Important: call `getGamepads()` every frame. In Chrome an old `Gamepad` object does not update.

Think of it like a scheduled job running ~60 times a second that reads current state, rather than an event listener.

## Standard mapping table
When `pad.mapping === "standard"`, these indexes are fixed. Ids are the `data-k` values used in `docs/assets/controller-layout.svg`.

| id | Input | Source |
|---|---|---|
| s0 | Bottom face button | `buttons[0]` |
| s1 | Right face button | `buttons[1]` |
| s2 | Left face button | `buttons[2]` |
| s3 | Top face button | `buttons[3]` |
| l1 | L1 bumper | `buttons[4]` |
| r1 | R1 bumper | `buttons[5]` |
| l2 | L2 trigger (analog) | `buttons[6].value` 0..1 |
| r2 | R2 trigger (analog) | `buttons[7].value` 0..1 |
| sel | Select / Back / Share | `buttons[8]` |
| sta | Start / Menu / Options | `buttons[9]` |
| l3 | Left stick click | `buttons[10]` |
| r3 | Right stick click | `buttons[11]` |
| du | D-pad up | `buttons[12]` |
| dd | D-pad down | `buttons[13]` |
| dl | D-pad left | `buttons[14]` |
| dr | D-pad right | `buttons[15]` |
| home | Home / Guide | `buttons[16]` (may be missing) |
| ls | Left stick move | `axes[0]` x, `axes[1]` y (−1..1, y is down-positive) |
| rs | Right stick move | `axes[2]` x, `axes[3]` y |

## Rules for "verified"
- Button: `pressed === true` once (or `value > 0.5`).
- Trigger: `value > 0.5` once. Show the live value as the pressure fill and a percentage.
- Stick: magnitude `Math.hypot(x, y) > 0.5` once. Use a **dead zone of 0.15** before drawing the knob offset so a resting stick doesn't jitter.
- Drift hint: if a stick at rest reads above 0.15 for 2 seconds, show "possible drift".

## If `mapping` is not "standard"
Some pads in some modes report `mapping: ""` with their own order. Then:
- Show a notice: "Your controller isn't using the standard layout. Try switching its mode (see below)."
- Show the **raw values panel** (every button index and axis as a live number) so the user can still see everything works.
- A "learn mode" (press each input when asked, save the mapping in `localStorage`) is a later stretch goal.

## Rumble (optional)
```ts
pad.vibrationActuator?.playEffect('dual-rumble', { duration: 300, strongMagnitude: 1, weakMagnitude: 0.5 });
```
Chrome supports it for many pads. Hide the button if `vibrationActuator` is missing.

## Mac + Ant GP400 troubleshooting
Show these on the "Not detected?" panel.
1. **Use Chrome.** Safari only recognises a narrow list of controllers (mostly those macOS supports natively). Firefox works for many pads too.
2. **Switch the controller mode.** Many third-party pads have XInput (Xbox style) and DInput (generic) modes, usually switched by holding a button combination while turning it on or a mode switch. Check the GP400 manual. XInput usually gives the standard mapping in Chrome on Mac. Try the other mode if one is not detected.
3. **Try wired (USB-C) first**, then Bluetooth. For Bluetooth pair it in System Settings > Bluetooth.
4. **Click the page, then press a button.** The tab must have focus.
5. **Check macOS sees it**: System Settings > Game Controllers (macOS 14+) lists recognised pads. Not listed there does not always mean the browser can't see it, but it is a clue.
6. Unplug other controllers so the right one is index 0, or let the user pick from a dropdown when more than one is connected.
7. Page must be served over `http://localhost` or `https://` (Vite dev server and GitHub Pages both are). Opening the HTML file directly with `file://` may not work.

## Observed with the Ant GP400 (2026-11-28, Chrome on macOS)
| Connection | macOS / browser name | Detected by the page? |
|---|---|---|
| Wired (USB-C) | "DualShock 4 Wireless Controller" | Yes |
| Bluetooth | "Pro Controller" (Switch-style mode) | No, in Chrome |

Next to try for Bluetooth: open the page in Safari (it reads Switch-style pads through the macOS GameController framework), or pair the pad in a different mode (see the GP400 manual).

## Browser support summary
| Browser (macOS) | Status |
|---|---|
| Chrome / Edge | Best. Standard mapping for most XInput pads. Rumble supported. |
| Firefox | Works for many pads. Rumble limited. |
| Safari | Only controllers macOS supports natively. |
