import { describe, expect, it } from 'vitest';

import {
  compositionSafeAreaMarginsSchema,
  compositionSafeAreaPolicySchema,
  compositionSafeAreaSchema,
  compositionSubtitleStyleSchema,
  compositionSubtitleTrackSchema,
  compositionTemporalElementSchema,
  compositionVisualElementSchema,
  type CompositionSafeArea,
  type CompositionSafeAreaMargins,
  type CompositionSubtitleStyle,
  type CompositionTemporalElement,
  type CompositionTextElement
} from '../../src/index.js';

function createId(value: number): string {
  return `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;
}

const margins: CompositionSafeAreaMargins = {
  top: 270 / 1920,
  bottom: 680 / 1920,
  left: 120 / 1080,
  right: 300 / 1080
};

const safeArea: CompositionSafeArea = {
  enabled: true,
  margins
};

const transform = {
  x: 100,
  y: 200,
  width: 800,
  height: 160,
  rotation: 0
};

const textStyle = {
  fontFamily: 'Geist',
  fontSize: 48,
  fontWeight: 600,
  fontStyle: 'NORMAL',
  color: '#FFFFFF',
  alignment: 'CENTER',
  verticalAlignment: 'MIDDLE',
  lineHeight: 1.2,
  letterSpacing: 0
} as const;

const textElement: CompositionTextElement = {
  id: createId(1),
  name: 'Título',
  type: 'TEXT',
  transform,
  opacity: 1,
  visible: true,
  properties: {
    text: 'Contenido de prueba',
    ...textStyle
  }
};

const elements: CompositionTemporalElement[] = [
  textElement,
  {
    id: createId(2),
    name: 'Imagen',
    type: 'IMAGE',
    transform,
    opacity: 1,
    visible: true,
    properties: {
      resourceId: createId(101),
      fit: 'COVER'
    }
  },
  {
    id: createId(3),
    name: 'Forma',
    type: 'SHAPE',
    transform,
    opacity: 1,
    visible: true,
    properties: {
      shape: 'RECTANGLE',
      cornerRadius: 12,
      fillColor: '#2563EB',
      stroke: null
    }
  },
  {
    id: createId(4),
    name: 'Video',
    type: 'VIDEO',
    transform,
    opacity: 1,
    visible: true,
    properties: {
      resourceId: createId(102),
      fit: 'COVER',
      sourceStartMs: 0,
      audioGain: 0
    }
  }
];

const subtitleStyle: CompositionSubtitleStyle = {
  transform,
  opacity: 1,
  textStyle
};

describe('compositionSafeAreaPolicySchema', () => {
  it.each(['ENFORCE', 'WARN', 'FREE'])(
    'accepts safe area policy %s',
    (policy) => {
      expect(compositionSafeAreaPolicySchema.parse(policy)).toBe(policy);
    }
  );

  it.each(['', 'UNKNOWN', 'enforce', true, null, undefined])(
    'rejects invalid policy %s',
    (policy) => {
      expect(compositionSafeAreaPolicySchema.safeParse(policy).success).toBe(
        false
      );
    }
  );
});

describe('compositionSafeAreaMarginsSchema', () => {
  it('accepts the experimental conservative profile', () => {
    expect(compositionSafeAreaMarginsSchema.parse(margins)).toEqual(margins);
  });

  it('accepts zero margins on every side', () => {
    const zeroMargins = {
      top: 0,
      bottom: 0,
      left: 0,
      right: 0
    };

    expect(compositionSafeAreaMarginsSchema.parse(zeroMargins)).toEqual(
      zeroMargins
    );
  });

  it('accepts independent fractional margins', () => {
    const customMargins = {
      top: 0.123456,
      bottom: 0.234567,
      left: 0.034567,
      right: 0.145678
    };

    expect(compositionSafeAreaMarginsSchema.parse(customMargins)).toEqual(
      customMargins
    );
  });

  it('accepts margins preserving a small positive area', () => {
    const smallAreaMargins = {
      top: 0.49,
      bottom: 0.509,
      left: 0.49,
      right: 0.509
    };

    expect(
      compositionSafeAreaMarginsSchema.safeParse(smallAreaMargins).success
    ).toBe(true);
  });

  it.each([
    -0.01,
    1.01,
    '0.2',
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    undefined
  ])('rejects invalid margin values: %s', (value) => {
    for (const field of ['top', 'bottom', 'left', 'right']) {
      expect(
        compositionSafeAreaMarginsSchema.safeParse({
          ...margins,
          [field]: value
        }).success
      ).toBe(false);
    }
  });

  it.each([
    { top: 0.5, bottom: 0.5 },
    { top: 0.7, bottom: 0.4 },
    { top: 1, bottom: 0 }
  ])(
    'rejects margins without a positive vertical area: %j',
    (verticalMargins) => {
      const result = compositionSafeAreaMarginsSchema.safeParse({
        ...margins,
        ...verticalMargins
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              path: ['bottom']
            })
          ])
        );
      }
    }
  );

  it.each([
    { left: 0.5, right: 0.5 },
    { left: 0.7, right: 0.4 },
    { left: 0, right: 1 }
  ])(
    'rejects margins without a positive horizontal area: %j',
    (horizontalMargins) => {
      const result = compositionSafeAreaMarginsSchema.safeParse({
        ...margins,
        ...horizontalMargins
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              path: ['right']
            })
          ])
        );
      }
    }
  );

  it('rejects absolute pixel values', () => {
    expect(
      compositionSafeAreaMarginsSchema.safeParse({
        top: 270,
        bottom: 680,
        left: 120,
        right: 300
      }).success
    ).toBe(false);
  });

  it('rejects unknown margin properties', () => {
    expect(
      compositionSafeAreaMarginsSchema.safeParse({
        ...margins,
        unit: 'PERCENTAGE'
      }).success
    ).toBe(false);
  });
});

describe('compositionSafeAreaSchema', () => {
  it('accepts an enabled safe area', () => {
    expect(compositionSafeAreaSchema.parse(safeArea)).toEqual(safeArea);
  });

  it('preserves margins when the safe area is disabled', () => {
    const disabledSafeArea = {
      ...safeArea,
      enabled: false
    };

    expect(compositionSafeAreaSchema.parse(disabledSafeArea)).toEqual(
      disabledSafeArea
    );
  });

  it('preserves safe areas through JSON serialization', () => {
    const restored: unknown = JSON.parse(JSON.stringify(safeArea));

    expect(compositionSafeAreaSchema.parse(restored)).toEqual(safeArea);
  });

  it('rejects invalid margins even when disabled', () => {
    expect(
      compositionSafeAreaSchema.safeParse({
        enabled: false,
        margins: {
          ...margins,
          top: 0.8,
          bottom: 0.4
        }
      }).success
    ).toBe(false);
  });

  it.each(['true', 1, null, undefined])(
    'rejects invalid enabled values: %s',
    (enabled) => {
      expect(
        compositionSafeAreaSchema.safeParse({
          ...safeArea,
          enabled
        }).success
      ).toBe(false);
    }
  );

  it('requires a margin configuration', () => {
    expect(
      compositionSafeAreaSchema.safeParse({
        enabled: true
      }).success
    ).toBe(false);
  });

  it.each([
    { showGuides: true },
    { showRulers: true },
    { snapEnabled: true },
    { showPlatformControls: true },
    { zoom: 0.5 }
  ])('rejects editor-specific properties: %j', (extra) => {
    expect(
      compositionSafeAreaSchema.safeParse({
        ...safeArea,
        ...extra
      }).success
    ).toBe(false);
  });
});

describe('element safe area policies', () => {
  it.each(['ENFORCE', 'WARN', 'FREE'])(
    'accepts policy %s on all visual element types',
    (safeAreaPolicy) => {
      for (const element of elements) {
        const configuredElement = {
          ...element,
          safeAreaPolicy
        };

        expect(
          compositionTemporalElementSchema.parse(configuredElement)
        ).toEqual(configuredElement);
      }
    }
  );

  it('accepts an explicit policy in static compositions', () => {
    const element = {
      ...textElement,
      safeAreaPolicy: 'ENFORCE'
    };

    expect(compositionVisualElementSchema.parse(element)).toEqual(element);
  });

  it('preserves elements without an explicit policy', () => {
    for (const element of elements) {
      const parsed = compositionTemporalElementSchema.parse(element);

      expect(parsed).toEqual(element);
      expect(parsed).not.toHaveProperty('safeAreaPolicy');
    }
  });

  it.each(['UNKNOWN', true, null])(
    'rejects invalid element policies: %s',
    (safeAreaPolicy) => {
      for (const element of elements) {
        expect(
          compositionTemporalElementSchema.safeParse({
            ...element,
            safeAreaPolicy
          }).success
        ).toBe(false);
      }
    }
  );

  it('accepts negative coordinates with an enforce policy while editing', () => {
    const element = {
      ...textElement,
      safeAreaPolicy: 'ENFORCE',
      transform: {
        ...textElement.transform,
        x: -100,
        y: -50
      }
    };

    expect(compositionVisualElementSchema.parse(element)).toEqual(element);
  });
});

describe('subtitle safe area policies', () => {
  it.each(['ENFORCE', 'WARN', 'FREE'])(
    'accepts subtitle policy %s',
    (safeAreaPolicy) => {
      const style = {
        ...subtitleStyle,
        safeAreaPolicy
      };

      expect(compositionSubtitleStyleSchema.parse(style)).toEqual(style);
    }
  );

  it('preserves subtitle styles without an explicit policy', () => {
    const parsed = compositionSubtitleStyleSchema.parse(subtitleStyle);

    expect(parsed).toEqual(subtitleStyle);
    expect(parsed).not.toHaveProperty('safeAreaPolicy');
  });

  it.each(['UNKNOWN', true, null])(
    'rejects invalid subtitle policies: %s',
    (safeAreaPolicy) => {
      expect(
        compositionSubtitleStyleSchema.safeParse({
          ...subtitleStyle,
          safeAreaPolicy
        }).success
      ).toBe(false);
    }
  );

  it('preserves the policy inside a subtitle track', () => {
    const track = {
      id: createId(10),
      name: 'Subtítulos',
      type: 'SUBTITLE',
      enabled: true,
      style: {
        ...subtitleStyle,
        safeAreaPolicy: 'ENFORCE'
      },
      items: []
    };

    expect(compositionSubtitleTrackSchema.parse(track)).toEqual(track);
  });
});
