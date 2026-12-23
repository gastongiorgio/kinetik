import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { TypeOrmNarrationResultRepository } from '../../../src/narration/infrastructure/persistence/typeorm-narration-result.repository.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup() {
  const db = {
    insert: vi.fn(),
    find: vi.fn().mockResolvedValue([]),
    findOneBy: vi.fn()
  };
  return {
    db,
    repo: new TypeOrmNarrationResultRepository(db),
    ...createNarrationResultsFixture()
  };
}

describe('TypeOrmNarrationResultRepository', () => {
  for (const key of ['speech', 'subtitles'] as const) {
    it('round trips ' + key, async () => {
      const fixture = setup();
      const { db, repo, audioAssetId, assetFileId } = fixture;
      const result = fixture[key];
      await repo.insert({
        ...result,
        compatibilityKey: result.compatibilityKey.toUpperCase()
      });
      const row: unknown = db.insert.mock.calls[0][0];
      expect(row).toEqual({
        ...result,
        audioAssetId,
        assetFileId,
        schemaVersion: 1,
        createdAt: new Date(result.createdAt)
      });
      db.findOneBy.mockResolvedValue(row);
      expect(await repo.findById(result.id)).toEqual(result);
      expect(db.findOneBy).toHaveBeenCalledWith({ id: result.id });
    });
  }
  it('rejects malformed input before insertion', async () => {
    const { repo, db, speech } = setup();
    await expect(repo.insert({ ...speech, id: 'invalid' })).rejects.toThrow();
    expect(db.insert).not.toHaveBeenCalled();
  });
  it('returns null for missing results', async () => {
    const { repo, db } = setup();
    db.findOneBy.mockResolvedValue(null);
    expect(await repo.findById(randomUUID())).toBeNull();
  });
  it.each([
    { schemaVersion: 2 },
    { output: {} },
    { assetFileId: randomUUID() },
    { audioAssetId: randomUUID() }
  ])('rejects inconsistent rows %o', async (change) => {
    const { repo, db, subtitles, audioAssetId, assetFileId } = setup();
    db.find.mockResolvedValue([
      {
        ...subtitles,
        audioAssetId,
        assetFileId,
        schemaVersion: 1,
        createdAt: new Date(subtitles.createdAt),
        ...change
      }
    ]);
    await expect(repo.findByAudioAssetId(audioAssetId)).rejects.toThrow();
  });
  it('scopes queries and breaks timestamp ties consistently', async () => {
    const { repo, db, productionId, audioAssetId, speech } = setup();
    const { kind, compatibilityKey } = speech;
    await repo.findByProduction(productionId);
    await repo.findByProduction(productionId, kind);
    await repo.findCompatibleCandidates({
      productionId,
      kind,
      compatibilityKey: compatibilityKey.toUpperCase()
    });
    await repo.findByAudioAssetId(audioAssetId);
    expect(db.find.mock.calls).toEqual(
      [
        { productionId },
        { productionId, kind },
        { productionId, kind, compatibilityKey },
        { audioAssetId }
      ].map((where) => [{ where, order: { createdAt: 'DESC', id: 'DESC' } }])
    );
  });
});
