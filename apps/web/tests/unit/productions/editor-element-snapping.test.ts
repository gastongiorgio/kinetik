import { describe, expect, it } from 'vitest';

import {
  measureElementSpacing,
  snapElementPosition
} from '@/features/productions/editor/editor-element-snapping';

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

const referenceElement = {
  id: 'reference-element',
  visible: true,
  opacity: 1,
  transform: {
    x: 350,
    y: 620,
    width: 160,
    height: 120,
    rotation: 0
  }
};

describe('Element snapping', () => {
  it('aligns the left and top edges with another element', () => {
    const result = snapElementPosition({
      ...options,
      movingElementId: 'moving-element',
      referenceElements: [referenceElement],
      position: { x: 344, y: 615 }
    });

    expect(result.position).toEqual({
      x: 350,
      y: 620
    });

    expect(result.lines).toEqual({
      x: 350,
      y: 620
    });
  });

  it('aligns the horizontal centers of elements with different widths', () => {
    const result = snapElementPosition({
      ...options,
      movingElementId: 'moving-element',
      referenceElements: [referenceElement],
      position: { x: 333, y: 220 }
    });

    expect(result.position.x).toBeCloseTo(330);
    expect(result.lines.x).toBeCloseTo(430);
  });

  it('aligns the right edge with the left edge of another element', () => {
    const result = snapElementPosition({
      ...options,
      movingElementId: 'moving-element',
      referenceElements: [referenceElement],
      position: { x: 146, y: 220 }
    });

    expect(result.position.x).toBeCloseTo(150);
    expect(result.lines.x).toBeCloseTo(350);
  });

  it('uses the rotated bounds of reference elements', () => {
    const result = snapElementPosition({
      ...options,
      movingElementId: 'moving-element',
      referenceElements: [
        {
          ...referenceElement,
          transform: {
            ...referenceElement.transform,
            rotation: 90
          }
        }
      ],
      position: { x: 366, y: 220 }
    });

    expect(result.position.x).toBeCloseTo(370);
    expect(result.lines.x).toBeCloseTo(370);
  });

  it('ignores the moving element as its own alignment reference', () => {
    const position = { x: 344, y: 615 };

    const result = snapElementPosition({
      ...options,
      movingElementId: referenceElement.id,
      referenceElements: [referenceElement],
      position
    });

    expect(result.position).toEqual(position);

    expect(result.lines).toEqual({
      x: null,
      y: null
    });
  });

  it('ignores hidden reference elements', () => {
    const position = { x: 344, y: 615 };

    const result = snapElementPosition({
      ...options,
      referenceElements: [
        {
          ...referenceElement,
          visible: false
        }
      ],
      position
    });

    expect(result.position).toEqual(position);

    expect(result.lines).toEqual({
      x: null,
      y: null
    });
  });

  it('ignores fully transparent reference elements', () => {
    const position = { x: 344, y: 615 };

    const result = snapElementPosition({
      ...options,
      referenceElements: [
        {
          ...referenceElement,
          opacity: 0
        }
      ],
      position
    });

    expect(result.position).toEqual(position);

    expect(result.lines).toEqual({
      x: null,
      y: null
    });
  });

  it('ignores references completely outside the canvas', () => {
    const position = { x: 344, y: 615 };

    const result = snapElementPosition({
      ...options,
      referenceElements: [
        {
          ...referenceElement,
          transform: {
            ...referenceElement.transform,
            y: -200
          }
        }
      ],
      position
    });

    expect(result.position).toEqual(position);

    expect(result.lines).toEqual({
      x: null,
      y: null
    });
  });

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

describe('Element spacing measurements', () => {
  const spacingOptions = {
    ...options,
    movingElementId: 'moving-element',
    position: { x: 350, y: 400 },
    referenceElements: [referenceElement]
  };

  it('measures a vertical gap using composition pixels', () => {
    expect(measureElementSpacing(spacingOptions)).toEqual([
      {
        axis: 'y',
        start: 500,
        end: 620,
        cross: 430,
        distance: 120
      }
    ]);
  });

  it('measures horizontal separation between elements', () => {
    expect(
      measureElementSpacing({
        ...spacingOptions,
        referenceElements: [
          {
            ...referenceElement,
            transform: {
              x: 200,
              y: 400,
              width: 100,
              height: 100,
              rotation: 0
            }
          }
        ]
      })
    ).toEqual([
      {
        axis: 'x',
        start: 300,
        end: 350,
        cross: 450,
        distance: 50
      }
    ]);
  });

  it('shows both equally spaced vertical gaps', () => {
    const result = measureElementSpacing({
      ...spacingOptions,
      referenceElements: [
        referenceElement,
        {
          ...referenceElement,
          id: 'upper-reference',
          transform: {
            x: 350,
            y: 240,
            width: 160,
            height: 40,
            rotation: 0
          }
        }
      ]
    });

    expect(result).toHaveLength(2);

    expect(result.map((gap) => gap.distance)).toEqual([120, 120]);
  });

  it('shows only the nearest gap when opposite distances differ', () => {
    const result = measureElementSpacing({
      ...spacingOptions,
      referenceElements: [
        referenceElement,
        {
          ...referenceElement,
          id: 'upper-reference',
          transform: {
            x: 350,
            y: 300,
            width: 160,
            height: 50,
            rotation: 0
          }
        }
      ]
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.distance).toBe(50);
  });

  it('preserves the measured distance at different zoom levels', () => {
    const result = measureElementSpacing({
      ...spacingOptions,
      displayedWidth: 750,
      displayedHeight: 750
    });

    expect(result[0]?.distance).toBe(120);
  });

  it.each([50, 1500])(
    'omits visually unsuitable gaps at displayed size %i',
    (displayedSize) => {
      expect(
        measureElementSpacing({
          ...spacingOptions,
          displayedWidth: displayedSize,
          displayedHeight: displayedSize
        })
      ).toEqual([]);
    }
  );

  it('ignores diagonal elements without a shared projection', () => {
    expect(
      measureElementSpacing({
        ...spacingOptions,
        referenceElements: [
          {
            ...referenceElement,
            transform: {
              ...referenceElement.transform,
              x: 600
            }
          }
        ]
      })
    ).toEqual([]);
  });

  it('ignores overlapping elements', () => {
    expect(
      measureElementSpacing({
        ...spacingOptions,
        referenceElements: [
          {
            ...referenceElement,
            transform: {
              ...referenceElement.transform,
              y: 450
            }
          }
        ]
      })
    ).toEqual([]);
  });

  it('ignores hidden and fully transparent references', () => {
    expect(
      measureElementSpacing({
        ...spacingOptions,
        referenceElements: [
          { ...referenceElement, visible: false },
          { ...referenceElement, opacity: 0 }
        ]
      })
    ).toEqual([]);
  });

  it('ignores the moving element itself', () => {
    expect(
      measureElementSpacing({
        ...spacingOptions,
        movingElementId: referenceElement.id
      })
    ).toEqual([]);
  });

  it('omits measurements when the canvas cannot be measured', () => {
    expect(
      measureElementSpacing({
        ...spacingOptions,
        displayedWidth: 0
      })
    ).toEqual([]);
  });
});
