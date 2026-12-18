import { describe, expect, it } from 'vitest';

import {
  applySafeAreaProfile,
  compositionSafeAreaMarginsSchema,
  compositionSafeAreaSchema,
  getSafeAreaBounds,
  listSafeAreaProfiles,
  matchSafeAreaProfile,
  safeAreaMarginsToUnits,
  type CompositionSafeArea
} from '../../src/index.js';

const verticalCanvas = {
  width: 1080,
  height: 1920
};

const carouselCanvas = {
  width: 1080,
  height: 1350
};

const initialSafeArea: CompositionSafeArea = {
  enabled: false,
  defaultPolicy: 'WARN',
  margins: {
    top: 0.1,
    bottom: 0.1,
    left: 0.1,
    right: 0.1
  }
};

describe('Safe area profiles', () => {
  it.each(['REEL', 'STORY'] as const)(
    'offers vertical profiles for %s',
    (contentType) => {
      expect(listSafeAreaProfiles(contentType, verticalCanvas)).toEqual([
        {
          id: 'INSTAGRAM_VERTICAL_CONSERVATIVE',
          margins: {
            top: 0.14,
            bottom: 0.35,
            left: 0.06,
            right: 0.06
          }
        },
        {
          id: 'DESIGN_5_PERCENT',
          margins: {
            top: 0.05,
            bottom: 0.05,
            left: 0.05,
            right: 0.05
          }
        }
      ]);
    }
  );

  it('offers the editorial design profile for carousels', () => {
    expect(listSafeAreaProfiles('CAROUSEL', carouselCanvas)).toEqual([
      {
        id: 'DESIGN_5_PERCENT',
        margins: {
          top: 0.05,
          bottom: 0.05,
          left: 0.05,
          right: 0.05
        }
      }
    ]);
  });

  it('does not offer the vertical profile for a nonvertical canvas', () => {
    expect(
      listSafeAreaProfiles('REEL', {
        width: 1920,
        height: 1080
      }).map((profile) => profile.id)
    ).toEqual(['DESIGN_5_PERCENT']);
  });

  it('does not offer the vertical social profile for carousels', () => {
    expect(
      listSafeAreaProfiles('CAROUSEL', verticalCanvas).map(
        (profile) => profile.id
      )
    ).toEqual(['DESIGN_5_PERCENT']);
  });

  it.each([
    { width: 720, height: 1280 },
    { width: 1080, height: 1920 },
    { width: 1440, height: 2560 },
    { width: 2160, height: 3840 },
    { width: 1080, height: 1919 }
  ])('supports compatible vertical resolutions: %o', (canvas) => {
    expect(listSafeAreaProfiles('REEL', canvas)[0]?.id).toBe(
      'INSTAGRAM_VERTICAL_CONSERVATIVE'
    );
  });

  it('provides valid margins for every supported profile', () => {
    for (const contentType of ['REEL', 'STORY', 'CAROUSEL'] as const) {
      for (const profile of listSafeAreaProfiles(contentType, verticalCanvas)) {
        expect(
          compositionSafeAreaMarginsSchema.safeParse(profile.margins).success
        ).toBe(true);

        const bounds = getSafeAreaBounds(profile.margins, verticalCanvas);

        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.height).toBeGreaterThan(0);
      }
    }
  });

  it('converts the conservative profile to canvas-relative pixels', () => {
    const profile = listSafeAreaProfiles('REEL', verticalCanvas)[0];

    if (!profile) {
      throw new Error('Expected a vertical profile.');
    }

    const pixels = safeAreaMarginsToUnits(
      profile.margins,
      verticalCanvas,
      'PX'
    );

    expect(pixels.top).toBeCloseTo(268.8);
    expect(pixels.bottom).toBeCloseTo(672);
    expect(pixels.left).toBeCloseTo(64.8);
    expect(pixels.right).toBeCloseTo(64.8);
  });

  it('applies margins without changing activation or general policy', () => {
    const result = applySafeAreaProfile(
      initialSafeArea,
      'REEL',
      verticalCanvas,
      'INSTAGRAM_VERTICAL_CONSERVATIVE'
    );

    expect(result).toEqual({
      enabled: false,
      defaultPolicy: 'WARN',
      margins: {
        top: 0.14,
        bottom: 0.35,
        left: 0.06,
        right: 0.06
      }
    });

    expect(compositionSafeAreaSchema.safeParse(result).success).toBe(true);

    expect(initialSafeArea.margins.top).toBe(0.1);
  });

  it('preserves an enabled safe area and legacy policy configuration', () => {
    const safeArea: CompositionSafeArea = {
      enabled: true,
      margins: initialSafeArea.margins
    };

    const result = applySafeAreaProfile(
      safeArea,
      'CAROUSEL',
      carouselCanvas,
      'DESIGN_5_PERCENT'
    );

    expect(result?.enabled).toBe(true);
    expect(result).not.toHaveProperty('defaultPolicy');
    expect(result?.margins.top).toBe(0.05);
  });

  it('rejects an incompatible profile', () => {
    expect(
      applySafeAreaProfile(
        initialSafeArea,
        'CAROUSEL',
        carouselCanvas,
        'INSTAGRAM_VERTICAL_CONSERVATIVE'
      )
    ).toBeNull();
  });

  it('recognizes a profile from the persisted margins', () => {
    const result = applySafeAreaProfile(
      initialSafeArea,
      'STORY',
      verticalCanvas,
      'INSTAGRAM_VERTICAL_CONSERVATIVE'
    );

    if (!result) {
      throw new Error('Expected an applied profile.');
    }

    expect(matchSafeAreaProfile('STORY', verticalCanvas, result.margins)).toBe(
      'INSTAGRAM_VERTICAL_CONSERVATIVE'
    );
  });

  it('recognizes manually customized margins', () => {
    expect(
      matchSafeAreaProfile('REEL', verticalCanvas, {
        top: 0.14,
        bottom: 0.35,
        left: 0.08,
        right: 0.06
      })
    ).toBeNull();
  });

  it('tolerates floating point conversion artifacts', () => {
    expect(
      matchSafeAreaProfile('REEL', verticalCanvas, {
        top: 0.140000000001,
        bottom: 0.35,
        left: 0.06,
        right: 0.06
      })
    ).toBe('INSTAGRAM_VERTICAL_CONSERVATIVE');
  });

  it('does not modify an already applied profile', () => {
    const result = applySafeAreaProfile(
      initialSafeArea,
      'REEL',
      verticalCanvas,
      'DESIGN_5_PERCENT'
    );

    if (!result) {
      throw new Error('Expected an applied profile.');
    }

    expect(
      applySafeAreaProfile(result, 'REEL', verticalCanvas, 'DESIGN_5_PERCENT')
    ).toBe(result);
  });

  it('returns independent profile configurations', () => {
    const first = listSafeAreaProfiles('REEL', verticalCanvas)[0];

    if (!first) {
      throw new Error('Expected a profile.');
    }

    first.margins.top = 0.2;

    expect(listSafeAreaProfiles('REEL', verticalCanvas)[0]?.margins.top).toBe(
      0.14
    );
  });
});
