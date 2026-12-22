import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';

import type {
  ImportMediaAssetInput,
  SynthesizedAudio,
  MediaAssetScope
} from '@kinetik/contracts';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Project } from '../../../../src/projects/domain/project.js';

import { Production } from '../../../../src/productions/domain/production.js';

import {
  MediaAsset,
  type InspectedMediaFile
} from '../../../../src/resources/domain/media-asset.js';

import type { MediaAssetRepository } from '../../../../src/resources/domain/media-asset.repository.js';

import {
  MediaAssetsService,
  type MediaAssetsDependencies
} from '../../../../src/resources/application/media-assets.service.js';

import type {
  MediaFileStorage,
  StagedMediaFile
} from '../../../../src/resources/application/ports/media-file-storage.js';

import type { MediaFileInspector } from '../../../../src/resources/application/ports/media-file-inspector.js';

import type {
  MediaDraftReferences,
  MediaDraftReference
} from '../../../../src/resources/application/ports/media-draft-references.js';

describe('MediaAssetsService', () => {
  const projectId = '550e8400-e29b-41d4-a716-446655440001';
  const productionId = '550e8400-e29b-41d4-a716-446655440002';
  const assetId = '550e8400-e29b-41d4-a716-446655440003';
  const fileId = '550e8400-e29b-41d4-a716-446655440004';

  const initialDate = new Date('2026-12-09T10:00:00.000Z');
  const operationDate = new Date('2026-12-09T10:15:00.000Z');

  const maxImportBytes = 100_000_000;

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

  const validInput: ImportMediaAssetInput = {
    name: 'Imagen de portada',
    scope: globalScope
  };

  const inspectedFile: InspectedMediaFile = {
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

  const stagedFile: StagedMediaFile = {
    id: '550e8400-e29b-41d4-a716-446655440005',
    sizeBytes: inspectedFile.sizeBytes,
    checksum: inspectedFile.checksum
  };

  const reference: MediaDraftReference = {
    productionId,
    projectId,
    productionName: 'Reel educativo',
    revision: 1
  };

  const project = Project.create(
    { name: 'Proyecto de prueba' },
    projectId,
    initialDate
  );

  const archivedProject = Project.rehydrate({
    ...project.toSnapshot(),
    status: 'ARCHIVED'
  });

  const production = Production.create(
    {
      projectId,
      name: 'Producción de prueba',
      contentType: 'REEL'
    },
    productionId,
    initialDate
  );

  function existingAsset(scope: MediaAssetScope = globalScope): MediaAsset {
    return MediaAsset.create(
      {
        ...validInput,
        scope
      },
      {
        assetId,
        fileId
      },
      inspectedFile,
      initialDate
    );
  }

  function makeSource(): Readable {
    return Readable.from([Buffer.from('Example media bytes')]);
  }

  const repository = {
    insert: vi.fn<MediaAssetRepository['insert']>(),
    findById: vi.fn<MediaAssetRepository['findById']>(),
    findByFileId: vi.fn<MediaAssetRepository['findByFileId']>(),
    findAvailable: vi.fn<MediaAssetRepository['findAvailable']>(),
    findPendingDeletions: vi.fn<MediaAssetRepository['findPendingDeletions']>(),
    updateAvailability: vi.fn<MediaAssetRepository['updateAvailability']>()
  };

  const storage = {
    stage: vi.fn<MediaFileStorage['stage']>(),
    publish: vi.fn<MediaFileStorage['publish']>(),
    discard: vi.fn<MediaFileStorage['discard']>(),
    remove: vi.fn<MediaFileStorage['remove']>()
  };

  const inspector = {
    inspect: vi.fn<MediaFileInspector['inspect']>()
  };

  const draftReferences = {
    findByFileId: vi.fn<MediaDraftReferences['findByFileId']>()
  };

  const getProject = {
    execute: vi.fn<MediaAssetsDependencies['getProject']['execute']>()
  };

  const getProduction = {
    execute: vi.fn<MediaAssetsDependencies['getProduction']['execute']>()
  };

  const dependencies: MediaAssetsDependencies = {
    repository,
    storage,
    inspector,
    draftReferences,
    getProject,
    getProduction
  };

  let service: MediaAssetsService;

  beforeEach(() => {
    vi.resetAllMocks();

    repository.insert.mockResolvedValue(undefined);
    repository.findById.mockResolvedValue(null);
    repository.findByFileId.mockResolvedValue(null);
    repository.findAvailable.mockResolvedValue([]);
    repository.findPendingDeletions.mockResolvedValue([]);
    repository.updateAvailability.mockResolvedValue(true);

    storage.stage.mockResolvedValue(stagedFile);
    storage.publish.mockResolvedValue(undefined);
    storage.discard.mockResolvedValue(undefined);
    storage.remove.mockResolvedValue(undefined);

    inspector.inspect.mockResolvedValue(inspectedFile);

    draftReferences.findByFileId.mockResolvedValue([]);

    getProject.execute.mockResolvedValue(project);

    getProduction.execute.mockResolvedValue(production);

    service = new MediaAssetsService(
      dependencies,
      maxImportBytes,
      () => new Date(operationDate)
    );
  });

  function importAsset(
    scope: MediaAssetScope = globalScope
  ): Promise<MediaAsset> {
    return service.importAsset(
      {
        ...validInput,
        scope
      },
      inspectedFile.originalFileName,
      makeSource()
    );
  }

  describe('Configuration', () => {
    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects invalid import limits: %s',
      (limit) => {
        expect(() => new MediaAssetsService(dependencies, limit)).toThrow(
          'The media import size limit must be a positive safe integer'
        );
      }
    );
  });

  describe('Generated audio storage', () => {
    const expected: SynthesizedAudio = {
      checksum: stagedFile.checksum,
      sizeBytes: stagedFile.sizeBytes,
      metadata: {
        mediaType: 'AUDIO',
        format: 'WAV',
        audioCodec: 'pcm_s16le',
        sampleRate: 24000,
        channels: 1,
        durationMs: 7280
      }
    };

    const file: InspectedMediaFile = {
      ...expected,
      originalFileName: 'narration.wav'
    };

    beforeEach(() => {
      inspector.inspect.mockResolvedValue(file);
    });

    function generate(
      audio: SynthesizedAudio = expected,
      scope: MediaAssetScope = globalScope
    ) {
      return service.storeGeneratedAudio(
        {
          name: 'Narración generada',
          scope,
          licenseInfo: 'Private evaluation only'
        },
        file.originalFileName,
        makeSource(),
        audio
      );
    }

    it.each([globalScope, projectScope, productionScope])(
      'stores generated audio in $type scope',
      async (scope) => {
        const asset = await generate(expected, scope);
        const snapshot = asset.toSnapshot();

        expect(snapshot.originType).toBe('GENERATED');
        expect(snapshot.scope).toEqual(scope);
        expect(snapshot.file.metadata).toEqual(expected.metadata);
        expect(snapshot.licenseInfo).toBe('Private evaluation only');
        expect(repository.insert).toHaveBeenCalledWith(asset);
        expect(storage.publish).toHaveBeenCalledWith(
          stagedFile.id,
          snapshot.file.storageKey
        );
        expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);
      }
    );

    it('accepts uppercase synthesis checksums', async () => {
      const asset = await generate({
        ...expected,
        checksum: expected.checksum.toUpperCase()
      });

      expect(asset.toSnapshot().originType).toBe('GENERATED');
    });

    it('rejects malformed descriptors before staging', async () => {
      await expect(
        generate({
          ...expected,
          checksum: 'invalid'
        })
      ).rejects.toThrow();

      expect(storage.stage).not.toHaveBeenCalled();
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it.each([
      { checksum: 'ff'.repeat(32) },
      { sizeBytes: expected.sizeBytes + 1 }
    ])('rejects inconsistent audio identity %#', async (changes) => {
      await expect(
        generate({
          ...expected,
          ...changes
        })
      ).rejects.toThrow('Generated audio does not match');

      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);
      expect(storage.publish).not.toHaveBeenCalled();
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it.each([
      { durationMs: 7281 },
      { sampleRate: 48000 },
      { channels: 2 },
      { audioCodec: 'pcm_s24le' }
    ])('rejects inconsistent audio metadata %#', async (changes) => {
      await expect(
        generate({
          ...expected,
          metadata: {
            ...expected.metadata,
            ...changes
          }
        })
      ).rejects.toThrow('Generated audio does not match');

      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);
      expect(storage.publish).not.toHaveBeenCalled();
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('rejects non-audio inspection results', async () => {
      inspector.inspect.mockResolvedValue({
        ...inspectedFile,
        originalFileName: file.originalFileName
      });

      await expect(generate()).rejects.toThrow(
        'Generated audio does not match'
      );

      expect(storage.publish).not.toHaveBeenCalled();
      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);
    });

    it('discards staged audio after inspection failure', async () => {
      const failure = new Error('Inspection failed');

      inspector.inspect.mockRejectedValueOnce(failure);

      await expect(generate()).rejects.toBe(failure);

      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);
      expect(storage.publish).not.toHaveBeenCalled();
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('discards staged audio after publication failure', async () => {
      const failure = new Error('Publication failed');

      storage.publish.mockRejectedValueOnce(failure);

      await expect(generate()).rejects.toBe(failure);

      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('removes generated audio after confirmed insert failure', async () => {
      const failure = new Error('Insert failed');

      repository.insert.mockRejectedValueOnce(failure);

      await expect(generate()).rejects.toBe(failure);

      expect(repository.findById).toHaveBeenCalledOnce();
      expect(repository.findByFileId).toHaveBeenCalledOnce();
      expect(storage.remove).toHaveBeenCalledOnce();
    });

    it('recovers generated audio after an ambiguous insert', async () => {
      repository.insert.mockImplementationOnce(async (asset) => {
        repository.findById.mockResolvedValueOnce(asset);
        repository.findByFileId.mockResolvedValueOnce(asset);

        throw new Error('Connection lost after insert');
      });

      const recovered = await generate();

      expect(recovered.toSnapshot().originType).toBe('GENERATED');
      expect(storage.remove).not.toHaveBeenCalled();
      expect(repository.insert).toHaveBeenCalledOnce();
    });

    it('retains generated audio when persistence cannot be verified', async () => {
      repository.insert.mockRejectedValueOnce(new Error('Insert failed'));

      repository.findById.mockRejectedValueOnce(
        new Error('Database unavailable')
      );

      await expect(generate()).rejects.toBeInstanceOf(AggregateError);

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('reports incomplete cleanup after invalid generated audio', async () => {
      storage.discard.mockRejectedValueOnce(new Error('Cleanup failed'));

      await expect(
        generate({
          ...expected,
          sizeBytes: expected.sizeBytes + 1
        })
      ).rejects.toBeInstanceOf(AggregateError);

      expect(storage.publish).not.toHaveBeenCalled();
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('reuses the configured storage size limit', async () => {
      await generate();

      expect(storage.stage).toHaveBeenCalledWith(
        expect.any(Readable),
        maxImportBytes
      );
    });
  });

  describe('Successful imports', () => {
    it.each([globalScope, projectScope, productionScope])(
      'imports a $type resource',
      async (scope) => {
        const asset = await importAsset(scope);

        const snapshot = asset.toSnapshot();

        expect(snapshot.scope).toEqual(scope);

        expect(snapshot.name).toBe(validInput.name);

        expect(snapshot.file).toMatchObject({
          ...inspectedFile,
          availability: 'AVAILABLE'
        });

        expect(snapshot.createdAt).toEqual(operationDate);

        expect(storage.stage).toHaveBeenCalledWith(
          expect.any(Readable),
          maxImportBytes
        );

        expect(inspector.inspect).toHaveBeenCalledWith(
          stagedFile,
          inspectedFile.originalFileName
        );

        expect(storage.publish).toHaveBeenCalledWith(
          stagedFile.id,
          snapshot.file.storageKey
        );

        expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);

        expect(repository.insert).toHaveBeenCalledWith(asset);

        expect(storage.remove).not.toHaveBeenCalled();
      }
    );

    it('does not require a project for global resources', async () => {
      await importAsset();

      expect(getProject.execute).not.toHaveBeenCalled();

      expect(getProduction.execute).not.toHaveBeenCalled();
    });

    it('validates production ownership', async () => {
      await importAsset(productionScope);

      expect(getProject.execute).toHaveBeenCalledWith(projectId);

      expect(getProduction.execute).toHaveBeenCalledWith(productionId);
    });

    it('publishes the file before persisting the resource', async () => {
      const operations: string[] = [];

      storage.stage.mockImplementation(async () => {
        operations.push('stage');
        return stagedFile;
      });

      inspector.inspect.mockImplementation(async () => {
        operations.push('inspect');
        return inspectedFile;
      });

      storage.publish.mockImplementation(async () => {
        operations.push('publish');
      });

      storage.discard.mockImplementation(async () => {
        operations.push('discard');
      });

      repository.insert.mockImplementation(async () => {
        operations.push('insert');
      });

      await importAsset();

      expect(operations).toEqual([
        'stage',
        'inspect',
        'publish',
        'discard',
        'insert'
      ]);
    });

    it('assigns independent identities to each import', async () => {
      const first = await importAsset();

      const second = await importAsset();

      expect(first.id).not.toBe(second.id);

      expect(first.fileId).not.toBe(second.fileId);
    });
  });

  describe('Scope validation', () => {
    it('rejects invalid import metadata before staging', async () => {
      await expect(
        service.importAsset(
          {
            ...validInput,
            name: '   '
          },
          inspectedFile.originalFileName,
          makeSource()
        )
      ).rejects.toThrow();

      expect(storage.stage).not.toHaveBeenCalled();
    });

    it('rejects invalid original file names before staging', async () => {
      await expect(
        service.importAsset(validInput, '../image.png', makeSource())
      ).rejects.toThrow();

      expect(storage.stage).not.toHaveBeenCalled();
    });

    it('rejects nonexistent projects', async () => {
      getProject.execute.mockResolvedValue(null);

      await expect(importAsset(projectScope)).rejects.toMatchObject({
        code: 'PROJECT_NOT_FOUND'
      });

      expect(storage.stage).not.toHaveBeenCalled();
    });

    it('rejects imports into archived projects', async () => {
      getProject.execute.mockResolvedValue(archivedProject);

      await expect(importAsset(projectScope)).rejects.toMatchObject({
        code: 'PROJECT_ARCHIVED'
      });

      expect(storage.stage).not.toHaveBeenCalled();
    });

    it('rejects nonexistent productions', async () => {
      getProduction.execute.mockResolvedValue(null);

      await expect(importAsset(productionScope)).rejects.toMatchObject({
        code: 'PRODUCTION_NOT_FOUND'
      });

      expect(storage.stage).not.toHaveBeenCalled();
    });

    it('rejects a production belonging to another project', async () => {
      getProduction.execute.mockResolvedValue(
        Production.create(
          {
            projectId: randomUUID(),
            name: 'Other production',
            contentType: 'REEL'
          },
          productionId,
          initialDate
        )
      );

      await expect(importAsset(productionScope)).rejects.toMatchObject({
        code: 'PRODUCTION_PROJECT_MISMATCH'
      });

      expect(storage.stage).not.toHaveBeenCalled();
    });
  });

  describe('Import failures and cleanup', () => {
    it('propagates staging failures without persisting data', async () => {
      storage.stage.mockRejectedValue(new Error('Staging failed'));

      await expect(importAsset()).rejects.toThrow('Staging failed');

      expect(inspector.inspect).not.toHaveBeenCalled();

      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('discards staged bytes when inspection fails', async () => {
      inspector.inspect.mockRejectedValue(new Error('Inspection failed'));

      await expect(importAsset()).rejects.toThrow('Inspection failed');

      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);

      expect(storage.publish).not.toHaveBeenCalled();

      expect(repository.insert).not.toHaveBeenCalled();
    });

    it.each([
      { checksum: 'cd'.repeat(32) },
      { sizeBytes: 2048 },
      { originalFileName: 'different.png' }
    ])('rejects inconsistent inspection data %#', async (changes) => {
      inspector.inspect.mockResolvedValue({
        ...inspectedFile,
        ...changes
      });

      await expect(importAsset()).rejects.toThrow(
        'Inspected media does not match the staged file descriptor'
      );

      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);

      expect(storage.publish).not.toHaveBeenCalled();

      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('cleans up staging after a publication failure', async () => {
      storage.publish.mockRejectedValue(
        new Error('Destination already exists')
      );

      await expect(importAsset()).rejects.toThrow('Destination already exists');

      expect(storage.discard).toHaveBeenCalledWith(stagedFile.id);

      expect(storage.remove).not.toHaveBeenCalled();

      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('removes published bytes if temporary cleanup fails before persistence', async () => {
      storage.discard.mockRejectedValueOnce(
        new Error('Temporary cleanup failed')
      );

      await expect(importAsset()).rejects.toThrow('Temporary cleanup failed');

      const publishedKey = storage.publish.mock.calls[0][1];

      expect(storage.remove).toHaveBeenCalledWith(publishedKey);

      expect(storage.discard).toHaveBeenCalledTimes(2);

      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('preserves both the original failure and cleanup failure', async () => {
      const original = new Error('Inspection failed');

      const cleanup = new Error('Cleanup failed');

      inspector.inspect.mockRejectedValue(original);

      storage.discard.mockRejectedValue(cleanup);

      await expect(importAsset()).rejects.toMatchObject({
        errors: [original, cleanup],
        cause: original
      });

      expect(repository.insert).not.toHaveBeenCalled();
    });

    it('removes published bytes when no persisted identity is found after insertion fails', async () => {
      const failure = new Error('Database insert failed');

      repository.insert.mockRejectedValue(failure);

      await expect(importAsset()).rejects.toBe(failure);

      const attempted = repository.insert.mock.calls[0][0];

      expect(repository.findById).toHaveBeenCalledWith(attempted.id);

      expect(repository.findByFileId).toHaveBeenCalledWith(attempted.fileId);

      expect(storage.remove).toHaveBeenCalledWith(
        attempted.toSnapshot().file.storageKey
      );
    });

    it('returns the persisted asset if an insert error occurred after persistence', async () => {
      repository.insert.mockImplementation(async (asset) => {
        repository.findById.mockResolvedValue(asset);

        repository.findByFileId.mockResolvedValue(asset);

        throw new Error('Connection interrupted');
      });

      const result = await importAsset();

      expect(result).toBe(repository.insert.mock.calls[0][0]);

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('retains published bytes when persistence cannot be verified', async () => {
      const original = new Error('Insert failed');

      const verification = new Error('Database unavailable');

      repository.insert.mockRejectedValue(original);

      repository.findById.mockRejectedValue(verification);

      await expect(importAsset()).rejects.toMatchObject({
        errors: [original, verification]
      });

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('retains the file if an inconsistent persisted identity is found', async () => {
      repository.insert.mockRejectedValue(new Error('Insert failed'));

      repository.findById.mockResolvedValue(existingAsset());

      await expect(importAsset()).rejects.toThrow('Insert failed');

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('reports a failed compensation after an insert failure', async () => {
      const original = new Error('Insert failed');

      const cleanup = new Error('Removal failed');

      repository.insert.mockRejectedValue(original);

      storage.remove.mockRejectedValue(cleanup);

      await expect(importAsset()).rejects.toMatchObject({
        errors: [original, cleanup]
      });
    });
  });

  describe('Retrieval and selection', () => {
    it('retrieves a media asset by identifier', async () => {
      const asset = existingAsset();

      repository.findById.mockResolvedValue(asset);

      expect(await service.getAsset(asset.id)).toBe(asset);
    });

    it('reports a nonexistent resource', async () => {
      await expect(service.getAsset(assetId)).rejects.toMatchObject({
        code: 'ASSET_NOT_FOUND'
      });
    });

    it('rejects invalid asset identifiers', async () => {
      await expect(service.getAsset('invalid-id')).rejects.toThrow();

      expect(repository.findById).not.toHaveBeenCalled();
    });

    it('returns deleted asset metadata', async () => {
      const deleted = existingAsset()
        .markDeletionPending(operationDate)
        .markDeleted(operationDate);

      repository.findById.mockResolvedValue(deleted);

      expect(await service.getAsset(assetId)).toBe(deleted);
    });

    it('lists global resources without checking projects', async () => {
      const asset = existingAsset();

      repository.findAvailable.mockResolvedValue([asset]);

      expect(await service.listAvailable({})).toEqual([asset]);

      expect(repository.findAvailable).toHaveBeenCalledWith({});

      expect(getProject.execute).not.toHaveBeenCalled();
    });

    it('normalizes search text', async () => {
      await service.listAvailable({
        search: '  Portada  ',
        mediaType: 'IMAGE'
      });

      expect(repository.findAvailable).toHaveBeenCalledWith({
        search: 'Portada',
        mediaType: 'IMAGE'
      });
    });

    it('allows read-only selection in archived projects', async () => {
      getProject.execute.mockResolvedValue(archivedProject);

      await service.listAvailable({
        projectId
      });

      expect(repository.findAvailable).toHaveBeenCalledWith({
        projectId
      });
    });

    it('validates a production selection context', async () => {
      await service.listAvailable({
        projectId,
        productionId,
        mediaType: 'VIDEO'
      });

      expect(getProject.execute).toHaveBeenCalledWith(projectId);

      expect(getProduction.execute).toHaveBeenCalledWith(productionId);

      expect(repository.findAvailable).toHaveBeenCalledWith({
        projectId,
        productionId,
        mediaType: 'VIDEO'
      });
    });

    it('rejects selection for nonexistent projects', async () => {
      getProject.execute.mockResolvedValue(null);

      await expect(service.listAvailable({ projectId })).rejects.toMatchObject({
        code: 'PROJECT_NOT_FOUND'
      });

      expect(repository.findAvailable).not.toHaveBeenCalled();
    });

    it('rejects a production filter without its project', async () => {
      await expect(
        service.listAvailable({
          productionId
        })
      ).rejects.toThrow();

      expect(repository.findAvailable).not.toHaveBeenCalled();
    });
  });

  describe('Deletion impact', () => {
    it('returns affected drafts and a confirmation token', async () => {
      const asset = existingAsset();

      repository.findById.mockResolvedValue(asset);

      draftReferences.findByFileId.mockResolvedValue([reference]);

      const impact = await service.getDeletionImpact(assetId);

      expect(impact).toMatchObject({
        assetId,
        fileId,
        drafts: [reference]
      });

      expect(impact.confirmationToken).toMatch(/^[0-9a-f]{64}$/);

      expect(draftReferences.findByFileId).toHaveBeenCalledWith(fileId);

      expect(repository.updateAvailability).not.toHaveBeenCalled();

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('produces a deterministic confirmation token', async () => {
      repository.findById.mockResolvedValue(existingAsset());

      const secondReference = {
        ...reference,
        productionId: randomUUID()
      };

      draftReferences.findByFileId
        .mockResolvedValueOnce([reference, secondReference])
        .mockResolvedValueOnce([secondReference, reference]);

      const first = await service.getDeletionImpact(assetId);

      const second = await service.getDeletionImpact(assetId);

      expect(first.confirmationToken).toBe(second.confirmationToken);
    });

    it('requires a new token when an affected revision changes', async () => {
      repository.findById.mockResolvedValue(existingAsset());

      draftReferences.findByFileId.mockResolvedValue([reference]);

      const first = await service.getDeletionImpact(assetId);

      draftReferences.findByFileId.mockResolvedValue([
        {
          ...reference,
          revision: 2
        }
      ]);

      const second = await service.getDeletionImpact(assetId);

      expect(first.confirmationToken).not.toBe(second.confirmationToken);
    });
  });

  describe('Deletion lifecycle', () => {
    async function confirmDeletion() {
      const impact = await service.getDeletionImpact(assetId);

      return service.deleteAsset(assetId, impact.confirmationToken);
    }

    beforeEach(() => {
      repository.findById.mockResolvedValue(existingAsset());
    });

    it('requires explicit confirmation even without draft references', async () => {
      await expect(service.deleteAsset(assetId, '')).rejects.toMatchObject({
        code: 'DELETION_CONFIRMATION_REQUIRED'
      });

      expect(repository.updateAvailability).not.toHaveBeenCalled();

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('rejects stale confirmations without deleting bytes', async () => {
      const impact = await service.getDeletionImpact(assetId);

      draftReferences.findByFileId.mockResolvedValue([reference]);

      await expect(
        service.deleteAsset(assetId, impact.confirmationToken)
      ).rejects.toMatchObject({
        code: 'DELETION_CONFIRMATION_REQUIRED'
      });

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('records deletion intent before removing file bytes', async () => {
      const operations: string[] = [];

      repository.updateAvailability.mockImplementation(
        async (asset, expected) => {
          operations.push(`${expected}->${asset.availability}`);

          return true;
        }
      );

      storage.remove.mockImplementation(async () => {
        operations.push('remove');
      });

      const deleted = await confirmDeletion();

      expect(deleted.availability).toBe('DELETED');

      expect(operations).toEqual([
        'AVAILABLE->DELETION_PENDING',
        'remove',
        'DELETION_PENDING->DELETED'
      ]);

      expect(deleted.toSnapshot().file.checksum).toBe(inspectedFile.checksum);

      expect(deleted.fileId).toBe(fileId);
    });

    it('allows deletion after confirming affected draft references', async () => {
      draftReferences.findByFileId.mockResolvedValue([reference]);

      const deleted = await confirmDeletion();

      expect(deleted.availability).toBe('DELETED');

      expect(storage.remove).toHaveBeenCalledWith(
        existingAsset().toSnapshot().file.storageKey
      );
    });

    it('rejects deletion in archived projects', async () => {
      repository.findById.mockResolvedValue(existingAsset(projectScope));

      getProject.execute.mockResolvedValue(archivedProject);

      await expect(
        service.deleteAsset(assetId, 'confirmation')
      ).rejects.toMatchObject({
        code: 'PROJECT_ARCHIVED'
      });

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('does not remove bytes after a conflicting state transition', async () => {
      repository.updateAvailability.mockResolvedValueOnce(false);

      await expect(confirmDeletion()).rejects.toMatchObject({
        code: 'ASSET_STATE_CONFLICT'
      });

      expect(storage.remove).not.toHaveBeenCalled();
    });

    it('keeps deletion pending when physical removal fails', async () => {
      storage.remove.mockRejectedValue(new Error('File is locked'));

      await expect(confirmDeletion()).rejects.toThrow('File is locked');

      expect(repository.updateAvailability).toHaveBeenCalledTimes(1);

      const [pending, expected] = repository.updateAvailability.mock.calls[0];

      expect(pending.availability).toBe('DELETION_PENDING');

      expect(expected).toBe('AVAILABLE');
    });

    it('resumes a previously pending deletion', async () => {
      const pending = existingAsset().markDeletionPending(operationDate);

      repository.findById.mockResolvedValue(pending);

      const deleted = await confirmDeletion();

      expect(deleted.availability).toBe('DELETED');

      expect(repository.updateAvailability).toHaveBeenCalledTimes(1);

      expect(repository.updateAvailability).toHaveBeenCalledWith(
        expect.any(MediaAsset),
        'DELETION_PENDING'
      );
    });

    it('returns an already deleted resource without removing bytes again', async () => {
      const deleted = existingAsset()
        .markDeletionPending(operationDate)
        .markDeleted(operationDate);

      repository.findById.mockResolvedValue(deleted);

      expect(await service.deleteAsset(assetId, '')).toBe(deleted);

      expect(storage.remove).not.toHaveBeenCalled();

      expect(repository.updateAvailability).not.toHaveBeenCalled();
    });

    it('recognizes a deletion completed by a concurrent request', async () => {
      const asset = existingAsset();

      const deleted = asset
        .markDeletionPending(operationDate)
        .markDeleted(operationDate);

      const impact = await service.getDeletionImpact(assetId);

      repository.findById
        .mockResolvedValueOnce(asset)
        .mockResolvedValueOnce(deleted);

      repository.updateAvailability
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);

      expect(await service.deleteAsset(assetId, impact.confirmationToken)).toBe(
        deleted
      );
    });

    it('reports a failure to complete the persisted deletion', async () => {
      repository.updateAvailability
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);

      await expect(confirmDeletion()).rejects.toMatchObject({
        code: 'ASSET_STATE_CONFLICT'
      });
    });
  });
});
