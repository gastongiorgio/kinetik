import { randomUUID } from 'node:crypto';

import type { MigrationInterface, QueryRunner } from 'typeorm';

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

import { NarrationResultEntity } from '../../../src/narration/infrastructure/persistence/narration-result.entity.js';
import { TypeOrmNarrationResultRepository } from '../../../src/narration/infrastructure/persistence/typeorm-narration-result.repository.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

describe('Narration results migration', () => {
  let runner: QueryRunner;
  let migration: MigrationInterface;
  let schema: string;

  const productionId = randomUUID();
  const assetId = randomUUID();
  const fileId = randomUUID();

  beforeAll(async () => {
    await dataSource.initialize();

    expect(
      await dataSource.query(
        'SELECT current_database() AS db, current_user AS username'
      )
    ).toEqual([{ db: 'kinetik_test', username: 'kinetik_test' }]);

    const candidate = dataSource.migrations.find(
      (item) => item.name === 'CreateNarrationResults1797942600000'
    );

    if (!candidate) {
      throw new Error('Narration results migration not found');
    }

    migration = candidate;
  });

  beforeEach(async () => {
    runner = dataSource.createQueryRunner();

    await runner.connect();
    await runner.startTransaction();

    schema = `narration_${randomUUID().replaceAll('-', '')}`;

    await runner.query(`CREATE SCHEMA "${schema}"`);
    await runner.query(`SET LOCAL search_path TO "${schema}"`);

    await runner.query(`
      CREATE TABLE productions (
        id uuid PRIMARY KEY
      )
    `);

    await runner.query(`
      CREATE TABLE asset_files (
        id uuid PRIMARY KEY,
        asset_id uuid NOT NULL UNIQUE
      )
    `);

    await runner.query('INSERT INTO productions (id) VALUES ($1)', [
      productionId
    ]);

    await runner.query(
      'INSERT INTO asset_files (id, asset_id) VALUES ($1, $2)',
      [fileId, assetId]
    );

    await migration.up(runner);
  });

  afterEach(async () => {
    try {
      if (runner?.isTransactionActive) {
        await runner.rollbackTransaction();
      }
    } finally {
      if (runner && !runner.isReleased) {
        await runner.release();
      }
    }
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  });

  async function insertResult(changes: Record<string, unknown> = {}) {
    const row = {
      id: randomUUID(),
      productionId,
      kind: 'SPEECH_SYNTHESIS',
      assetId,
      fileId,
      key: 'a'.repeat(64),
      version: 1,
      output: {},
      ...changes
    };

    await runner.query(
      `
      INSERT INTO narration_results (
        id, production_id, kind, audio_asset_id,
        asset_file_id, compatibility_key,
        schema_version, output, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW())
    `,
      [
        row.id,
        row.productionId,
        row.kind,
        row.assetId,
        row.fileId,
        row.key,
        row.version,
        JSON.stringify(row.output)
      ]
    );
  }

  it('persists both result kinds and isolates compatible candidates', async () => {
    const { speech, subtitles, audioAssetId, assetFileId } =
      createNarrationResultsFixture();
    await runner.query('INSERT INTO productions (id) VALUES ($1)', [
      speech.productionId
    ]);
    await runner.query(
      'INSERT INTO asset_files (id, asset_id) VALUES ($1, $2)',
      [assetFileId, audioAssetId]
    );
    const repo = new TypeOrmNarrationResultRepository(
      runner.manager.getRepository(NarrationResultEntity)
    );
    await repo.insert(speech);
    await repo.insert(subtitles);
    expect(await repo.findById(speech.id)).toEqual(speech);
    expect(await repo.findByProduction(speech.productionId)).toEqual([
      subtitles,
      speech
    ]);
    expect(
      await repo.findByProduction(speech.productionId, subtitles.kind)
    ).toEqual([subtitles]);
    expect(await repo.findByAudioAssetId(audioAssetId)).toEqual([
      subtitles,
      speech
    ]);
    const query = {
      productionId: speech.productionId,
      kind: speech.kind,
      compatibilityKey: speech.compatibilityKey.toUpperCase()
    };
    expect(await repo.findCompatibleCandidates(query)).toEqual([speech]);
    expect(
      await repo.findCompatibleCandidates({ ...query, productionId })
    ).toEqual([]);
    expect(
      await repo.findCompatibleCandidates({ ...query, kind: subtitles.kind })
    ).toEqual([]);
    expect(
      await repo.findCompatibleCandidates({
        ...query,
        compatibilityKey: subtitles.compatibilityKey
      })
    ).toEqual([]);
    await expect(repo.insert(speech)).rejects.toMatchObject({
      driverError: { code: '23505' }
    });
  });

  it('accepts both result kinds', async () => {
    await insertResult();
    await insertResult({ kind: 'SUBTITLE_GENERATION' });

    expect(
      await runner.query('SELECT count(*)::int AS total FROM narration_results')
    ).toEqual([{ total: 2 }]);
  });

  it('allows repeated compatibility keys', async () => {
    await insertResult();
    await insertResult();

    expect(
      await runner.query('SELECT count(*)::int AS total FROM narration_results')
    ).toEqual([{ total: 2 }]);
  });

  it.each([
    { kind: 'UNKNOWN' },
    { key: 'invalid' },
    { key: 'g'.repeat(64) },
    { key: 'A'.repeat(64) },
    { version: 0 },
    { version: -1 },
    { output: [] },
    { output: 'invalid' },
    { output: null }
  ])('rejects invalid data %#', async (changes) => {
    await expect(insertResult(changes)).rejects.toMatchObject({
      driverError: { code: '23514' }
    });
  });

  it('rejects missing productions', async () => {
    await expect(
      insertResult({
        productionId: randomUUID()
      })
    ).rejects.toMatchObject({
      driverError: { code: '23503' }
    });
  });

  it('rejects missing audio files', async () => {
    await expect(
      insertResult({
        fileId: randomUUID()
      })
    ).rejects.toMatchObject({
      driverError: { code: '23503' }
    });
  });

  it('rejects mismatched asset and file identities', async () => {
    const otherAsset = randomUUID();
    const otherFile = randomUUID();

    await runner.query(
      'INSERT INTO asset_files (id, asset_id) VALUES ($1, $2)',
      [otherFile, otherAsset]
    );

    await expect(
      insertResult({
        fileId: otherFile
      })
    ).rejects.toMatchObject({
      driverError: { code: '23503' }
    });
  });

  it('rejects duplicate result identities', async () => {
    const id = randomUUID();

    await insertResult({ id });

    await expect(insertResult({ id })).rejects.toMatchObject({
      driverError: { code: '23505' }
    });
  });

  it('protects referenced file records', async () => {
    await insertResult();

    await expect(
      runner.query('DELETE FROM asset_files WHERE id = $1', [fileId])
    ).rejects.toMatchObject({
      driverError: { code: '23503' }
    });
  });

  it('protects stored results during rollback', async () => {
    await insertResult();

    await expect(migration.down(runner)).rejects.toThrow(
      'Cannot revert migration while narration results exist'
    );

    expect(
      await runner.query('SELECT count(*)::int AS total FROM narration_results')
    ).toEqual([{ total: 1 }]);
  });

  it('supports rollback and reapplication when empty', async () => {
    await migration.down(runner);

    expect(
      await runner.query("SELECT to_regclass('narration_results') AS relation")
    ).toEqual([{ relation: null }]);

    await migration.up(runner);
    await insertResult();

    expect(
      await runner.query('SELECT count(*)::int AS total FROM narration_results')
    ).toEqual([{ total: 1 }]);
  });

  it('creates the expected lookup indexes', async () => {
    const indexes: { indexname: string }[] = await runner.query(
      `
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = $1
      AND tablename = 'narration_results'
    `,
      [schema]
    );

    expect(indexes.map((item) => item.indexname)).toEqual(
      expect.arrayContaining([
        'IDX_narration_results_production_created',
        'IDX_narration_results_compatibility',
        'IDX_narration_results_audio_file'
      ])
    );
  });
});
