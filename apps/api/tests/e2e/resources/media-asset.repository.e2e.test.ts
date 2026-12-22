import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import type { MediaAssetScope } from '@kinetik/contracts';

import { DataSource, In } from 'typeorm';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';

import { Project } from '../../../src/projects/domain/project.js';

import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';

import { Production } from '../../../src/productions/domain/production.js';

import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';

import { TypeOrmProductionRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production.repository.js';

import {
  MediaAsset,
  type InspectedMediaFile
} from '../../../src/resources/domain/media-asset.js';

import { MediaAssetEntity } from '../../../src/resources/infrastructure/persistence/media-asset.entity.js';

import { AssetFileEntity } from '../../../src/resources/infrastructure/persistence/asset-file.entity.js';

import { TypeOrmMediaAssetRepository } from '../../../src/resources/infrastructure/persistence/typeorm-media-asset.repository.js';

import { TypeOrmProductionResourceRepository } from '../../../src/resources/infrastructure/persistence/typeorm-production-resource.repository.js';

describe('TypeOrmMediaAssetRepository (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  let repository: TypeOrmMediaAssetRepository;
  let projectRepository: TypeOrmProjectRepository;
  let productionRepository: TypeOrmProductionRepository;

  let verifiedTestDatabase = false;

  const createdAssetIds = new Set<string>();
  const createdProjectIds = new Set<string>();
  const createdProductionIds = new Set<string>();

  const suitePrefix = randomUUID();

  const initialDate = new Date('2026-12-09T10:00:00.000Z');
  const pendingDate = new Date('2026-12-09T10:15:00.000Z');
  const deletedDate = new Date('2026-12-09T10:30:00.000Z');

  const globalScope: MediaAssetScope = {
    type: 'GLOBAL'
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

  async function createProject(): Promise<Project> {
    const id = randomUUID();

    createdProjectIds.add(id);

    const project = Project.create(
      {
        name: 'Proyecto de recursos multimedia'
      },
      id,
      initialDate
    );

    await projectRepository.insert(project);

    return project;
  }

  async function createProduction(projectId: string): Promise<Production> {
    const id = randomUUID();

    createdProductionIds.add(id);

    const production = Production.create(
      {
        projectId,
        name: 'Producción de recursos multimedia',
        contentType: 'REEL'
      },
      id,
      initialDate
    );

    await productionRepository.insert(production);

    return production;
  }

  function newAsset(
    scope: MediaAssetScope = globalScope,
    file: InspectedMediaFile = image,
    name = 'Recurso',
    fileId: string = randomUUID(),
    now = initialDate
  ): MediaAsset {
    const assetId = randomUUID();

    createdAssetIds.add(assetId);

    return MediaAsset.create(
      {
        name: `${suitePrefix} ${name}`,
        description: 'Recurso multimedia de prueba',
        licenseInfo: 'Licencia de prueba',
        scope
      },
      {
        assetId,
        fileId
      },
      file,
      now
    );
  }

  async function insertAsset(
    scope: MediaAssetScope = globalScope,
    file: InspectedMediaFile = image,
    name = 'Recurso'
  ): Promise<MediaAsset> {
    const asset = newAsset(scope, file, name);

    await repository.insert(asset);

    return asset;
  }

  describe('generated media migration', () => {
    it('preserves imports and safely handles migration rollback', async () => {
      const migration = dataSource.migrations.find(
        (item) => item.name === 'AllowGeneratedMediaAssets1797940800000'
      );

      if (!migration) {
        throw new Error('Generated media migration not found');
      }

      const runner = dataSource.createQueryRunner();

      try {
        await runner.connect();
        await runner.startTransaction();

        await runner.query('SET LOCAL search_path TO pg_temp');

        await runner.query(`
          CREATE TEMP TABLE media_assets (
            origin_type varchar(8) NOT NULL,
            CONSTRAINT "CHK_media_assets_origin_type"
              CHECK (origin_type = 'IMPORTED')
          ) ON COMMIT DROP
        `);

        await runner.query(`
          INSERT INTO media_assets (origin_type)
          VALUES ('IMPORTED')
        `);

        await migration.up(runner);

        expect(
          await runner.query('SELECT origin_type FROM media_assets')
        ).toEqual([{ origin_type: 'IMPORTED' }]);

        await runner.query(`
          INSERT INTO media_assets (origin_type)
          VALUES ('GENERATED')
        `);

        await expect(migration.down(runner)).rejects.toThrow(
          'Cannot revert migration while generated media assets exist.'
        );

        expect(
          await runner.query(
            'SELECT origin_type FROM media_assets ORDER BY origin_type'
          )
        ).toEqual([{ origin_type: 'GENERATED' }, { origin_type: 'IMPORTED' }]);

        await runner.query('SAVEPOINT invalid_origin');

        await expect(
          runner.query(`
          INSERT INTO media_assets (origin_type)
          VALUES ('UNKNOWN')
        `)
        ).rejects.toMatchObject({
          driverError: { code: '23514' }
        });

        await runner.query('ROLLBACK TO SAVEPOINT invalid_origin');

        await runner.query(`
          DELETE FROM media_assets WHERE origin_type = 'GENERATED'
        `);

        await migration.down(runner);

        expect(
          await runner.query('SELECT origin_type FROM media_assets')
        ).toEqual([{ origin_type: 'IMPORTED' }]);

        expect(
          await runner.query(`
          SELECT character_maximum_length AS length
          FROM information_schema.columns
          WHERE table_schema = (
            SELECT nspname FROM pg_namespace
            WHERE oid = pg_my_temp_schema()
          )
          AND table_name = 'media_assets'
          AND column_name = 'origin_type'
        `)
        ).toEqual([{ length: 8 }]);

        await runner.query('SAVEPOINT restored_constraint');

        await expect(
          runner.query(`
          INSERT INTO media_assets (origin_type)
          VALUES ('OTHER')
        `)
        ).rejects.toMatchObject({
          driverError: { code: '23514' }
        });

        await runner.query('ROLLBACK TO SAVEPOINT restored_constraint');

        await migration.up(runner);

        await runner.query(`
          INSERT INTO media_assets (origin_type)
          VALUES ('GENERATED')
        `);
      } finally {
        try {
          if (runner.isTransactionActive) {
            await runner.rollbackTransaction();
          }
        } finally {
          await runner.release();
        }
      }
    });
  });

  describe('generated audio persistence', () => {
    async function insertGeneratedAudio(): Promise<MediaAsset> {
      const assetId = randomUUID();

      createdAssetIds.add(assetId);

      const asset = MediaAsset.createGenerated(
        {
          name: `${suitePrefix} Narration`,
          scope: globalScope,
          licenseInfo: 'Private evaluation only'
        },
        {
          assetId,
          fileId: randomUUID()
        },
        {
          ...audio,
          originalFileName: 'narration.wav',
          metadata: {
            mediaType: 'AUDIO',
            format: 'WAV',
            audioCodec: 'pcm_s16le',
            sampleRate: 24000,
            channels: 1,
            durationMs: 7280
          }
        },
        initialDate
      );

      await repository.insert(asset);

      return asset;
    }

    it('persists and restores generated audio', async () => {
      const asset = await insertGeneratedAudio();
      const restored = await repository.findById(asset.id);

      expect(restored?.toSnapshot()).toEqual(asset.toSnapshot());
      expect(restored?.toSnapshot().originType).toBe('GENERATED');
    });

    it('finds generated audio by file identity', async () => {
      const asset = await insertGeneratedAudio();
      const restored = await repository.findByFileId(asset.fileId);

      expect(restored?.toSnapshot()).toEqual(asset.toSnapshot());
    });

    it('includes generated audio in the resource library', async () => {
      const asset = await insertGeneratedAudio();

      const results = await repository.findAvailable({
        mediaType: 'AUDIO',
        search: suitePrefix
      });

      expect(results.some((item) => item.id === asset.id)).toBe(true);
    });

    it('preserves generated audio license information', async () => {
      const asset = await insertGeneratedAudio();
      const restored = await repository.findById(asset.id);

      expect(restored?.toSnapshot().licenseInfo).toBe(
        'Private evaluation only'
      );
    });

    it('preserves generated origin during deletion', async () => {
      const asset = await insertGeneratedAudio();
      const pending = asset.markDeletionPending(pendingDate);

      expect(await repository.updateAvailability(pending, 'AVAILABLE')).toBe(
        true
      );

      const deleted = pending.markDeleted(deletedDate);

      expect(
        await repository.updateAvailability(deleted, 'DELETION_PENDING')
      ).toBe(true);

      const restored = await repository.findById(asset.id);

      expect(restored?.availability).toBe('DELETED');
      expect(restored?.toSnapshot().originType).toBe('GENERATED');
    });

    it('preserves imported and generated origins independently', async () => {
      const imported = await insertAsset(globalScope, audio);
      const generated = await insertGeneratedAudio();

      const first = await repository.findById(imported.id);
      const second = await repository.findById(generated.id);

      expect(first?.toSnapshot().originType).toBe('IMPORTED');
      expect(second?.toSnapshot().originType).toBe('GENERATED');
    });
  });

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleFixture.createNestApplication();

    await app.init();

    dataSource = app.get(DataSource);

    expect(
      await dataSource.query(
        'SELECT current_database() AS database, current_user AS username'
      )
    ).toEqual([
      {
        database: 'kinetik_test',
        username: 'kinetik_test'
      }
    ]);

    verifiedTestDatabase = true;

    repository = new TypeOrmMediaAssetRepository(dataSource);

    projectRepository = new TypeOrmProjectRepository(
      dataSource.getRepository(ProjectEntity)
    );

    productionRepository = new TypeOrmProductionRepository(
      dataSource.getRepository(ProductionEntity)
    );
  });

  afterEach(async () => {
    if (!verifiedTestDatabase || !dataSource.isInitialized) {
      return;
    }

    if (createdAssetIds.size > 0) {
      const ids = [...createdAssetIds];

      await dataSource.getRepository(AssetFileEntity).delete({
        assetId: In(ids)
      });

      await dataSource.getRepository(MediaAssetEntity).delete(ids);

      createdAssetIds.clear();
    }

    if (createdProductionIds.size > 0) {
      await dataSource
        .getRepository(ProductionEntity)
        .delete([...createdProductionIds]);

      createdProductionIds.clear();
    }

    if (createdProjectIds.size > 0) {
      await dataSource
        .getRepository(ProjectEntity)
        .delete([...createdProjectIds]);

      createdProjectIds.clear();
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('Production resource selection', () => {
    it('initializes workspace selections from compatible existing draft references', async () => {
      const project = await createProject();
      const otherProject = await createProject();

      const production = await createProduction(project.id);

      const otherProduction = await createProduction(project.id);

      const global = await insertAsset();

      const projectAsset = await insertAsset({
        type: 'PROJECT',
        projectId: project.id
      });

      const exclusive = await insertAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: production.id
      });

      const foreignProject = await insertAsset({
        type: 'PROJECT',
        projectId: otherProject.id
      });

      const foreignProduction = await insertAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: otherProduction.id
      });

      const deleted = await insertAsset();
      const pending = await insertAsset();
      const invalidChecksum = await insertAsset();
      const invalidType = await insertAsset();
      const unused = await insertAsset();

      const pendingDeletion = deleted.markDeletionPending(pendingDate);

      expect(
        await repository.updateAvailability(pendingDeletion, 'AVAILABLE')
      ).toBe(true);

      expect(
        await repository.updateAvailability(
          pendingDeletion.markDeleted(deletedDate),
          'DELETION_PENDING'
        )
      ).toBe(true);

      expect(
        await repository.updateAvailability(
          pending.markDeletionPending(pendingDate),
          'AVAILABLE'
        )
      ).toBe(true);

      function reference(asset: MediaAsset) {
        const snapshot = asset.toSnapshot();

        return {
          id: randomUUID(),
          assetFileId: snapshot.file.id,
          name: snapshot.name,
          checksum: snapshot.file.checksum,
          mediaType: snapshot.file.metadata.mediaType
        };
      }

      const composition = {
        schemaVersion: 1,
        contentType: 'REEL',
        mode: 'TEMPORAL',
        canvas: {
          width: 1080,
          height: 1920,
          backgroundColor: '#FFFFFF'
        },
        safeArea: {
          enabled: false,
          margins: {
            top: 0,
            bottom: 0,
            left: 0,
            right: 0
          }
        },
        timing: {
          fps: 30
        },
        resources: [
          reference(global),
          reference(global),
          reference(projectAsset),
          reference(exclusive),
          reference(foreignProject),
          reference(foreignProduction),
          reference(deleted),
          reference(pending),
          {
            ...reference(invalidChecksum),
            checksum: 'ff'.repeat(32)
          },
          {
            ...reference(invalidType),
            mediaType: 'VIDEO',
            durationMs: null
          },
          {
            ...reference(global),
            assetFileId: null
          }
        ],
        scenes: [
          {
            id: randomUUID(),
            name: 'Escena inicial',
            durationMs: 5000,
            layers: []
          }
        ],
        tracks: [],
        output: {
          format: 'MP4'
        }
      };

      const migration = dataSource.migrations.find(
        (item) => item.name === 'CreateProductionResources1797252000000'
      );

      if (!migration) {
        throw new Error('Production resources migration not found');
      }

      const schema = `migration_${randomUUID().replaceAll('-', '')}`;

      const runner = dataSource.createQueryRunner();

      const assets = [
        global,
        projectAsset,
        exclusive,
        foreignProject,
        foreignProduction,
        deleted,
        pending,
        invalidChecksum,
        invalidType,
        unused
      ];

      try {
        await runner.connect();
        await runner.startTransaction();

        await runner.query(`CREATE SCHEMA "${schema}"`);

        for (const table of [
          'productions',
          'production_drafts',
          'media_assets',
          'asset_files'
        ]) {
          await runner.query(`
            CREATE TABLE "${schema}"."${table}"
            (LIKE public."${table}" INCLUDING ALL)
          `);
        }

        await runner.query(`SET LOCAL search_path TO "${schema}"`);

        await runner.query(
          `
            INSERT INTO productions
            SELECT *
            FROM public.productions
            WHERE id = ANY($1::uuid[])
          `,
          [[production.id, otherProduction.id]]
        );

        await runner.query(
          `
            INSERT INTO media_assets
            SELECT *
            FROM public.media_assets
            WHERE id = ANY($1::uuid[])
          `,
          [assets.map((asset) => asset.id)]
        );

        await runner.query(
          `
            INSERT INTO asset_files
            SELECT *
            FROM public.asset_files
            WHERE asset_id = ANY($1::uuid[])
          `,
          [assets.map((asset) => asset.id)]
        );

        await runner.query(
          `
            INSERT INTO production_drafts (
              production_id,
              composition,
              revision,
              created_at,
              updated_at
            )
            VALUES ($1, $2::jsonb, 2, $3, $4)
          `,
          [production.id, JSON.stringify(composition), initialDate, pendingDate]
        );

        const originalDraft: unknown = await runner.query(
          `
            SELECT *
            FROM production_drafts
            WHERE production_id = $1
          `,
          [production.id]
        );

        await migration.up(runner);

        const selections: unknown = await runner.query(
          `
            SELECT
              asset_id AS "assetId",
              added_at AS "addedAt"
            FROM production_resources
            WHERE production_id = $1
            ORDER BY asset_id ASC
          `,
          [production.id]
        );

        expect(selections).toEqual(
          [global.id, projectAsset.id, exclusive.id].sort().map((assetId) => ({
            assetId,
            addedAt: pendingDate
          }))
        );

        expect(
          await runner.query(
            `
              SELECT asset_id
              FROM production_resources
              WHERE production_id = $1
            `,
            [otherProduction.id]
          )
        ).toEqual([]);

        expect(
          await runner.query(
            `
              SELECT *
              FROM production_drafts
              WHERE production_id = $1
            `,
            [production.id]
          )
        ).toEqual(originalDraft);
      } finally {
        try {
          if (runner.isTransactionActive) {
            await runner.rollbackTransaction();
          }
        } finally {
          await runner.release();
        }
      }
    });

    it('starts with an empty selection for a new production', async () => {
      const selection = new TypeOrmProductionResourceRepository(dataSource);

      const project = await createProject();
      const production = await createProduction(project.id);

      await insertAsset();

      expect(await selection.findAssetIds(production.id)).toEqual([]);
    });

    it('persists multiple selected assets without duplicate associations', async () => {
      const selection = new TypeOrmProductionResourceRepository(dataSource);

      const project = await createProject();
      const production = await createProduction(project.id);

      const first = await insertAsset();
      const second = await insertAsset();

      await selection.addMany(
        production.id,
        [first.id, second.id, first.id],
        initialDate
      );

      await selection.addMany(production.id, [first.id], pendingDate);

      const reopened = new TypeOrmProductionResourceRepository(dataSource);

      expect(await reopened.findAssetIds(production.id)).toEqual(
        [first.id, second.id].sort()
      );
    });

    it('keeps resource selections independent between productions', async () => {
      const selection = new TypeOrmProductionResourceRepository(dataSource);

      const project = await createProject();

      const first = await createProduction(project.id);
      const second = await createProduction(project.id);

      const asset = await insertAsset();

      await selection.addMany(first.id, [asset.id], initialDate);

      await selection.addMany(second.id, [asset.id], initialDate);

      await selection.remove(first.id, asset.id);

      expect(await selection.findAssetIds(first.id)).toEqual([]);

      expect(await selection.findAssetIds(second.id)).toEqual([asset.id]);
    });

    it('removes a selection without deleting the underlying media asset', async () => {
      const selection = new TypeOrmProductionResourceRepository(dataSource);

      const project = await createProject();
      const production = await createProduction(project.id);

      const asset = await insertAsset();

      await selection.addMany(production.id, [asset.id], initialDate);

      await selection.remove(production.id, asset.id);
      await selection.remove(production.id, asset.id);

      expect(await selection.findAssetIds(production.id)).toEqual([]);

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        asset.toSnapshot()
      );

      expect(
        (await repository.findByFileId(asset.fileId))?.toSnapshot()
      ).toEqual(asset.toSnapshot());
    });

    it('accepts an empty persistence operation without changing selections', async () => {
      const selection = new TypeOrmProductionResourceRepository(dataSource);

      const project = await createProject();
      const production = await createProduction(project.id);

      const asset = await insertAsset();

      await selection.addMany(production.id, [asset.id], initialDate);

      await selection.addMany(production.id, [], pendingDate);

      expect(await selection.findAssetIds(production.id)).toEqual([asset.id]);
    });
  });

  describe('Insertion and retrieval', () => {
    it.each([image, video, audio])(
      'persists and restores $originalFileName',
      async (file) => {
        const asset = await insertAsset(globalScope, file);

        expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
          asset.toSnapshot()
        );

        expect(
          (await repository.findByFileId(asset.fileId))?.toSnapshot()
        ).toEqual(asset.toSnapshot());
      }
    );

    it('persists project-scoped assets', async () => {
      const project = await createProject();

      const asset = await insertAsset({
        type: 'PROJECT',
        projectId: project.id
      });

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        asset.toSnapshot()
      );
    });

    it('persists production-scoped assets', async () => {
      const project = await createProject();

      const production = await createProduction(project.id);

      const asset = await insertAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: production.id
      });

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        asset.toSnapshot()
      );
    });

    it('returns null for nonexistent asset identifiers', async () => {
      expect(await repository.findById(randomUUID())).toBeNull();
    });

    it('returns null for nonexistent file identifiers', async () => {
      expect(await repository.findByFileId(randomUUID())).toBeNull();
    });

    it('preserves file sizes beyond the PostgreSQL integer limit', async () => {
      const asset = await insertAsset(globalScope, {
        ...video,
        sizeBytes: 5_000_000_000
      });

      const stored = await repository.findById(asset.id);

      expect(stored?.toSnapshot().file.sizeBytes).toBe(5_000_000_000);
    });

    it('rejects duplicate asset identities', async () => {
      const asset = await insertAsset();

      await expect(repository.insert(asset)).rejects.toThrow();

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        asset.toSnapshot()
      );
    });

    it('rolls back the asset insert when file insertion fails', async () => {
      const existing = await insertAsset();

      const duplicate = newAsset(
        globalScope,
        image,
        'Duplicate file',
        existing.fileId
      );

      await expect(repository.insert(duplicate)).rejects.toThrow();

      expect(
        await dataSource.getRepository(MediaAssetEntity).findOneBy({
          id: duplicate.id
        })
      ).toBeNull();

      expect((await repository.findById(existing.id))?.toSnapshot()).toEqual(
        existing.toSnapshot()
      );
    });

    it('rejects new resources that are not available', async () => {
      const asset = newAsset().markDeletionPending(pendingDate);

      await expect(repository.insert(asset)).rejects.toThrow(
        'A new media asset must be available'
      );

      expect(await repository.findById(asset.id)).toBeNull();
    });

    it('allows different files with the same checksum', async () => {
      const first = await insertAsset();

      const second = await insertAsset();

      expect(first.fileId).not.toBe(second.fileId);

      expect(first.toSnapshot().file.checksum).toBe(
        second.toSnapshot().file.checksum
      );

      expect(await repository.findById(first.id)).not.toBeNull();

      expect(await repository.findById(second.id)).not.toBeNull();
    });
  });

  describe('Scope and query isolation', () => {
    it('lists only global resources without a project context', async () => {
      const project = await createProject();

      const global = await insertAsset();

      await insertAsset({
        type: 'PROJECT',
        projectId: project.id
      });

      const result = await repository.findAvailable({
        search: suitePrefix
      });

      expect(result.map((asset) => asset.id)).toEqual([global.id]);
    });

    it('lists global and matching project resources', async () => {
      const firstProject = await createProject();
      const secondProject = await createProject();

      const global = await insertAsset();

      const matching = await insertAsset({
        type: 'PROJECT',
        projectId: firstProject.id
      });

      await insertAsset({
        type: 'PROJECT',
        projectId: secondProject.id
      });

      const production = await createProduction(firstProject.id);

      await insertAsset({
        type: 'PRODUCTION',
        projectId: firstProject.id,
        productionId: production.id
      });

      const result = await repository.findAvailable({
        projectId: firstProject.id,
        search: suitePrefix
      });

      expect(result.map((asset) => asset.id).sort()).toEqual(
        [global.id, matching.id].sort()
      );
    });

    it('includes only exclusive resources of the selected production', async () => {
      const project = await createProject();

      const firstProduction = await createProduction(project.id);

      const secondProduction = await createProduction(project.id);

      const global = await insertAsset();

      const projectAsset = await insertAsset({
        type: 'PROJECT',
        projectId: project.id
      });

      const matching = await insertAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: firstProduction.id
      });

      await insertAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: secondProduction.id
      });

      const result = await repository.findAvailable({
        projectId: project.id,
        productionId: firstProduction.id,
        search: suitePrefix
      });

      expect(result.map((asset) => asset.id).sort()).toEqual(
        [global.id, projectAsset.id, matching.id].sort()
      );
    });

    it('filters resources by media type', async () => {
      await insertAsset(globalScope, image);

      const matching = await insertAsset(globalScope, video);

      await insertAsset(globalScope, audio);

      const result = await repository.findAvailable({
        search: suitePrefix,
        mediaType: 'VIDEO'
      });

      expect(result.map((asset) => asset.id)).toEqual([matching.id]);
    });

    it('searches names without case sensitivity', async () => {
      const matching = await insertAsset(globalScope, image, 'MOTIVACION');

      await insertAsset(globalScope, image, 'Other resource');

      const result = await repository.findAvailable({
        search: `${suitePrefix} motivacion`
      });

      expect(result.map((asset) => asset.id)).toEqual([matching.id]);
    });

    it('searches original file names', async () => {
      const matching = await insertAsset(globalScope, {
        ...image,
        originalFileName: `${suitePrefix}.png`
      });

      const result = await repository.findAvailable({
        search: `${suitePrefix}.PNG`
      });

      expect(result.map((asset) => asset.id)).toEqual([matching.id]);
    });

    it('treats search wildcard characters as literal text', async () => {
      const matching = await insertAsset(globalScope, image, 'literal%_');

      await insertAsset(globalScope, image, 'literalABC');

      const result = await repository.findAvailable({
        search: `${suitePrefix} literal%_`
      });

      expect(result.map((asset) => asset.id)).toEqual([matching.id]);
    });

    it('lists newer assets first', async () => {
      const older = newAsset(globalScope, image, 'Older');

      const newer = newAsset(
        globalScope,
        image,
        'Newer',
        randomUUID(),
        pendingDate
      );

      await repository.insert(older);
      await repository.insert(newer);

      const result = await repository.findAvailable({
        search: suitePrefix
      });

      expect(result.map((asset) => asset.id)).toEqual([newer.id, older.id]);
    });

    it('returns an empty list when no resources match', async () => {
      expect(
        await repository.findAvailable({
          search: randomUUID()
        })
      ).toEqual([]);
    });
  });

  describe('Availability transitions', () => {
    it('persists deletion intent and preserves file metadata', async () => {
      const asset = await insertAsset();

      const pending = asset.markDeletionPending(pendingDate);

      expect(await repository.updateAvailability(pending, 'AVAILABLE')).toBe(
        true
      );

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        pending.toSnapshot()
      );
    });

    it('completes a pending deletion', async () => {
      const asset = await insertAsset();

      const pending = asset.markDeletionPending(pendingDate);

      await repository.updateAvailability(pending, 'AVAILABLE');

      const deleted = pending.markDeleted(deletedDate);

      expect(
        await repository.updateAvailability(deleted, 'DELETION_PENDING')
      ).toBe(true);

      expect(
        (await repository.findByFileId(asset.fileId))?.toSnapshot()
      ).toEqual(deleted.toSnapshot());
    });

    it('excludes pending and deleted resources from available results', async () => {
      const available = await insertAsset();

      const pending = (await insertAsset()).markDeletionPending(pendingDate);

      const otherPending = (await insertAsset()).markDeletionPending(
        pendingDate
      );

      await repository.updateAvailability(pending, 'AVAILABLE');

      await repository.updateAvailability(otherPending, 'AVAILABLE');

      await repository.updateAvailability(
        otherPending.markDeleted(deletedDate),
        'DELETION_PENDING'
      );

      const result = await repository.findAvailable({
        search: suitePrefix
      });

      expect(result.map((asset) => asset.id)).toEqual([available.id]);
    });

    it('finds resources with pending deletions', async () => {
      const available = await insertAsset();

      const pending = (await insertAsset()).markDeletionPending(pendingDate);

      const completed = (await insertAsset()).markDeletionPending(pendingDate);

      await repository.updateAvailability(pending, 'AVAILABLE');

      await repository.updateAvailability(completed, 'AVAILABLE');

      await repository.updateAvailability(
        completed.markDeleted(deletedDate),
        'DELETION_PENDING'
      );

      const ids = (await repository.findPendingDeletions()).map(
        (asset) => asset.id
      );

      expect(ids).toContain(pending.id);
      expect(ids).not.toContain(available.id);
      expect(ids).not.toContain(completed.id);
    });

    it('rejects stale availability updates without overwriting data', async () => {
      const asset = await insertAsset();

      const pending = asset.markDeletionPending(pendingDate);

      expect(await repository.updateAvailability(pending, 'AVAILABLE')).toBe(
        true
      );

      const stale = asset.markDeletionPending(deletedDate);

      expect(await repository.updateAvailability(stale, 'AVAILABLE')).toBe(
        false
      );

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        pending.toSnapshot()
      );
    });

    it('allows exactly one concurrent deletion intention', async () => {
      const asset = await insertAsset();

      const first = asset.markDeletionPending(pendingDate);

      const second = asset.markDeletionPending(deletedDate);

      const results = await Promise.all([
        repository.updateAvailability(first, 'AVAILABLE'),
        repository.updateAvailability(second, 'AVAILABLE')
      ]);

      expect(results.filter(Boolean)).toHaveLength(1);

      const winner = results[0] ? first : second;

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        winner.toSnapshot()
      );
    });

    it('rejects unsupported persistence transitions', async () => {
      const asset = await insertAsset();

      const deleted = asset
        .markDeletionPending(pendingDate)
        .markDeleted(deletedDate);

      await expect(
        repository.updateAvailability(deleted, 'AVAILABLE')
      ).rejects.toThrow(
        'Invalid persisted media asset availability transition'
      );

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        asset.toSnapshot()
      );
    });

    it('returns false when the target resource does not exist', async () => {
      const missing = newAsset().markDeletionPending(pendingDate);

      expect(await repository.updateAvailability(missing, 'AVAILABLE')).toBe(
        false
      );
    });

    it('rolls back the file transition if the asset update fails', async () => {
      const asset = await insertAsset();

      await dataSource.getRepository(MediaAssetEntity).update(asset.id, {
        updatedAt: deletedDate
      });

      const pending = asset.markDeletionPending(pendingDate);

      await expect(
        repository.updateAvailability(pending, 'AVAILABLE')
      ).rejects.toThrow('Media asset update did not affect exactly one row');

      const stored = await repository.findById(asset.id);

      expect(stored?.availability).toBe('AVAILABLE');

      expect(stored?.toSnapshot().updatedAt).toEqual(deletedDate);
    });
  });

  describe('Database integrity', () => {
    it('rejects resources associated with nonexistent projects', async () => {
      const asset = newAsset({
        type: 'PROJECT',
        projectId: randomUUID()
      });

      await expect(repository.insert(asset)).rejects.toThrow();
    });

    it('rejects resources associated with nonexistent productions', async () => {
      const project = await createProject();

      const asset = newAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: randomUUID()
      });

      await expect(repository.insert(asset)).rejects.toThrow();
    });

    it('rejects production and project mismatches', async () => {
      const firstProject = await createProject();

      const secondProject = await createProject();

      const production = await createProduction(firstProject.id);

      const asset = newAsset({
        type: 'PRODUCTION',
        projectId: secondProject.id,
        productionId: production.id
      });

      await expect(repository.insert(asset)).rejects.toThrow();

      expect(await repository.findById(asset.id)).toBeNull();
    });

    it('rejects invalid scope combinations', async () => {
      const asset = await insertAsset();

      await expect(
        dataSource.query(
          `UPDATE media_assets
           SET scope_type = 'PROJECT'
           WHERE id = $1`,
          [asset.id]
        )
      ).rejects.toThrow();
    });

    it('restricts deletion of projects referenced by resources', async () => {
      const project = await createProject();

      await insertAsset({
        type: 'PROJECT',
        projectId: project.id
      });

      await expect(
        dataSource.getRepository(ProjectEntity).delete(project.id)
      ).rejects.toThrow();
    });

    it('restricts deletion of productions referenced by resources', async () => {
      const project = await createProject();

      const production = await createProduction(project.id);

      await insertAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: production.id
      });

      await expect(
        dataSource.getRepository(ProductionEntity).delete(production.id)
      ).rejects.toThrow();
    });

    it('restricts deletion of assets with file records', async () => {
      const asset = await insertAsset();

      await expect(
        dataSource.getRepository(MediaAssetEntity).delete(asset.id)
      ).rejects.toThrow();
    });

    it('rejects a second file for the same asset', async () => {
      const asset = await insertAsset();

      const secondFileId = randomUUID();

      await expect(
        dataSource.query(
          `INSERT INTO asset_files (
            id,
            asset_id,
            storage_key,
            original_file_name,
            size_bytes,
            checksum,
            metadata,
            availability,
            created_at
          )
          SELECT
            $1,
            asset_id,
            $2,
            original_file_name,
            size_bytes,
            checksum,
            metadata,
            availability,
            created_at
          FROM asset_files
          WHERE id = $3`,
          [secondFileId, `library/${secondFileId}`, asset.fileId]
        )
      ).rejects.toThrow();
    });

    it.each([
      'size_bytes = 0',
      'size_bytes = -1',
      'size_bytes = 9007199254740992',
      "checksum = 'invalid'",
      "availability = 'UNKNOWN'",
      "storage_key = ''",
      "original_file_name = ' '",
      "metadata = '[]'::jsonb",
      "metadata = '{}'::jsonb",
      'metadata = \'{"mediaType":"DOCUMENT"}\'::jsonb'
    ])('rejects invalid file data: %s', async (assignment) => {
      const asset = await insertAsset();

      await expect(
        dataSource.query(
          `UPDATE asset_files
           SET ${assignment}
           WHERE id = $1`,
          [asset.fileId]
        )
      ).rejects.toThrow();

      expect((await repository.findById(asset.id))?.toSnapshot()).toEqual(
        asset.toSnapshot()
      );
    });

    it('rejects incomplete metadata when restoring domain objects', async () => {
      const asset = await insertAsset();

      await dataSource.query(
        `UPDATE asset_files
         SET metadata = $1::jsonb
         WHERE id = $2`,
        [
          JSON.stringify({
            mediaType: 'IMAGE'
          }),
          asset.fileId
        ]
      );

      await expect(repository.findById(asset.id)).rejects.toThrow();
    });

    it('rejects storage keys inconsistent with file identity', async () => {
      const asset = await insertAsset();

      await dataSource.getRepository(AssetFileEntity).update(asset.fileId, {
        storageKey: '../unexpected-file'
      });

      await expect(repository.findById(asset.id)).rejects.toThrow(
        'Invalid media asset storage key'
      );
    });
  });
});
