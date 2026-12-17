import { describe, expect, it } from 'vitest';

import { snapElementPosition } from '@/features/productions/editor/editor-element-snapping';

const options = {
  transform: {
    x: 100,
    y: 100,
    width: 200,
    height: 100,
    rotation: 0
  },
  position: {
    x: 100,
    y: 100
  },
  canvas: {
    width: 1000,
    height: 1000
  },
  margins: {
    top: 0.1,
    bottom: 0.1,
    left: 0.1,
    right: 0.1
  },
  displayedWidth: 500,
  displayedHeight: 500
};

describe('Element snapping', () => {
  it('aligns an element with the left canvas edge', () => {
    const result = snapElementPosition({
      ...options,
      position: { x: 8, y: 220 }
    });

    expect(result.position).toEqual({
      x: 0,
      y: 220
    });

    expect(result.lines).toEqual({
      x: 0,
      y: null
    });
  });

  it('aligns an element with the right canvas edge', () => {
    const result = snapElementPosition({
      ...options,
      position: { x: 792, y: 220 }
    });

    expect(result.position.x).toBe(800);
    expect(result.lines.x).toBe(1000);
  });

  it('aligns an element with the configured safe area margins', () => {
    const result = snapElementPosition({
      ...options,
      position: { x: 106, y: 107 }
    });

    expect(result.position).toEqual({
      x: 100,
      y: 100
    });

    expect(result.lines).toEqual({
      x: 100,
      y: 100
    });
  });

  it('aligns both element centers with the canvas center', () => {
    const result = snapElementPosition({
      ...options,
      position: { x: 396, y: 445 }
    });

    expect(result.position).toEqual({
      x: 400,
      y: 450
    });

    expect(result.lines).toEqual({
      x: 500,
      y: 500
    });
  });

  it('uses the nearest alignment target', () => {
    const result = snapElementPosition({
      ...options,
      margins: {
        ...options.margins,
        left: 0.01
      },
      position: { x: 8, y: 220 }
    });

    expect(result.position.x).toBe(10);
    expect(result.lines.x).toBe(10);
  });

  it('preserves positions outside the magnetic tolerance', () => {
    const position = { x: 143, y: 222 };

    const result = snapElementPosition({
      ...options,
      position
    });

    expect(result.position).toEqual(position);

    expect(result.lines).toEqual({
      x: null,
      y: null
    });
  });

  it.each([250, 500, 1500])(
    'maintains a consistent screen tolerance at size %i',
    (displayedSize) => {
      const result = snapElementPosition({
        ...options,
        displayedWidth: displayedSize,
        displayedHeight: displayedSize,
        position: {
          x: (5 / displayedSize) * 1000,
          y: 222
        }
      });

      expect(result.position.x).toBeCloseTo(0);
      expect(result.lines.x).toBe(0);
    }
  );

  it('does not snap outside the screen tolerance at high zoom', () => {
    const result = snapElementPosition({
      ...options,
      displayedWidth: 1500,
      displayedHeight: 1500,
      position: { x: 8, y: 222 }
    });

    expect(result.position.x).toBe(8);
    expect(result.lines.x).toBeNull();
  });

  it('accounts for the bounding box of rotated elements', () => {
    const result = snapElementPosition({
      ...options,
      transform: {
        ...options.transform,
        rotation: 90
      },
      position: { x: 54, y: 222 }
    });

    expect(result.position.x).toBeCloseTo(50);
    expect(result.lines.x).toBe(100);
  });

  it('does not return snap lines for unreachable positions', () => {
    const result = snapElementPosition({
      ...options,
      transform: {
        ...options.transform,
        width: 20
      },
      position: { x: -20, y: 222 }
    });

    expect(result.lines.x).toBeNull();
  });

  it('preserves the original position without measurable canvas bounds', () => {
    const result = snapElementPosition({
      ...options,
      displayedWidth: 0
    });

    expect(result.position).toEqual(options.position);
    expect(result.lines.x).toBeNull();
    expect(result.lines.y).toBeNull();
  });
});
