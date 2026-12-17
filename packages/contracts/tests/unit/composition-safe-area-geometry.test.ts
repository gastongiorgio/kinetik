import { describe, expect, it } from 'vitest';

import {
  getRotatedTransformBounds,
  getSafeAreaBounds,
  safeAreaMarginsFromUnits,
  safeAreaMarginsToUnits,
  type CompositionSafeAreaMargins
} from '../../src/index.js';

const canvas = {
  width: 1080,
  height: 1920
};

const pixels = {
  top: 270,
  bottom: 680,
  left: 120,
  right: 300
};

const zeroMargins = {
  top: 0,
  bottom: 0,
  left: 0,
  right: 0
};

describe('Safe area margin conversions', () => {
  it('converts pixels to proportional margins', () => {
    const result = safeAreaMarginsFromUnits(pixels, canvas, 'PX');

    expect(result).toEqual({
      top: 270 / 1920,
      bottom: 680 / 1920,
      left: 120 / 1080,
      right: 300 / 1080
    });
  });

  it('preserves pixel values after a round trip', () => {
    const margins = safeAreaMarginsFromUnits(pixels, canvas, 'PX');

    const result = safeAreaMarginsToUnits(margins, canvas, 'PX');

    expect(result.top).toBeCloseTo(pixels.top);
    expect(result.bottom).toBeCloseTo(pixels.bottom);
    expect(result.left).toBeCloseTo(pixels.left);
    expect(result.right).toBeCloseTo(pixels.right);
  });

  it('converts percentages to proportional margins', () => {
    expect(
      safeAreaMarginsFromUnits(
        {
          top: 10,
          bottom: 20,
          left: 5,
          right: 15
        },
        canvas,
        'PERCENT'
      )
    ).toEqual({
      top: 0.1,
      bottom: 0.2,
      left: 0.05,
      right: 0.15
    });
  });

  it('converts proportional margins to percentages', () => {
    expect(
      safeAreaMarginsToUnits(
        {
          top: 0.1,
          bottom: 0.2,
          left: 0.05,
          right: 0.15
        },
        canvas,
        'PERCENT'
      )
    ).toEqual({
      top: 10,
      bottom: 20,
      left: 5,
      right: 15
    });
  });

  it('preserves proportions at another resolution', () => {
    const margins = safeAreaMarginsFromUnits(pixels, canvas, 'PX');

    const result = safeAreaMarginsToUnits(
      margins,
      {
        width: 2160,
        height: 3840
      },
      'PX'
    );

    expect(result.top).toBeCloseTo(540);
    expect(result.bottom).toBeCloseTo(1360);
    expect(result.left).toBeCloseTo(240);
    expect(result.right).toBeCloseTo(600);
  });

  const invalidMargins: CompositionSafeAreaMargins[] = [
    { ...zeroMargins, top: -1 },
    { ...zeroMargins, left: Number.NaN },
    { ...zeroMargins, right: Number.POSITIVE_INFINITY },
    { ...zeroMargins, top: 1920 },
    { ...zeroMargins, left: 500, right: 580 },
    { ...zeroMargins, top: 1000, bottom: 1000 }
  ];

  it.each(invalidMargins)('rejects invalid pixel margins: %j', (margins) => {
    expect(() => safeAreaMarginsFromUnits(margins, canvas, 'PX')).toThrow();
  });

  it('rejects invalid percentages', () => {
    expect(() =>
      safeAreaMarginsFromUnits(
        {
          ...zeroMargins,
          top: 60,
          bottom: 40
        },
        canvas,
        'PERCENT'
      )
    ).toThrow();
  });

  it('rejects invalid proportional margins', () => {
    expect(() =>
      safeAreaMarginsToUnits(
        {
          ...zeroMargins,
          left: 0.7,
          right: 0.4
        },
        canvas,
        'PX'
      )
    ).toThrow();
  });

  it('rejects invalid canvas dimensions', () => {
    expect(() =>
      safeAreaMarginsFromUnits(zeroMargins, { width: 0, height: 1920 }, 'PX')
    ).toThrow();
  });
});

