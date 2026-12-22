import { describe, expect, it } from 'vitest';

import { normalizeWordTimings } from '../../../src/narration/domain/normalize-word-timings.js';

function word(text: string, startMs: number, endMs: number) {
  return { text, startMs, endMs };
}

describe('normalizeWordTimings', () => {
  it('preserves valid intervals', () => {
    const words = [word('Hola', 100, 400), word('mundo', 400, 800)];

    expect(normalizeWordTimings(words, 1000)).toEqual({
      words,
      warnings: []
    });
  });

  it('preserves silence between words', () => {
    const words = [word('Hola', 100, 300), word('mundo', 600, 900)];

    expect(normalizeWordTimings(words, 1000).words).toEqual(words);
  });

  it('rejects empty speech', () => {
    expect(() => normalizeWordTimings([], 1000)).toThrow('NO_SPEECH');
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    'rejects invalid audio duration %s',
    (duration) => {
      expect(() =>
        normalizeWordTimings([word('Hola', 0, 100)], duration)
      ).toThrow('INVALID_AUDIO_DURATION');
    }
  );

  it('rejects insufficient audio duration', () => {
    expect(() =>
      normalizeWordTimings([word('A', 0, 10), word('B', 10, 20)], 67)
    ).toThrow('INSUFFICIENT_AUDIO_DURATION');
  });

  it('accepts the exact minimum duration', () => {
    const result = normalizeWordTimings(
      [word('A', 0, 34), word('B', 34, 68)],
      68
    );

    expect(result.words[1].endMs).toBe(68);
  });

  it('corrects negative starts', () => {
    const result = normalizeWordTimings([word('Hola', -50, 200)], 500);

    expect(result.words[0].startMs).toBe(0);

    expect(result.warnings).toContainEqual(
      expect.objectContaining({ code: 'INVALID_TIMESTAMP' })
    );
  });

  it('corrects zero duration', () => {
    const result = normalizeWordTimings([word('Hola', 100, 100)], 500);

    expect(result.words[0]).toEqual(word('Hola', 100, 134));
  });

  it('corrects reversed intervals', () => {
    const result = normalizeWordTimings([word('Hola', 200, 100)], 500);

    expect(result.words[0]).toEqual(word('Hola', 200, 234));
  });

  it('corrects overlapping words', () => {
    const result = normalizeWordTimings(
      [word('A', 0, 300), word('B', 200, 500)],
      600
    );

    expect(result.words[1].startMs).toBe(300);

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: 'OVERLAPPING_TIMESTAMPS',
        wordIndex: 1
      })
    );
  });

  it('clamps the final word to the audio duration', () => {
    const result = normalizeWordTimings([word('Hola', 100, 1200)], 1000);

    expect(result.words[0].endMs).toBe(1000);
  });

  it('reserves time for remaining words', () => {
    const result = normalizeWordTimings(
      [word('A', 0, 1000), word('B', 1000, 1100), word('C', 1100, 1200)],
      1000
    );

    expect(result.words).toEqual([
      word('A', 0, 932),
      word('B', 932, 966),
      word('C', 966, 1000)
    ]);
  });

  it('warns about short but valid intervals', () => {
    const result = normalizeWordTimings([word('y', 1040, 1100)], 7280);

    expect(result.words[0]).toEqual(word('y', 1040, 1100));

    expect(result.warnings.map((warning) => warning.code)).toEqual([
      'SHORT_DURATION'
    ]);
  });

  it('does not warn at exactly 100 milliseconds', () => {
    expect(normalizeWordTimings([word('A', 0, 100)], 100).warnings).toEqual([]);
  });

  it('records adjusted timestamps', () => {
    const result = normalizeWordTimings([word('A', 0, 10)], 100);

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: 'TIMESTAMP_ADJUSTED',
        wordIndex: 0
      })
    );
  });

  it('preserves punctuation and percentages', () => {
    const words = [word('¿Recibes', 280, 840), word('10%!', 3960, 5320)];

    expect(normalizeWordTimings(words, 7280).words).toEqual(words);
  });

  it('does not mutate the original words', () => {
    const words = [word('A', -10, 0)];

    normalizeWordTimings(words, 100);

    expect(words).toEqual([word('A', -10, 0)]);
  });

  it('rejects non-integer timestamps', () => {
    expect(() => normalizeWordTimings([word('A', 0.5, 100)], 200)).toThrow(
      'INVALID_TIMESTAMP_VALUE'
    );
  });

  it('rejects empty word text', () => {
    expect(() => normalizeWordTimings([word(' ', 0, 100)], 200)).toThrow();
  });

  it('rejects multiple words in a single interval', () => {
    expect(() =>
      normalizeWordTimings([word('Hola mundo', 0, 100)], 200)
    ).toThrow();
  });
});
