import { describe, expect, it } from 'vitest';

import {
  getElementRotationTransform,
  normalizeRotation
} from '@/features/productions/editor/editor-element-rotation';

const canvas = {
  width: 1080,
  height: 1350
};

const initial = {
  x: 108,
  y: 135,
  width: 216,
  height: 270,
  rotation: 15
};

describe('Element rotation', () => {
  it.each([
    [0, 0],
    [360, 0],
    [450, 90],
    [-90, 270],
    [-720, 0]
  ])('normalizes %i degrees to %i degrees', (angle, expected) => {
    expect(normalizeRotation(angle)).toBe(expected);
  });

  it('rotates while preserving the center and dimensions', () => {
    const result = getElementRotationTransform(
      initial,
      canvas,
      { x: 216, y: 470 },
      { x: 16, y: 270 }
    );

    expect(result).toEqual({
      ...initial,
      rotation: 105
    });
  });

  it('rotates counterclockwise', () => {
    const result = getElementRotationTransform(
      initial,
      canvas,
      { x: 216, y: 470 },
      { x: 416, y: 270 }
    );

    expect(result).toEqual({
      ...initial,
      rotation: 285
    });
  });

  it('preserves the original transform when the pointer returns to its starting angle', () => {
    const result = getElementRotationTransform(
      initial,
      canvas,
      { x: 216, y: 470 },
      { x: 216, y: 570 }
    );

    expect(result).toBe(initial);
  });

  it('snaps to fifteen degree increments', () => {
    const angle = (108 * Math.PI) / 180;

    const result = getElementRotationTransform(
      initial,
      canvas,
      { x: 216, y: 470 },
      {
        x: 216 + 200 * Math.cos(angle),
        y: 270 + 200 * Math.sin(angle)
      },
      true
    );

    expect(result?.rotation).toBe(30);
  });

  it('rejects a pointer positioned exactly at the rotation center', () => {
    expect(
      getElementRotationTransform(
        initial,
        canvas,
        { x: 216, y: 470 },
        { x: 216, y: 270 }
      )
    ).toBeNull();
  });

  it('prevents rotation from losing the element beyond the canvas', () => {
    const element = {
      x: -180,
      y: 300,
      width: 250,
      height: 100,
      rotation: 0
    };

    const result = getElementRotationTransform(
      element,
      canvas,
      { x: -55, y: 450 },
      { x: -155, y: 350 }
    );

    expect(result?.rotation).toBe(90);

    expect(result?.width).toBe(250);
    expect(result?.height).toBe(100);

    expect(result?.x).toBeCloseTo(-111);

    expect(result?.y).toBeCloseTo(300);
  });
});
