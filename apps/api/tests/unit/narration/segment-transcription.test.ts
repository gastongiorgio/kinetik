import { describe, expect, it } from 'vitest';

import {
  subtitleSegmentationResultSchema,
  type TranscriptionResult
} from '@kinetik/contracts';

import {
  segmentTranscription,
  SUBTITLE_SEGMENTATION_VERSION
} from '../../../src/narration/domain/segment-transcription.js';

function createTranscription(): TranscriptionResult {
  return {
    input: {
      audioAssetId: '550e8400-e29b-41d4-a716-446655440000',
      language: 'es',
      method: 'DTW'
    },
    source: {
      assetFileId: '550e8400-e29b-41d4-a716-446655440001',
      checksum: 'a'.repeat(64),
      durationMs: 2400
    },
    engine: {
      id: 'whisper.cpp',
      version: '1.9.6',
      model: 'small',
      modelChecksum: 'b'.repeat(64),
      parameters: {
        threads: 8,
        dtw: true
      }
    },
    text: 'Hola mundo. Buen día.',
    words: [
      { text: 'Hola', startMs: 100, endMs: 500 },
      { text: 'mundo.', startMs: 500, endMs: 1200 },
      { text: 'Buen', startMs: 1300, endMs: 1700 },
      { text: 'día.', startMs: 1700, endMs: 2300 }
    ],
    warnings: []
  };
}

describe('segmentTranscription', () => {
  it('returns a valid segmentation contract', () => {
    const result = segmentTranscription(createTranscription());

    expect(subtitleSegmentationResultSchema.safeParse(result).success).toBe(
      true
    );
  });

  it('records the algorithm version', () => {
    const result = segmentTranscription(createTranscription());

    expect(result.algorithmVersion).toBe('1');
    expect(result.algorithmVersion).toBe(SUBTITLE_SEGMENTATION_VERSION);
  });

  it('preserves the complete transcription', () => {
    const input = createTranscription();

    expect(segmentTranscription(input).transcription).toEqual(input);
  });

  it('creates groups with exact word boundaries', () => {
    const result = segmentTranscription(createTranscription());

    expect(result.groups).toEqual([
      {
        text: 'Hola mundo.',
        startMs: 100,
        endMs: 1200,
        startWordIndex: 0,
        endWordIndexExclusive: 2
      },
      {
        text: 'Buen día.',
        startMs: 1300,
        endMs: 2300,
        startWordIndex: 2,
        endWordIndexExclusive: 4
      }
    ]);
  });

  it('preserves transcription warnings', () => {
    const input = createTranscription();

    input.warnings.push({
      code: 'EMPTY_SEGMENT',
      message: 'Empty segment detected.'
    });

    expect(segmentTranscription(input).transcription.warnings).toEqual(
      input.warnings
    );
  });

  it('supports conventional transcription', () => {
    const input = createTranscription();
    input.input.method = 'CONVENTIONAL';
    input.engine.parameters.dtw = false;

    const result = segmentTranscription(input);

    expect(result.transcription.input.method).toBe('CONVENTIONAL');
    expect(result.groups).toHaveLength(2);
  });

  it('does not mutate the original transcription', () => {
    const input = createTranscription();
    const original = structuredClone(input);

    segmentTranscription(input);

    expect(input).toEqual(original);
  });

  it('produces deterministic results', () => {
    const input = createTranscription();

    expect(segmentTranscription(input)).toEqual(segmentTranscription(input));
  });

  it('rejects inconsistent transcription text', () => {
    const input = createTranscription();
    input.text = 'Texto diferente.';

    expect(() => segmentTranscription(input)).toThrow();
  });

  it('rejects missing words', () => {
    const input = createTranscription();
    input.words = [];

    expect(() => segmentTranscription(input)).toThrow();
  });

  it('rejects timestamps beyond the audio duration', () => {
    const input = createTranscription();
    input.source.durationMs = 1000;

    expect(() => segmentTranscription(input)).toThrow();
  });

  it('rejects overlapping timestamps', () => {
    const input = createTranscription();
    input.words[1]!.startMs = 200;

    expect(() => segmentTranscription(input)).toThrow();
  });

  it('rejects invalid source checksums', () => {
    const input = createTranscription();
    input.source.checksum = 'invalid';

    expect(() => segmentTranscription(input)).toThrow();
  });

  it('isolates the result from subsequent input mutations', () => {
    const input = createTranscription();
    const result = segmentTranscription(input);

    input.words[0]!.text = 'Modificado';
    input.engine.parameters.threads = 64;

    expect(result.transcription.words[0]!.text).toBe('Hola');
    expect(result.transcription.engine.parameters.threads).toBe(8);
  });
});
