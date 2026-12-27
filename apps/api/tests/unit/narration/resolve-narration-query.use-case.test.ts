import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ResolveNarrationQueryUseCase } from '../../../src/narration/application/use-cases/resolve-narration-query.use-case.js';
import { synthesisCompatibilityKey } from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import { subtitleCompatibilityKey } from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { SUBTITLE_SEGMENTATION_VERSION } from '../../../src/narration/domain/segment-transcription.js';
import { Production } from '../../../src/productions/domain/production.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup(foreign = false) {
  const {
    projectId,
    productionId,
    audioAssetId,
    assetFileId,
    speech,
    subtitles
  } = createNarrationResultsFixture();
  const now = new Date();
  const production = Production.create(
    { projectId, name: 'Reel', contentType: 'REEL' },
    productionId,
    now
  );
  const create = MediaAsset.create;
  const asset = create(
    {
      name: 'Audio',
      scope: {
        type: 'PRODUCTION',
        projectId,
        productionId: foreign ? randomUUID() : productionId
      }
    },
    { assetId: audioAssetId, fileId: assetFileId },
    { ...speech.output.audio, originalFileName: 'audio.wav' },
    now
  );

  const requireActiveProduction = vi.fn().mockResolvedValue(production);
  const getAsset = vi.fn().mockResolvedValue(asset);
  const voice = vi.fn().mockResolvedValue({
    reference: speech.output.reference,
    engine: speech.output.engine
  });
  const transcription = vi
    .fn()
    .mockResolvedValue(subtitles.output.transcription.engine);
  const resolve = new ResolveNarrationQueryUseCase(
    { requireActiveProduction },
    { getAsset },
    { describe: voice },
    { describe: transcription }
  );
  const speak = { productionId, kind: speech.kind, input: speech.output.input };
  const caption = {
    productionId,
    kind: subtitles.kind,
    input: { audioAssetId }
  };
  return {
    resolve,
    speak,
    caption,
    speech,
    subtitles,
    requireActiveProduction,
    getAsset,
    voice,
    transcription
  };
}
describe('ResolveNarrationQueryUseCase', () => {
  it('matches the original speech key without accepting a client key', async () => {
    const { resolve, speak, speech, getAsset } = setup();
    const expected = {
      productionId: speak.productionId,
      kind: speak.kind,
      compatibilityKey: synthesisCompatibilityKey(speech.output)
    };
    await expect(
      resolve.execute({ ...speak, reuseResultId: randomUUID() })
    ).resolves.toEqual(expected);
    const forged = { ...speak, compatibilityKey: '0'.repeat(64) };
    await expect(resolve.execute(forged)).rejects.toThrow();
    expect(getAsset).not.toHaveBeenCalled();
  });
  it('changes the key for changed text or engine settings', async () => {
    const { resolve, speak, speech } = setup();
    const first = await resolve.execute(speak);
    expect(
      await resolve.execute({
        ...speak,
        input: { ...speak.input, text: 'Otro guion' }
      })
    ).not.toEqual(first);
    speech.output.engine.parameters.seed = 99;
    expect(await resolve.execute(speak)).not.toEqual(first);
  });
  it('uses the current file, segmentation version and transcription defaults', async () => {
    const { resolve, caption, subtitles, transcription } = setup();
    const first = await resolve.execute(caption);
    expect(first.compatibilityKey).toBe(
      subtitleCompatibilityKey({
        ...subtitles.output,
        algorithmVersion: SUBTITLE_SEGMENTATION_VERSION
      })
    );
    expect(transcription).toHaveBeenCalledWith(
      { ...caption.input, method: 'DTW', language: 'es' },
      undefined
    );
    expect(
      await resolve.execute({
        ...caption,
        input: { ...caption.input, method: 'CONVENTIONAL' }
      })
    ).not.toEqual(first);
  });
  it('rejects foreign audio before querying the engine', async () => {
    const { resolve, caption, transcription } = setup(true);
    await expect(resolve.execute(caption)).rejects.toThrow(
      'RESOURCE_SCOPE_MISMATCH'
    );
    expect(transcription).not.toHaveBeenCalled();
  });
  it('checks production availability first', async () => {
    const { resolve, speak, voice, requireActiveProduction } = setup();
    requireActiveProduction.mockRejectedValue(new Error('ARCHIVED'));
    await expect(resolve.execute(speak)).rejects.toThrow('ARCHIVED');
    expect(voice).not.toHaveBeenCalled();
  });
  it('honors cancellation during inspection', async () => {
    const { resolve, speak, voice } = setup();
    const controller = new AbortController();
    voice.mockImplementation(async () => {
      controller.abort();
      return {};
    });
    await expect(
      resolve.execute(speak, controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
