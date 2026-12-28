import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { narrationResultSchema } from '@kinetik/contracts';
import {
  GenerateSubtitlesUseCase,
  subtitleCompatibilityKey
} from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { TranscriptionError } from '../../../src/narration/application/ports/audio-transcriber.js';
import { createTranscriptionAudioReader } from '../../../src/narration/infrastructure/read-transcription-audio.js';
import { Production } from '../../../src/productions/domain/production.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup(generated = false, foreign = false) {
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
  const create = generated ? MediaAsset.createGenerated : MediaAsset.create;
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
  const request = {
    kind: subtitles.kind,
    productionId,
    input: { audioAssetId }
  };
  const audio = Buffer.alloc(speech.output.audio.sizeBytes);
  const read = vi.fn().mockResolvedValue(audio);
  const getAsset = vi.fn().mockResolvedValue(asset);
  const transcription = subtitles.output.transcription;
  const transcribe = vi.fn().mockResolvedValue(transcription);
  const register = vi.fn().mockResolvedValue(undefined);
  const requireActiveProduction = vi.fn().mockResolvedValue(production);
  const generate = new GenerateSubtitlesUseCase(
    { getAsset },
    read,
    { transcribe },
    { execute: register, requireActiveProduction }
  );
  return {
    generate,
    request,
    asset,
    read,
    getAsset,
    transcribe,
    register,
    requireActiveProduction,
    audio,
    transcription,
    subtitles
  };
}

describe('GenerateSubtitlesUseCase', () => {
  it.each([true, false])(
    'registers timed groups from managed audio (generated: %s)',
    async (generated) => {
      const f = setup(generated);
      const { signal } = new AbortController();
      const report = vi.fn();
      const result = await f.generate.execute(f.request, signal, report);
      expect(report.mock.calls).toEqual([
        ['TRANSCRIBING'],
        ['SEGMENTING'],
        ['FINALIZING']
      ]);
      const { file } = f.asset.toSnapshot();
      expect(f.read).toHaveBeenCalledExactlyOnceWith(
        file.storageKey,
        file.sizeBytes,
        signal
      );
      expect(f.transcribe).toHaveBeenCalledExactlyOnceWith(
        f.transcription.input,
        {
          audioAssetId: f.request.input.audioAssetId,
          source: f.transcription.source,
          audio: f.audio
        },
        signal
      );
      expect(narrationResultSchema.parse(result)).toMatchObject({
        kind: f.request.kind,
        productionId: f.request.productionId,
        output: f.subtitles.output
      });
      expect(f.register).toHaveBeenCalledExactlyOnceWith(result);
    }
  );
  it('preserves initial silence and exact word times', async () => {
    const f = setup();
    f.transcription.words[0].startMs = 210;
    const result = await f.generate.execute(f.request);
    expect(result.output.groups[0]).toMatchObject({ startMs: 210, endMs: 900 });
    expect(result.output.transcription.words).toEqual(f.transcription.words);
  });
  it('does not synthesize a new result when reuse was requested', async () => {
    const f = setup();
    await expect(
      f.generate.execute({ ...f.request, reuseResultId: randomUUID() })
    ).rejects.toThrow('RESULT_INCOMPATIBLE');
    expect(f.requireActiveProduction).not.toHaveBeenCalled();
  });
  it('rejects a foreign production before reading bytes', async () => {
    const f = setup(false, true);
    await expect(f.generate.execute(f.request)).rejects.toThrow(
      'RESOURCE_SCOPE_MISMATCH'
    );
    expect(f.read).not.toHaveBeenCalled();
    expect(f.transcribe).not.toHaveBeenCalled();
  });
  it.each(['source', 'input'] as const)(
    'rejects changed %s from the engine',
    async (field) => {
      const f = setup();
      if (field === 'source') f.transcription.source.assetFileId = randomUUID();
      else f.transcription.input.language = 'en';
      await expect(f.generate.execute(f.request)).rejects.toThrow(
        'RESULT_INCOMPATIBLE'
      );
      expect(f.register).not.toHaveBeenCalled();
    }
  );
  it('propagates silence without registering empty groups', async () => {
    const f = setup();
    f.transcribe.mockRejectedValue(new TranscriptionError('NO_SPEECH'));
    await expect(f.generate.execute(f.request)).rejects.toThrow('NO_SPEECH');
    expect(f.register).not.toHaveBeenCalled();
  });
  it.each(['read', 'transcribe'] as const)(
    'stops when cancelled during %s',
    async (step) => {
      const f = setup();
      const controller = new AbortController();
      f[step].mockImplementation(() => {
        controller.abort();
        return Promise.resolve(step === 'read' ? f.audio : f.transcription);
      });
      await expect(
        f.generate.execute(f.request, controller.signal)
      ).rejects.toMatchObject({ name: 'AbortError' });
      if (step === 'read') expect(f.transcribe).not.toHaveBeenCalled();
      expect(f.register).not.toHaveBeenCalled();
    }
  );
  it('normalizes engine option order and distinguishes versions and timing methods', () => {
    const { output } = setup().subtitles;
    output.transcription.engine.parameters = { threads: 8, gpu: false };
    const key = subtitleCompatibilityKey(output);
    output.transcription.engine.parameters = { gpu: false, threads: 8 };
    expect(subtitleCompatibilityKey(output)).toBe(key);
    expect(
      subtitleCompatibilityKey({ ...output, algorithmVersion: '2' })
    ).not.toBe(key);
    output.transcription.input.method = 'CONVENTIONAL';
    expect(subtitleCompatibilityKey(output)).not.toBe(key);
  });
});
describe('managed audio reader', () => {
  it('reads the managed file and rejects a size mismatch', async () => {
    const path = fileURLToPath(import.meta.url);
    const bytes = await readFile(path);
    const getManagedPath = vi.fn().mockResolvedValue(path);
    const read = createTranscriptionAudioReader({ getManagedPath });
    expect((await read('key', bytes.length)).equals(bytes)).toBe(true);
    expect(getManagedPath).toHaveBeenCalledWith('key');
    await expect(read('key', bytes.length + 1)).rejects.toThrow(
      'SOURCE_UNAVAILABLE'
    );
  });
  it('rejects oversized inputs before opening a file', async () => {
    const getManagedPath = vi.fn();
    const read = createTranscriptionAudioReader({ getManagedPath });
    await expect(read('key', 512 * 1024 * 1024 + 1)).rejects.toThrow(
      'SOURCE_UNAVAILABLE'
    );
    expect(getManagedPath).not.toHaveBeenCalled();
  });
});
