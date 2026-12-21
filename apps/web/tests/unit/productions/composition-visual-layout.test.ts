import { describe, expect, it } from 'vitest';

import {
  canvasUnit,
  getCompositionElementPosition
} from '@/features/productions/editor/composition-visual-layout';

describe('canvasUnit', () => {
  it.each([
    [54, 1080, '5cqw'],
    [0, 1080, '0cqw'],
    [-10, 100, '-10cqw']
  ] as const)(
    'converts %s pixels relative to a canvas width of %s',
    (value, canvasWidth, expected) => {
      expect(canvasUnit(value, canvasWidth)).toBe(expected);
    }
  );
});

describe('getCompositionElementPosition', () => {
  it('projects coordinates and dimensions onto a proportional canvas', () => {
    expect(
      getCompositionElementPosition(
        {
          x: 108,
          y: 192,
          width: 540,
          height: 960,
          rotation: 15
        },
        1080,
        1920
      )
    ).toEqual({
      left: '10%',
      top: '10%',
      width: '50%',
      height: '50%',
      transform: 'rotate(15deg)'
    });
  });

  it('preserves negative coordinates and rotation', () => {
    expect(
      getCompositionElementPosition(
        {
          x: -100,
          y: -200,
          width: 500,
          height: 1000,
          rotation: -30
        },
        1000,
        2000
      )
    ).toEqual({
      left: '-10%',
      top: '-10%',
      width: '50%',
      height: '50%',
      transform: 'rotate(-30deg)'
    });
  });
});
