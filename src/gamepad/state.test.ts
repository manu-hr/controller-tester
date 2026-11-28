import { describe, expect, it } from 'vitest';
import { INPUTS } from './mapping';
import {
  applyDeadZone,
  DRIFT_MS,
  driftingSticks,
  EMPTY_DRIFT,
  EMPTY_PROGRESS as EMPTY,
  step,
  toggleSkip,
  updateDrift,
  type Snapshot,
} from './state';

/** Standard pad at rest: 17 buttons, 4 axes. Overrides set button values / axes. */
function snap(buttons: Record<number, number> = {}, axes: number[] = [0, 0, 0, 0], count = 17): Snapshot {
  return {
    buttons: Array.from({ length: count }, (_, i) => {
      const value = buttons[i] ?? 0;
      return { pressed: value > 0.5, value };
    }),
    axes,
  };
}

describe('step', () => {
  it('starts with everything waiting', () => {
    const f = step(EMPTY, snap());
    expect(f.verifiedCount).toBe(0);
    expect(f.total).toBe(19);
    expect(Object.values(f.readings).every((r) => r.status === 'waiting')).toBe(true);
  });

  it('press -> pressed, release -> verified', () => {
    const held = step(EMPTY, snap({ 0: 1 }));
    expect(held.readings.s0.status).toBe('pressed');
    expect(held.verifiedCount).toBe(1);

    const released = step(held.progress, snap());
    expect(released.readings.s0.status).toBe('verified');
    expect(released.verifiedCount).toBe(1);
  });

  it('pressed wins over verified while held again', () => {
    const once = step(EMPTY, snap({ 5: 1 })).progress;
    expect(step(once, snap({ 5: 1 })).readings.r1.status).toBe('pressed');
  });

  it('accepts pressed=true even when value is 0 (some digital buttons)', () => {
    const s = snap();
    const buttons = s.buttons.map((b, i) => (i === 12 ? { pressed: true, value: 0 } : b));
    expect(step(EMPTY, { ...s, buttons }).readings.du.status).toBe('pressed');
  });

  it('trigger counts only past 0.5 but reports its live value', () => {
    const light = step(EMPTY, snap({ 7: 0.4 }));
    expect(light.readings.r2.status).toBe('waiting');
    expect(light.readings.r2.value).toBeCloseTo(0.4);

    const hard = step(EMPTY, snap({ 7: 0.6 }));
    expect(hard.readings.r2.status).toBe('pressed');
  });

  it('stick verifies past magnitude 0.5', () => {
    expect(step(EMPTY, snap({}, [0.3, 0.3, 0, 0])).readings.ls.status).toBe('waiting');
    expect(step(EMPTY, snap({}, [0, 0, 0.4, -0.4])).readings.rs.status).toBe('pressed');
  });

  it('a pad without Home has 18 inputs and does not count Home', () => {
    const f = step(EMPTY, snap({}, [0, 0, 0, 0], 16));
    expect(f.total).toBe(18);
    expect(f.readings.home.available).toBe(false);
  });

  it('all inputs pressed once gives 19 of 19', () => {
    let v = EMPTY;
    for (let i = 0; i <= 16; i++) v = step(v, snap({ [i]: 1 })).progress;
    v = step(v, snap({}, [1, 0, 0, 0])).progress;
    const f = step(v, snap({}, [0, 0, 0, 1]));
    expect(f.verifiedCount).toBe(19);
  });

  it('does not mutate the previous progress, and returns it unchanged when nothing new', () => {
    step(EMPTY, snap({ 0: 1 }));
    expect(EMPTY.verified.size).toBe(0);
    expect(step(EMPTY, snap()).progress).toBe(EMPTY);
  });
});

describe('skip', () => {
  it('skipping Home gives 18 of 18', () => {
    let p = toggleSkip(EMPTY, 'home');
    expect(step(p, snap()).readings.home.status).toBe('skipped');
    for (let i = 0; i <= 15; i++) p = step(p, snap({ [i]: 1 })).progress;
    p = step(p, snap({}, [1, 0, 0, 0])).progress;
    const f = step(p, snap({}, [0, 0, 0, 1]));
    expect(f.total).toBe(18);
    expect(f.verifiedCount).toBe(18);
  });

  it('toggling again un-skips', () => {
    expect(toggleSkip(toggleSkip(EMPTY, 'home'), 'home').skipped.size).toBe(0);
  });

  it('pressing a skipped input verifies it and clears the skip', () => {
    const f = step(toggleSkip(EMPTY, 'home'), snap({ 16: 1 }));
    expect(f.progress.skipped.has('home')).toBe(false);
    expect(f.progress.verified.has('home')).toBe(true);
  });

  it('cannot skip an input that is already verified', () => {
    const p = step(EMPTY, snap({ 16: 1 })).progress;
    expect(toggleSkip(p, 'home')).toBe(p);
  });
});

describe('applyDeadZone', () => {
  it('a resting stick inside 0.15 reads exactly 0 (no jitter)', () => {
    expect(applyDeadZone(0.1, -0.08)).toEqual({ x: 0, y: 0 });
    expect(applyDeadZone(0.15, 0)).toEqual({ x: 0, y: 0 });
  });

  it('starts from 0 at the edge and reaches 1 at full tilt', () => {
    expect(applyDeadZone(0.16, 0).x).toBeLessThan(0.02);
    expect(applyDeadZone(1, 0).x).toBeCloseTo(1);
    expect(applyDeadZone(0, -1).y).toBeCloseTo(-1);
  });

  it('keeps direction and caps magnitude at 1', () => {
    const { x, y } = applyDeadZone(1, 1);
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    expect(x).toBeCloseTo(y);
  });
});

describe('drift', () => {
  const readingsAt = (lx: number, ly = 0) => step(EMPTY, snap({}, [lx, ly, 0, 0])).readings;

  it('flags a stick steadily off-centre for 2 seconds', () => {
    let d = updateDrift(EMPTY_DRIFT, readingsAt(0.25), 0);
    d = updateDrift(d, readingsAt(0.27), 1000);
    expect(driftingSticks(d, 1000)).toEqual([]);
    d = updateDrift(d, readingsAt(0.26), DRIFT_MS);
    expect(driftingSticks(d, DRIFT_MS)).toEqual(['ls']);
  });

  it('does not flag a stick at rest inside the dead zone', () => {
    const d = updateDrift(EMPTY_DRIFT, readingsAt(0.1), 0);
    expect(driftingSticks(d, 5000)).toEqual([]);
  });

  it('does not flag a stick that is being moved', () => {
    let d = updateDrift(EMPTY_DRIFT, readingsAt(0.2), 0);
    d = updateDrift(d, readingsAt(0.4), 1000); // moved more than the wobble: timer restarts
    expect(driftingSticks(d, DRIFT_MS)).toEqual([]);
    d = updateDrift(d, readingsAt(0.9), 1500); // fully tilted: not drift
    expect(driftingSticks(d, 5000)).toEqual([]);
  });

  it('clears when the stick returns to centre', () => {
    let d = updateDrift(EMPTY_DRIFT, readingsAt(0.3), 0);
    d = updateDrift(d, readingsAt(0), DRIFT_MS);
    expect(driftingSticks(d, DRIFT_MS)).toEqual([]);
  });
});

describe('mapping', () => {
  it('has 19 unique ids', () => {
    expect(new Set(INPUTS.map((d) => d.id)).size).toBe(19);
  });
});
