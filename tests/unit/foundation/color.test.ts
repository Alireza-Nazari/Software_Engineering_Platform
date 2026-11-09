import { describe, expect, it } from 'vitest';
import { contrast, deltaE, hexToRgb, simulate } from '../../../src/lib/ui/color';

describe('color math', () => {
  it('computes WCAG contrast for known pairs', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrast('#ffffff', '#ffffff')).toBe(1);
  });
  it('parses 3- and 6-digit hex', () => {
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(hexToRgb('1d5fd1')).toEqual([29, 95, 209]);
    expect(() => hexToRgb('#12')).toThrow();
  });
  it('ΔE is zero for identical colors and symmetric', () => {
    expect(deltaE([10, 20, 30], [10, 20, 30])).toBe(0);
    expect(deltaE([255, 0, 0], [0, 0, 255])).toBeCloseTo(deltaE([0, 0, 255], [255, 0, 0]), 10);
  });
  it('protanopia simulation collapses red/green differences', () => {
    const red = simulate([200, 30, 30], 'protanopia');
    const green = simulate([30, 140, 30], 'protanopia');
    expect(deltaE(red, green)).toBeLessThan(deltaE([200, 30, 30], [30, 140, 30]));
  });
});
