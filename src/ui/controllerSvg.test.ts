import { describe, expect, it } from 'vitest';
import { INPUTS } from '../gamepad/mapping';
import { CONTROLLER_SVG } from './controllerSvg';

describe('controller SVG', () => {
  it('has a data-k element for every input id', () => {
    for (const def of INPUTS) expect(CONTROLLER_SVG).toContain(`data-k="${def.id}"`);
  });
});
