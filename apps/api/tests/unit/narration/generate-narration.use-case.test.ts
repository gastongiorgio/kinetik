import { describe, expect, it, vi } from 'vitest';
import { narrationResultSchema } from '@kinetik/contracts';
import {
  GenerateNarrationUseCase,
  NarrationRegistrationError,
  synthesisCompatibilityKey
} from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import { Production } from '../../../src/productions/domain/production.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup() {
  const { productionId, projectId, audioAssetId, assetFileId, speech } =
    createNarrationResultsFixture();
  const now = new Date();
  const production = Production.create(
    { projectId, name: 'Reel', contentType: 'REEL' },
    productionId,
    now
  );

  const scope = { type: 'PRODUCTION' as const, projectId, productionId };
  const asset = MediaAsset.createGenerated(
    { name: 'Audio', scope },
    { assetId: audioAssetId, fileId: assetFileId },
    { ...speech.output.audio, originalFileName: 'audio.wav' },
    now
  );
  const request = {
    kind: speech.kind,
    productionId,
    input: structuredClone(speech.output.input)
  };
  const response = {
    output: speech.output,
    audio: Buffer.alloc(speech.output.audio.sizeBytes)
  };
  const synthesize = vi.fn().mockResolvedValue(response);
  const store = vi.fn().mockResolvedValue(asset);
  const requireActiveProduction = vi.fn().mockResolvedValue(production);
  const register = vi.fn().mockResolvedValue(undefined);
  const generate = new GenerateNarrationUseCase(
    { synthesize },
    { execute: store },
    { requireActiveProduction, execute: register }
  );
  return {
    request,
    response,
    scope,
    synthesize,
    store,
    register,
    requireActiveProduction,
    generate,
    asset,
    audioAssetId,
    assetFileId
  };
}

describe('GenerateNarrationUseCase', () => {
  it('registers the stored file and production with the validated speech output', async () => {
    const f = setup();
    const { signal } = new AbortController();
    const report = vi.fn();
    const result = await f.generate.execute(f.request, signal, report);
    expect(report.mock.calls).toEqual([['SYNTHESIZING'], ['FINALIZING']]);
    expect(f.requireActiveProduction).toHaveBeenCalledExactlyOnceWith(
      f.request.productionId
    );
    expect(f.synthesize).toHaveBeenCalledExactlyOnceWith(
      f.request.input,
      signal
    );
    expect(f.store).toHaveBeenCalledExactlyOnceWith(
      { name: 'Narración', scope: f.scope, speech: f.response },
      signal
    );
    expect(narrationResultSchema.parse(result)).toMatchObject({
      kind: f.request.kind,
      productionId: f.scope.productionId,
      audioAssetId: f.audioAssetId,
      assetFileId: f.assetFileId,
      output: f.response.output,
      compatibilityKey: synthesisCompatibilityKey(f.response.output)
    });
    expect(f.register).toHaveBeenCalledExactlyOnceWith(result);
  });
  it('rejects empty text and explicit reuse before synthesis', async () => {
    const f = setup();
    await expect(
      f.generate.execute({ ...f.request, reuseResultId: f.audioAssetId })
    ).rejects.toThrow('RESULT_INCOMPATIBLE');
    f.request.input.text = ' ';
    await expect(f.generate.execute(f.request)).rejects.toThrow();
    expect(f.requireActiveProduction).not.toHaveBeenCalled();
    expect(f.synthesize).not.toHaveBeenCalled();
  });
  it('checks production access before synthesis', async () => {
    const f = setup();
    f.requireActiveProduction.mockRejectedValue(new Error('archived'));
    await expect(f.generate.execute(f.request)).rejects.toThrow('archived');
    expect(f.synthesize).not.toHaveBeenCalled();
  });
  it('rejects a different script before storage', async () => {
    const f = setup();
    f.response.output.input.text = 'Another script';
    await expect(f.generate.execute(f.request)).rejects.toThrow(
      'RESULT_INCOMPATIBLE'
    );
    expect(f.store).not.toHaveBeenCalled();
  });
  it.each(['synthesize', 'store'] as const)(
    'does not register after a %s failure',
    async (step) => {
      const f = setup();
      f[step].mockRejectedValue(new Error('failed'));
      await expect(f.generate.execute(f.request)).rejects.toThrow('failed');
      expect(f.register).not.toHaveBeenCalled();
      if (step === 'synthesize') expect(f.store).not.toHaveBeenCalled();
    }
  );
  it('honors cancellation before the request and during synthesis', async () => {
    const f = setup();
    const controller = new AbortController();
    f.synthesize.mockImplementation(() => {
      controller.abort();
      return Promise.resolve(f.response);
    });
    for (let i = 0; i < 2; i++)
      await expect(
        f.generate.execute(f.request, controller.signal)
      ).rejects.toMatchObject({ name: 'AbortError' });
    expect(f.synthesize).toHaveBeenCalledTimes(1);
    expect(f.store).not.toHaveBeenCalled();
  });
  it('finishes registration on late cancellation', async () => {
    const f = setup();
    const controller = new AbortController();
    f.store.mockImplementation(() => {
      controller.abort();
      return Promise.resolve(f.asset);
    });
    const result = await f.generate.execute(f.request, controller.signal);
    expect(f.register).toHaveBeenCalledExactlyOnceWith(result);
  });
  it('retains the candidate and cause for recovery after a registration error', async () => {
    const f = setup();
    const cause = new Error('unavailable');
    f.register.mockRejectedValue(cause);
    const pending = f.generate.execute(f.request);
    await expect(pending).rejects.toBeInstanceOf(NarrationRegistrationError);
    await expect(pending).rejects.toMatchObject({
      cause,
      result: { audioAssetId: f.audioAssetId, assetFileId: f.assetFileId }
    });
    expect(f.store).toHaveBeenCalledTimes(1);
  });
  it('normalizes parameter order and distinguishes model and text changes', () => {
    const { output } = setup().response;
    output.engine.parameters = { seed: 1, speed: 2 };
    const key = synthesisCompatibilityKey(output);
    output.engine.parameters = { speed: 2, seed: 1 };
    expect(synthesisCompatibilityKey(output)).toBe(key);
    const changed = structuredClone(output);
    changed.input.text += '!';
    expect(synthesisCompatibilityKey(changed)).not.toBe(key);
    output.engine.modelRevision += '2';
    expect(synthesisCompatibilityKey(output)).not.toBe(key);
  });
});
