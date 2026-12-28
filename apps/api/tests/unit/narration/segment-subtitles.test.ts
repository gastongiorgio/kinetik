import assert from 'node:assert/strict';

import { test } from 'vitest';

import type { SubtitleGroup, TranscriptionWord } from '@kinetik/contracts';

import { segmentSubtitles } from '../../../src/narration/domain/segment-subtitles.js';

/**
 * Reconstruye fixtures con marcas temporales consecutivas.
 */
function createWords(
  text: string,
  starts: number[],
  durationMs: number
): TranscriptionWord[] {
  const tokens = text.split(' ');

  assert.equal(tokens.length, starts.length);

  return tokens.map((token, index) => ({
    text: token,
    startMs: starts[index]!,
    endMs: starts[index + 1] ?? durationMs
  }));
}

// Narración validada durante la POC-009 y transcrita en la POC-010.
const alejandroWords = createWords(
  'Recibes tu sueldo y el dinero desaparece? Prueba ahorrar un 10%. Parece poco, pero hace la diferencia.',
  [
    660, 1060, 1200, 1560, 1660, 1940, 2280, 3440, 3840, 4120, 4280, 5780, 6060,
    6940, 7180, 7340, 7760
  ],
  7920
);

const valentinaWords = createWords(
  'Sientes que tu dinero desaparece apenas recibes tu sueldo? El problema no siempre es cuánto ganas, sino cómo administras lo que tienes. Imagina que ganas 500 dólares al mes. Si ahorras solamente el 10%, estarías guardando 50 dólares cada mes. En un año tendrías 600 dólares ahorrados. No necesitas esperar a ganar más dinero para empezar a construir tu futuro financiero. Comienza con pequeños cambios, sé constante y toma el control de tus finanzas. Síguenos para aprender más.',
  [
    860, 1220, 1340, 1600, 1960, 2480, 2840, 3080, 3240, 4280, 4560, 4800, 5060,
    5240, 5400, 5740, 6520, 6800, 7120, 7440, 7540, 7820, 8760, 9060, 9220,
    9540, 10000, 10240, 10400, 11120, 11320, 11740, 11960, 12120, 13300, 13640,
    14100, 14640, 14860, 15180, 15960, 16080, 16300, 16800, 17320, 17800, 18060,
    18860, 19060, 19680, 19820, 19940, 20220, 20560, 20980, 21260, 21380, 21740,
    21940, 22200, 22600, 23280, 23660, 23840, 24300, 25080, 25480, 25860, 26040,
    26160, 26420, 26560, 26700, 26900, 27880, 28240, 28500, 28700
  ],
  29040
);

/**
 * Comprueba cobertura completa, orden y conservación temporal.
 */
function assertIntegrity(
  words: TranscriptionWord[],
  groups: SubtitleGroup[]
): void {
  let previousIndex = 0;
  let previousEnd = 0;

  for (const group of groups) {
    assert.equal(group.startWordIndex, previousIndex);

    assert.ok(group.endWordIndexExclusive > group.startWordIndex);
    assert.ok(group.endWordIndexExclusive <= words.length);

    const source = words.slice(
      group.startWordIndex,
      group.endWordIndexExclusive
    );

    assert.equal(group.text, source.map((word) => word.text).join(' '));
    assert.equal(group.startMs, source[0]!.startMs);
    assert.equal(group.endMs, source.at(-1)!.endMs);

    assert.ok(group.startMs >= previousEnd);
    assert.ok(group.endMs > group.startMs);

    previousIndex = group.endWordIndexExclusive;
    previousEnd = group.endMs;
  }

  assert.equal(previousIndex, words.length);

  assert.equal(
    groups.map((group) => group.text).join(' '),
    words.map((word) => word.text).join(' ')
  );
}

