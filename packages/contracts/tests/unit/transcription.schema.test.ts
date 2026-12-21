import { describe, expect, it } from 'vitest';

import {
  compositionSubtitleBlockSchema,
  subtitleGroupSchema,
  subtitleSegmentationResultSchema,
  transcriptionInputSchema,
  transcriptionResultSchema,
  transcriptionWordSchema
} from '../../src/index.js';

const audioAssetId = '550e8400-e29b-41d4-a716-446655440000';
const assetFileId = '550e8400-e29b-41d4-a716-446655440001';

const input = {
  audioAssetId,
  language: 'es',
  method: 'DTW'
};

const words = [
  { text: 'Organizá', startMs: 100, endMs: 450 },
  { text: 'tus', startMs: 450, endMs: 650 },
  { text: 'gastos.', startMs: 650, endMs: 1200 },
  { text: 'Ahorrá', startMs: 1600, endMs: 2000 },
  { text: 'hoy.', startMs: 2100, endMs: 2600 }
];

const transcription = {
  input,
  source: {
    assetFileId,
    checksum: 'a'.repeat(64),
    durationMs: 3000
  },
  engine: {
    id: 'whisper.cpp',
    version: 'example-version',
    model: 'small',
    modelChecksum: 'b'.repeat(64),
    parameters: { threads: 8, gpu: false }
  },
  text: 'Organizá tus gastos. Ahorrá hoy.',
  words,
  warnings: []
};

const groups = [
  {
    text: 'Organizá tus gastos.',
    startMs: 100,
    endMs: 1200,
    startWordIndex: 0,
    endWordIndexExclusive: 3
  },
  {
    text: 'Ahorrá hoy.',
    startMs: 1600,
    endMs: 2600,
    startWordIndex: 3,
    endWordIndexExclusive: 5
  }
];

const segmentation = {
  transcription,
  algorithmVersion: '1',
  groups
};

function expectInvalidWord(patch: Partial<(typeof words)[number]>): void {
  expect(
    transcriptionResultSchema.safeParse({
      ...transcription,
      words: [words[0], { ...words[1], ...patch }, ...words.slice(2)]
    }).success
  ).toBe(false);
}

describe('transcription input contracts', () => {
  it('defaults to Spanish and DTW', () => {
    expect(transcriptionInputSchema.parse({ audioAssetId })).toEqual(input);
  });

  it('accepts conventional alignment and another language explicitly', () => {
    const request = {
      audioAssetId,
      method: 'CONVENTIONAL',
      language: 'en'
    };

    expect(transcriptionInputSchema.parse(request)).toEqual(request);
  });

  it.each([
    { audioAssetId: 'invalid' },
    { language: 'es-419' },
    { language: '' },
    { method: 'AUTOMATIC' },
    { path: 'audio.wav' },
    { checksum: 'a'.repeat(64) },
    { engine: 'unapproved' }
  ])('rejects invalid input: %j', (patch) => {
    expect(
      transcriptionInputSchema.safeParse({
        ...input,
        ...patch
      }).success
    ).toBe(false);
  });
});

describe('transcription results', () => {
  it('accepts words with adjacent intervals, pauses and unused source time', () => {
    expect(transcriptionResultSchema.parse(transcription)).toEqual(
      transcription
    );
  });

  it('accepts an explicitly selected conventional result', () => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        input: { ...input, method: 'CONVENTIONAL' }
      }).success
    ).toBe(true);
  });

  it('requires the effective method and language in a result', () => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        input: { audioAssetId }
      }).success
    ).toBe(false);
  });

  it.each([
    { text: '' },
    { text: '  ' },
    { text: 'dos palabras' },
    { startMs: -1 },
    { startMs: 1.5 },
    { startMs: 450, endMs: 450 },
    { startMs: 451, endMs: 450 },
    { endMs: Number.MAX_SAFE_INTEGER + 1 }
  ])('rejects invalid word: %j', (patch) => {
    expect(
      transcriptionWordSchema.safeParse({
        ...words[0],
        ...patch
      }).success
    ).toBe(false);
  });

  it('rejects overlapping words', () => expectInvalidWord({ startMs: 449 }));

  it('rejects words outside the source duration', () =>
    expectInvalidWord({ endMs: 3001 }));

  it('rejects output with words out of order', () => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        words: [...words].reverse()
      }).success
    ).toBe(false);
  });

  it('rejects output with missing or modified text', () => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        text: 'Organizá gastos. Ahorrá hoy.'
      }).success
    ).toBe(false);

    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        words: []
      }).success
    ).toBe(false);
  });

  it('preserves punctuation, quantities and percentages', () => {
    const numericWords = [
      { text: '1.250', startMs: 0, endMs: 200 },
      { text: 'pesos', startMs: 200, endMs: 400 },
      { text: 'y', startMs: 400, endMs: 500 },
      { text: '12,5', startMs: 500, endMs: 700 },
      { text: '%.', startMs: 700, endMs: 1000 }
    ];

    const value = {
      ...transcription,
      words: numericWords,
      text: '1.250 pesos y 12,5 %.'
    };

    expect(transcriptionResultSchema.parse(value)).toEqual(value);
  });

  it.each([
    { assetFileId: 'invalid' },
    { checksum: 'invalid' },
    { durationMs: 0 },
    { path: 'source.mp3' }
  ])('rejects invalid source identity: %j', (source) => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        source: { ...transcription.source, ...source }
      }).success
    ).toBe(false);
  });

  it.each([
    { version: '' },
    { modelChecksum: 'invalid' },
    { parameters: { threads: {} } }
  ])('rejects invalid engine metadata: %j', (engine) => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        engine: { ...transcription.engine, ...engine }
      }).success
    ).toBe(false);
  });

  it('preserves timing warnings without a word index and with a valid index', () => {
    const value = {
      ...transcription,
      warnings: [
        {
          code: 'EMPTY_SEGMENT',
          message: 'Empty segment ignored.'
        },
        {
          code: 'TIMESTAMP_ADJUSTED',
          message: 'Timestamp adjusted.',
          wordIndex: 2
        }
      ]
    };

    expect(transcriptionResultSchema.parse(value)).toEqual(value);
  });

  it.each([
    { code: 'UNKNOWN', message: 'Invalid' },
    { code: 'SHORT_DURATION', message: '' },
    { code: 'SHORT_DURATION', message: 'Invalid', wordIndex: -1 },
    { code: 'SHORT_DURATION', message: 'Invalid', wordIndex: 5 }
  ])('rejects invalid warnings: %j', (warning) => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        warnings: [warning]
      }).success
    ).toBe(false);
  });

  it('rejects raw engine output and visual style data', () => {
    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        rawOutput: {}
      }).success
    ).toBe(false);

    expect(
      transcriptionResultSchema.safeParse({
        ...transcription,
        style: {}
      }).success
    ).toBe(false);
  });
});

