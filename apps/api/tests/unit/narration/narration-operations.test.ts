import { randomUUID } from 'node:crypto';
import { narrationOperationSchema } from '@kinetik/contracts';
import { describe, expect, it, vi } from 'vitest';
import {
  NarrationBusyError,
  NarrationOperations
} from '../../../src/narration/application/narration-operations.js';
import { MediaAssetApplicationError } from '../../../src/resources/application/errors/media-asset.errors.js';
import { NarrationResultIntegrityError } from '../../../src/narration/domain/validate-narration-result.js';
import { SpeechSynthesisError } from '../../../src/narration/application/ports/speech-synthesizer.js';
import type { ResolveNarrationQueryUseCase } from '../../../src/narration/application/use-cases/resolve-narration-query.use-case.js';
import type { VerifyNarrationCandidateUseCase } from '../../../src/narration/application/use-cases/verify-narration-candidate.use-case.js';
import { TranscriptionError } from '../../../src/narration/application/ports/audio-transcriber.js';
import type { GenerateNarrationUseCase } from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import type { GenerateSubtitlesUseCase } from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

import { HeavyOperationSlot } from '../../../src/productions/application/heavy-operation-slot.js';
function setup(slot = new HeavyOperationSlot()) {
  const { productionId, speech, subtitles } = createNarrationResultsFixture();
  const voice = { productionId, kind: speech.kind, input: speech.output.input };
  const captions = {
    productionId,
    kind: subtitles.kind,
    input: subtitles.output.transcription.input
  };
  const synthesize = vi
    .fn<GenerateNarrationUseCase['execute']>()
    .mockResolvedValue(speech);
  const transcribe = vi
    .fn<GenerateSubtitlesUseCase['execute']>()
    .mockResolvedValue(subtitles);
  const resolveQuery = vi
    .fn<ResolveNarrationQueryUseCase['execute']>()
    .mockImplementation(async (request) => ({
      productionId,
      kind: request.kind,
      compatibilityKey:
        request.kind === 'SPEECH_SYNTHESIS'
          ? speech.compatibilityKey
          : subtitles.compatibilityKey
    }));
  const verifyCandidate = vi
    .fn<VerifyNarrationCandidateUseCase['execute']>()
    .mockImplementation(async (query) =>
      query.kind === 'SPEECH_SYNTHESIS' ? speech : subtitles
    );
  const ops = new NarrationOperations(
    { execute: synthesize },
    { execute: transcribe },
    { execute: resolveQuery },
    { execute: verifyCandidate },
    slot
  );
  const get = (id: string) =>
    narrationOperationSchema.parse(ops.get(productionId, id));
  const cancel = (id: string) =>
    narrationOperationSchema.parse(ops.cancel(productionId, id));
  return {
    ops,
    get,
    cancel,
    synthesize,
    transcribe,
    resolveQuery,
    verifyCandidate,
    voice,
    captions,
    speech,
    subtitles
  };
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
describe('NarrationOperations', () => {
  it('shares the local engine reservation and only releases its own operation', () => {
    const slot = new HeavyOperationSlot();
    const f = setup(slot);
    expect(slot.acquire('render')).toBe(true);
    slot.release('other');
    expect(() => f.ops.start(f.voice)).toThrow(NarrationBusyError);
    slot.release('render');
    const state = f.ops.start(f.voice);
    expect(slot.acquire('render')).toBe(false);
    f.cancel(state.id);
    expect(slot.acquire('render')).toBe(true);
  });
  it.each(['voice', 'captions'] as const)(
    'reserves a slot immediately and returns a detached %s status',
    async (key) => {
      const f = setup();
      const state = f.ops.start(f[key]);
      expect(state.status).toBe('PENDING');
      expect(f.get(state.id)).toEqual(state);
      state.productionId = randomUUID();
      expect(f.get(state.id).productionId).toBe(f.voice.productionId);
      expect(() => f.ops.start(f.captions)).toThrow(NarrationBusyError);
      await flush();
      expect(f.get(state.id)).toMatchObject({
        status: 'SUCCEEDED',
        resultId: key === 'voice' ? f.speech.id : f.subtitles.id,
        reused: false
      });
      expect(f.resolveQuery).not.toHaveBeenCalled();
      expect(f.verifyCandidate).not.toHaveBeenCalled();
      expect(f.cancel(state.id)).toEqual(f.get(state.id));
      expect(f.ops.start(f.captions).status).toBe('PENDING');
    }
  );
  it('cancels pending work without starting it or disturbing its replacement', async () => {
    const f = setup();
    const { id } = f.ops.start(f.voice);
    expect(f.cancel(id)).toMatchObject({
      status: 'CANCELLED',
      startedAt: null
    });
    const next = f.ops.start(f.captions);
    await flush();
    expect(f.synthesize).not.toHaveBeenCalled();
    expect(f.get(next.id).status).toBe('SUCCEEDED');
  });
  it('waits for confirmed cancellation before releasing the engine', async () => {
    const f = setup();
    let confirm!: () => void;
    f.synthesize.mockImplementation(
      (_request, signal, report) =>
        new Promise((_, reject) => {
          report?.('SYNTHESIZING');
          confirm = () => reject(signal?.reason);
        })
    );
    const { id } = f.ops.start(f.voice);
    await flush();
    expect(f.get(id)).toMatchObject({
      status: 'RUNNING',
      stage: 'SYNTHESIZING'
    });
    expect(f.ops.get(randomUUID(), id)).toBeNull();
    expect(f.ops.cancel(randomUUID(), id)).toBeNull();
    const signal = f.synthesize.mock.calls[0][1];
    expect(signal?.aborted).toBe(false);
    expect(f.cancel(id).status).toBe('CANCELLING');
    expect(f.cancel(id).status).toBe('CANCELLING');
    expect(signal?.aborted).toBe(true);
    expect(() => f.ops.start(f.captions)).toThrow(NarrationBusyError);
    confirm();
    await flush();
    expect(f.get(id).status).toBe('CANCELLED');
    expect(f.ops.start(f.captions).status).toBe('PENDING');
  });
  it('keeps finalization running and preserves the committed result', async () => {
    const f = setup();
    let finish!: () => void;
    f.transcribe.mockImplementation(
      (_request, _signal, report) =>
        new Promise((resolve) => {
          report?.('FINALIZING');
          finish = () => resolve(f.subtitles);
        })
    );
    const { id } = f.ops.start(f.captions);
    await flush();
    expect(f.cancel(id)).toMatchObject({
      status: 'RUNNING',
      stage: 'FINALIZING'
    });
    expect(f.transcribe.mock.calls[0][1]?.aborted).toBe(false);
    finish();
    await flush();
    expect(f.get(id).status).toBe('SUCCEEDED');
  });
  it('preserves real failures during cancellation and hides internal details', async () => {
    const f = setup();
    f.synthesize.mockImplementation(
      (_request, signal) =>
        new Promise((_, reject) => {
          signal?.addEventListener('abort', () =>
            reject(new Error('private path'))
          );
        })
    );
    const { id } = f.ops.start(f.voice);
    await flush();
    f.cancel(id);
    await flush();
    expect(f.get(id)).toMatchObject({
      status: 'FAILED',
      error: { code: 'INTERNAL_ERROR', retryable: false }
    });
    expect(JSON.stringify(f.get(id))).not.toContain('private path');
  });
  it('reports silence and accepts another request after failure', async () => {
    const f = setup();
    f.transcribe.mockRejectedValueOnce(new TranscriptionError('NO_SPEECH'));
    const { id } = f.ops.start(f.captions);
    await flush();
    expect(f.get(id)).toMatchObject({
      status: 'FAILED',
      error: { code: 'NO_SPEECH', retryable: false }
    });
    expect(f.ops.start(f.voice).status).toBe('PENDING');
  });
  it('does not reserve an engine for invalid requests', () => {
    const f = setup();
    expect(() =>
      f.ops.start({ ...f.voice, productionId: 'invalid' })
    ).toThrow();
    expect(() =>
      f.ops.start({ ...f.voice, reuseResultId: 'invalid' })
    ).toThrow();
    expect(f.ops.start(f.voice).status).toBe('PENDING');
  });
  it.each(['voice', 'captions'] as const)(
    'reuses the verified %s result without invoking a generation use case',
    async (key) => {
      const f = setup();
      const result = key === 'voice' ? f.speech : f.subtitles;
      const request = { ...f[key], reuseResultId: result.id.toUpperCase() };
      const { id } = f.ops.start(request);
      expect(f.get(id).status).toBe('PENDING');
      expect(() => f.ops.start(f.voice)).toThrow(NarrationBusyError);
      await flush();
      const signal = f.resolveQuery.mock.calls[0][1];
      expect(f.resolveQuery).toHaveBeenCalledWith(request, signal);
      expect(f.verifyCandidate).toHaveBeenCalledExactlyOnceWith(
        {
          productionId: result.productionId,
          kind: result.kind,
          compatibilityKey: result.compatibilityKey,
          resultId: request.reuseResultId
        },
        signal
      );
      expect(signal?.aborted).toBe(false);
      expect(f.get(id)).toMatchObject({
        status: 'SUCCEEDED',
        resultId: result.id,
        reused: true
      });
      expect(f.synthesize).not.toHaveBeenCalled();
      expect(f.transcribe).not.toHaveBeenCalled();

      // An ordinary request after reuse still goes through generation.
      const next = f.ops.start(f[key]);
      await flush();
      expect(f.get(next.id)).toMatchObject({
        status: 'SUCCEEDED',
        reused: false
      });
      expect(
        key === 'voice' ? f.synthesize : f.transcribe
      ).toHaveBeenCalledTimes(1);
      expect(f.resolveQuery).toHaveBeenCalledTimes(1);
      expect(f.verifyCandidate).toHaveBeenCalledTimes(1);
    }
  );
  it.each([
    'missing',
    'id',
    'productionId',
    'kind',
    'compatibilityKey'
  ] as const)(
    'fails explicitly if the verified candidate is incompatible (%s)',
    async (mismatch) => {
      const f = setup();
      const invalid =
        mismatch === 'missing'
          ? null
          : mismatch === 'kind'
            ? {
                ...f.subtitles,
                id: f.speech.id,
                compatibilityKey: f.speech.compatibilityKey
              }
            : {
                ...f.speech,
                [mismatch]:
                  mismatch === 'compatibilityKey'
                    ? '0'.repeat(64)
                    : randomUUID()
              };
      f.verifyCandidate.mockResolvedValueOnce(invalid);
      const { id } = f.ops.start({ ...f.voice, reuseResultId: f.speech.id });
      await flush();
      expect(f.get(id)).toMatchObject({
        status: 'FAILED',
        error: { code: 'RESULT_INCOMPATIBLE', retryable: false }
      });
      expect(f.synthesize).not.toHaveBeenCalled();
      expect(f.transcribe).not.toHaveBeenCalled();
      expect(f.ops.start(f.voice).status).toBe('PENDING');
    }
  );
  it('rejects a server query for a different production before reading a candidate', async () => {
    const f = setup();
    f.resolveQuery.mockResolvedValueOnce({
      productionId: randomUUID(),
      kind: f.speech.kind,
      compatibilityKey: f.speech.compatibilityKey
    });
    const { id } = f.ops.start({ ...f.voice, reuseResultId: f.speech.id });
    await flush();
    expect(f.get(id)).toMatchObject({
      status: 'FAILED',
      error: { code: 'RESULT_INCOMPATIBLE' }
    });
    expect(f.verifyCandidate).not.toHaveBeenCalled();
    expect(f.synthesize).not.toHaveBeenCalled();
    expect(f.transcribe).not.toHaveBeenCalled();
  });
  it.each([
    [
      'resolve',
      new SpeechSynthesisError('VOICE_NOT_AUTHORIZED'),
      'VOICE_NOT_AUTHORIZED'
    ],
    [
      'resolve',
      new SpeechSynthesisError('ENGINE_UNAVAILABLE'),
      'ENGINE_UNAVAILABLE'
    ],
    [
      'verify',
      new NarrationResultIntegrityError('AUDIO_CHECKSUM_MISMATCH'),
      'RESULT_INCOMPATIBLE'
    ],
    [
      'verify',
      new NarrationResultIntegrityError('RESOURCE_SCOPE_MISMATCH'),
      'RESULT_INCOMPATIBLE'
    ],
    [
      'verify',
      new NarrationResultIntegrityError('AUDIO_UNAVAILABLE'),
      'SOURCE_UNAVAILABLE'
    ],
    [
      'verify',
      new MediaAssetApplicationError('ASSET_NOT_FOUND', 'private path'),
      'SOURCE_UNAVAILABLE'
    ],
    [
      'verify',
      new TranscriptionError('SOURCE_UNAVAILABLE'),
      'SOURCE_UNAVAILABLE'
    ],
    ['verify', new Error('private path'), 'INTERNAL_ERROR']
  ] as const)(
    'does not start a new generation on a %s error (%s)',
    async (stage, error, code) => {
      const f = setup();
      (stage === 'resolve'
        ? f.resolveQuery
        : f.verifyCandidate
      ).mockRejectedValueOnce(error);
      const { id } = f.ops.start({ ...f.voice, reuseResultId: f.speech.id });
      await flush();
      expect(f.get(id)).toMatchObject({
        status: 'FAILED',
        error: { code, retryable: false }
      });
      expect(JSON.stringify(f.get(id))).not.toContain('private path');
      if (stage === 'resolve') expect(f.verifyCandidate).not.toHaveBeenCalled();
      expect(f.synthesize).not.toHaveBeenCalled();
      expect(f.transcribe).not.toHaveBeenCalled();
      expect(f.ops.start(f.captions).status).toBe('PENDING');
    }
  );
  it('cancels a pending reuse without resolving or verifying a candidate', async () => {
    const f = setup();
    const { id } = f.ops.start({ ...f.voice, reuseResultId: f.speech.id });
    expect(f.cancel(id)).toMatchObject({
      status: 'CANCELLED',
      startedAt: null
    });
    const next = f.ops.start(f.captions);
    await flush();
    expect(f.get(next.id).status).toBe('SUCCEEDED');
    expect(f.resolveQuery).not.toHaveBeenCalled();
    expect(f.verifyCandidate).not.toHaveBeenCalled();
    expect(f.synthesize).not.toHaveBeenCalled();
  });
  it.each(['resolve', 'verify'] as const)(
    'holds the reservation through cancellation during %s and ignores a late success',
    async (stage) => {
      const f = setup();
      let finish!: () => void;
      if (stage === 'resolve') {
        f.resolveQuery.mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              finish = () =>
                resolve({
                  productionId: f.speech.productionId,
                  kind: f.speech.kind,
                  compatibilityKey: f.speech.compatibilityKey
                });
            })
        );
      } else {
        f.verifyCandidate.mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              finish = () => resolve(f.speech);
            })
        );
      }
      const { id } = f.ops.start({ ...f.voice, reuseResultId: f.speech.id });
      await flush();
      expect(f.get(id)).toMatchObject({
        status: 'RUNNING',
        stage: 'PREPARING'
      });
      expect(f.ops.cancel(randomUUID(), id)).toBeNull();
      expect(f.get(id).status).toBe('RUNNING');
      const signal = f.resolveQuery.mock.calls[0][1];
      expect(f.cancel(id).status).toBe('CANCELLING');
      expect(signal?.aborted).toBe(true);
      expect(() => f.ops.start(f.captions)).toThrow(NarrationBusyError);
      finish();
      await flush();
      expect(f.get(id).status).toBe('CANCELLED');
      if (stage === 'resolve') expect(f.verifyCandidate).not.toHaveBeenCalled();
      expect(f.synthesize).not.toHaveBeenCalled();
      expect(f.transcribe).not.toHaveBeenCalled();
      expect(f.ops.start(f.captions).status).toBe('PENDING');
    }
  );
  it('bounds in-memory history and removes the oldest finished status', () => {
    const f = setup();
    const first = f.ops.start(f.voice);
    f.cancel(first.id);
    for (let i = 0; i < 100; i++) f.cancel(f.ops.start(f.voice).id);
    expect(f.ops.get(f.voice.productionId, first.id)).toBeNull();
  });
});
