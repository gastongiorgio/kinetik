import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource, type QueryRunner } from 'typeorm';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it
} from 'vitest';

import dataSource from '../../../src/database/data-source-test.js';
import { RegisterNarrationResultUseCase } from '../../../src/narration/application/use-cases/register-narration-result.use-case.js';
import type { NarrationResultRepository } from '../../../src/narration/domain/narration-result.repository.js';
import { NarrationResultEntity } from '../../../src/narration/infrastructure/persistence/narration-result.entity.js';
import {
  NARRATION_RESULT_REPOSITORY,
  NarrationResourcesModule
} from '../../../src/narration/narration-resources.module.js';
import { ProductionProjectArchivedError } from '../../../src/productions/application/errors/production.errors.js';
import { Production } from '../../../src/productions/domain/production.js';
import { TypeOrmProductionRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production.repository.js';
import { Project } from '../../../src/projects/domain/project.js';
import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { TypeOrmMediaAssetRepository } from '../../../src/resources/infrastructure/persistence/typeorm-media-asset.repository.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

describe('RegisterNarrationResultUseCase (e2e)', () => {
  let runner: QueryRunner;
  let context: TestingModule;
  let register: RegisterNarrationResultUseCase;
  let results: NarrationResultRepository;

  beforeAll(async () => {
    await dataSource.initialize();
    runner = dataSource.createQueryRunner();
    await runner.connect();
    expect(
      await runner.query(
        'SELECT current_database() AS db, current_user AS username'
      )
    ).toEqual([{ db: 'kinetik_test', username: 'kinetik_test' }]);

    await runner.startTransaction();
    const schema = 'registration_' + randomUUID().replaceAll('-', '');
    await runner.query(`CREATE SCHEMA "${schema}"`);
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    // Apply the real migrations in timestamp order, only inside this transaction.
    const migrations = [...dataSource.migrations].sort((a, b) =>
      a.constructor.name.slice(-13).localeCompare(b.constructor.name.slice(-13))
    );
    for (const migration of migrations) await migration.up(runner);

    // Bind every repository to the same connection and transaction.
    context = await Test.createTestingModule({
      imports: [NarrationResourcesModule]
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({ NODE_ENV: 'test', MEDIA_MAX_IMPORT_BYTES: 1048576 })
      )
      .useMocker((token) => (token === DataSource ? runner.manager : undefined))
      .compile();
    register = context.get(RegisterNarrationResultUseCase);
    results = context.get<NarrationResultRepository>(
      NARRATION_RESULT_REPOSITORY
    );
  });

  beforeEach(async () => {
    // A nested TypeORM transaction creates a PostgreSQL savepoint.
    await runner.startTransaction();
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
  });

  afterAll(async () => {
    try {
      await context?.close();
    } finally {
      try {
        if (runner?.isTransactionActive) await runner.rollbackTransaction();
      } finally {
        if (runner && !runner.isReleased) await runner.release();
        if (dataSource.isInitialized) await dataSource.destroy();
      }
    }
  });

  async function seed(origin: 'GENERATED' | 'IMPORTED' = 'GENERATED') {
    const fixture = createNarrationResultsFixture();
    const { projectId, productionId, audioAssetId, assetFileId, speech } =
      fixture;
    const now = new Date('2026-12-22T09:00:00.000Z');
    const project = Project.create({ name: 'Narration test' }, projectId, now);
    const production = Production.create(
      { projectId, name: 'Reel', contentType: 'REEL' },
      productionId,
      now
    );
    const create =
      origin === 'GENERATED' ? MediaAsset.createGenerated : MediaAsset.create;
    const audio = create(
      { name: 'Audio', scope: { type: 'PRODUCTION', projectId, productionId } },
      { assetId: audioAssetId, fileId: assetFileId },
      { ...speech.output.audio, originalFileName: 'audio.wav' },
      now
    );
    await context.get(TypeOrmProjectRepository).insert(project);
    await context.get(TypeOrmProductionRepository).insert(production);
    await context.get(TypeOrmMediaAssetRepository).insert(audio);
    return fixture;
  }

  function countResults() {
    return runner.manager.getRepository(NarrationResultEntity).count();
  }

  it('persists synthesis and subtitles linked to the same generated audio', async () => {
    const { speech, subtitles, productionId, audioAssetId } = await seed();
    await register.execute(speech);
    await register.execute(subtitles);
    expect(await countResults()).toBe(2);
    expect(await results.findByProduction(productionId)).toEqual([
      subtitles,
      speech
    ]);
    expect(await results.findByAudioAssetId(audioAssetId)).toEqual([
      subtitles,
      speech
    ]);
  });

  it('keeps imported audio subtitles intact when synthesis is rejected', async () => {
    const { speech, subtitles } = await seed('IMPORTED');
    await register.execute(subtitles);
    await expect(register.execute(speech)).rejects.toMatchObject({
      code: 'INVALID_AUDIO_ORIGIN'
    });
    expect(await countResults()).toBe(1);
    expect(await results.findById(subtitles.id)).toEqual(subtitles);
    expect(await results.findById(speech.id)).toBeNull();
  });

  it('rejects a mismatched checksum without inserting a result', async () => {
    const { speech } = await seed();
    speech.output.audio.checksum = 'f'.repeat(64);
    await expect(register.execute(speech)).rejects.toMatchObject({
      code: 'AUDIO_CHECKSUM_MISMATCH'
    });
    expect(await countResults()).toBe(0);
  });

  it('rejects audio scoped to another production in the same project', async () => {
    const { subtitles, projectId } = await seed();
    const other = Production.create(
      { projectId, name: 'Other', contentType: 'REEL' },
      randomUUID(),
      new Date('2026-12-22T09:01:00.000Z')
    );
    await context.get(TypeOrmProductionRepository).insert(other);
    await expect(
      register.execute({ ...subtitles, productionId: other.id })
    ).rejects.toMatchObject({ code: 'RESOURCE_SCOPE_MISMATCH' });
    expect(await countResults()).toBe(0);
  });

  it('blocks registration after the project is archived', async () => {
    const { speech, projectId } = await seed();
    await runner.query(
      "UPDATE projects SET status = 'ARCHIVED' WHERE id = $1",
      [projectId]
    );
    await expect(register.execute(speech)).rejects.toBeInstanceOf(
      ProductionProjectArchivedError
    );
    expect(await countResults()).toBe(0);
  });

  it('does not overwrite an existing result on a duplicate insert', async () => {
    const { speech } = await seed();
    await register.execute(speech);
    await runner.startTransaction();
    try {
      await expect(
        register.execute({ ...speech, compatibilityKey: 'f'.repeat(64) })
      ).rejects.toMatchObject({ driverError: { code: '23505' } });
    } finally {
      await runner.rollbackTransaction();
    }
    expect(await countResults()).toBe(1);
    expect(await results.findById(speech.id)).toEqual(speech);
  });
});
