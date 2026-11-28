import { describe, expect, it } from 'vitest';
import { INPUTS } from './mapping';
import { applyDeadZone, EMPTY, step, type Snapshot } from './state';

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

    const released = step(held.verified, snap());
    expect(released.readings.s0.status).toBe('verified');
    expect(released.verifiedCount).toBe(1);
  });

  it('pressed wins over verified while held again', () => {
    const once = step(EMPTY, snap({ 5: 1 })).verified;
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
    for (let i = 0; i <= 16; i++) v = step(v, snap({ [i]: 1 })).verified;
    v = step(v, snap({}, [1, 0, 0, 0])).verified;
    const f = step(v, snap({}, [0, 0, 0, 1]));
    expect(f.verifiedCount).toBe(19);
  });

  it('does not mutate the previous verified set', () => {
    const prev = new Set(EMPTY);
    step(prev, snap({ 0: 1 }));
    expect(prev.size).toBe(0);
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

describe('mapping', () => {
  it('has 19 unique ids', () => {
    expect(new Set(INPUTS.map((d) => d.id)).size).toBe(19);
  });
});
