import { describe, expect, it } from 'vitest';

import { extractDtwWords } from '../../../src/narration/infrastructure/whisper/extract-dtw-words.js';

function token(text: string, timestamp?: number) {
  return { id: 1, text, t_dtw: timestamp };
}

function segment(tokens: ReturnType<typeof token>[]) {
  return {
    text: tokens.map((item) => item.text).join(''),
    offsets: { from: 0, to: 1000 },
    tokens
  };
}

describe('extractDtwWords', () => {
  it('reconstructs fragmented words', () => {
    const result = extractDtwWords(
      [
        segment([
          token(' ¿', 28),
          token('Re', 40),
          token('ci', 54),
          token('bes', 64),
          token(' tu', 84)
        ])
      ],
      1000
    );

    expect(result).toEqual([
      { text: '¿Recibes', startMs: 280, endMs: 840 },
      { text: 'tu', startMs: 840, endMs: 1000 }
    ]);
  });

  it('preserves percentages and punctuation', () => {
    const result = extractDtwWords(
      [segment([token(' 10', 10), token('%', 20), token('!', 30)])],
      1000
    );

    expect(result[0].text).toBe('10%!');
  });

  it('preserves accented characters', () => {
    const result = extractDtwWords(
      [
        segment([
          token(' P', 10),
          token('ru', 12),
          token('é', 14),
          token('ba', 16)
        ])
      ],
      1000
    );

    expect(result[0].text).toBe('Pruéba');
  });

  it('ignores internal control tokens', () => {
    const result = extractDtwWords(
      [
        segment([
          token('[_BEG_]', -1),
          token(' Hola', 10),
          token('[_TT_130]', -1)
        ])
      ],
      1000
    );

    expect(result).toEqual([{ text: 'Hola', startMs: 100, endMs: 1000 }]);
  });

  it('converts DTW units to milliseconds', () => {
    const result = extractDtwWords([segment([token('Hola', 125)])], 2000);

    expect(result[0].startMs).toBe(1250);
  });

  it('recognizes explicit whitespace boundaries', () => {
    const result = extractDtwWords(
      [segment([token('Hola', 10), token(' ', 20), token('mundo', 30)])],
      1000
    );

    expect(result.map((word) => word.text)).toEqual(['Hola', 'mundo']);
  });

  it('preserves boundaries between segments', () => {
    const result = extractDtwWords(
      [segment([token('Hola', 10)]), segment([token('mundo', 50)])],
      1000
    );

    expect(result).toHaveLength(2);
    expect(result[0].endMs).toBe(500);
  });

  it('uses audio duration for the final word', () => {
    const result = extractDtwWords([segment([token('Final', 100)])], 7280);

    expect(result[0].endMs).toBe(7280);
  });

  it('rejects missing token timestamps', () => {
    expect(() => extractDtwWords([segment([token('Hola')])], 1000)).toThrow(
      'MISSING_TOKEN_TIMESTAMP'
    );
  });

  it('rejects negative timestamps on speech tokens', () => {
    expect(() => extractDtwWords([segment([token('Hola', -1)])], 1000)).toThrow(
      'MISSING_TOKEN_TIMESTAMP'
    );
  });

  it('rejects segments without tokens', () => {
    expect(() => extractDtwWords([segment([])], 1000)).toThrow(
      'MISSING_DTW_TOKENS'
    );
  });

  it('rejects unsafe timestamp conversions', () => {
    expect(() =>
      extractDtwWords([segment([token('Hola', Number.MAX_SAFE_INTEGER)])], 1000)
    ).toThrow('INVALID_TIMESTAMP_VALUE');
  });
});
