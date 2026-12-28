import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api/client';
import {
  getNarrationVoices,
  startNarrationOperation,
  getNarrationOperation,
  cancelNarrationOperation,
  getNarrationResults,
  getNarrationResult
} from '@/lib/api/narration';

const id = (n: number) =>
  '550e8400-e29b-41d4-a716-' + String(n).padStart(12, '0');
const productionId = id(1),
  operationId = id(2),
  audioAssetId = id(3),
  assetFileId = id(4),
  resultId = id(5);
const createdAt = '2026-12-23T12:00:00.000Z';
const path = '/productions/' + productionId + '/narration';
const operation = path + '/operations/' + operationId;
const voice = {
  id: 'sample',
  name: 'Sample',
  version: 1,
  locale: 'es-419',
  gender: 'FEMALE'
};
const pending = {
  id: operationId,
  productionId,
  createdAt,
  status: 'PENDING',
  kind: 'SUBTITLE_GENERATION'
};
const summary = {
  id: resultId,
  productionId,
  kind: 'SUBTITLE_GENERATION',
  createdAt,
  audioAssetId,
  assetFileId
};
const result = {
  id: resultId,
  productionId,
  createdAt,
  kind: summary.kind,
  compatibilityKey: 'a'.repeat(64),
  output: {
    algorithmVersion: '1',
    transcription: {
      input: { audioAssetId, method: 'DTW', language: 'es' },
      source: { assetFileId, checksum: 'b'.repeat(64), durationMs: 1000 },
      engine: {
        id: 'whisper.cpp',
        version: '1',
        model: 'small',
        modelChecksum: 'c'.repeat(64),
        parameters: {}
      },
      text: 'Hola',
      words: [{ text: 'Hola', startMs: 150, endMs: 900 }],
      warnings: []
    },
    groups: [
      {
        text: 'Hola',
        startMs: 150,
        endMs: 900,
        startWordIndex: 0,
        endWordIndexExclusive: 1
      }
    ]
  }
};
const signal = new AbortController().signal;
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Narration HTTP client', () => {
  it.each(['PRIVATE_EVALUATION', 'COMMERCIAL'] as const)(
    'requests only voices for %s',
    async (purpose) => {
      const data = purpose === 'COMMERCIAL' ? [] : [voice];
      const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data });
      expect(await getNarrationVoices(purpose, signal)).toEqual(data);
      expect(get).toHaveBeenCalledExactlyOnceWith('/narration/voices', {
        params: { purpose },
        signal
      });
    }
  );
  it('rejects extra private fields in a voice response', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [{ ...voice, reference: {} }]
    });
    await expect(getNarrationVoices('PRIVATE_EVALUATION')).rejects.toThrow();
  });
  it('sends production only in the path and applies transcription defaults', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: pending });
    expect(
      await startNarrationOperation({
        productionId,
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId }
      })
    ).toEqual(pending);
    expect(post).toHaveBeenCalledExactlyOnceWith(path + '/operations', {
      kind: pending.kind,
      input: result.output.transcription.input
    });
  });
  it('sends the versioned voice and normalized text', async () => {
    const kind = 'SPEECH_SYNTHESIS';
    const input = {
      voiceProfile: { id: voice.id, version: 1 },
      purpose: 'PRIVATE_EVALUATION' as const,
      text: ' Hola '
    };
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { ...pending, kind } });
    await startNarrationOperation({ productionId, kind, input });
    expect(post).toHaveBeenCalledExactlyOnceWith(path + '/operations', {
      kind,
      input: { ...input, text: 'Hola' }
    });
  });
  it('sends an explicit subtitle reuse candidate', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: pending });

    await expect(
      startNarrationOperation({
        productionId,
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId },
        reuseResultId: resultId
      })
    ).resolves.toEqual(pending);

    expect(post).toHaveBeenCalledExactlyOnceWith(path + '/operations', {
      kind: 'SUBTITLE_GENERATION',
      input: result.output.transcription.input,
      reuseResultId: resultId
    });
  });

  it('sends an explicit speech reuse candidate', async () => {
    const kind = 'SPEECH_SYNTHESIS';
    const input = {
      voiceProfile: { id: voice.id, version: voice.version },
      purpose: 'PRIVATE_EVALUATION' as const,
      text: ' Hola '
    };

    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { ...pending, kind } });

    await startNarrationOperation({
      productionId,
      kind,
      input,
      reuseResultId: resultId
    });

    expect(post).toHaveBeenCalledExactlyOnceWith(path + '/operations', {
      kind,
      input: { ...input, text: 'Hola' },
      reuseResultId: resultId
    });
  });

  it('never turns failed explicit reuse into unrequested generation', async () => {
    const error = new Error('Reuse request failed');
    const post = vi.spyOn(apiClient, 'post').mockRejectedValue(error);

    await expect(
      startNarrationOperation({
        productionId,
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId },
        reuseResultId: resultId
      })
    ).rejects.toBe(error);

    expect(post).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid reuse identifier before sending the request', async () => {
    const post = vi.spyOn(apiClient, 'post');

    await expect(
      startNarrationOperation({
        productionId,
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId },
        reuseResultId: 'invalid-id'
      })
    ).rejects.toThrow();

    expect(post).not.toHaveBeenCalled();
  });
  it('preserves busy errors without retrying', async () => {
    const error = {
      response: { status: 409, data: { code: 'NARRATION_BUSY' } }
    };
    const post = vi.spyOn(apiClient, 'post').mockRejectedValue(error);
    await expect(
      startNarrationOperation({
        productionId,
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId }
      })
    ).rejects.toBe(error);
    expect(post).toHaveBeenCalledTimes(1);
  });
  it('rejects a different operation kind at creation', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { ...pending, kind: 'SPEECH_SYNTHESIS' }
    });
    await expect(
      startNarrationOperation({
        productionId,
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId }
      })
    ).rejects.toThrow();
  });
  it('forwards the polling signal without cancelling work', async () => {
    const data = {
      ...pending,
      status: 'RUNNING',
      startedAt: createdAt,
      stage: 'TRANSCRIBING'
    };
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data });
    const post = vi.spyOn(apiClient, 'post');
    expect(
      await getNarrationOperation(productionId, operationId, signal)
    ).toEqual(data);
    expect(get).toHaveBeenCalledExactlyOnceWith(operation, { signal });
    expect(post).not.toHaveBeenCalled();
  });
  it('keeps cancellation pending until the server confirms it', async () => {
    const data = { ...pending, status: 'CANCELLING', startedAt: createdAt };
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data });
    expect(await cancelNarrationOperation(productionId, operationId)).toEqual(
      data
    );
    expect(post).toHaveBeenCalledExactlyOnceWith(operation + '/cancel');
  });
  it('respects completed work when cancellation arrives late', async () => {
    const data = {
      ...pending,
      status: 'SUCCEEDED',
      startedAt: createdAt,
      finishedAt: createdAt,
      resultId,
      reused: false
    };
    vi.spyOn(apiClient, 'post').mockResolvedValue({ data });
    expect(await cancelNarrationOperation(productionId, operationId)).toEqual(
      data
    );
  });
  it.each([
    { ...pending, id: id(8) },
    { ...pending, productionId: id(8) },
    { ...pending, status: 'UNKNOWN' }
  ])('rejects invalid state %# on polling and cancellation', async (data) => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data });
    vi.spyOn(apiClient, 'post').mockResolvedValue({ data });
    await expect(
      getNarrationOperation(productionId, operationId)
    ).rejects.toThrow();
    await expect(
      cancelNarrationOperation(productionId, operationId)
    ).rejects.toThrow();
  });
  it('filters summaries and preserves both audio identifiers', async () => {
    const get = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ data: [summary] });
    expect(
      await getNarrationResults(productionId, 'SUBTITLE_GENERATION', signal)
    ).toEqual([summary]);
    expect(get).toHaveBeenCalledExactlyOnceWith(path + '/results', {
      params: { kind: summary.kind },
      signal
    });
  });
  it('accepts an empty history', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] });
    expect(await getNarrationResults(productionId)).toEqual([]);
  });
  it('rejects mixed productions and incorrect filters', async () => {
    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: [summary, { ...summary, productionId: id(9) }]
      })
      .mockResolvedValueOnce({ data: [summary] });
    await expect(getNarrationResults(productionId)).rejects.toThrow();
    await expect(
      getNarrationResults(productionId, 'SPEECH_SYNTHESIS')
    ).rejects.toThrow();
  });
  it('retrieves a full result including the initial speech offset', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: result });
    expect(await getNarrationResult(productionId, resultId, signal)).toEqual(
      result
    );
    expect(get).toHaveBeenCalledExactlyOnceWith(path + '/results/' + resultId, {
      signal
    });
  });
  it.each([
    { ...result, id: id(8) },
    { ...result, productionId: id(8) },
    summary
  ])('rejects unrelated or incomplete details %#', async (data) => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data });
    await expect(getNarrationResult(productionId, resultId)).rejects.toThrow();
  });
  it('rejects invalid route parameters before making requests', async () => {
    const get = vi.spyOn(apiClient, 'get');
    const post = vi.spyOn(apiClient, 'post');
    await expect(getNarrationOperation('bad', operationId)).rejects.toThrow();
    await expect(
      cancelNarrationOperation(productionId, 'bad')
    ).rejects.toThrow();
    await expect(getNarrationResult(productionId, 'bad')).rejects.toThrow();
    await expect(getNarrationResults('bad')).rejects.toThrow();
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
});
