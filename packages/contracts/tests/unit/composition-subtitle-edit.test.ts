import { describe, expect, it } from 'vitest';
import {
  compositionSubtitleBlockSchema,
  retimeSubtitleWords,
  type CompositionSubtitleWord
} from '../../src/index.js';

const word = (
  text: string,
  startMs: number,
  durationMs: number
): CompositionSubtitleWord => ({ text, startMs, durationMs });

describe('retimeSubtitleWords', () => {
  it('splits a misrecognized word without moving the following words', () => {
    const words = [
      word('Ahorrarnos', 0, 600),
      word('significa', 650, 450),
      word('dejar', 1200, 300),
      word('de', 1500, 120),
      word('disfrutar.', 1650, 550)
    ];
    const before = structuredClone(words);
    expect(
      retimeSubtitleWords(
        words,
        'Ahorrar no significa dejar de disfrutar.'.split(' ')
      )
    ).toEqual([
      word('Ahorrar', 0, 466),
      word('no', 466, 134),
      ...words.slice(1)
    ]);
    expect(words).toEqual(before);
  });

  it('joins words and preserves the following pause', () => {
    const words = [
      word('A', 0, 100),
      word('horra', 100, 300),
      word('más', 500, 200)
    ];
    expect(retimeSubtitleWords(words, ['Ahorra', 'más'])).toEqual([
      word('Ahorra', 0, 400),
      words[2]
    ]);
  });

  it('keeps existing timings for one-to-one corrections and internal deletions', () => {
    const words = [
      word('Hola', 0, 300),
      word('este', 400, 100),
      word('mundo', 600, 400)
    ];
    expect(retimeSubtitleWords(words, ['¡Hola!', 'este', 'mundo'])).toEqual([
      word('¡Hola!', 0, 300),
      ...words.slice(1)
    ]);
    expect(retimeSubtitleWords(words, ['Hola', 'mundo'])).toEqual([
      words[0],
      words[2]
    ]);
  });

  it('uses an available gap for an insertion without moving other words', () => {
    const words = [word('Uno', 0, 200), word('dos', 400, 300)];
    expect(retimeSubtitleWords(words, ['Uno', 'y', 'dos'])).toEqual([
      words[0],
      word('y', 200, 200),
      words[1]
    ]);
  });

  it('borrows only a neighboring interval when there is no gap', () => {
    const words = [word('A', 0, 100), word('B', 100, 100), word('C', 200, 100)];
    expect(retimeSubtitleWords(words, ['A', 'X', 'B', 'C'])).toEqual([
      words[0],
      word('X', 100, 50),
      word('B', 150, 50),
      words[2]
    ]);
  });

  it('keeps the outer interval when a boundary word is removed', () => {
    const words = [
      word('Uno', 0, 100),
      word('dos', 200, 100),
      word('tres', 400, 100)
    ];
    expect(retimeSubtitleWords(words, ['dos', 'tres'])).toEqual([
      word('dos', 0, 300),
      words[2]
    ]);
    expect(retimeSubtitleWords(words, ['Uno', 'dos'])).toEqual([
      words[0],
      word('dos', 200, 300)
    ]);
  });

  it('preserves unchanged anchors across multiple separate corrections', () => {
    const words = [
      word('Ahorrarnos', 0, 300),
      word('significa', 300, 300),
      word('dis', 650, 100),
      word('frutar', 750, 300),
      word('hoy', 1100, 300)
    ];
    const edited = retimeSubtitleWords(words, [
      'Ahorrar',
      'no',
      'significa',
      'disfrutar',
      'hoy'
    ]);
    expect(edited?.[2]).toEqual(words[1]);
    expect(edited?.[3]).toEqual(word('disfrutar', 650, 400));
    expect(edited?.[4]).toEqual(words[4]);
  });

  it('keeps untimed text untimed and rejects only impossible timed intervals', () => {
    expect(retimeSubtitleWords([], ['free', 'text'])).toEqual([]);
    expect(retimeSubtitleWords([word('A', 0, 2)], ['A', 'B', 'C'])).toBeNull();
    expect(retimeSubtitleWords([word('A', 0, 2)], [])).toBeNull();
    expect(retimeSubtitleWords([word('A', 0, 2)], ['x'.repeat(500)])).toEqual([
      word('x'.repeat(500), 0, 2)
    ]);
  });

  it('keeps ordered positive intervals for insertions, removals and repeated tokens', () => {
    const words = [word('A', 2, 3), word('B', 5, 1), word('A', 8, 3)];
    const texts = ['A', 'B', 'X'];
    let cases: string[][] = [[]];
    for (let n = 1; n <= 5; n++) {
      cases = cases.flatMap((previous) =>
        texts.map((text) => [...previous, text])
      );
      for (const tokens of cases) {
        const updated = retimeSubtitleWords(words, tokens)!;
        expect(updated.map((item) => item.text)).toEqual(tokens);
        expect(updated[0]?.startMs).toBe(2);
        expect(updated.at(-1)!.startMs + updated.at(-1)!.durationMs).toBe(11);
        expect(
          compositionSubtitleBlockSchema.safeParse({
            id: '550e8400-e29b-41d4-a716-000000000001',
            text: tokens.join(' '),
            startMs: 0,
            durationMs: 11,
            words: updated
          }).success
        ).toBe(true);
      }
    }
  });
});
