import { describe, expect, it } from 'vitest';
import {
  accuracy,
  CROSSHAIR_SPEED,
  gameInput,
  newGame,
  RESTART_LOCK_MS,
  ROUND_MS,
  tick,
  WORLD,
  type Duck,
  type GameInput,
  type GameState,
} from './engine';

/** Repeatable "random" numbers (simple LCG), like a seeded java.util.Random. */
function seeded(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const idle: GameInput = { aimX: 0, aimY: 0, shoot: false, start: false };
const FRAME = 16;

/** Run many frames with the same input. */
function run(state: GameState, input: GameInput, ms: number, rng = seeded()) {
  const events: string[] = [];
  let s = state;
  for (let t = 0; t < ms; t += FRAME) {
    const r = tick(s, input, FRAME, rng);
    s = r.state;
    events.push(...r.events);
  }
  return { s, events };
}

function playing(): GameState {
  return tick(newGame(), { ...idle, start: true }, FRAME, seeded()).state;
}

function duckAt(x: number, y: number, id = 99): Duck {
  return { id, x, baseY: y, y, vx: 0, phase: 0, state: 'flying', vy: 0 };
}

describe('starting', () => {
  it('starts in ready and begins a round on Start', () => {
    expect(newGame().phase).toBe('ready');
    const r = tick(newGame(), { ...idle, start: true }, FRAME, seeded());
    expect(r.state.phase).toBe('playing');
    expect(r.events).toEqual(['start']);
  });

  it('shoot also starts a round, without counting a shot', () => {
    const r = tick(newGame(), { ...idle, shoot: true }, FRAME, seeded());
    expect(r.state.phase).toBe('playing');
    expect(r.state.shots).toBe(0);
  });
});

describe('crosshair', () => {
  it('moves with the stick and stops at the edges', () => {
    const r = tick(newGame(), { ...idle, aimX: 1 }, 50, seeded());
    expect(r.state.crosshair.x).toBeCloseTo(WORLD.w / 2 + CROSSHAIR_SPEED * 0.05);
    const far = run(newGame(), { ...idle, aimX: 1, aimY: -1 }, 3000).s;
    expect(far.crosshair).toEqual({ x: WORLD.w, y: 0 });
  });

  it('clamps a huge frame gap so nothing teleports', () => {
    const r = tick(newGame(), { ...idle, aimX: 1 }, 5000, seeded());
    expect(r.state.crosshair.x).toBeCloseTo(WORLD.w / 2 + CROSSHAIR_SPEED * 0.05);
  });
});

describe('shooting', () => {
  it('hits a duck under the crosshair: score +1, duck falls', () => {
    const s = { ...playing(), ducks: [duckAt(400, 165)] };
    const r = tick(s, { ...idle, shoot: true }, FRAME, seeded());
    expect(r.events).toContain('hit');
    expect(r.state.score).toBe(1);
    expect(r.state.shots).toBe(1);
    expect(r.state.ducks.find((d) => d.id === 99)?.state).toBe('falling');
    expect(r.state.flashes[0]?.kind).toBe('hit');
  });

  it('misses when no duck is near', () => {
    const s = { ...playing(), ducks: [duckAt(100, 100)] };
    const r = tick(s, { ...idle, shoot: true }, FRAME, seeded());
    expect(r.events).toContain('miss');
    expect(r.state.score).toBe(0);
    expect(r.state.shots).toBe(1);
  });

  it('fires once per pull, not every frame while held', () => {
    const { s } = run(playing(), { ...idle, shoot: true }, 500);
    expect(s.shots).toBe(1);
  });

  it('cannot hit a duck that is already falling', () => {
    const s = { ...playing(), ducks: [{ ...duckAt(400, 165), state: 'falling' as const }] };
    expect(tick(s, { ...idle, shoot: true }, FRAME, seeded()).events).toContain('miss');
  });
});

describe('round', () => {
  it('spawns ducks while playing', () => {
    expect(run(playing(), idle, 3000).s.ducks.length).toBeGreaterThan(0);
  });

  it('ends after 60 seconds and keeps the score', () => {
    const start = { ...playing(), score: 7 };
    const { s, events } = run(start, idle, ROUND_MS + 100);
    expect(s.phase).toBe('over');
    expect(s.score).toBe(7);
    expect(events.filter((e) => e === 'roundOver')).toHaveLength(1);
  });

  it('ignores restart presses for a moment after the round ends', () => {
    const over = run(playing(), idle, ROUND_MS + 50).s;
    expect(tick(over, { ...idle, start: true }, FRAME, seeded()).state.phase).toBe('over');
    const later = run(over, idle, RESTART_LOCK_MS).s;
    const r = tick(later, { ...idle, start: true }, FRAME, seeded());
    expect(r.state.phase).toBe('playing');
    expect(r.state.score).toBe(0);
  });
});

describe('gameInput', () => {
  const btn = (value: number) => ({ pressed: value > 0.5, value });
  const snap = (b: Record<number, number>, axes = [0, 0, 0, 0]) => ({
    buttons: Array.from({ length: 17 }, (_, i) => btn(b[i] ?? 0)),
    axes,
  });

  it('R2 past half-way or the bottom face button shoots; Start starts', () => {
    expect(gameInput(snap({ 7: 0.4 })).shoot).toBe(false);
    expect(gameInput(snap({ 7: 0.8 })).shoot).toBe(true);
    expect(gameInput(snap({ 0: 1 })).shoot).toBe(true);
    expect(gameInput(snap({ 9: 1 })).start).toBe(true);
  });

  it('left stick aims, with the dead zone applied', () => {
    expect(gameInput(snap({}, [0.1, 0.05, 0, 0]))).toMatchObject({ aimX: 0, aimY: 0 });
    expect(gameInput(snap({}, [1, 0, 0, 0])).aimX).toBeCloseTo(1);
  });
});

describe('accuracy', () => {
  it('is a whole percentage and 0 with no shots', () => {
    expect(accuracy({ score: 0, shots: 0 })).toBe(0);
    expect(accuracy({ score: 2, shots: 3 })).toBe(67);
  });
});
