import type {
  ImportMediaAssetInput,
  MediaAssetScope
} from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import {
  MediaAsset,
  type InspectedMediaFile,
  type MediaAssetIdentifiers
} from '../../../../src/resources/domain/media-asset.js';

import { MediaAssetAvailabilityTransitionError } from '../../../../src/resources/domain/media-asset.errors.js';

const projectId = '550e8400-e29b-41d4-a716-446655440000';
const productionId = '550e8400-e29b-41d4-a716-446655440001';
const assetId = '550e8400-e29b-41d4-a716-446655440002';
const fileId = '550e8400-e29b-41d4-a716-446655440003';

const initialDate = new Date('2026-12-09T10:00:00.000Z');
const pendingDate = new Date('2026-12-09T10:15:00.000Z');
const deletedDate = new Date('2026-12-09T10:30:00.000Z');

const identifiers: MediaAssetIdentifiers = {
  assetId,
  fileId
};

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

const image: InspectedMediaFile = {
  originalFileName: 'imagen.png',
  sizeBytes: 1024,
  checksum: 'ab'.repeat(32),
  metadata: {
    mediaType: 'IMAGE',
    format: 'PNG',
    width: 1080,
    height: 1920,
    hasAlpha: true
  }
};

const video: InspectedMediaFile = {
  originalFileName: 'video.mp4',
  sizeBytes: 1024000,
  checksum: 'cd'.repeat(32),
  metadata: {
    mediaType: 'VIDEO',
    format: 'MP4',
    width: 1080,
    height: 1920,
    durationMs: 5000,
    videoCodec: 'h264',
    audioCodec: 'aac'
  }
};

const audio: InspectedMediaFile = {
  originalFileName: 'musica.mp3',
  sizeBytes: 512000,
  checksum: 'ef'.repeat(32),
  metadata: {
    mediaType: 'AUDIO',
    format: 'MP3',
    durationMs: 30000,
    audioCodec: 'mp3',
    sampleRate: 44100,
    channels: 2
  }
};

const validInput: ImportMediaAssetInput = {
  name: 'Recurso de prueba',
  scope: globalScope
};

function createAsset(
  scope: MediaAssetScope = globalScope,
  file: InspectedMediaFile = image
): MediaAsset {
  return MediaAsset.create(
    {
      ...validInput,
      scope
    },
    identifiers,
    file,
    initialDate
  );
}