test('segments Alejandro narration into meaningful groups', () => {
  const groups = segmentSubtitles(alejandroWords);

  assert.deepEqual(
    groups.map((group) => group.text),
    [
      'Recibes tu sueldo',
      'y el dinero desaparece?',
      'Prueba ahorrar un 10%.',
      'Parece poco,',
      'pero hace la diferencia.'
    ]
  );

  assert.deepEqual(
    groups.map((group) => [group.startMs, group.endMs]),
    [
      [660, 1560],
      [1560, 3440],
      [3440, 5780],
      [5780, 6940],
      [6940, 7920]
    ]
  );

  assertIntegrity(alejandroWords, groups);
});

test('segments Valentina narration into meaningful groups', () => {
  const groups = segmentSubtitles(valentinaWords);

  assert.deepEqual(
    groups.map((group) => group.text),
    [
      'Sientes que tu dinero desaparece',
      'apenas recibes tu sueldo?',
      'El problema no siempre es cuánto ganas,',
      'sino cómo administras lo que tienes.',
      'Imagina que ganas 500 dólares al mes.',
      'Si ahorras solamente el 10%,',
      'estarías guardando 50 dólares cada mes.',
      'En un año tendrías 600 dólares ahorrados.',
      'No necesitas esperar a ganar más dinero',
      'para empezar a construir tu futuro financiero.',
      'Comienza con pequeños cambios,',
      'sé constante',
      'y toma el control de tus finanzas.',
      'Síguenos para aprender más.'
    ]
  );

  assertIntegrity(valentinaWords, groups);
});

test('does not combine independent sentences', () => {
  const words = createWords('Hola. Adiós.', [0, 600], 1200);

  const groups = segmentSubtitles(words);

  assert.deepEqual(
    groups.map((group) => group.text),
    ['Hola.', 'Adiós.']
  );

  assertIntegrity(words, groups);
});

test('preserves decimal amounts and percentages', () => {
  const words = createWords(
    'Ahorrá 12,5% de tus ingresos.',
    [0, 400, 1000, 1200, 1400],
    2400
  );

  const groups = segmentSubtitles(words);

  assert.deepEqual(
    groups.map((group) => group.text),
    ['Ahorrá 12,5% de tus ingresos.']
  );

  assertIntegrity(words, groups);
});

test('preserves long temporal gaps between groups', () => {
  const words: TranscriptionWord[] = [
    { text: 'Primero', startMs: 0, endMs: 500 },
    { text: 'ahorrá', startMs: 500, endMs: 900 },
    { text: 'después', startMs: 1800, endMs: 2300 },
    { text: 'invertí.', startMs: 2300, endMs: 2900 }
  ];

  const groups = segmentSubtitles(words);

  assert.deepEqual(
    groups.map((group) => group.text),
    ['Primero ahorrá', 'después invertí.']
  );

  assert.equal(groups[0]!.endMs, 900);
  assert.equal(groups[1]!.startMs, 1800);

  assertIntegrity(words, groups);
});

test('supports a single word', () => {
  const words = createWords('Gracias.', [200], 1200);

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 1);
  assertIntegrity(words, groups);
});

test('preserves an individual word exceeding the character limit', () => {
  const words = createWords('a'.repeat(60), [0], 2000);

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 1);
  assertIntegrity(words, groups);
});

test('respects the character limit for ordinary groups', () => {
  const groups = segmentSubtitles(valentinaWords);

  assert.ok(groups.every((group) => group.text.length <= 48));
});

test('rejects empty input', () => {
  assert.throws(() => segmentSubtitles([]), /No subtitle words/);
});

test('rejects invalid word timestamps', () => {
  assert.throws(
    () => segmentSubtitles([{ text: 'Hola', startMs: 500, endMs: 200 }]),
    /Invalid subtitle word/
  );
});

test('rejects overlapping word timestamps', () => {
  assert.throws(
    () =>
      segmentSubtitles([
        { text: 'Hola', startMs: 0, endMs: 500 },
        { text: 'mundo', startMs: 400, endMs: 900 }
      ]),
    /Invalid subtitle word/
  );
});

