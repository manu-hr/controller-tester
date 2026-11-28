# Overview

## The problem
I bought an **Ant GP400** controller and connected it to my **Mac**. The online controller testers I tried did not recognise it. I am new to gaming, so I also want to learn which button is which.

## What we are building
A single-page website that:

1. **Auto-detects** a connected game controller through the browser's built-in Gamepad API (no install, no back end).
2. Shows a **controller diagram** once detected, which lights up live as inputs are used.
3. Keeps an **input checklist** and marks each input **verified** the first time it works, so I can tell at a glance whether the controller is healthy.
4. Later: a small **duck shooting game** on a canvas, played with the controller.

The main goal is #1 to #3: *make sure the controller is in working state.*

## Inputs to verify (19 in total)
| Group | Inputs | How it is checked |
|---|---|---|
| Face buttons | 4 (index 0 to 3) | Pressed once |
| Bumpers | L1, R1 | Pressed once |
| Triggers | L2, R2 (analog 0 to 1) | Pressed once, with a live pressure fill. Bonus: show "reached 100%" |
| Select / Start | 2 | Pressed once |
| Stick clicks | L3, R3 | Pressed once |
| D-pad | Up, Down, Left, Right | Pressed once |
| Home | 1 | Pressed once (some controllers or browsers never report it: allow "skip") |
| Sticks | Left, Right movement | Moved past the dead zone; knob follows live position |

Optional extras: rumble test button (if the browser supports `vibrationActuator`), raw values panel (all buttons and axes as numbers), stick drift check (resting value shown).

## Who it is for
Me first (new to gaming, Mac, Chrome). Then anyone with a controller who wants a quick health check.

## Goals
- Works in Chrome on macOS with the Ant GP400 (XInput or DInput mode).
- No framework, no back end, free hosting.
- Friendly for a beginner: clear "press any button" prompt, troubleshooting tips if nothing is detected.
- Learn TypeScript and front-end basics along the way.

## Non-goals (for now)
- Remapping buttons, saving profiles, accounts, any server.
- Supporting more than one controller at once (show the first; multi-pad can come later).
- Copying any console brand's look, button symbols or names. Face buttons are labelled by position/index, and the controller shape is generic.