describe('Safe area bounds', () => {
  it('accepts a complete composition canvas in geometry utilities', () => {
    const fullCanvas = {
      ...canvas,
      backgroundColor: '#FFFFFF'
    };

    const margins = safeAreaMarginsFromUnits(pixels, fullCanvas, 'PX');

    expect(margins).toEqual(safeAreaMarginsFromUnits(pixels, canvas, 'PX'));

    expect(safeAreaMarginsToUnits(margins, fullCanvas, 'PX')).toEqual(
      safeAreaMarginsToUnits(margins, canvas, 'PX')
    );

    expect(getSafeAreaBounds(margins, fullCanvas)).toEqual(
      getSafeAreaBounds(margins, canvas)
    );
  });

  it('calculates the conservative reference area', () => {
    const margins = safeAreaMarginsFromUnits(pixels, canvas, 'PX');

    const bounds = getSafeAreaBounds(margins, canvas);

    expect(bounds.left).toBeCloseTo(120);
    expect(bounds.top).toBeCloseTo(270);
    expect(bounds.right).toBeCloseTo(780);
    expect(bounds.bottom).toBeCloseTo(1240);
    expect(bounds.width).toBeCloseTo(660);
    expect(bounds.height).toBeCloseTo(970);
  });

  it('returns the entire canvas when margins are zero', () => {
    expect(getSafeAreaBounds(zeroMargins, canvas)).toEqual({
      left: 0,
      top: 0,
      right: 1080,
      bottom: 1920,
      width: 1080,
      height: 1920
    });
  });

  it('supports landscape canvases', () => {
    const bounds = getSafeAreaBounds(
      {
        top: 0.1,
        bottom: 0.2,
        left: 0.1,
        right: 0.1
      },
      { width: 1920, height: 1080 }
    );

    expect(bounds.width).toBeCloseTo(1536);
    expect(bounds.height).toBeCloseTo(756);
  });
});

describe('Rotated transform bounds', () => {
  const transform = {
    x: 100,
    y: 200,
    width: 300,
    height: 100,
    rotation: 0
  };

  it('preserves the bounds without rotation', () => {
    expect(getRotatedTransformBounds(transform)).toEqual({
      left: 100,
      top: 200,
      right: 400,
      bottom: 300,
      width: 300,
      height: 100
    });
  });

  it('rotates around the center of the element', () => {
    const bounds = getRotatedTransformBounds({
      ...transform,
      rotation: 90
    });

    expect(bounds.left).toBeCloseTo(200);
    expect(bounds.top).toBeCloseTo(100);
    expect(bounds.right).toBeCloseTo(300);
    expect(bounds.bottom).toBeCloseTo(400);
    expect(bounds.width).toBeCloseTo(100);
    expect(bounds.height).toBeCloseTo(300);
  });

  it('calculates the enclosing bounds of a diagonal element', () => {
    const bounds = getRotatedTransformBounds({
      ...transform,
      rotation: 45
    });

    const expectedSize = 400 / Math.sqrt(2);

    expect(bounds.width).toBeCloseTo(expectedSize);
    expect(bounds.height).toBeCloseTo(expectedSize);

    expect((bounds.left + bounds.right) / 2).toBeCloseTo(250);
    expect((bounds.top + bounds.bottom) / 2).toBeCloseTo(250);
  });

  it.each([-90, 270, 450])('supports equivalent rotations: %s', (rotation) => {
    const bounds = getRotatedTransformBounds({
      ...transform,
      rotation
    });

    expect(bounds.width).toBeCloseTo(100);
    expect(bounds.height).toBeCloseTo(300);
  });

  it('preserves negative coordinates', () => {
    const bounds = getRotatedTransformBounds({
      ...transform,
      x: -50,
      y: -100
    });

    expect(bounds.left).toBe(-50);
    expect(bounds.top).toBe(-100);
  });

  it('rejects invalid transform dimensions', () => {
    expect(() =>
      getRotatedTransformBounds({
        ...transform,
        width: 0
      })
    ).toThrow();
  });
});
