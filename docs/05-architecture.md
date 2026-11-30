# Architecture

Static site, no back end. Three layers, each with one job.

```
controller-tester/
├── CLAUDE.md               instructions for Claude Code
├── README.md
├── index.html              page shell, fonts, <body class="theme-dash">
├── package.json            scripts: dev, build, preview, typecheck, test
├── tsconfig.json           strict TypeScript
├── vite.config.ts          base path for GitHub Pages
├── public/                 static files copied as-is (favicon later)
├── docs/                   all planning docs (you are here)
│   └── assets/controller-layout.svg
└── src/
    ├── main.ts             wires everything together
    ├── styles/
    │   ├── theme.css       Console dashboard variables (only place colours live)
    │   └── app.css         component styles using the variables
    ├── gamepad/            NO DOM CODE HERE
    │   ├── mapping.ts      the 19 inputs: id, label, button index or axes
    │   ├── watcher.ts      connect/disconnect + rAF polling, emits snapshots
    │   └── state.ts        pure logic: waiting/pressed/verified, dead zone, counts
    ├── ui/
    │   ├── connectScreen.ts  "Press any button" + tips
    │   ├── controllerSvg.ts  the SVG markup string
    │   ├── testerView.ts     status bar, diagram, checklist, reset, raw values
    │   ├── session.ts        checklist progress in sessionStorage
    │   ├── tabs.ts           Test / Play switch (#play in the URL)
    │   └── gameView.ts       duck game canvas, score bar, best score (localStorage)
    └── game/               NO DOM CODE HERE
        └── engine.ts       duck game rules: tick(state, input, dt, rng) -> new state
```

## Data flow (one frame)
```
navigator.getGamepads()  →  watcher.ts  →  snapshot {buttons[], axes[]}
                                              │
                                              ▼
                                         state.ts (pure)
                                              │  {id → 'waiting'|'pressed'|'verified', values, count}
                                              ▼
                                         testerView.ts  →  toggles classes on [data-k], updates text
```
Like a Spring app: `watcher` is the input adapter, `state` is the service layer (pure, unit-tested), `ui` is the view.

## Conventions
- Strict TypeScript, no `any`.
- Only `src/ui/*` touches the DOM. Only `src/gamepad/watcher.ts` touches `navigator`.
- Colours, fonts, radii and durations come only from CSS variables in `theme.css`.
- Update the DOM only when a state changes (compare with last frame) to keep it cheap.
- Input ids (`s0`, `l2`, `ls`, ...) are shared by mapping, SVG `data-k` and checklist rows.

## Testing
- `vitest` for `src/gamepad/state.ts` and `mapping.ts` with fake snapshots.
- Manual test on the real GP400 for each phase's acceptance criteria.
