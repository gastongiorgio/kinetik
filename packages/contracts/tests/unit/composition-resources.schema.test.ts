import { describe, expect, it } from 'vitest';

import {
  compositionResourceChecksumSchema,
  compositionResourceReferenceSchema,
  compositionResourcesSchema,
  type CompositionAudioResource,
  type CompositionImageResource,
  type CompositionVideoResource
} from '../../src/index.js';

function createId(value: number): string {
  return `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;
}

const checksum = 'ab'.repeat(32);

const imageResource: CompositionImageResource = {
  id: createId(1),
  assetFileId: createId(101),
  name: 'Imagen de fondo',
  mediaType: 'IMAGE',
  checksum
};

const videoResource: CompositionVideoResource = {
  id: createId(2),
  assetFileId: createId(102),
  name: 'Video de prueba',
  mediaType: 'VIDEO',
  checksum: 'cd'.repeat(32),
  durationMs: 20000
};

const audioResource: CompositionAudioResource = {
  id: createId(3),
  assetFileId: createId(103),
  name: 'Narración de prueba',
  mediaType: 'AUDIO',
  checksum: 'ef'.repeat(32),
  durationMs: 30000
};

describe('compositionResourceChecksumSchema', () => {
  it.each([checksum, checksum.toUpperCase()])(
    'accepts a valid SHA-256 checksum',
    (value) => {
      expect(compositionResourceChecksumSchema.parse(value)).toBe(value);
    }
  );

  it.each([
    '',
    'a'.repeat(63),
    'a'.repeat(65),
    'g'.repeat(64),
    `sha256:${checksum}`,
    123,
    null,
    undefined
  ])('rejects an invalid checksum: %s', (value) => {
    expect(compositionResourceChecksumSchema.safeParse(value).success).toBe(
      false
    );
  });
});

describe('compositionResourceReferenceSchema', () => {
  describe('supported resources', () => {
    it.each([imageResource, videoResource, audioResource])(
      'accepts a $mediaType resource',
      (resource) => {
        expect(compositionResourceReferenceSchema.parse(resource)).toEqual(
          resource
        );
      }
    );

    it.each([imageResource, videoResource, audioResource])(
      'preserves historical $mediaType metadata without an asset file',
      (resource) => {
        const historicalResource = {
          ...resource,
          assetFileId: null
        };

        expect(
          compositionResourceReferenceSchema.parse(historicalResource)
        ).toEqual(historicalResource);
      }
    );

    it.each([videoResource, audioResource])(
      'accepts an unknown $mediaType duration',
      (resource) => {
        const unresolvedResource = {
          ...resource,
          durationMs: null
        };

        expect(
          compositionResourceReferenceSchema.parse(unresolvedResource)
        ).toEqual(unresolvedResource);
      }
    );

    it('preserves resource names without normalization', () => {
      const resource = {
        ...imageResource,
        name: ' Imagen de fondo '
      };

      expect(compositionResourceReferenceSchema.parse(resource)).toEqual(
        resource
      );
    });

    it('accepts a resource name at the maximum length', () => {
      expect(
        compositionResourceReferenceSchema.safeParse({
          ...imageResource,
          name: 'a'.repeat(255)
        }).success
      ).toBe(true);
    });
  });

  describe('resource identity', () => {
    it.each(['invalid-id', '', null, undefined])(
      'rejects an invalid resource identifier: %s',
      (id) => {
        expect(
          compositionResourceReferenceSchema.safeParse({
            ...imageResource,
            id
          }).success
        ).toBe(false);
      }
    );

    it.each([
      'invalid-id',
      'media/image.png',
      'https://example.com/image.png',
      '',
      undefined
    ])('rejects an invalid asset file identifier: %s', (assetFileId) => {
      expect(
        compositionResourceReferenceSchema.safeParse({
          ...imageResource,
          assetFileId
        }).success
      ).toBe(false);
    });

    it.each(['', '   ', 'a'.repeat(256), undefined])(
      'rejects an invalid resource name: %s',
      (name) => {
        expect(
          compositionResourceReferenceSchema.safeParse({
            ...imageResource,
            name
          }).success
        ).toBe(false);
      }
    );

    it('rejects resources without a checksum', () => {
      expect(
        compositionResourceReferenceSchema.safeParse({
          ...imageResource,
          checksum: undefined
        }).success
      ).toBe(false);
    });

    it('rejects unsupported media types', () => {
      expect(
        compositionResourceReferenceSchema.safeParse({
          ...imageResource,
          mediaType: 'UNKNOWN'
        }).success
      ).toBe(false);
    });
  });

  describe('media duration', () => {
    it.each([
      0,
      -1,
      0.5,
      '20000',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
      undefined
    ])('rejects an invalid temporal resource duration: %s', (durationMs) => {
      for (const resource of [videoResource, audioResource]) {
        expect(
          compositionResourceReferenceSchema.safeParse({
            ...resource,
            durationMs
          }).success
        ).toBe(false);
      }
    });

    it('rejects duration on static image resources', () => {
      expect(
        compositionResourceReferenceSchema.safeParse({
          ...imageResource,
          durationMs: 5000
        }).success
      ).toBe(false);
    });
  });

  describe('portable references', () => {
    it.each([
      { filePath: 'media/image.png' },
      { storageKey: 'images/123.png' },
      { url: 'https://example.com/image.png' },
      { provider: 'external-provider' },
      { available: true }
    ])('rejects unsupported resource metadata: %j', (extra) => {
      expect(
        compositionResourceReferenceSchema.safeParse({
          ...imageResource,
          ...extra
        }).success
      ).toBe(false);
    });
  });
});

describe('compositionResourcesSchema', () => {
  const resources = [imageResource, videoResource, audioResource];

  it('accepts an empty resource catalog', () => {
    expect(compositionResourcesSchema.parse([])).toEqual([]);
  });

  it('accepts mixed resource types', () => {
    expect(compositionResourcesSchema.parse(resources)).toEqual(resources);
  });

  it('preserves resources through JSON serialization', () => {
    const restored: unknown = JSON.parse(JSON.stringify(resources));

    expect(compositionResourcesSchema.parse(restored)).toEqual(resources);
  });

  it('rejects duplicate resource identifiers', () => {
    const result = compositionResourcesSchema.safeParse([
      imageResource,
      {
        ...videoResource,
        id: imageResource.id
      }
    ]);

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: [1, 'id']
          })
        ])
      );
    }
  });

  it('rejects duplicate resource identifiers regardless of case', () => {
    expect(
      compositionResourcesSchema.safeParse([
        imageResource,
        {
          ...imageResource,
          id: imageResource.id.toUpperCase()
        }
      ]).success
    ).toBe(false);
  });

  it('allows distinct references to the same asset file', () => {
    const references = [
      imageResource,
      {
        ...imageResource,
        id: createId(4),
        name: 'Segunda referencia'
      }
    ];

    expect(compositionResourcesSchema.parse(references)).toEqual(references);
  });

  it('allows distinct resources sharing the same checksum', () => {
    const references = [
      imageResource,
      {
        ...imageResource,
        id: createId(4),
        assetFileId: createId(104)
      }
    ];

    expect(compositionResourcesSchema.parse(references)).toEqual(references);
  });

  it('rejects catalogs containing invalid resources', () => {
    expect(
      compositionResourcesSchema.safeParse([
        imageResource,
        {
          ...audioResource,
          checksum: 'invalid'
        }
      ]).success
    ).toBe(false);
  });
});