test('rejects empty word text', () => {
  assert.throws(
    () => segmentSubtitles([{ text: '', startMs: 0, endMs: 500 }]),
    /Invalid subtitle word/
  );
});

test('produces deterministic results without modifying input', () => {
  const words = structuredClone(alejandroWords);
  const original = structuredClone(words);

  const first = segmentSubtitles(words);
  const second = segmentSubtitles(words);

  assert.deepEqual(first, second);
  assert.deepEqual(words, original);
});

test('allows continuity below the mandatory gap', () => {
  const words = [
    { text: 'tu', startMs: 0, endMs: 500 },
    { text: 'dinero', startMs: 1099, endMs: 1600 }
  ];

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 1);
  assertIntegrity(words, groups);
});

test('forces a boundary at exactly 600 ms', () => {
  const words = [
    { text: 'tu', startMs: 0, endMs: 500 },
    { text: 'dinero', startMs: 1100, endMs: 1600 }
  ];

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 2);
  assertIntegrity(words, groups);
});

test('accepts exactly 48 characters', () => {
  const text = `${'a'.repeat(23)} ${'b'.repeat(24)}`;
  const words = createWords(text, [0, 500], 1600);

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 1);
  assert.equal(groups[0]!.text.length, 48);
  assertIntegrity(words, groups);
});

test('splits ordinary groups exceeding 48 characters', () => {
  const text = `${'a'.repeat(24)} ${'b'.repeat(24)}`;
  const words = createWords(text, [0, 500], 1600);

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 2);
  assertIntegrity(words, groups);
});

test('preserves common Spanish abbreviations', () => {
  const words = createWords('Dr. Pérez', [0, 500], 1600);

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 1);
  assertIntegrity(words, groups);
});

test('recognizes sentence endings inside brackets', () => {
  const words = createWords('[Hola.] Bien', [0, 500], 1600);

  const groups = segmentSubtitles(words);

  assert.equal(groups.length, 2);
  assertIntegrity(words, groups);
});

test('preserves accented text and punctuation', () => {
  const text = '¿Cómo estás? ¡Muy bien!';
  const words = createWords(text, [0, 400, 900, 1300], 1800);

  const groups = segmentSubtitles(words);

  assert.deepEqual(
    groups.map((group) => group.text),
    ['¿Cómo estás?', '¡Muy bien!']
  );

  assertIntegrity(words, groups);
});

test('preserves a word longer than the preferred duration', () => {
  const words = createWords('Extraordinario.', [0], 5000);

  const groups = segmentSubtitles(words);

  assert.equal(groups[0]!.endMs, 5000);
  assertIntegrity(words, groups);
});

test('preserves very short valid intervals', () => {
  const words = createWords('y el dinero', [0, 34, 68], 102);

  assertIntegrity(words, segmentSubtitles(words));
});

test('rejects negative timestamps', () => {
  assert.throws(
    () => segmentSubtitles([{ text: 'Hola', startMs: -1, endMs: 500 }]),
    /Invalid subtitle word/
  );
});

test('rejects fractional timestamps', () => {
  assert.throws(
    () => segmentSubtitles([{ text: 'Hola', startMs: 0.5, endMs: 500 }]),
    /Invalid subtitle word/
  );
});

test('rejects leading whitespace', () => {
  assert.throws(
    () => segmentSubtitles([{ text: ' Hola', startMs: 0, endMs: 500 }]),
    /Invalid subtitle word/
  );
});

test('segments long input without losing words', () => {
  const words = Array.from({ length: 1000 }, (_, index) => ({
    text: index % 10 === 9 ? 'dinero.' : 'dinero',
    startMs: index * 200,
    endMs: (index + 1) * 200
  }));

  const groups = segmentSubtitles(words);

  assertIntegrity(words, groups);
  assert.ok(groups.every((group) => group.text.length <= 48));
});
