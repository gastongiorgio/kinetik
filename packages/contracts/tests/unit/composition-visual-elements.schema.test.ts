import { describe, expect, it } from 'vitest';

import {
  compositionVisualElementSchema,
  type CompositionImageElement,
  type CompositionRectangleProperties,
  type CompositionShapeElement,
  type CompositionTextElement,
  type CompositionVisualElementBase
} from '../../src/index.js';

const baseElement: CompositionVisualElementBase = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Elemento de prueba',
  transform: {
    x: 100,
    y: 200,
    width: 320,
    height: 160,
    rotation: 0
  },
  opacity: 1,
  visible: true
};

const textElement: CompositionTextElement = {
  ...baseElement,
  type: 'TEXT',
  properties: {
    text: 'Título de prueba',
    fontFamily: 'Geist',
    fontSize: 48,
    fontWeight: 600,
    fontStyle: 'NORMAL',
    color: '#FFFFFF',
    alignment: 'CENTER',
    verticalAlignment: 'MIDDLE',
    lineHeight: 1.2,
    letterSpacing: 0
  }
};

const imageElement: CompositionImageElement = {
  ...baseElement,
  type: 'IMAGE',
  properties: {
    resourceId: '550e8400-e29b-41d4-a716-446655440001',
    fit: 'COVER'
  }
};

const rectangleProperties: CompositionRectangleProperties = {
  shape: 'RECTANGLE',
  cornerRadius: 12,
  fillColor: '#2563EB',
  stroke: {
    color: '#FFFFFF',
    width: 2
  }
};

const rectangleElement: CompositionShapeElement = {
  ...baseElement,
  type: 'SHAPE',
  properties: rectangleProperties
};

const ellipseElement: CompositionShapeElement = {
  ...baseElement,
  type: 'SHAPE',
  properties: {
    shape: 'ELLIPSE',
    fillColor: '#2563EB',
    stroke: null
  }
};

