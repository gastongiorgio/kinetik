import { describe, expect, it } from 'vitest';

import { parseWhisperOutput } from '../../../src/narration/infrastructure/whisper/parse-whisper-output.js';

function segment(text: string, from: number, to: number) {
  return { text, offsets: { from, to } };
}

describe('parseWhisperOutput', () => {
  it('parses conventional word intervals', () => {
    const result = parseWhisperOutput(
      {
        transcription: [segment(' Hola', 0, 500), segment(' mundo', 500, 1000)]
      },
      'CONVENTIONAL',
      1000
    );

    expect(result.text).toBe('Hola mundo');
    expect(result.words).toHaveLength(2);
    expect(result.warnings).toEqual([]);
  });

  it('parses DTW words and timestamps', () => {
    const result = parseWhisperOutput(
      {
        transcription: [
          {
            ...segment('Hola mundo', 0, 1000),
            tokens: [
              { id: 1, text: 'Hola', t_dtw: 10 },
              { id: 2, text: ' mundo', t_dtw: 50 }
            ]
          }
        ]
      },
      'DTW',
      1000
    );

    expect(result.text).toBe('Hola mundo');
    expect(result.words[0].startMs).toBe(100);
    expect(result.words[0].endMs).toBe(500);
  });

  it('ignores empty segments with a warning', () => {
    const result = parseWhisperOutput(
      {
        transcription: [segment('', 0, 0), segment('Hola', 0, 1000)]
      },
      'CONVENTIONAL',
      1000
    );

    expect(result.words).toHaveLength(1);

    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: 'EMPTY_SEGMENT' })
    );
  });

  it('rejects empty transcriptions', () => {
    expect(() =>
      parseWhisperOutput({ transcription: [] }, 'DTW', 1000)
    ).toThrow('NO_SPEECH');
  });

  it('rejects whitespace-only transcriptions', () => {
    expect(() =>
      parseWhisperOutput(
        {
          transcription: [segment('   ', 0, 100)]
        },
        'CONVENTIONAL',
        1000
      )
    ).toThrow('NO_SPEECH');
  });

  it('rejects malformed Whisper output', () => {
    expect(() => parseWhisperOutput({}, 'DTW', 1000)).toThrow();
  });

  it('rejects invalid offsets', () => {
    expect(() =>
      parseWhisperOutput(
        {
          transcription: [{ text: 'Hola', offsets: { from: '0', to: 100 } }]
        },
        'CONVENTIONAL',
        1000
      )
    ).toThrow();
  });

  it('rejects unsupported methods', () => {
    expect(() =>
      parseWhisperOutput(
        {
          transcription: [segment('Hola', 0, 100)]
        },
        'UNKNOWN' as never,
        1000
      )
    ).toThrow();
  });

  it('detects lost or modified words', () => {
    expect(() =>
      parseWhisperOutput(
        {
          transcription: [
            {
              ...segment('Hola mundo', 0, 1000),
              tokens: [{ id: 1, text: 'Hola', t_dtw: 10 }]
            }
          ]
        },
        'DTW',
        1000
      )
    ).toThrow('TRANSCRIPTION_TEXT_MISMATCH');
  });

  it('preserves short valid word durations', () => {
    const result = parseWhisperOutput(
      {
        transcription: [segment('y', 1040, 1100)]
      },
      'CONVENTIONAL',
      7280
    );

    expect(result.words[0]).toEqual({
      text: 'y',
      startMs: 1040,
      endMs: 1100
    });

    expect(result.warnings[0].code).toBe('SHORT_DURATION');
  });

  it('normalizes zero-duration words', () => {
    const result = parseWhisperOutput(
      {
        transcription: [segment('Hola', 100, 100)]
      },
      'CONVENTIONAL',
      1000
    );

    expect(result.words[0].endMs).toBe(134);

    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: 'TIMESTAMP_ADJUSTED' })
    );
  });

  it('normalizes overlapping intervals', () => {
    const result = parseWhisperOutput(
      {
        transcription: [segment('Hola', 0, 500), segment('mundo', 400, 1000)]
      },
      'CONVENTIONAL',
      1000
    );

    expect(result.words[1].startMs).toBe(500);

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: 'OVERLAPPING_TIMESTAMPS'
      })
    );
  });

  it('accepts additional Whisper metadata', () => {
    const result = parseWhisperOutput(
      {
        systeminfo: 'Example CPU',
        model: { type: 'small' },
        transcription: [{ ...segment('Hola', 0, 500), confidence: 0.99 }]
      },
      'CONVENTIONAL',
      1000
    );

    expect(result.text).toBe('Hola');
  });

  it('does not mutate the original JSON', () => {
    const raw = {
      transcription: [segment('Hola', -10, 100)]
    };

    const original = structuredClone(raw);

    parseWhisperOutput(raw, 'CONVENTIONAL', 1000);

    expect(raw).toEqual(original);
  });
});