describe('MediaAsset.create', () => {
  it.each([image, video, audio])(
    'creates an imported resource from $originalFileName',
    (file) => {
      const asset = createAsset(globalScope, file);

      expect(asset.toSnapshot()).toEqual({
        id: assetId,
        name: validInput.name,
        description: null,
        scope: globalScope,
        originType: 'IMPORTED',
        licenseInfo: null,
        file: {
          ...file,
          id: fileId,
          storageKey: `library/${fileId}`,
          availability: 'AVAILABLE',
          createdAt: initialDate
        },
        createdAt: initialDate,
        updatedAt: initialDate
      });

      expect(asset.id).toBe(assetId);
      expect(asset.fileId).toBe(fileId);
      expect(asset.availability).toBe('AVAILABLE');
    }
  );

  it.each([
    {
      scope: globalScope,
      storageKey: `library/${fileId}`
    },
    {
      scope: projectScope,
      storageKey: `library/${fileId}`
    },
    {
      scope: productionScope,
      storageKey: `productions/${productionId}/resources/${fileId}`
    }
  ])(
    'builds the storage key for $scope.type scope',
    ({ scope, storageKey }) => {
      const asset = createAsset(scope);

      expect(asset.toSnapshot().scope).toEqual(scope);
      expect(asset.toSnapshot().file.storageKey).toBe(storageKey);
    }
  );

  it('normalizes descriptive metadata', () => {
    const asset = MediaAsset.create(
      {
        ...validInput,
        name: '  Imagen educativa  ',
        description: '  Imagen de portada  ',
        licenseInfo: '  Licencia propia  '
      },
      identifiers,
      image,
      initialDate
    );

    expect(asset.toSnapshot()).toMatchObject({
      name: 'Imagen educativa',
      description: 'Imagen de portada',
      licenseInfo: 'Licencia propia'
    });
  });

  it('normalizes UUIDs in logical storage keys', () => {
    const asset = MediaAsset.create(
      {
        ...validInput,
        scope: {
          type: 'PRODUCTION',
          projectId,
          productionId: productionId.toUpperCase()
        }
      },
      {
        assetId,
        fileId: fileId.toUpperCase()
      },
      image,
      initialDate
    );

    expect(asset.toSnapshot().file.storageKey).toBe(
      `productions/${productionId}/resources/${fileId}`
    );
  });

  it('does not use the original file name as a storage key', () => {
    const asset = createAsset(globalScope, {
      ...image,
      originalFileName: 'Mi imagen de portada.png'
    });

    expect(asset.toSnapshot().file.storageKey).toBe(`library/${fileId}`);

    expect(asset.toSnapshot().file.originalFileName).toBe(
      'Mi imagen de portada.png'
    );
  });

  it('rejects invalid import metadata', () => {
    expect(() =>
      MediaAsset.create(
        {
          ...validInput,
          name: '   '
        },
        identifiers,
        image,
        initialDate
      )
    ).toThrow();
  });

  it.each([{ assetId: 'invalid-id' }, { fileId: 'invalid-id' }])(
    'rejects invalid identifiers %#',
    (changes) => {
      expect(() =>
        MediaAsset.create(
          validInput,
          {
            ...identifiers,
            ...changes
          },
          image,
          initialDate
        )
      ).toThrow();
    }
  );

  it.each([
    { checksum: 'invalid' },
    { sizeBytes: 0 },
    { originalFileName: '../image.png' }
  ])('rejects invalid inspected files %#', (changes) => {
    expect(() =>
      createAsset(globalScope, {
        ...image,
        ...changes
      })
    ).toThrow();
  });

  it('rejects invalid creation dates', () => {
    expect(() =>
      MediaAsset.create(
        validInput,
        identifiers,
        image,
        new Date('invalid-date')
      )
    ).toThrow();
  });

  it('does not retain mutable input references', () => {
    const file = structuredClone(image);
    const scope = structuredClone(projectScope);
    const now = new Date(initialDate);

    const asset = MediaAsset.create(
      {
        ...validInput,
        scope
      },
      identifiers,
      file,
      now
    );

    file.checksum = 'ff'.repeat(32);
    now.setUTCFullYear(2030);

    expect(asset.toSnapshot().file.checksum).toBe(image.checksum);

    expect(asset.toSnapshot().createdAt).toEqual(initialDate);
  });
});

describe('MediaAsset.rehydrate', () => {
  it.each(['AVAILABLE', 'DELETION_PENDING', 'DELETED'] as const)(
    'restores persisted resources in %s state',
    (availability) => {
      const snapshot = createAsset().toSnapshot();

      snapshot.file.availability = availability;

      const restored = MediaAsset.rehydrate(snapshot);

      expect(restored.toSnapshot()).toEqual(snapshot);
      expect(restored.availability).toBe(availability);
    }
  );

  it.each([
    '../image.png',
    'C:/Users/image.png',
    '/tmp/image.png',
    'library/another-file',
    `library/${fileId}/extra`
  ])('rejects inconsistent storage keys %#', (storageKey) => {
    const snapshot = createAsset().toSnapshot();

    snapshot.file.storageKey = storageKey;

    expect(() => MediaAsset.rehydrate(snapshot)).toThrow(
      'Invalid media asset storage key'
    );
  });

  it('rejects update dates preceding creation', () => {
    const snapshot = createAsset().toSnapshot();

    snapshot.updatedAt = new Date(initialDate.getTime() - 1);

    expect(() => MediaAsset.rehydrate(snapshot)).toThrow(
      'Media asset update date cannot precede its creation date'
    );
  });

  it('rejects file dates preceding asset creation', () => {
    const snapshot = createAsset().toSnapshot();

    snapshot.file.createdAt = new Date(initialDate.getTime() - 1);

    expect(() => MediaAsset.rehydrate(snapshot)).toThrow(
      'Asset file creation date is inconsistent with the media asset dates'
    );
  });

  it('rejects file dates after the last asset update', () => {
    const snapshot = createAsset().toSnapshot();

    snapshot.file.createdAt = pendingDate;

    expect(() => MediaAsset.rehydrate(snapshot)).toThrow(
      'Asset file creation date is inconsistent with the media asset dates'
    );
  });

  it('rejects invalid persisted file metadata', () => {
    const snapshot = createAsset().toSnapshot();

    snapshot.file.sizeBytes = -1;

    expect(() => MediaAsset.rehydrate(snapshot)).toThrow();
  });

  it('does not retain mutable snapshot references', () => {
    const snapshot = createAsset().toSnapshot();

    const restored = MediaAsset.rehydrate(snapshot);

    snapshot.file.checksum = 'ff'.repeat(32);
    snapshot.createdAt.setUTCFullYear(2030);

    expect(restored.toSnapshot().file.checksum).toBe(image.checksum);

    expect(restored.toSnapshot().createdAt).toEqual(initialDate);
  });
});