describe('compositionVisualElementSchema', () => {
  describe('supported elements', () => {
    it.each([textElement, imageElement, rectangleElement, ellipseElement])(
      'accepts a valid $type element',
      (element) => {
        expect(compositionVisualElementSchema.parse(element)).toEqual(element);
      }
    );

    it('preserves elements through JSON serialization', () => {
      const elements = [
        textElement,
        imageElement,
        rectangleElement,
        ellipseElement
      ];

      for (const element of elements) {
        const restored: unknown = JSON.parse(JSON.stringify(element));

        expect(compositionVisualElementSchema.parse(restored)).toEqual(element);
      }
    });

    it('accepts an empty editable text element', () => {
      const element = {
        ...textElement,
        properties: {
          ...textElement.properties,
          text: ''
        }
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it('preserves whitespace and line breaks in text', () => {
      const element = {
        ...textElement,
        properties: {
          ...textElement.properties,
          text: ' Primera línea\nSegunda línea '
        }
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it('accepts fractional dimensions and negative coordinates', () => {
      const element = {
        ...textElement,
        transform: {
          x: -120.5,
          y: -40.25,
          width: 320.75,
          height: 160.5,
          rotation: -45.5
        }
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it.each([0, 1])('accepts opacity at boundary %s', (opacity) => {
      const element = {
        ...textElement,
        opacity
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it('accepts a hidden element', () => {
      const element = {
        ...textElement,
        visible: false
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });
  });

  describe('transformation', () => {
    it.each([
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      '100'
    ])('rejects invalid coordinates and rotation: %s', (value) => {
      for (const field of ['x', 'y', 'rotation']) {
        expect(
          compositionVisualElementSchema.safeParse({
            ...textElement,
            transform: {
              ...textElement.transform,
              [field]: value
            }
          }).success
        ).toBe(false);
      }
    });

    it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, '320'])(
      'rejects invalid element dimensions: %s',
      (value) => {
        for (const field of ['width', 'height']) {
          expect(
            compositionVisualElementSchema.safeParse({
              ...textElement,
              transform: {
                ...textElement.transform,
                [field]: value
              }
            }).success
          ).toBe(false);
        }
      }
    );

    it('requires a transformation', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          transform: undefined
        }).success
      ).toBe(false);
    });

    it('rejects editor-specific transformation properties', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          transform: {
            ...textElement.transform,
            zoom: 0.5
          }
        }).success
      ).toBe(false);
    });
  });

  describe('layer locking', () => {
    it.each([textElement, imageElement, rectangleElement, ellipseElement])(
      'preserves the locked state of $type elements',
      (element) => {
        const locked = {
          ...element,
          locked: true
        };

        const restored: unknown = JSON.parse(JSON.stringify(locked));

        expect(compositionVisualElementSchema.parse(restored)).toEqual(locked);
      }
    );

    it('preserves compatibility with elements without a lock property', () => {
      const parsed = compositionVisualElementSchema.parse(textElement);

      expect(parsed).toEqual(textElement);
      expect(parsed.locked).toBeUndefined();
    });

    it.each(['true', 1, null])('rejects invalid lock values: %s', (locked) => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          locked
        }).success
      ).toBe(false);
    });
  });

  describe('shared element properties', () => {
    it.each([-0.01, 1.01, Number.NaN, Number.POSITIVE_INFINITY, '1'])(
      'rejects invalid opacity %s',
      (opacity) => {
        expect(
          compositionVisualElementSchema.safeParse({
            ...textElement,
            opacity
          }).success
        ).toBe(false);
      }
    );

    it.each(['invalid-id', '', undefined])(
      'rejects invalid element identifier %s',
      (id) => {
        expect(
          compositionVisualElementSchema.safeParse({
            ...textElement,
            id
          }).success
        ).toBe(false);
      }
    );

    it.each(['', '   ', 'a'.repeat(121)])(
      'rejects invalid element name %s',
      (name) => {
        expect(
          compositionVisualElementSchema.safeParse({
            ...textElement,
            name
          }).success
        ).toBe(false);
      }
    );

    it.each([0, 'true', undefined])(
      'rejects invalid visibility %s',
      (visible) => {
        expect(
          compositionVisualElementSchema.safeParse({
            ...textElement,
            visible
          }).success
        ).toBe(false);
      }
    );

    it('rejects unknown element properties', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          renderer: 'hyperframes'
        }).success
      ).toBe(false);
    });

    it('rejects unsupported element types', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          type: 'UNKNOWN'
        }).success
      ).toBe(false);
    });

    it('requires element-specific properties', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          properties: undefined
        }).success
      ).toBe(false);
    });
  });

  describe('text elements', () => {
    it.each([
      { field: 'text', value: 123 },
      { field: 'fontFamily', value: '' },
      { field: 'fontFamily', value: '   ' },
      { field: 'fontSize', value: 0 },
      { field: 'fontSize', value: -10 },
      { field: 'fontWeight', value: 0 },
      { field: 'fontWeight', value: 1001 },
      { field: 'fontWeight', value: 400.5 },
      { field: 'fontStyle', value: 'UNKNOWN' },
      { field: 'color', value: 'red' },
      { field: 'alignment', value: 'UNKNOWN' },
      { field: 'verticalAlignment', value: 'UNKNOWN' },
      { field: 'lineHeight', value: 0 },
      { field: 'lineHeight', value: -1 },
      { field: 'letterSpacing', value: Number.NaN }
    ])('rejects invalid text property $field: $value', ({ field, value }) => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          properties: {
            ...textElement.properties,
            [field]: value
          }
        }).success
      ).toBe(false);
    });

    it('accepts negative letter spacing', () => {
      const element = {
        ...textElement,
        properties: {
          ...textElement.properties,
          letterSpacing: -1.5
        }
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it.each([1, 1000])(
      'accepts variable font weight boundary %s',
      (fontWeight) => {
        const element = {
          ...textElement,
          properties: {
            ...textElement.properties,
            fontWeight
          }
        };

        expect(compositionVisualElementSchema.parse(element)).toEqual(element);
      }
    );

    it('rejects unknown text properties', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...textElement,
          properties: {
            ...textElement.properties,
            html: '<strong>Title</strong>'
          }
        }).success
      ).toBe(false);
    });
  });

  describe('image elements', () => {
    it.each(['CONTAIN', 'COVER', 'STRETCH'])(
      'accepts image fit mode %s',
      (fit) => {
        const element = {
          ...imageElement,
          properties: {
            ...imageElement.properties,
            fit
          }
        };

        expect(compositionVisualElementSchema.parse(element)).toEqual(element);
      }
    );

    it.each(['invalid-id', '', undefined])(
      'rejects invalid resource identifier %s',
      (resourceId) => {
        expect(
          compositionVisualElementSchema.safeParse({
            ...imageElement,
            properties: {
              ...imageElement.properties,
              resourceId
            }
          }).success
        ).toBe(false);
      }
    );

    it('rejects unsupported image fit modes', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...imageElement,
          properties: {
            ...imageElement.properties,
            fit: 'UNKNOWN'
          }
        }).success
      ).toBe(false);
    });

    it('rejects physical file paths', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...imageElement,
          properties: {
            resourceId: 'images/example.png',
            fit: 'CONTAIN'
          }
        }).success
      ).toBe(false);
    });

    it('rejects unknown image properties', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...imageElement,
          properties: {
            ...imageElement.properties,
            filePath: 'images/example.png'
          }
        }).success
      ).toBe(false);
    });
  });

  describe('shape elements', () => {
    it('accepts a shape without fill', () => {
      const element = {
        ...rectangleElement,
        properties: {
          ...rectangleProperties,
          fillColor: null
        }
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it('accepts a shape without stroke', () => {
      const element = {
        ...rectangleElement,
        properties: {
          ...rectangleProperties,
          stroke: null
        }
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it.each([0, 80])('accepts corner radius at boundary %s', (cornerRadius) => {
      const element = {
        ...rectangleElement,
        properties: {
          ...rectangleProperties,
          cornerRadius
        }
      };

      expect(compositionVisualElementSchema.parse(element)).toEqual(element);
    });

    it.each([-1, 81, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects invalid corner radius %s',
      (cornerRadius) => {
        expect(
          compositionVisualElementSchema.safeParse({
            ...rectangleElement,
            properties: {
              ...rectangleProperties,
              cornerRadius
            }
          }).success
        ).toBe(false);
      }
    );

    it('reports the corner radius validation path', () => {
      const result = compositionVisualElementSchema.safeParse({
        ...rectangleElement,
        properties: {
          ...rectangleProperties,
          cornerRadius: 100
        }
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              path: ['properties', 'cornerRadius']
            })
          ])
        );
      }
    });

    it.each([
      { color: '#FFFFFF', width: 0 },
      { color: '#FFFFFF', width: -1 },
      { color: 'invalid', width: 2 }
    ])('rejects an invalid stroke: %j', (stroke) => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...rectangleElement,
          properties: {
            ...rectangleProperties,
            stroke
          }
        }).success
      ).toBe(false);
    });

    it('rejects rectangle-specific properties on ellipses', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...ellipseElement,
          properties: {
            ...ellipseElement.properties,
            cornerRadius: 12
          }
        }).success
      ).toBe(false);
    });

    it('rejects unsupported shape types', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...rectangleElement,
          properties: {
            ...rectangleProperties,
            shape: 'UNKNOWN'
          }
        }).success
      ).toBe(false);
    });

    it('rejects invalid fill colors', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...rectangleElement,
          properties: {
            ...rectangleProperties,
            fillColor: '#GGGGGG'
          }
        }).success
      ).toBe(false);
    });

    it('rejects unknown shape properties', () => {
      expect(
        compositionVisualElementSchema.safeParse({
          ...rectangleElement,
          properties: {
            ...rectangleProperties,
            shadow: true
          }
        }).success
      ).toBe(false);
    });
  });
});
