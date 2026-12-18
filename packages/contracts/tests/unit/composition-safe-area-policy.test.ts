import { describe, expect, it } from 'vitest';

import {
  compositionSafeAreaSchema,
  evaluateSafeArea,
  resolveSafeAreaPolicy,
  suggestSafeAreaCorrection,
  type SafeAreaEvaluationOptions
} from '../../src/index.js';

const options: SafeAreaEvaluationOptions = {
  canvas: {
    width: 1000,
    height: 1000
  },
  safeArea: {
    enabled: true,
    margins: {
      top: 0.1,
      bottom: 0.1,
      left: 0.1,
      right: 0.1
    }
  },
  transform: {
    x: 200,
    y: 200,
    width: 300,
    height: 200,
    rotation: 0
  },
  policy: 'ENFORCE'
};

describe('Safe area policy resolution', () => {
  it.each(['TEXT', 'SUBTITLE'] as const)(
    'defaults %s elements to warning',
    (kind) => {
      expect(resolveSafeAreaPolicy(kind)).toBe('WARN');
    }
  );

  it.each(['IMAGE', 'VIDEO', 'SHAPE'] as const)(
    'defaults %s elements to free positioning',
    (kind) => {
      expect(resolveSafeAreaPolicy(kind)).toBe('FREE');
    }
  );

  it.each(['ENFORCE', 'WARN', 'FREE'] as const)(
    'preserves the explicit %s policy',
    (policy) => {
      expect(resolveSafeAreaPolicy('TEXT', policy)).toBe(policy);

      expect(resolveSafeAreaPolicy('IMAGE', policy)).toBe(policy);
    }
  );
});

describe('Safe area policy evaluation', () => {
  it('ignores restrictions when the safe area is disabled', () => {
    const result = evaluateSafeArea({
      ...options,
      safeArea: {
        ...options.safeArea,
        enabled: false
      },
      transform: {
        ...options.transform,
        x: -200
      }
    });

    expect(result.status).toBe('INACTIVE');
    expect(result.suggestedTransform).toBeNull();
  });

  it('allows free elements to cover the entire canvas', () => {
    const result = evaluateSafeArea({
      ...options,
      policy: 'FREE',
      transform: {
        x: 0,
        y: 0,
        width: 1000,
        height: 1000,
        rotation: 0
      }
    });

    expect(result.status).toBe('FREE');

    expect(result.overflow).toEqual({
      top: 0,
      bottom: 0,
      left: 0,
      right: 0
    });
  });

  it.each(['WARN', 'ENFORCE'] as const)(
    'accepts contained elements using policy %s',
    (policy) => {
      const result = evaluateSafeArea({
        ...options,
        policy
      });

      expect(result.status).toBe('WITHIN');
      expect(result.suggestedTransform).toBeNull();
    }
  );

  it('accepts elements touching the safe area boundaries', () => {
    const result = evaluateSafeArea({
      ...options,
      transform: {
        x: 100,
        y: 100,
        width: 800,
        height: 800,
        rotation: 0
      }
    });

    expect(result.status).toBe('WITHIN');
  });

  it('reports overflow without correcting warning elements', () => {
    const result = evaluateSafeArea({
      ...options,
      policy: 'WARN',
      transform: {
        ...options.transform,
        x: 40,
        y: 70
      }
    });

    expect(result.status).toBe('WARNING');

    expect(result.overflow).toEqual({
      top: 30,
      bottom: 0,
      left: 60,
      right: 0
    });

    expect(result.suggestedTransform).toBeNull();
  });

  it('measures overflow on all four sides', () => {
    const result = evaluateSafeArea({
      ...options,
      policy: 'WARN',
      transform: {
        x: 20,
        y: 30,
        width: 950,
        height: 960,
        rotation: 0
      }
    });

    expect(result.overflow).toEqual({
      top: 70,
      bottom: 90,
      left: 80,
      right: 70
    });
  });

  it.each([
    [40, 200, 100, 200],
    [700, 200, 600, 200],
    [200, 60, 200, 100],
    [200, 800, 200, 700],
    [40, 60, 100, 100],
    [700, 800, 600, 700]
  ])(
    'suggests the minimum translation from (%i, %i)',
    (x, y, expectedX, expectedY) => {
      const result = evaluateSafeArea({
        ...options,
        transform: {
          ...options.transform,
          x,
          y
        }
      });

      expect(result.status).toBe('ADJUSTABLE');

      expect(result.suggestedTransform).toEqual({
        ...options.transform,
        x: expectedX,
        y: expectedY
      });
    }
  );

  it('recovers an element completely outside the safe area', () => {
    const result = evaluateSafeArea({
      ...options,
      transform: {
        ...options.transform,
        x: -500,
        y: -500
      }
    });

    expect(result.status).toBe('ADJUSTABLE');

    expect(result.suggestedTransform).toMatchObject({
      x: 100,
      y: 100
    });
  });

  it.each([
    [801, 200],
    [300, 801],
    [900, 900]
  ])('reports a conflict for dimensions %i by %i', (width, height) => {
    const result = evaluateSafeArea({
      ...options,
      transform: {
        ...options.transform,
        width,
        height
      }
    });

    expect(result.status).toBe('CONFLICT');
    expect(result.suggestedTransform).toBeNull();
  });

  it('does not treat an oversized warning element as a conflict', () => {
    const result = evaluateSafeArea({
      ...options,
      policy: 'WARN',
      transform: {
        ...options.transform,
        width: 900
      }
    });

    expect(result.status).toBe('WARNING');
    expect(result.suggestedTransform).toBeNull();
  });

  it('uses the bounding box of a rotated element', () => {
    const result = evaluateSafeArea({
      ...options,
      transform: {
        x: 100,
        y: 100,
        width: 300,
        height: 100,
        rotation: 90
      }
    });

    expect(result.status).toBe('ADJUSTABLE');

    expect(result.overflow.top).toBeCloseTo(100);

    expect(result.suggestedTransform?.x).toBeCloseTo(100);
    expect(result.suggestedTransform?.y).toBeCloseTo(200);
    expect(result.suggestedTransform?.rotation).toBe(90);
    expect(result.suggestedTransform?.width).toBe(300);
    expect(result.suggestedTransform?.height).toBe(100);
  });

  it('reports a conflict when rotation prevents containment', () => {
    const result = evaluateSafeArea({
      ...options,
      transform: {
        x: 100,
        y: 100,
        width: 600,
        height: 600,
        rotation: 45
      }
    });

    expect(result.status).toBe('CONFLICT');
    expect(result.suggestedTransform).toBeNull();
  });

  it('accepts the suggested correction on a second evaluation', () => {
    const first = evaluateSafeArea({
      ...options,
      transform: {
        ...options.transform,
        x: 20,
        y: 50,
        rotation: 30
      }
    });

    expect(first.status).toBe('ADJUSTABLE');
    expect(first.suggestedTransform).not.toBeNull();

    if (!first.suggestedTransform) {
      throw new Error('Expected a suggested transformation.');
    }

    const second = evaluateSafeArea({
      ...options,
      transform: first.suggestedTransform
    });

    expect(second.status).toBe('WITHIN');
    expect(second.suggestedTransform).toBeNull();
  });

  it('supports complete composition canvas objects', () => {
    const canvas = {
      ...options.canvas,
      backgroundColor: '#FFFFFF'
    };

    expect(
      evaluateSafeArea({
        ...options,
        canvas
      })
    ).toEqual(evaluateSafeArea(options));
  });

  it('does not mutate the original transformation', () => {
    const transform = Object.freeze({
      ...options.transform,
      x: 30
    });

    const result = evaluateSafeArea({
      ...options,
      transform
    });

    expect(transform.x).toBe(30);
    expect(result.suggestedTransform?.x).toBe(100);
  });
});