describe('MediaAsset.markDeletionPending', () => {
  it('registers deletion intent without changing the original asset', () => {
    const asset = createAsset();

    const pending = asset.markDeletionPending(pendingDate);

    expect(pending.toSnapshot()).toEqual({
      ...asset.toSnapshot(),
      file: {
        ...asset.toSnapshot().file,
        availability: 'DELETION_PENDING'
      },
      updatedAt: pendingDate
    });

    expect(asset.availability).toBe('AVAILABLE');
    expect(pending.availability).toBe('DELETION_PENDING');
  });

  it('is idempotent for pending deletions', () => {
    const pending = createAsset().markDeletionPending(pendingDate);

    expect(pending.markDeletionPending(deletedDate)).toBe(pending);

    expect(pending.toSnapshot().updatedAt).toEqual(pendingDate);
  });

  it('rejects returning a deleted asset to pending deletion', () => {
    const deleted = createAsset()
      .markDeletionPending(pendingDate)
      .markDeleted(deletedDate);

    expect(() => deleted.markDeletionPending(deletedDate)).toThrow(
      MediaAssetAvailabilityTransitionError
    );
  });

  it('rejects invalid update dates', () => {
    expect(() =>
      createAsset().markDeletionPending(new Date('invalid-date'))
    ).toThrow('Media asset update date must be valid');
  });

  it('rejects update dates preceding the previous update', () => {
    expect(() =>
      createAsset().markDeletionPending(new Date(initialDate.getTime() - 1))
    ).toThrow(
      'Media asset update date cannot precede its previous update date'
    );
  });

  it('allows updates within the same millisecond', () => {
    const asset = createAsset().markDeletionPending(initialDate);

    expect(asset.availability).toBe('DELETION_PENDING');
  });
});

describe('MediaAsset.markDeleted', () => {
  it('completes a pending deletion preserving file metadata', () => {
    const pending = createAsset().markDeletionPending(pendingDate);

    const deleted = pending.markDeleted(deletedDate);

    expect(deleted.toSnapshot()).toEqual({
      ...pending.toSnapshot(),
      file: {
        ...pending.toSnapshot().file,
        availability: 'DELETED'
      },
      updatedAt: deletedDate
    });

    expect(pending.availability).toBe('DELETION_PENDING');
    expect(deleted.availability).toBe('DELETED');

    expect(deleted.id).toBe(assetId);
    expect(deleted.fileId).toBe(fileId);
  });

  it('rejects deleting without recording an intention first', () => {
    const asset = createAsset();

    expect(() => asset.markDeleted(deletedDate)).toThrow(
      MediaAssetAvailabilityTransitionError
    );
  });

  it('is idempotent for completed deletions', () => {
    const deleted = createAsset()
      .markDeletionPending(pendingDate)
      .markDeleted(deletedDate);

    expect(deleted.markDeleted(new Date(deletedDate.getTime() + 1000))).toBe(
      deleted
    );
  });

  it('rejects dates preceding the deletion intention', () => {
    const pending = createAsset().markDeletionPending(pendingDate);

    expect(() => pending.markDeleted(initialDate)).toThrow(
      'Media asset update date cannot precede its previous update date'
    );
  });

  it('rejects invalid deletion dates', () => {
    const pending = createAsset().markDeletionPending(pendingDate);

    expect(() => pending.markDeleted(new Date('invalid-date'))).toThrow(
      'Media asset update date must be valid'
    );
  });
});

