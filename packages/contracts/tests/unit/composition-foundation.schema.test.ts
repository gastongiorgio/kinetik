import { describe, expect, it } from 'vitest';

import {
  compositionFoundationSchema,
  type StaticCompositionFoundation,
  type TemporalCompositionFoundation
} from '../../src/index.js';

const staticFoundation: StaticCompositionFoundation = {
  schemaVersion: 1,
  contentType: 'CAROUSEL',
  mode: 'STATIC',
  canvas: {
    width: 1080,
    height: 1350,
    backgroundColor: '#FFFFFF'
  },
  output: {
    format: 'PNG'
  }
};

const temporalFoundation: TemporalCompositionFoundation = {
  schemaVersion: 1,
  contentType: 'REEL',
  mode: 'TEMPORAL',
  canvas: {
    width: 1080,
    height: 1920,
    backgroundColor: '#FFFFFF'
  },
  timing: {
    fps: 30
  },
  output: {
    format: 'MP4'
  }
};

describe('compositionFoundationSchema', () => {
  describe('supported compositions', () => {
    it.each([
      staticFoundation,
      {
        ...staticFoundation,
        contentType: 'STORY'
      },
      temporalFoundation,
      {
        ...temporalFoundation,
        contentType: 'STORY'
      }
    ])('accepts $contentType in $mode mode', (foundation) => {
      expect(compositionFoundationSchema.parse(foundation)).toEqual(foundation);
    });

    it('accepts configurable canvas dimensions', () => {
      const foundation = {
        ...staticFoundation,
        canvas: {
          width: 2048,
          height: 1024,
          backgroundColor: '#123ABC'
        }
      };

      expect(compositionFoundationSchema.parse(foundation)).toEqual(foundation);
    });

    it('preserves the composition through JSON serialization', () => {
      const serialized = JSON.stringify(temporalFoundation);
      const restored: unknown = JSON.parse(serialized);

      expect(compositionFoundationSchema.parse(restored)).toEqual(
        temporalFoundation
      );
    });
  });

  describe('schema version', () => {
    it.each([0, 2, '1', undefined])(
      'rejects unsupported or missing schema version %s',
      (schemaVersion) => {
        expect(
          compositionFoundationSchema.safeParse({
            ...staticFoundation,
            schemaVersion
          }).success
        ).toBe(false);
      }
    );
  });

  describe('canvas', () => {
    it.each([
      0,
      -1,
      1.5,
      '1080',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1
    ])('rejects invalid canvas dimensions: %s', (dimension) => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          canvas: {
            ...staticFoundation.canvas,
            width: dimension
          }
        }).success
      ).toBe(false);

      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          canvas: {
            ...staticFoundation.canvas,
            height: dimension
          }
        }).success
      ).toBe(false);
    });

    it.each(['', 'red', '#FFF', '#FFFFFFFF', '#GGGGGG'])(
      'rejects invalid canvas background color %s',
      (backgroundColor) => {
        expect(
          compositionFoundationSchema.safeParse({
            ...staticFoundation,
            canvas: {
              ...staticFoundation.canvas,
              backgroundColor
            }
          }).success
        ).toBe(false);
      }
    );

    it('rejects a missing canvas', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          canvas: undefined
        }).success
      ).toBe(false);
    });
  });

  describe('content type and mode compatibility', () => {
    it('rejects static reels', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          contentType: 'REEL'
        }).success
      ).toBe(false);
    });

    it('rejects temporal carousels', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...temporalFoundation,
          contentType: 'CAROUSEL'
        }).success
      ).toBe(false);
    });

    it('rejects unsupported composition modes', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          mode: 'UNKNOWN'
        }).success
      ).toBe(false);
    });

    it('rejects unsupported content types', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          contentType: 'UNKNOWN'
        }).success
      ).toBe(false);
    });
  });

  describe('timing', () => {
    it.each([
      0,
      -1,
      29.97,
      '30',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1
    ])('rejects invalid frame rates: %s', (fps) => {
      expect(
        compositionFoundationSchema.safeParse({
          ...temporalFoundation,
          timing: {
            fps
          }
        }).success
      ).toBe(false);
    });

    it('requires timing for temporal compositions', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...temporalFoundation,
          timing: undefined
        }).success
      ).toBe(false);
    });

    it('rejects timing for static compositions', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          timing: {
            fps: 30
          }
        }).success
      ).toBe(false);
    });
  });

  describe('output format', () => {
    it('rejects MP4 output for static compositions', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          output: {
            format: 'MP4'
          }
        }).success
      ).toBe(false);
    });

    it('rejects PNG output for temporal compositions', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...temporalFoundation,
          output: {
            format: 'PNG'
          }
        }).success
      ).toBe(false);
    });
  });

  describe('strict document structure', () => {
    it('rejects unknown document properties', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          engine: 'hyperframes'
        }).success
      ).toBe(false);
    });

    it('rejects unknown canvas properties', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          canvas: {
            ...staticFoundation.canvas,
            zoom: 0.5
          }
        }).success
      ).toBe(false);
    });

    it('rejects unknown timing properties', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...temporalFoundation,
          timing: {
            ...temporalFoundation.timing,
            durationMs: 30000
          }
        }).success
      ).toBe(false);
    });

    it('rejects unknown output properties', () => {
      expect(
        compositionFoundationSchema.safeParse({
          ...staticFoundation,
          output: {
            ...staticFoundation.output,
            filePath: 'output.png'
          }
        }).success
      ).toBe(false);
    });
  });
});
