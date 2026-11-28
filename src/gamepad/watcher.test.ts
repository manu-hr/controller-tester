import { describe, expect, it } from 'vitest';
import { describePad, firstConnected, toPadInfo, toSnapshot } from './watcher';

const fakePad = (index: number, connected = true, mapping: GamepadMappingType = 'standard') => ({
  index,
  id: `Pad ${index}`,
  mapping,
  connected,
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  axes: [0, 0, 0, 0],
});

describe('watcher helpers', () => {
  it('summarises a pad for the status bar', () => {
    const info = toPadInfo(fakePad(0));
    expect(info).toEqual({ index: 0, id: 'Pad 0', mapping: 'standard', buttons: 17, axes: 4, canRumble: false });
    expect(describePad(info)).toBe('standard · 17 btn, 4 axes');
  });

  it('reports rumble support when the pad has a vibration actuator', () => {
    const pad = { ...fakePad(0), vibrationActuator: { playEffect: () => Promise.resolve('complete') } };
    expect(toPadInfo(pad as never).canRumble).toBe(true);
  });

  it('labels an empty mapping as non-standard', () => {
    expect(describePad(toPadInfo(fakePad(0, true, '')))).toBe('non-standard · 17 btn, 4 axes');
  });

  it('picks the first connected pad, skipping empty and disconnected slots', () => {
    expect(firstConnected([null, fakePad(1, false), fakePad(2)])?.index).toBe(2);
    expect(firstConnected([null, null])).toBeNull();
  });
});

describe('toSnapshot', () => {
  it('copies button values and axes', () => {
    const s = toSnapshot({
      buttons: [{ pressed: true, touched: true, value: 1 }] as unknown as Gamepad['buttons'],
      axes: [0.5, -0.5],
    });
    expect(s).toEqual({ buttons: [{ pressed: true, value: 1 }], axes: [0.5, -0.5] });
  });
});
