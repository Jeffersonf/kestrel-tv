import { describe, it, expect } from 'vitest';
import { pickNext, type Box } from '../spatialNav';

const box = (left: number, top: number, w = 100, h = 40): Box => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
});

describe('pickNext', () => {
  it('desce para a linha logo abaixo, não para a seguinte', () => {
    expect(pickNext(box(0, 0), [box(0, 80), box(0, 42)], 'down')).toBe(1);
  });

  it('não volta para trás e devolve -1 quando não há vizinho', () => {
    expect(pickNext(box(0, 100), [box(0, 0)], 'down')).toBe(-1);
    expect(pickNext(box(0, 0), [], 'left')).toBe(-1);
  });

  it('para o lado prefere o que está na mesma altura', () => {
    expect(pickNext(box(0, 200), [box(150, 0), box(160, 200)], 'right')).toBe(1);
  });

  it('exige alinhamento quando pedido', () => {
    const far = [box(500, 100)];
    expect(pickNext(box(0, 0), far, 'down')).toBe(0);
    expect(pickNext(box(0, 0), far, 'down', true)).toBe(-1);
  });
});
