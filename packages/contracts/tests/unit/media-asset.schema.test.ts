import { describe, expect, it } from 'vitest';

import {
  assetFileAvailabilitySchema,
  assetFileSchema,
  assetOriginalFileNameSchema,
  audioFileMetadataSchema,
  imageFileMetadataSchema,
  importMediaAssetSchema,
  mediaAssetListSchema,
  mediaAssetOriginSchema,
  mediaAssetQuerySchema,
  mediaAssetSchema,
  mediaAssetScopeSchema,
  mediaFileMetadataSchema,
  mediaTypeSchema,
  videoFileMetadataSchema,
  type AssetFile,
  type AudioFileMetadata,
  type ImageFileMetadata,
  type MediaAsset,
  type MediaAssetScope,
  type VideoFileMetadata
} from '../../src/resources/media-asset.schema.js';

const projectId = '550e8400-e29b-41d4-a716-446655440000';
const productionId = '550e8400-e29b-41d4-a716-446655440001';
const assetId = '550e8400-e29b-41d4-a716-446655440002';
const fileId = '550e8400-e29b-41d4-a716-446655440003';

const timestamp = '2026-12-08T10:00:00.000Z';

const globalScope: MediaAssetScope = {
  type: 'GLOBAL'
};

const projectScope: MediaAssetScope = {
  type: 'PROJECT',
  projectId
};

const productionScope: MediaAssetScope = {
  type: 'PRODUCTION',
  projectId,
  productionId
};

const imageMetadata: ImageFileMetadata = {
  mediaType: 'IMAGE',
  format: 'PNG',
  width: 1080,
  height: 1920,
  hasAlpha: true
};

const videoMetadata: VideoFileMetadata = {
  mediaType: 'VIDEO',
  format: 'MP4',
  width: 1080,
  height: 1920,
  durationMs: 5000,
  videoCodec: 'h264',
  audioCodec: 'aac'
};

const audioMetadata: AudioFileMetadata = {
  mediaType: 'AUDIO',
  format: 'MP3',
  durationMs: 30000,
  audioCodec: 'mp3',
  sampleRate: 44100,
  channels: 2
};

const validFile: AssetFile = {
  id: fileId,
  originalFileName: 'imagen.png',
  sizeBytes: 1024,
  checksum: 'ab'.repeat(32),
  metadata: imageMetadata,
  availability: 'AVAILABLE',
  createdAt: timestamp
};

const validAsset: MediaAsset = {
  id: assetId,
  name: 'Imagen de prueba',
  description: null,
  scope: globalScope,
  originType: 'IMPORTED',
  licenseInfo: null,
  file: validFile,
  createdAt: timestamp,
  updatedAt: timestamp
};

describe('mediaTypeSchema', () => {
  it.each(['IMAGE', 'VIDEO', 'AUDIO'])('accepts %s', (mediaType) => {
    expect(mediaTypeSchema.parse(mediaType)).toBe(mediaType);
  });

  it.each(['image', 'DOCUMENT', 'GIF', '', null])(
    'rejects unsupported media type %#',
    (mediaType) => {
      expect(mediaTypeSchema.safeParse(mediaType).success).toBe(false);
    }
  );
});

describe('mediaAssetScopeSchema', () => {
  it.each([globalScope, projectScope, productionScope])(
    'accepts $type scope',
    (scope) => {
      expect(mediaAssetScopeSchema.parse(scope)).toEqual(scope);
    }
  );

  it.each([
    { type: 'GLOBAL', projectId },
    { type: 'GLOBAL', productionId },
    { type: 'PROJECT' },
    { type: 'PROJECT', projectId: 'invalid-id' },
    { type: 'PROJECT', projectId, productionId },
    { type: 'PRODUCTION', projectId },
    { type: 'PRODUCTION', productionId },
    {
      type: 'PRODUCTION',
      projectId,
      productionId: 'invalid-id'
    },
    { type: 'UNKNOWN' },
    {}
  ])('rejects invalid scope %#', (scope) => {
    expect(mediaAssetScopeSchema.safeParse(scope).success).toBe(false);
  });
});