describe('Safe area correction', () => {
  it.each(['ENFORCE', 'WARN'] as const)(
    'prioritizes translation over resizing for %s',
    (policy) => {
      const correction = suggestSafeAreaCorrection({
        ...options,
        policy,
        transform: {
          ...options.transform,
          x: 40,
          y: 60
        }
      });

      expect(correction).toEqual({
        scale: 1,
        transform: {
          ...options.transform,
          x: 100,
          y: 100
        }
      });
    }
  );

  it.each(['ENFORCE', 'WARN'] as const)(
    'proportionally fits oversized elements using %s',
    (policy) => {
      const correction = suggestSafeAreaCorrection({
        ...options,
        policy,
        transform: {
          x: -100,
          y: 200,
          width: 1200,
          height: 400,
          rotation: 0
        }
      });

      expect(correction).not.toBeNull();

      if (!correction) {
        throw new Error('Expected a correction.');
      }

      expect(correction.scale).toBeCloseTo(2 / 3);
      expect(correction.transform.width).toBeCloseTo(800);
      expect(correction.transform.height).toBeCloseTo(800 / 3);
      expect(correction.transform.x).toBeCloseTo(100);

      expect(
        evaluateSafeArea({
          ...options,
          transform: correction.transform
        }).status
      ).toBe('WITHIN');
    }
  );

  it('preserves the rotation and proportions of an oversized rotated element', () => {
    const correction = suggestSafeAreaCorrection({
      ...options,
      transform: {
        x: 100,
        y: 100,
        width: 600,
        height: 600,
        rotation: 45
      }
    });

    expect(correction).not.toBeNull();

    if (!correction) {
      throw new Error('Expected a correction.');
    }

    expect(correction.scale).toBeCloseTo(800 / (600 * Math.SQRT2));

    expect(correction.transform.rotation).toBe(45);

    expect(correction.transform.width).toBeCloseTo(600 * correction.scale);

    expect(correction.transform.height).toBeCloseTo(600 * correction.scale);

    expect(
      evaluateSafeArea({
        ...options,
        transform: correction.transform
      }).status
    ).toBe('WITHIN');
  });

  it('respects asymmetric margins when shrinking and repositioning', () => {
    const safeArea = {
      ...options.safeArea,
      margins: {
        top: 0.15,
        bottom: 0.2,
        left: 0.2,
        right: 0.1
      }
    };

    const correction = suggestSafeAreaCorrection({
      ...options,
      safeArea,
      transform: {
        x: -100,
        y: 0,
        width: 1400,
        height: 300,
        rotation: 0
      }
    });

    expect(correction).not.toBeNull();

    if (!correction) {
      throw new Error('Expected a correction.');
    }

    expect(correction.scale).toBeCloseTo(0.5);
    expect(correction.transform.width).toBeCloseTo(700);
    expect(correction.transform.height).toBeCloseTo(150);
    expect(correction.transform.x).toBeCloseTo(200);
    expect(correction.transform.y).toBeCloseTo(150);

    expect(
      evaluateSafeArea({
        ...options,
        safeArea,
        transform: correction.transform
      }).status
    ).toBe('WITHIN');
  });

  it.each(['ENFORCE', 'WARN'] as const)(
    'does not modify already contained elements using %s',
    (policy) => {
      expect(
        suggestSafeAreaCorrection({
          ...options,
          policy
        })
      ).toBeNull();
    }
  );

  it('does not suggest corrections for free positioning', () => {
    expect(
      suggestSafeAreaCorrection({
        ...options,
        policy: 'FREE',
        transform: {
          ...options.transform,
          width: 2000
        }
      })
    ).toBeNull();
  });

  it('does not suggest corrections when the safe area is disabled', () => {
    expect(
      suggestSafeAreaCorrection({
        ...options,
        safeArea: {
          ...options.safeArea,
          enabled: false
        },
        transform: {
          ...options.transform,
          width: 2000
        }
      })
    ).toBeNull();
  });

  it('does not mutate the original configuration or transformation', () => {
    const transform = Object.freeze({
      ...options.transform,
      width: 1600
    });

    const margins = Object.freeze({
      ...options.safeArea.margins
    });

    const safeArea = Object.freeze({
      ...options.safeArea,
      margins
    });

    const correction = suggestSafeAreaCorrection({
      ...options,
      transform,
      safeArea
    });

    expect(correction?.scale).toBeCloseTo(0.5);
    expect(transform.width).toBe(1600);
    expect(transform.x).toBe(options.transform.x);
    expect(safeArea).toEqual(options.safeArea);
  });

  it('does not suggest another correction after successfully fitting', () => {
    const correction = suggestSafeAreaCorrection({
      ...options,
      transform: {
        ...options.transform,
        width: 1600
      }
    });

    expect(correction).not.toBeNull();

    if (!correction) {
      throw new Error('Expected a correction.');
    }

    expect(
      suggestSafeAreaCorrection({
        ...options,
        transform: correction.transform
      })
    ).toBeNull();
  });
});

