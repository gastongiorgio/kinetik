import { createHash, randomUUID } from 'node:crypto';
import { describe, it, expect, vi } from 'vitest';
import { Production } from '../../../src/productions/domain/production.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { VerifyNarrationCandidateUseCase } from '../../../src/narration/application/use-cases/verify-narration-candidate.use-case.js';
import { synthesisCompatibilityKey } from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import { subtitleCompatibilityKey } from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup(sub = false) {
  const {
    speech,
    subtitles,
    projectId,
    productionId,
    audioAssetId,
    assetFileId
  } = createNarrationResultsFixture();
  const bytes = Buffer.alloc(speech.output.audio.sizeBytes, 1);
  const checksum = createHash('sha256').update(bytes).digest('hex');
  speech.output.audio.checksum = checksum;
  subtitles.output.transcription.source.checksum = checksum;
  speech.compatibilityKey = synthesisCompatibilityKey(speech.output);
  subtitles.compatibilityKey = subtitleCompatibilityKey(subtitles.output);
  const result = sub ? subtitles : speech;
  const now = new Date();
  const production = Production.create(
    { projectId, name: 'Prueba', contentType: 'REEL' },
    productionId,
    now
  );
  const create = sub ? MediaAsset.create : MediaAsset.createGenerated;
  const asset = create(
    { name: 'Audio', scope: { type: 'PRODUCTION', productionId, projectId } },
    { assetId: audioAssetId, fileId: assetFileId },
    { ...speech.output.audio, originalFileName: 'test.wav' },
    now
  );
  const requireActiveProduction = vi.fn().mockResolvedValue(production);
  const findById = vi.fn().mockResolvedValue(result);
  const getAsset = vi.fn().mockResolvedValue(asset);
  const reader = vi.fn().mockResolvedValue(bytes);
  const verify = new VerifyNarrationCandidateUseCase(
    { requireActiveProduction },
    { findById },
    { getAsset },
    reader
  );
  const query = {
    productionId,
    resultId: result.id,
    kind: result.kind,
    compatibilityKey: result.compatibilityKey
  };
  return {
    verify,
    query,
    result,
    findById,
    getAsset,
    reader,
    bytes,
    speech,
    subtitles,
    requireActiveProduction
  };
}
describe('VerifyNarrationCandidateUseCase', () => {
  it.each([false, true])(
    'checks the original audio for compatible candidates (subtitles=%s)',
    async (sub) => {
      const { verify, query, result, reader } = setup(sub);
      await expect(verify.execute(query)).resolves.toEqual(result);
      expect(reader).toHaveBeenCalledOnce();
    }
  );
  it.each(['missing', 'id', 'production', 'kind', 'key', 'input', 'version'])(
    'rejects %s before opening a file',
    async (reason) => {
      const { verify, query, findById, getAsset, speech, subtitles } = setup(
        reason === 'version'
      );
      switch (reason) {
        case 'missing':
          findById.mockResolvedValue(null);
          break;
        case 'id':
          query.resultId = randomUUID();
          break;
        case 'production':
          speech.productionId = randomUUID();
          break;
        case 'kind':
          query.kind = 'SUBTITLE_GENERATION';
          break;
        case 'key':
          query.compatibilityKey = '0'.repeat(64);
          break;
        case 'input':
          speech.output.input.text = 'Otro guion';
          break;
        case 'version':
          subtitles.output.algorithmVersion = '2';
          break;
      }
      await expect(verify.execute(query)).resolves.toBeNull();
      expect(getAsset).not.toHaveBeenCalled();
    }
  );
  it.each([false, true])(
    'detects changed bytes even at equal length (subtitles=%s)',
    async (sub) => {
      const { verify, query, bytes } = setup(sub);
      bytes[10] = 0;
      await expect(verify.execute(query)).rejects.toThrow(
        'AUDIO_CHECKSUM_MISMATCH'
      );
    }
  );
  it('rejects a truncated file', async () => {
    const { verify, query, reader } = setup();
    reader.mockResolvedValue(Buffer.alloc(1));
    await expect(verify.execute(query)).rejects.toThrow(
      'AUDIO_METADATA_MISMATCH'
    );
  });
  it('preserves a storage error', async () => {
    const { verify, query, reader } = setup();
    reader.mockRejectedValue(new Error('SOURCE_UNAVAILABLE'));
    await expect(verify.execute(query)).rejects.toThrow('SOURCE_UNAVAILABLE');
  });
  it('requires an active production before lookup', async () => {
    const { verify, query, requireActiveProduction, findById } = setup();
    requireActiveProduction.mockRejectedValue(new Error('ARCHIVED'));
    await expect(verify.execute(query)).rejects.toThrow('ARCHIVED');
    expect(findById).not.toHaveBeenCalled();
  });
  it('honors cancellation during reads', async () => {
    const { verify, query, reader, bytes } = setup();
    const c = new AbortController();
    reader.mockImplementation(async () => {
      c.abort();
      return bytes;
    });
    await expect(verify.execute(query, c.signal)).rejects.toMatchObject({
      name: 'AbortError'
    });
  });
});
