// Duck game rules. Pure: no DOM, no canvas, no clock, no Math.random.
// The UI calls tick() once per frame with the input and the elapsed time,
// and draws whatever state comes back. Unit-tested in engine.test.ts.
//
// Java comparison: this is a state machine service. `tick` is like a
// @Scheduled method that takes the old state and returns the new one,
// except nothing is mutated: each tick builds a new GameState.
import { applyDeadZone, type Snapshot } from '../gamepad/state';

/** Logical playfield size. The canvas scales this to whatever size it has. */
export const WORLD = { w: 800, h: 450 } as const;
/** Ducks fly inside the sky band; below it is ground. */
export const SKY = { top: 0, bottom: 330 } as const;

export const ROUND_MS = 60_000;
/** After a round ends, ignore start presses briefly so a held trigger doesn't restart it. */
export const RESTART_LOCK_MS = 1_000;
export const CROSSHAIR_SPEED = 650; // px per second at full tilt
export const HIT_RADIUS = 28;
export const FLASH_MS = 260;
const MAX_DUCKS = 6;
const GRAVITY = 1400; // px/s², for falling ducks

/** Random number source in [0, 1). Injected so tests are repeatable. */
export type Rng = () => number;

export interface GameInput {
  /** Left stick after the dead zone, each -1..1. */
  aimX: number;
  aimY: number;
  /** Shoot held (R2 past half-way or the bottom face button). */
  shoot: boolean;
  /** Start held (Start button). Shoot also starts a round. */
  start: boolean;
}

export interface Duck {
  id: number;
  x: number;
  baseY: number;
  y: number;
  vx: number; // px/s, sign = direction
  phase: number; // bob + wing flap
  state: 'flying' | 'falling';
  vy: number; // only used while falling
}

export interface Flash {
  x: number;
  y: number;
  age: number; // ms
  kind: 'hit' | 'miss';
}

export type Phase = 'ready' | 'playing' | 'over';

export interface GameState {
  phase: Phase;
  timeLeft: number; // ms
  sinceOver: number; // ms since the round ended
  score: number; // ducks hit
  shots: number;
  crosshair: { x: number; y: number };
  ducks: readonly Duck[];
  flashes: readonly Flash[];
  spawnIn: number; // ms until the next duck
  nextId: number;
  prevShoot: boolean;
  prevStart: boolean;
}

export type GameEvent = 'start' | 'hit' | 'miss' | 'roundOver';

export interface TickResult {
  state: GameState;
  events: GameEvent[];
}

export function newGame(): GameState {
  return {
    phase: 'ready',
    timeLeft: ROUND_MS,
    sinceOver: 0,
    score: 0,
    shots: 0,
    crosshair: { x: WORLD.w / 2, y: SKY.bottom / 2 },
    ducks: [],
    flashes: [],
    spawnIn: 600,
    nextId: 1,
    prevShoot: false,
    prevStart: false,
  };
}

/** Read the game controls from a controller snapshot (standard mapping). */
export function gameInput(snap: Snapshot): GameInput {
  const { x, y } = applyDeadZone(snap.axes[0] ?? 0, snap.axes[1] ?? 0);
  const r2 = snap.buttons[7];
  const bottom = snap.buttons[0];
  return {
    aimX: x,
    aimY: y,
    shoot: (r2?.value ?? 0) > 0.5 || (bottom?.pressed ?? false),
    start: snap.buttons[9]?.pressed ?? false,
  };
}

/** 0 at the start of a round, 1 at the end. Ducks get faster and more frequent. */
function difficulty(s: GameState): number {
  return Math.min(1, Math.max(0, 1 - s.timeLeft / ROUND_MS));
}

function spawnDuck(id: number, d: number, rng: Rng): Duck {
  const fromLeft = rng() < 0.5;
  const speed = (150 + rng() * 90) * (1 + d * 0.8);
  const baseY = 60 + rng() * (SKY.bottom - 140);
  return {
    id,
    x: fromLeft ? -40 : WORLD.w + 40,
    baseY,
    y: baseY,
    vx: fromLeft ? speed : -speed,
    phase: rng() * Math.PI * 2,
    state: 'flying',
    vy: 0,
  };
}