describe('MediaAsset.toSnapshot', () => {
  it('returns independent snapshots', () => {
    const asset = createAsset(productionScope);
    const first = asset.toSnapshot();
    const second = asset.toSnapshot();

    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first.file).not.toBe(second.file);
    expect(first.file.metadata).not.toBe(second.file.metadata);
    expect(first.scope).not.toBe(second.scope);
    expect(first.createdAt).not.toBe(second.createdAt);
    expect(first.updatedAt).not.toBe(second.updatedAt);
  });

  it('protects domain data from snapshot mutations', () => {
    const asset = createAsset();
    const snapshot = asset.toSnapshot();

    snapshot.name = 'Modified';
    snapshot.file.checksum = 'ff'.repeat(32);
    snapshot.file.availability = 'DELETED';
    snapshot.updatedAt.setUTCFullYear(2030);

    expect(asset.toSnapshot().name).toBe(validInput.name);
    expect(asset.toSnapshot().file.checksum).toBe(image.checksum);
    expect(asset.availability).toBe('AVAILABLE');
    expect(asset.toSnapshot().updatedAt).toEqual(initialDate);
  });
});

describe('MediaAsset.createGenerated', () => {
  const narration: InspectedMediaFile = {
    ...audio,
    originalFileName: 'narration.wav',
    metadata: {
      mediaType: 'AUDIO',
      format: 'WAV',
      durationMs: 7280,
      audioCodec: 'pcm_s16le',
      sampleRate: 24000,
      channels: 1
    }
  };

  function generate(scope: MediaAssetScope = globalScope) {
    return MediaAsset.createGenerated(
      { ...validInput, scope },
      identifiers,
      narration,
      initialDate
    );
  }

  it.each([globalScope, projectScope, productionScope])(
    'creates generated audio in $type scope',
    (scope) => {
      const snapshot = generate(scope).toSnapshot();

      expect(snapshot.originType).toBe('GENERATED');
      expect(snapshot.scope).toEqual(scope);
      expect(snapshot.file.metadata).toEqual(narration.metadata);
      expect(snapshot.file.availability).toBe('AVAILABLE');
    }
  );

  it('preserves generated origin after rehydration', () => {
    const snapshot = generate().toSnapshot();
    const restored = MediaAsset.rehydrate(snapshot);

    expect(restored.toSnapshot()).toEqual(snapshot);
  });

  it('preserves generated origin during deletion', () => {
    const pending = generate().markDeletionPending(pendingDate);

    expect(pending.toSnapshot().originType).toBe('GENERATED');

    const deleted = pending.markDeleted(deletedDate);

    expect(deleted.toSnapshot().originType).toBe('GENERATED');
    expect(deleted.availability).toBe('DELETED');
  });

  it.each([image, video])(
    'rejects generated non-audio file $originalFileName',
    (file) => {
      expect(() =>
        MediaAsset.createGenerated(validInput, identifiers, file, initialDate)
      ).toThrow();
    }
  );

  it('preserves imported audio origin', () => {
    const imported = createAsset(globalScope, narration);

    expect(imported.toSnapshot().originType).toBe('IMPORTED');
  });

  it('uses the existing storage key strategy', () => {
    const imported = createAsset(projectScope, narration);
    const generated = generate(projectScope);

    expect(generated.toSnapshot().file.storageKey).toBe(
      imported.toSnapshot().file.storageKey
    );
  });

  it('preserves license information', () => {
    const generated = MediaAsset.createGenerated(
      {
        ...validInput,
        licenseInfo: 'Private evaluation only'
      },
      identifiers,
      narration,
      initialDate
    );

    expect(generated.toSnapshot().licenseInfo).toBe('Private evaluation only');
  });

  it('rejects invalid generated audio checksums', () => {
    expect(() =>
      MediaAsset.createGenerated(
        validInput,
        identifiers,
        { ...narration, checksum: 'invalid' },
        initialDate
      )
    ).toThrow();
  });

  it('rejects forged import origins', () => {
    const forged = {
      ...validInput,
      originType: 'GENERATED'
    };

    expect(() =>
      MediaAsset.create(forged, identifiers, narration, initialDate)
    ).toThrow();
  });
});