describe('semantic subtitle segmentation contracts', () => {
  it('accepts groups of different lengths covering all words', () => {
    expect(subtitleSegmentationResultSchema.parse(segmentation)).toEqual(
      segmentation
    );
  });

  it('also permits a single long group without a hard word-count limit', () => {
    const value = {
      ...segmentation,
      groups: [
        {
          text: transcription.text,
          startMs: 100,
          endMs: 2600,
          startWordIndex: 0,
          endWordIndexExclusive: 5
        }
      ]
    };

    expect(subtitleSegmentationResultSchema.parse(value)).toEqual(value);
  });

  it.each([
    { startWordIndex: -1 },
    { endWordIndexExclusive: 0 },
    { startWordIndex: 3, endWordIndexExclusive: 3 },
    { startMs: 100, endMs: 100 },
    { text: '   ' }
  ])('rejects invalid groups: %j', (patch) => {
    expect(
      subtitleGroupSchema.safeParse({
        ...groups[0],
        ...patch
      }).success
    ).toBe(false);
  });

  it.each([
    { startWordIndex: 2 },
    { startWordIndex: 4 },
    { startWordIndex: -1 },
    { endWordIndexExclusive: 3.5 },
    { endWordIndexExclusive: 6 },
    { text: 'Texto distinto.' },
    { startMs: 1601 },
    { endMs: 2599 }
  ])('rejects inconsistent groups: %j', (patch) => {
    const value = {
      ...segmentation,
      groups: [groups[0], { ...groups[1], ...patch }]
    };

    expect(subtitleSegmentationResultSchema.safeParse(value).success).toBe(
      false
    );
  });

  it('rejects missing, duplicated and reordered groups', () => {
    for (const invalidGroups of [
      [],
      [groups[0]],
      [groups[1]],
      [groups[0], ...groups],
      [...groups].reverse()
    ]) {
      expect(
        subtitleSegmentationResultSchema.safeParse({
          ...segmentation,
          groups: invalidGroups
        }).success
      ).toBe(false);
    }
  });

  it('requires a versioned segmentation algorithm', () => {
    expect(
      subtitleSegmentationResultSchema.safeParse({
        ...segmentation,
        algorithmVersion: ''
      }).success
    ).toBe(false);
  });

  it('preserves transcription when segmentation is changed', () => {
    const parsed = subtitleSegmentationResultSchema.parse(segmentation);

    expect(parsed.transcription).toEqual(transcription);
  });

  it('allows groups to be represented in existing composition blocks', () => {
    const group = groups[0];

    const block = {
      id: '550e8400-e29b-41d4-a716-446655440002',
      text: group.text,
      startMs: group.startMs,
      durationMs: group.endMs - group.startMs,
      words: words
        .slice(group.startWordIndex, group.endWordIndexExclusive)
        .map((word) => ({
          text: word.text,
          startMs: word.startMs - group.startMs,
          durationMs: word.endMs - word.startMs
        }))
    };

    expect(compositionSubtitleBlockSchema.parse(block)).toEqual(block);
    expect(block.words[0].startMs).toBe(0);
  });
});
