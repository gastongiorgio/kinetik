import { randomUUID } from 'node:crypto';
import { narrationOperationSchema } from '@kinetik/contracts';
import { describe, expect, it, vi } from 'vitest';
import {
  NarrationBusyError,
  NarrationOperations
} from '../../../src/narration/application/narration-operations.js';
import { TranscriptionError } from '../../../src/narration/application/ports/audio-transcriber.js';
import type { GenerateNarrationUseCase } from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import type { GenerateSubtitlesUseCase } from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup() {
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
  const ops = new NarrationOperations(
    { execute: synthesize },
    { execute: transcribe }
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
    voice,
    captions,
    speech,
    subtitles
  };
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
describe('NarrationOperations', () => {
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
  it('does not reserve an engine for invalid requests or unsupported reuse', () => {
    const f = setup();
    expect(() =>
      f.ops.start({ ...f.voice, productionId: 'invalid' })
    ).toThrow();
    expect(() =>
      f.ops.start({ ...f.voice, reuseResultId: randomUUID() })
    ).toThrow('RESULT_INCOMPATIBLE');
    expect(f.ops.start(f.voice).status).toBe('PENDING');
  });
  it('bounds in-memory history and removes the oldest finished status', () => {
    const f = setup();
    const first = f.ops.start(f.voice);
    f.cancel(first.id);
    for (let i = 0; i < 100; i++) f.cancel(f.ops.start(f.voice).id);
    expect(f.ops.get(f.voice.productionId, first.id)).toBeNull();
  });
});