function moveDuck(duck: Duck, sec: number): Duck {
  if (duck.state === 'falling') {
    const vy = duck.vy + GRAVITY * sec;
    return { ...duck, vy, y: duck.y + vy * sec, phase: duck.phase + sec * 4 };
  }
  const phase = duck.phase + sec * 3;
  return { ...duck, x: duck.x + duck.vx * sec, phase, y: duck.baseY + Math.sin(phase) * 18 };
}

const onScreen = (d: Duck): boolean =>
  d.state === 'falling' ? d.y < WORLD.h + 40 : d.x > -60 && d.x < WORLD.w + 60;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Advance the game by `dtMs` milliseconds. */
export function tick(prev: GameState, input: GameInput, dtMs: number, rng: Rng): TickResult {
  const dt = clamp(dtMs, 0, 50); // a long pause (tab hidden) must not teleport ducks
  const sec = dt / 1000;
  const events: GameEvent[] = [];
  const shootPressed = input.shoot && !prev.prevShoot; // rising edge: one shot per pull
  const startPressed = input.start && !prev.prevStart;

  let s: GameState = { ...prev, prevShoot: input.shoot, prevStart: input.start };

  // Crosshair moves in every phase so the player can warm up.
  s.crosshair = {
    x: clamp(s.crosshair.x + input.aimX * CROSSHAIR_SPEED * sec, 0, WORLD.w),
    y: clamp(s.crosshair.y + input.aimY * CROSSHAIR_SPEED * sec, 0, WORLD.h),
  };

  // Start a round from 'ready', or from 'over' once the lock has passed.
  const canStart = s.phase === 'ready' || (s.phase === 'over' && s.sinceOver >= RESTART_LOCK_MS);
  if (canStart && (startPressed || shootPressed)) {
    return {
      state: { ...newGame(), phase: 'playing', crosshair: s.crosshair, prevShoot: input.shoot, prevStart: input.start },
      events: ['start'],
    };
  }

  // Ducks and flashes keep animating in every phase.
  let ducks = s.ducks.map((d) => moveDuck(d, sec));
  let flashes = s.flashes.map((f) => ({ ...f, age: f.age + dt })).filter((f) => f.age < FLASH_MS);

  if (s.phase === 'playing') {
    // Spawn
    let spawnIn = s.spawnIn - dt;
    let nextId = s.nextId;
    if (spawnIn <= 0) {
      if (ducks.filter((d) => d.state === 'flying').length < MAX_DUCKS) {
        ducks = [...ducks, spawnDuck(nextId++, difficulty(s), rng)];
      }
      spawnIn += 1100 - 500 * difficulty(s);
    }

    // Shoot
    let { score, shots } = s;
    if (shootPressed) {
      shots++;
      const { x, y } = s.crosshair;
      let target: Duck | null = null;
      let best = HIT_RADIUS;
      for (const d of ducks) {
        const dist = Math.hypot(d.x - x, d.y - y);
        if (d.state === 'flying' && dist <= best) {
          best = dist;
          target = d;
        }
      }
      if (target) {
        score++;
        const id = target.id;
        ducks = ducks.map((d) => (d.id === id ? { ...d, state: 'falling' as const, vy: -120 } : d));
        flashes = [...flashes, { x, y, age: 0, kind: 'hit' }];
        events.push('hit');
      } else {
        flashes = [...flashes, { x, y, age: 0, kind: 'miss' }];
        events.push('miss');
      }
    }

    const timeLeft = Math.max(0, s.timeLeft - dt);
    s = { ...s, spawnIn, nextId, score, shots, timeLeft };
    if (timeLeft === 0) {
      s = { ...s, phase: 'over', sinceOver: 0 };
      events.push('roundOver');
    }
  } else if (s.phase === 'over') {
    s = { ...s, sinceOver: s.sinceOver + dt };
  }

  return { state: { ...s, ducks: ducks.filter(onScreen), flashes }, events };
}

/** Hits as a whole percentage of shots, 0 when nothing was fired. */
export function accuracy(s: Pick<GameState, 'score' | 'shots'>): number {
  return s.shots === 0 ? 0 : Math.round((s.score / s.shots) * 100);
}