describe('General safe area policies', () => {
  const kinds = ['TEXT', 'SUBTITLE', 'IMAGE', 'VIDEO', 'SHAPE'] as const;

  const policies = ['ENFORCE', 'WARN', 'FREE'] as const;

  it('preserves legacy safe area configurations', () => {
    const result = compositionSafeAreaSchema.parse(options.safeArea);

    expect(result).toEqual(options.safeArea);
    expect(result).not.toHaveProperty('defaultPolicy');
  });

  it.each(policies)('accepts the general policy %s', (defaultPolicy) => {
    const result = compositionSafeAreaSchema.parse({
      ...options.safeArea,
      defaultPolicy
    });

    expect(result.defaultPolicy).toBe(defaultPolicy);
  });

  it.each(['UNKNOWN', 'INHERIT', null, 1])(
    'rejects invalid persisted policies: %s',
    (defaultPolicy) => {
      expect(
        compositionSafeAreaSchema.safeParse({
          ...options.safeArea,
          defaultPolicy
        }).success
      ).toBe(false);
    }
  );

  it.each(kinds)('inherits the general policy for %s elements', (kind) => {
    for (const policy of policies) {
      expect(resolveSafeAreaPolicy(kind, undefined, policy)).toBe(policy);
    }
  });

  it.each(kinds)('preserves individual exceptions for %s elements', (kind) => {
    for (const explicitPolicy of policies) {
      for (const defaultPolicy of policies) {
        expect(resolveSafeAreaPolicy(kind, explicitPolicy, defaultPolicy)).toBe(
          explicitPolicy
        );
      }
    }
  });

  it('reevaluates inherited elements when the general policy changes', () => {
    const transform = {
      ...options.transform,
      x: 0
    };

    const statuses = policies.map(
      (defaultPolicy) =>
        evaluateSafeArea({
          ...options,
          transform,
          policy: resolveSafeAreaPolicy('IMAGE', undefined, defaultPolicy)
        }).status
    );

    expect(statuses).toEqual(['ADJUSTABLE', 'WARNING', 'FREE']);
  });

  it('keeps the general rule inactive when the safe area is disabled', () => {
    const result = evaluateSafeArea({
      ...options,
      safeArea: {
        ...options.safeArea,
        enabled: false,
        defaultPolicy: 'ENFORCE'
      },
      transform: {
        ...options.transform,
        x: -100
      },
      policy: resolveSafeAreaPolicy('IMAGE', undefined, 'ENFORCE')
    });

    expect(result.status).toBe('INACTIVE');
  });
});