describe('imageFileMetadataSchema', () => {
  it.each(['PNG', 'JPEG', 'WEBP'])('accepts %s images', (format) => {
    expect(
      imageFileMetadataSchema.safeParse({
        ...imageMetadata,
        format
      }).success
    ).toBe(true);
  });

  it.each([
    { format: 'SVG' },
    { format: 'GIF' },
    { width: 0 },
    { width: -1 },
    { width: 10.5 },
    { height: 0 },
    { height: Number.MAX_SAFE_INTEGER + 1 },
    { hasAlpha: 'true' },
    { durationMs: 1000 },
    { mediaType: 'VIDEO' }
  ])('rejects invalid image metadata %#', (changes) => {
    expect(
      imageFileMetadataSchema.safeParse({
        ...imageMetadata,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('videoFileMetadataSchema', () => {
  it('accepts valid video metadata', () => {
    expect(videoFileMetadataSchema.parse(videoMetadata)).toEqual(videoMetadata);
  });

  it('accepts video without an audio stream', () => {
    expect(
      videoFileMetadataSchema.safeParse({
        ...videoMetadata,
        audioCodec: null
      }).success
    ).toBe(true);
  });

  it.each([
    { format: 'AVI' },
    { format: 'WEBM' },
    { width: 0 },
    { height: -1 },
    { durationMs: 0 },
    { durationMs: -1 },
    { durationMs: 1.5 },
    { durationMs: Number.MAX_SAFE_INTEGER + 1 },
    { videoCodec: '' },
    { videoCodec: '   ' },
    { audioCodec: '' },
    { audioCodec: undefined },
    { hasAlpha: true },
    { mediaType: 'AUDIO' }
  ])('rejects invalid video metadata %#', (changes) => {
    expect(
      videoFileMetadataSchema.safeParse({
        ...videoMetadata,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('audioFileMetadataSchema', () => {
  it.each(['MP3', 'WAV', 'M4A'])('accepts %s audio', (format) => {
    expect(
      audioFileMetadataSchema.safeParse({
        ...audioMetadata,
        format
      }).success
    ).toBe(true);
  });

  it.each([
    { format: 'OGG' },
    { durationMs: 0 },
    { durationMs: -1 },
    { durationMs: 1.5 },
    { audioCodec: '' },
    { sampleRate: 0 },
    { sampleRate: 44100.5 },
    { channels: 0 },
    { channels: -1 },
    { channels: 1.5 },
    { width: 1080 },
    { mediaType: 'IMAGE' }
  ])('rejects invalid audio metadata %#', (changes) => {
    expect(
      audioFileMetadataSchema.safeParse({
        ...audioMetadata,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('mediaFileMetadataSchema', () => {
  it.each([imageMetadata, videoMetadata, audioMetadata])(
    'accepts $mediaType metadata',
    (metadata) => {
      expect(mediaFileMetadataSchema.parse(metadata)).toEqual(metadata);
    }
  );

  it('rejects an unsupported metadata type', () => {
    expect(
      mediaFileMetadataSchema.safeParse({
        mediaType: 'DOCUMENT'
      }).success
    ).toBe(false);
  });
});

describe('assetOriginalFileNameSchema', () => {
  it.each([
    'image.png',
    'Mi imagen.png',
    'Música de fondo.mp3',
    'vídeo-01.mp4',
    'a'.repeat(251) + '.png'
  ])('accepts original file name %#', (fileName) => {
    expect(assetOriginalFileNameSchema.parse(fileName)).toBe(fileName);
  });

  it.each([
    '',
    '   ',
    '.',
    '..',
    '../image.png',
    '..\\image.png',
    '/tmp/image.png',
    'C:\\Users\\image.png',
    'directory/image.png',
    'directory\\image.png',
    'image\n.png',
    'image\t.png',
    'image\u0000.png',
    'a'.repeat(256)
  ])('rejects invalid original file name %#', (fileName) => {
    expect(assetOriginalFileNameSchema.safeParse(fileName).success).toBe(false);
  });
});

describe('assetFileAvailabilitySchema', () => {
  it.each(['AVAILABLE', 'DELETION_PENDING', 'DELETED'])(
    'accepts %s',
    (availability) => {
      expect(assetFileAvailabilitySchema.parse(availability)).toBe(
        availability
      );
    }
  );

  it.each(['UNKNOWN', 'ACTIVE', '', null])(
    'rejects invalid availability %#',
    (availability) => {
      expect(assetFileAvailabilitySchema.safeParse(availability).success).toBe(
        false
      );
    }
  );
});

describe('assetFileSchema', () => {
  it('accepts a valid file descriptor', () => {
    expect(assetFileSchema.parse(validFile)).toEqual(validFile);
  });

  it.each([imageMetadata, videoMetadata, audioMetadata])(
    'accepts files containing $mediaType metadata',
    (metadata) => {
      expect(
        assetFileSchema.safeParse({
          ...validFile,
          metadata
        }).success
      ).toBe(true);
    }
  );

  it('preserves metadata for deleted files', () => {
    const deletedFile = {
      ...validFile,
      availability: 'DELETED'
    };

    expect(assetFileSchema.parse(deletedFile)).toEqual(deletedFile);
  });

  it.each([
    { id: 'invalid-id' },
    { originalFileName: '../image.png' },
    { sizeBytes: 0 },
    { sizeBytes: -1 },
    { sizeBytes: 1.5 },
    { sizeBytes: Number.MAX_SAFE_INTEGER + 1 },
    { checksum: 'invalid' },
    { checksum: 'zz'.repeat(32) },
    { checksum: 'ab'.repeat(31) },
    { metadata: {} },
    { availability: 'UNKNOWN' },
    { createdAt: 'invalid-date' },
    { storageKey: 'library/image.png' },
    { absolutePath: 'C:\\image.png' }
  ])('rejects invalid file descriptor %#', (changes) => {
    expect(
      assetFileSchema.safeParse({
        ...validFile,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('importMediaAssetSchema', () => {
  it.each([globalScope, projectScope, productionScope])(
    'accepts import into $type scope',
    (scope) => {
      const input = {
        name: 'Recurso importado',
        scope
      };

      expect(importMediaAssetSchema.parse(input)).toEqual(input);
    }
  );

  it('normalizes descriptive metadata', () => {
    expect(
      importMediaAssetSchema.parse({
        name: '  Imagen de prueba  ',
        description: '  Imagen para una publicación  ',
        scope: globalScope,
        licenseInfo: '  Licencia propia  '
      })
    ).toEqual({
      name: 'Imagen de prueba',
      description: 'Imagen para una publicación',
      scope: globalScope,
      licenseInfo: 'Licencia propia'
    });
  });

  it('accepts explicit null values for optional metadata', () => {
    expect(
      importMediaAssetSchema.safeParse({
        name: 'Imagen',
        description: null,
        scope: globalScope,
        licenseInfo: null
      }).success
    ).toBe(true);
  });

  it.each([
    { name: '' },
    { name: '   ' },
    { name: 'a'.repeat(121) },
    { name: undefined },
    { description: '   ' },
    { description: 'a'.repeat(2001) },
    { licenseInfo: '' },
    { licenseInfo: 'a'.repeat(2001) },
    { scope: undefined },
    { scope: { type: 'PROJECT' } },
    { id: assetId },
    { file: validFile },
    { checksum: validFile.checksum },
    { sizeBytes: 1024 },
    { originType: 'GENERATED' },
    { storageKey: 'library/image.png' }
  ])('rejects invalid import input %#', (changes) => {
    expect(
      importMediaAssetSchema.safeParse({
        name: 'Imagen de prueba',
        scope: globalScope,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('mediaAssetSchema', () => {
  it.each([globalScope, projectScope, productionScope])(
    'accepts assets in $type scope',
    (scope) => {
      const asset = {
        ...validAsset,
        scope
      };

      expect(mediaAssetSchema.parse(asset)).toEqual(asset);
    }
  );

  it('preserves an asset with deleted file bytes', () => {
    const asset = {
      ...validAsset,
      file: {
        ...validFile,
        availability: 'DELETED'
      }
    };

    expect(mediaAssetSchema.parse(asset)).toEqual(asset);
  });

  it.each([
    { id: 'invalid-id' },
    { name: '' },
    { name: '   ' },
    { name: 'a'.repeat(121) },
    { description: undefined },
    { licenseInfo: undefined },
    { scope: { type: 'PROJECT' } },
    { originType: 'GENERATED' },
    { file: null },
    { file: {} },
    { createdAt: 'invalid-date' },
    { updatedAt: 'invalid-date' },
    { savedToLibrary: true },
    { absolutePath: 'C:\\image.png' }
  ])('rejects invalid media asset %#', (changes) => {
    expect(
      mediaAssetSchema.safeParse({
        ...validAsset,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('mediaAssetListSchema', () => {
  it('accepts an empty list', () => {
    expect(mediaAssetListSchema.parse([])).toEqual([]);
  });

  it('accepts a list of media assets', () => {
    expect(mediaAssetListSchema.parse([validAsset])).toEqual([validAsset]);
  });

  it('rejects invalid list entries', () => {
    expect(mediaAssetListSchema.safeParse([validAsset, {}]).success).toBe(
      false
    );
  });
});

describe('mediaAssetQuerySchema', () => {
  it.each([
    {},
    { projectId },
    { projectId, productionId },
    { mediaType: 'IMAGE' },
    { search: 'imagen' },
    {
      projectId,
      productionId,
      mediaType: 'VIDEO',
      search: 'presentación'
    }
  ])('accepts valid query %#', (query) => {
    expect(mediaAssetQuerySchema.parse(query)).toEqual(query);
  });

  it('normalizes search text', () => {
    expect(
      mediaAssetQuerySchema.parse({
        search: '  imagen  '
      })
    ).toEqual({
      search: 'imagen'
    });
  });

  it.each([
    { projectId: 'invalid-id' },
    { productionId },
    { projectId, productionId: 'invalid-id' },
    { mediaType: 'DOCUMENT' },
    { search: '' },
    { search: '   ' },
    { search: 'a'.repeat(121) },
    { unknown: true }
  ])('rejects invalid query %#', (query) => {
    expect(mediaAssetQuerySchema.safeParse(query).success).toBe(false);
  });
});

describe('mediaAssetOriginSchema', () => {
  it.each(['IMPORTED', 'GENERATED'])('accepts origin %s', (origin) => {
    expect(mediaAssetOriginSchema.parse(origin)).toBe(origin);
  });

  it.each(['UNKNOWN', 'generated', 'EXTERNAL', '', null, undefined])(
    'rejects invalid origin %#',
    (origin) => {
      expect(mediaAssetOriginSchema.safeParse(origin).success).toBe(false);
    }
  );
});

describe('generated media assets', () => {
  const generatedAudio: MediaAsset = {
    ...validAsset,
    name: 'Narración generada',
    originType: 'GENERATED',
    file: {
      ...validFile,
      originalFileName: 'narration.wav',
      metadata: {
        ...audioMetadata,
        format: 'WAV',
        audioCodec: 'pcm_s16le',
        sampleRate: 24000,
        channels: 1
      }
    }
  };

  it.each([globalScope, projectScope, productionScope])(
    'accepts generated audio in $type scope',
    (scope) => {
      const asset = { ...generatedAudio, scope };

      expect(mediaAssetSchema.parse(asset)).toEqual(asset);
    }
  );

  it('preserves imported audio compatibility', () => {
    const asset = {
      ...generatedAudio,
      originType: 'IMPORTED'
    };

    expect(mediaAssetSchema.parse(asset)).toEqual(asset);
  });

  it('rejects generated images', () => {
    expect(
      mediaAssetSchema.safeParse({
        ...validAsset,
        originType: 'GENERATED'
      }).success
    ).toBe(false);
  });

  it('rejects generated videos', () => {
    expect(
      mediaAssetSchema.safeParse({
        ...generatedAudio,
        file: {
          ...generatedAudio.file,
          metadata: videoMetadata
        }
      }).success
    ).toBe(false);
  });

  it('rejects unknown origins for audio assets', () => {
    expect(
      mediaAssetSchema.safeParse({
        ...generatedAudio,
        originType: 'UNKNOWN'
      }).success
    ).toBe(false);
  });

  it('prevents imports from declaring generated origin', () => {
    expect(
      importMediaAssetSchema.safeParse({
        name: 'Narración',
        scope: globalScope,
        originType: 'GENERATED'
      }).success
    ).toBe(false);
  });

  it('accepts mixed imported and generated media lists', () => {
    const assets = [
      validAsset,
      {
        ...generatedAudio,
        id: '550e8400-e29b-41d4-a716-446655440004',
        file: {
          ...generatedAudio.file,
          id: '550e8400-e29b-41d4-a716-446655440005'
        }
      }
    ];

    expect(mediaAssetListSchema.parse(assets)).toEqual(assets);
  });

  it('preserves generated origin after file deletion', () => {
    const asset = {
      ...generatedAudio,
      file: {
        ...generatedAudio.file,
        availability: 'DELETED'
      }
    };

    expect(mediaAssetSchema.parse(asset)).toEqual(asset);
  });
});
