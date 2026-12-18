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
  it('offers the organic profile first for reels', () => {
    expect(listSafeAreaProfiles('REEL', verticalCanvas)).toEqual([
      {
        id: 'REELS_ORGANIC',
        margins: {
          top: 80 / 1920,
          bottom: 400 / 1920,
          left: 60 / 1080,
          right: 160 / 1080
        }
      },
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
  });

  it('offers the organic profile first for stories', () => {
    expect(listSafeAreaProfiles('STORY', verticalCanvas)).toEqual([
      {
        id: 'STORIES_ORGANIC',
        margins: {
          top: 250 / 1920,
          bottom: 340 / 1920,
          left: 60 / 1080,
          right: 60 / 1080
        }
      },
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
  });
  it('preserves the agreed organic reel reference margins', () => {
    const result = applySafeAreaProfile(
      initialSafeArea,
      'REEL',
      verticalCanvas,
      'REELS_ORGANIC'
    );

    if (!result) {
      throw new Error('Expected an organic profile.');
    }

    const pixels = safeAreaMarginsToUnits(result.margins, verticalCanvas, 'PX');

    expect(pixels.top).toBeCloseTo(80);
    expect(pixels.bottom).toBeCloseTo(400);
    expect(pixels.left).toBeCloseTo(60);
    expect(pixels.right).toBeCloseTo(160);

    const bounds = getSafeAreaBounds(result.margins, verticalCanvas);

    expect(bounds.width).toBeCloseTo(860);
    expect(bounds.height).toBeCloseTo(1440);

    expect(matchSafeAreaProfile('REEL', verticalCanvas, result.margins)).toBe(
      'REELS_ORGANIC'
    );

    expect(result.enabled).toBe(initialSafeArea.enabled);
    expect(result.defaultPolicy).toBe(initialSafeArea.defaultPolicy);
  });

  it('scales organic margins proportionally to other resolutions', () => {
    const canvas = {
      width: 2160,
      height: 3840
    };

    const result = applySafeAreaProfile(
      initialSafeArea,
      'REEL',
      canvas,
      'REELS_ORGANIC'
    );

    if (!result) {
      throw new Error('Expected an organic profile.');
    }

    const pixels = safeAreaMarginsToUnits(result.margins, canvas, 'PX');

    expect(pixels.top).toBeCloseTo(160);
    expect(pixels.bottom).toBeCloseTo(800);
    expect(pixels.left).toBeCloseTo(120);
    expect(pixels.right).toBeCloseTo(320);
  });

  it.each(['STORY', 'CAROUSEL'] as const)(
    'does not apply the organic reel profile to %s',
    (contentType) => {
      expect(
        applySafeAreaProfile(
          initialSafeArea,
          contentType,
          verticalCanvas,
          'REELS_ORGANIC'
        )
      ).toBeNull();
    }
  );
  it('offers the organic profile first for carousels', () => {
    expect(listSafeAreaProfiles('CAROUSEL', carouselCanvas)).toEqual([
      {
        id: 'CAROUSEL_ORGANIC',
        margins: {
          top: 80 / 1350,
          bottom: 80 / 1350,
          left: 80 / 1080,
          right: 80 / 1080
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
  });
  it('does not offer the vertical profile for a nonvertical canvas', () => {
    expect(
      listSafeAreaProfiles('REEL', {
        width: 1920,
        height: 1080
      }).map((profile) => profile.id)
    ).toEqual(['DESIGN_5_PERCENT']);
  });

  it('does not offer reel or story profiles for carousels', () => {
    expect(
      listSafeAreaProfiles('CAROUSEL', verticalCanvas).map(
        (profile) => profile.id
      )
    ).toEqual(['CAROUSEL_ORGANIC', 'DESIGN_5_PERCENT']);
  });
  it.each([
    { width: 720, height: 1280 },
    { width: 1080, height: 1920 },
    { width: 1440, height: 2560 },
    { width: 2160, height: 3840 },
    { width: 1080, height: 1919 }
  ])('supports compatible vertical resolutions: %o', (canvas) => {
    expect(listSafeAreaProfiles('REEL', canvas)[0]?.id).toBe('REELS_ORGANIC');
  });

  it.each([
    ['STORY', verticalCanvas, 'STORIES_ORGANIC', 250, 340, 60, 60, 960, 1330],
    ['CAROUSEL', carouselCanvas, 'CAROUSEL_ORGANIC', 80, 80, 80, 80, 920, 1190]
  ] as const)(
    'applies the reference organic profile for %s',
    (
      contentType,
      canvas,
      profileId,
      top,
      bottom,
      left,
      right,
      width,
      height
    ) => {
      const result = applySafeAreaProfile(
        initialSafeArea,
        contentType,
        canvas,
        profileId
      );

      if (!result) {
        throw new Error('Expected an organic profile.');
      }

      const pixels = safeAreaMarginsToUnits(result.margins, canvas, 'PX');

      expect(pixels.top).toBeCloseTo(top);
      expect(pixels.bottom).toBeCloseTo(bottom);
      expect(pixels.left).toBeCloseTo(left);
      expect(pixels.right).toBeCloseTo(right);

      const bounds = getSafeAreaBounds(result.margins, canvas);

      expect(bounds.width).toBeCloseTo(width);
      expect(bounds.height).toBeCloseTo(height);

      expect(matchSafeAreaProfile(contentType, canvas, result.margins)).toBe(
        profileId
      );
    }
  );

  it('allows additional horizontal room for square carousel grid previews', () => {
    const canvas = {
      width: 1080,
      height: 1080
    };

    const result = applySafeAreaProfile(
      initialSafeArea,
      'CAROUSEL',
      canvas,
      'CAROUSEL_ORGANIC'
    );

    if (!result) {
      throw new Error('Expected a carousel profile.');
    }

    const pixels = safeAreaMarginsToUnits(result.margins, canvas, 'PX');

    expect(pixels.left).toBeCloseTo(165);
    expect(pixels.right).toBeCloseTo(165);

    expect(
      compositionSafeAreaMarginsSchema.safeParse(result.margins).success
    ).toBe(true);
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
    const profile = listSafeAreaProfiles('REEL', verticalCanvas).find(
      (candidate) => candidate.id === 'INSTAGRAM_VERTICAL_CONSERVATIVE'
    );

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
      80 / 1920
    );
  });
});
