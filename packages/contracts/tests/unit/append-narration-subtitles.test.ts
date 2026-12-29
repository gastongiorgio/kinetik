import { describe, expect, it } from 'vitest';
import {
  splitLinkedNarration,
  appendNarrationSubtitles,
  syncNarrationSubtitles,
  editLinkedSubtitleText,
  getCompositionSubtitleDisplay,
  updateProductionDraftSchema,
  temporalCompositionDocumentSchema,
  evaluateCompositionFrame,
  type AppendNarrationSubtitlesInput,
  type CompositionAudioClip,
  type CompositionAudioResource,
  type CompositionAudioTrack
} from '../../src/index.js';

const id = (n: number) =>
  '550e8400-e29b-41d4-a716-' + String(n).padStart(12, '0');

function setup() {
  const source = {
    assetFileId: id(1),
    checksum: 'b'.repeat(64),
    durationMs: 2000
  };
  const resource: CompositionAudioResource = {
    ...source,
    id: id(2),
    name: 'Voice',
    mediaType: 'AUDIO'
  };
  const clip: CompositionAudioClip = {
    id: id(3),
    resourceId: resource.id,
    startMs: 1000,
    sourceStartMs: 0,
    durationMs: 2000,
    gain: 1
  };
  const track: CompositionAudioTrack = {
    type: 'AUDIO',
    id: id(4),
    purpose: 'NARRATION',
    name: 'Voice',
    enabled: true,
    items: [clip]
  };
  let next = 20;
  const input: AppendNarrationSubtitlesInput = {
    productionId: id(5),
    clipId: clip.id,
    createId: () => id(next++),
    name: 'Subtitles',
    composition: {
      mode: 'TEMPORAL',
      output: { format: 'MP4' },
      schemaVersion: 1,
      contentType: 'REEL',
      canvas: { width: 1080, height: 1920, backgroundColor: '#FFFFFF' },
      safeArea: {
        enabled: false,
        margins: { top: 0, bottom: 0, left: 0, right: 0 }
      },
      timing: { fps: 30 },
      resources: [resource],
      tracks: [track],
      scenes: [
        { id: id(6), name: 'A', layers: [], durationMs: 1500 },
        { id: id(7), name: 'B', layers: [], durationMs: 1500 }
      ]
    },
    result: {
      id: id(8),
      productionId: id(5),
      kind: 'SUBTITLE_GENERATION',
      createdAt: '2026-12-22T10:00:00.000Z',
      compatibilityKey: 'a'.repeat(64),
      output: {
        algorithmVersion: '1',
        transcription: {
          input: { audioAssetId: id(9), language: 'es', method: 'DTW' },
          source,
          engine: {
            id: 'whisper.cpp',
            version: 'test',
            model: 'small',
            modelChecksum: 'c'.repeat(64),
            parameters: {}
          },
          text: 'Uno dos. Tres.',
          warnings: [],
          words: [
            { text: 'Uno', startMs: 100, endMs: 400 },
            { text: 'dos.', startMs: 600, endMs: 900 },
            { text: 'Tres.', startMs: 1100, endMs: 1600 }
          ]
        },
        groups: [
          {
            text: 'Uno dos.',
            startMs: 100,
            endMs: 900,
            startWordIndex: 0,
            endWordIndexExclusive: 2
          },
          {
            text: 'Tres.',
            startMs: 1100,
            endMs: 1600,
            startWordIndex: 2,
            endWordIndexExclusive: 3
          }
        ]
      }
    },
    style: {
      transform: { x: 100, y: 1200, width: 800, height: 160, rotation: 0 },
      opacity: 1,
      textStyle: {
        fontFamily: 'Geist',
        fontSize: 48,
        fontWeight: 600,
        fontStyle: 'NORMAL',
        color: '#FFFFFF',
        alignment: 'CENTER',
        verticalAlignment: 'MIDDLE',
        lineHeight: 1.2,
        letterSpacing: 0
      }
    }
  };
  return { input, resource, clip, track };
}

function lastTrack(input: AppendNarrationSubtitlesInput) {
  const track = appendNarrationSubtitles(input).tracks.at(-1);
  if (track?.type !== 'SUBTITLE') throw new Error('Missing subtitle track');
  return track;
}

describe('appendNarrationSubtitles', () => {
  it('maps global block times and relative words across scene boundaries', () => {
    const { input } = setup();
    const doc = appendNarrationSubtitles(input);
    expect(doc.tracks[1]).toMatchObject({
      type: 'SUBTITLE',
      style: input.style,
      items: [
        {
          text: 'Uno dos.',
          startMs: 1100,
          durationMs: 800,
          words: [
            { text: 'Uno', startMs: 0, durationMs: 300 },
            { text: 'dos.', startMs: 500, durationMs: 300 }
          ]
        },
        { text: 'Tres.', startMs: 2100, durationMs: 500 }
      ]
    });
    expect(
      evaluateCompositionFrame(doc, 1100)?.subtitles[0]?.activeWordIndex
    ).toBe(0);
    expect(
      evaluateCompositionFrame(doc, 1500)?.subtitles[0]?.activeWordIndex
    ).toBeNull();
    expect(
      evaluateCompositionFrame(doc, 1600)?.subtitles[0]?.activeWordIndex
    ).toBe(1);
    expect(evaluateCompositionFrame(doc, 1900)?.subtitles).toEqual([]);
  });
  it('clips partial words at both ends without collapsing pauses', () => {
    const { input, clip } = setup();
    clip.sourceStartMs = 250;
    clip.durationMs = 500;
    expect(lastTrack(input).items).toMatchObject([
      {
        text: 'Uno dos.',
        startMs: 1000,
        durationMs: 500,
        words: [
          { startMs: 0, durationMs: 150 },
          { startMs: 350, durationMs: 150 }
        ]
      }
    ]);
  });
  it('omits words touching the edges and rebuilds the remaining text', () => {
    const { input, clip } = setup();
    clip.sourceStartMs = 400;
    clip.durationMs = 700;
    expect(lastTrack(input).items).toMatchObject([
      {
        text: 'dos.',
        startMs: 1200,
        durationMs: 300,
        words: [{ text: 'dos.', startMs: 0 }]
      }
    ]);
  });
  it('does not add empty blocks for a trim inside a pause', () => {
    const { input, clip } = setup();
    clip.sourceStartMs = 400;
    clip.durationMs = 200;
    expect(() => appendNarrationSubtitles(input)).toThrow(
      'No transcribed words'
    );
  });
  it('preserves manual edits, resources, scenes and the source result', () => {
    const { input } = setup();
    const first = appendNarrationSubtitles(input);
    const manual = first.tracks[1]!;
    if (manual.type !== 'SUBTITLE') throw new Error('Missing subtitles');
    manual.items[0]!.text = 'Manual';
    manual.style.opacity = 0.5;
    input.composition = first;
    const before = JSON.stringify(input);
    const second = appendNarrationSubtitles(input);
    expect(second.tracks).toHaveLength(3);
    expect(second.tracks.slice(0, 2)).toEqual(first.tracks);
    expect(second.scenes).toEqual(first.scenes);
    expect(second.resources).toEqual(first.resources);
    expect(JSON.stringify(input)).toBe(before);
    expect(input.style.opacity).toBe(1);
  });
  it('matches identifiers and checksums case insensitively', () => {
    const { input, resource } = setup();
    resource.assetFileId = resource.assetFileId!.toUpperCase();
    resource.checksum = resource.checksum.toUpperCase();
    input.clipId = input.clipId.toUpperCase();
    expect(lastTrack(input).items).toHaveLength(2);
  });
  it('requires the result to belong to the current production', () => {
    const { input } = setup();
    input.productionId = id(80);
    expect(() => appendNarrationSubtitles(input)).toThrow('production');
  });
  it('rejects non-narration clips', () => {
    const { input, track } = setup();
    track.purpose = 'MUSIC';
    expect(() => appendNarrationSubtitles(input)).toThrow('clip not found');
  });
  it.each([
    { assetFileId: null },
    { assetFileId: id(77) },
    { checksum: 'f'.repeat(64) },
    { durationMs: 2100 }
  ])('rejects a mismatched source %o', (change) => {
    const { input, resource } = setup();
    Object.assign(resource, change);
    expect(() => appendNarrationSubtitles(input)).toThrow('Subtitle source');
  });
  it('enforces the transcription duration when resource duration is unknown', () => {
    const { input, resource, clip } = setup();
    resource.durationMs = null;
    clip.sourceStartMs = 1;
    expect(() => appendNarrationSubtitles(input)).toThrow('Subtitle source');
  });
  it('rejects a clip that exceeds the composition instead of extending it', () => {
    const { input, clip } = setup();
    clip.startMs++;
    expect(() => appendNarrationSubtitles(input)).toThrow();
  });
  it('rejects duplicate track and block identifiers', () => {
    const { input } = setup();
    input.createId = () => id(4);
    expect(() => appendNarrationSubtitles(input)).toThrow();
  });
});

describe('Linked narration subtitles', () => {
  it('persists a split word, then moves, trims, restores and splits linked audio', () => {
    const { input, clip } = setup();
    const doc = appendNarrationSubtitles(input);
    const before = structuredClone(doc);
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE') throw new Error('Missing track');
    const sourceResult = structuredClone(input.result);
    const block = track.items[0]!;
    const edited = editLinkedSubtitleText(track, clip, block.id, [
      'U',
      'no',
      'dos.'
    ])!;
    expect(edited.items[0]).toMatchObject({
      id: block.id,
      text: 'U no dos.',
      startMs: 1100,
      durationMs: 800,
      words: [
        { text: 'U', startMs: 0, durationMs: 100 },
        { text: 'no', startMs: 100, durationMs: 200 },
        block.words[1]
      ]
    });
    expect(edited.items[1]).toEqual(track.items[1]);
    expect(edited.narrationLink?.resultId).toBe(input.result.id);
    expect(input.result).toEqual(sourceResult);
    expect(doc).toEqual(before);
    const composition = temporalCompositionDocumentSchema.parse({
      ...doc,
      tracks: [doc.tracks[0], edited]
    });
    const reopened = updateProductionDraftSchema.parse(
      JSON.parse(JSON.stringify({ composition, expectedRevision: 3 }))
    ).composition;
    if (reopened.mode !== 'TEMPORAL') throw new Error('Missing timeline');
    const frame = evaluateCompositionFrame(reopened, 1250)?.subtitles[0];
    expect(frame?.activeWordIndex).toBe(1);
    expect(
      getCompositionSubtitleDisplay(
        edited.items[0]!,
        { presentation: 'WORD_BY_WORD' },
        1
      )
    ).toEqual({ text: 'no' });
    expect(
      getCompositionSubtitleDisplay(
        edited.items[0]!,
        { presentation: 'KARAOKE' },
        1
      )
    ).toMatchObject({ text: 'U no dos.', highlight: { start: 2, end: 4 } });
    const trimmed = { ...clip, sourceStartMs: 400, durationMs: 1600 };
    const trimmedTracks = syncNarrationSubtitles(
      reopened.tracks,
      clip,
      trimmed
    )!;
    expect(trimmedTracks[1]).toMatchObject({
      items: [{ text: 'dos.' }, { text: 'Tres.' }]
    });
    const restored = syncNarrationSubtitles(trimmedTracks, trimmed, clip)!;
    expect(restored[1]).toEqual(edited);
    const moved = syncNarrationSubtitles(restored, clip, {
      ...clip,
      startMs: 0
    })!;
    expect(moved[1]).toMatchObject({
      items: [
        { text: 'U no dos.', startMs: 100 },
        { text: 'Tres.', startMs: 1100 }
      ]
    });
    let next = 100;
    const split = splitLinkedNarration({
      composition,
      clipId: clip.id,
      atMs: 2000,
      createId: () => id(next++)
    });
    expect(split.tracks[1]).toMatchObject({ items: [{ text: 'U no dos.' }] });
    expect(split.tracks[2]).toMatchObject({ items: [{ text: 'Tres.' }] });
  });

  it('recovers hidden and partially clipped words without undoing edited text', () => {
    const { input, clip } = setup();
    clip.sourceStartMs = 250;
    clip.durationMs = 500;
    const doc = appendNarrationSubtitles(input);
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE') throw new Error('Missing track');
    const edited = editLinkedSubtitleText(track, clip, track.items[0]!.id, [
      'U',
      'no',
      'dos.'
    ])!;
    expect(edited.items[0]).toMatchObject({
      text: 'U no dos.',
      startMs: 1000,
      durationMs: 500
    });
    expect(edited.items[0]!.words[2]).toEqual(track.items[0]!.words[1]);
    const restored = syncNarrationSubtitles([doc.tracks[0]!, edited], clip, {
      ...clip,
      sourceStartMs: 0,
      durationMs: 2000
    })!;
    expect(restored[1]).toMatchObject({
      items: [
        { text: 'U no dos.', startMs: 1100, durationMs: 800 },
        { text: 'Tres.', startMs: 2100 }
      ],
      narrationLink: {
        groups: [
          {
            words: [
              { text: 'U', startMs: 100 },
              { text: 'no' },
              { text: 'dos.', startMs: 600, durationMs: 300 }
            ]
          },
          { words: [{ text: 'Tres.', startMs: 1100, durationMs: 500 }] }
        ]
      }
    });
  });

  it('keeps prior one-to-one corrections in other blocks and refuses ambiguous legacy data', () => {
    const { input, clip } = setup();
    const track = lastTrack(input);
    track.items[1]!.text = 'Tres!';
    const edited = editLinkedSubtitleText(track, clip, track.items[0]!.id, [
      'Uno',
      'y',
      'dos.'
    ])!;
    expect(edited.items[1]).toMatchObject({
      text: 'Tres!',
      words: [{ text: 'Tres!' }]
    });
    track.items[1]!.text = 'Otra palabra';
    expect(
      editLinkedSubtitleText(track, clip, track.items[0]!.id, [
        'Uno',
        'y',
        'dos.'
      ])
    ).toBeNull();
  });

  it('persists source words outside the trimmed interval through draft serialization', () => {
    const { input, clip } = setup();
    clip.sourceStartMs = 500;
    clip.durationMs = 500;
    const composition = appendNarrationSubtitles(input);
    const draft = updateProductionDraftSchema.parse(
      JSON.parse(JSON.stringify({ composition, expectedRevision: 3 }))
    );
    expect(draft.composition).toEqual(composition);
    expect(composition.tracks[1]).toMatchObject({
      narrationLink: {
        clipId: clip.id,
        resultId: input.result.id,
        groups: [
          { words: [{ text: 'Uno' }, { text: 'dos.' }] },
          { words: [{ text: 'Tres.' }] }
        ]
      },
      items: [{ text: 'dos.' }]
    });
  });

  it('keeps previously unlinked subtitle tracks editable', () => {
    const { input, clip } = setup();
    const doc = appendNarrationSubtitles(input);
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE') throw new Error('Missing track');
    delete track.narrationLink;
    expect(temporalCompositionDocumentSchema.parse(doc)).toEqual(doc);
    expect(
      syncNarrationSubtitles(doc.tracks, clip, { ...clip, startMs: 0 })?.[1]
    ).toEqual(track);
  });

  it.each([
    { clipId: id(77) },
    { assetFileId: id(77) },
    { checksum: 'f'.repeat(64) },
    { durationMs: 1500 }
  ])('rejects stale link %o', (change) => {
    const { input } = setup();
    const doc = appendNarrationSubtitles(input);
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE' || !track.narrationLink)
      throw new Error('Missing link');
    Object.assign(track.narrationLink, change);
    expect(temporalCompositionDocumentSchema.safeParse(doc).success).toBe(
      false
    );
  });

  it('preserves free text and relative word timing on a move', () => {
    const { input, clip } = setup();
    const doc = appendNarrationSubtitles(input);
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE') throw new Error('Missing track');
    track.items[0]!.text = 'Mi propia frase editada';
    const moved = syncNarrationSubtitles(doc.tracks, clip, {
      ...clip,
      startMs: 200
    });
    expect(moved?.[1]).toMatchObject({
      items: [
        {
          text: 'Mi propia frase editada',
          startMs: 300,
          words: track.items[0]!.words
        },
        { startMs: 1300 }
      ]
    });
    expect(track.items[0]!.startMs).toBe(1100);
  });

  it('recovers corrected words and stable block ids after trimming to silence', () => {
    const { input, clip } = setup();
    const doc = appendNarrationSubtitles(input);
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE') throw new Error('Missing track');
    track.items[0]!.text = 'Una dos.';
    track.style.opacity = 0.4;
    const silent = { ...clip, sourceStartMs: 400, durationMs: 200 };
    const trimmed = syncNarrationSubtitles(doc.tracks, clip, silent)!;
    expect(trimmed[1]).toMatchObject({ items: [] });
    const restored = syncNarrationSubtitles(
      JSON.parse(JSON.stringify(trimmed)),
      silent,
      clip
    );
    expect(restored?.[1]).toMatchObject({
      style: track.style,
      items: [
        {
          id: track.items[0]!.id,
          text: 'Una dos.',
          words: [{ text: 'Una' }, { text: 'dos.' }]
        },
        track.items[1]
      ]
    });
  });

  it('declines an ambiguous trim rather than overwriting manual text', () => {
    const { input, clip } = setup();
    const doc = appendNarrationSubtitles(input);
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE') throw new Error('Missing track');
    track.items[0]!.text = 'Cambio de varias palabras';
    expect(
      syncNarrationSubtitles(doc.tracks, clip, { ...clip, durationMs: 350 })
    ).toBeNull();
    expect(track.items[0]!.text).toBe('Cambio de varias palabras');
  });
});

describe('splitLinkedNarration', () => {
  function prepare() {
    const { input } = setup();
    const composition = appendNarrationSubtitles(input);
    return {
      composition,
      clipId: input.clipId,
      createId: input.createId,
      atMs: 1500
    };
  }

  it('preserves audio continuity and existing silence without shifting the scene', () => {
    const args = prepare();
    const original = structuredClone(args.composition);
    const next = splitLinkedNarration(args);
    expect(args.composition).toEqual(original);
    expect(next.scenes).toEqual(original.scenes);
    expect(next.resources).toEqual(original.resources);
    expect(next.tracks[0]).toMatchObject({
      items: [
        { id: args.clipId, startMs: 1000, sourceStartMs: 0, durationMs: 500 },
        { startMs: 1500, sourceStartMs: 500, durationMs: 1500 }
      ]
    });
    for (const time of [1000, 1399, 1400, 1499, 1500, 1599, 1600, 2999]) {
      const frame = evaluateCompositionFrame(next, time)!;
      expect(frame.audioClips.map((item) => item.sourceTimeMs)).toEqual([
        time - 1000
      ]);
    }
    expect(next.tracks[1]).toMatchObject({
      items: [{ text: 'Uno', startMs: 1100, durationMs: 300 }]
    });
    expect(next.tracks[2]).toMatchObject({
      items: [
        { text: 'dos.', startMs: 1600 },
        { text: 'Tres.', startMs: 2100 }
      ]
    });
  });

  it.each([1400, 1600, 1900, 2100])(
    'keeps each word exactly once at boundary %i',
    (atMs) => {
      const doc = splitLinkedNarration({ ...prepare(), atMs });
      expect(
        doc.tracks.flatMap((t) =>
          t.type === 'SUBTITLE'
            ? t.items.flatMap((b) => b.words.map((w) => w.text))
            : []
        )
      ).toEqual(['Uno', 'dos.', 'Tres.']);
    }
  );

  it('uses the source offset of a previously trimmed clip', () => {
    const { input, clip } = setup();
    clip.sourceStartMs = 300;
    clip.durationMs = 1500;
    const next = splitLinkedNarration({
      composition: appendNarrationSubtitles(input),
      clipId: clip.id,
      atMs: 1700,
      createId: input.createId
    });
    expect(next.tracks[0]).toMatchObject({
      items: [
        { sourceStartMs: 300, durationMs: 700 },
        { sourceStartMs: 1000, durationMs: 800 }
      ]
    });
    expect(next.tracks[2]).toMatchObject({
      items: [{ text: 'Tres.', startMs: 1800 }]
    });
  });

  it('allows independent moves after reopening and keeps corrections', () => {
    const args = prepare();
    const sub = args.composition.tracks[1]!;
    if (sub.type !== 'SUBTITLE') throw new Error('Missing captions');
    args.composition.scenes[1]!.durationMs += 500;
    sub.items[0]!.text = 'Una vez.';
    sub.style.opacity = 0.6;
    const doc = temporalCompositionDocumentSchema.parse(
      JSON.parse(JSON.stringify(splitLinkedNarration(args)))
    );
    const [audio, left, right] = doc.tracks;
    if (audio?.type !== 'AUDIO' || right?.type !== 'SUBTITLE')
      throw new Error('Missing tracks');
    const clip = audio.items[1]!;
    expect(right.narrationLink?.clipId).toBe(clip.id);
    expect(right.style).toEqual(sub.style);
    const moved = syncNarrationSubtitles(doc.tracks, clip, {
      ...clip,
      startMs: 1600
    })!;
    expect(moved[1]).toEqual(left);
    expect(moved[2]).toMatchObject({
      items: [
        { text: 'vez.', startMs: 1700 },
        { text: 'Tres.', startMs: 2200 }
      ]
    });
  });

  it('splits the second fragment again without losing words or sharing clip ids', () => {
    const args = prepare();
    const first = splitLinkedNarration(args);
    const audio = first.tracks[0]!;
    if (audio.type !== 'AUDIO') throw new Error('Missing narration');
    const next = splitLinkedNarration({
      ...args,
      composition: first,
      clipId: audio.items[1]!.id,
      atMs: 2000
    });
    const clips = next.tracks[0]!;
    if (clips.type !== 'AUDIO') throw new Error('Missing narration');
    const captions = next.tracks.filter((t) => t.type === 'SUBTITLE');
    expect(captions.map((t) => t.narrationLink?.clipId)).toEqual(
      clips.items.map((c) => c.id)
    );
    expect(captions.map((t) => t.items.map((item) => item.text))).toEqual([
      ['Uno'],
      ['dos.'],
      ['Tres.']
    ]);
  });

  it('preserves insertion identity through repeated cuts and JSON round trips', () => {
    const args = prepare();
    const track = args.composition.tracks[0]!;
    if (track.type !== 'AUDIO') throw new Error('Missing narration');
    track.items[0]!.narrationInsertionId = args.clipId;
    const first = splitLinkedNarration(args);
    const audio = first.tracks[0]!;
    if (audio.type !== 'AUDIO') throw new Error('Missing audio');
    const next = splitLinkedNarration({
      ...args,
      composition: first,
      clipId: audio.items[1]!.id,
      atMs: 2000
    });
    const restored = temporalCompositionDocumentSchema.parse(
      JSON.parse(JSON.stringify(next))
    );
    const clips = restored.tracks[0]!;
    if (clips.type !== 'AUDIO') throw new Error('Missing clips');
    expect(clips.items.map((c) => c.narrationInsertionId)).toEqual([
      args.clipId,
      args.clipId,
      args.clipId
    ]);
    expect(new Set(clips.items.map((c) => c.id)).size).toBe(3);
  });
  it('never infers an insertion for legacy clips', () => {
    const doc = splitLinkedNarration(prepare());
    const track = doc.tracks[0]!;
    if (track.type !== 'AUDIO') throw new Error('Missing audio');
    for (const clip of track.items)
      expect(clip).not.toHaveProperty('narrationInsertionId');
  });
  it('protects ambiguous edits', () => {
    const args = prepare();
    const sub = args.composition.tracks[1]!;
    if (sub.type !== 'SUBTITLE') throw new Error('Missing captions');
    sub.items[0]!.text = 'Una frase distinta';
    expect(() => splitLinkedNarration(args)).toThrow('manual subtitle edits');
  });

  it('rejects a cut inside a word', () => {
    expect(() => splitLinkedNarration({ ...prepare(), atMs: 1700 })).toThrow(
      'inside a transcribed word'
    );
  });

  it.each([1000, 3000, 1499.5])('rejects invalid cut %i', (atMs) => {
    expect(() => splitLinkedNarration({ ...prepare(), atMs })).toThrow(
      'strictly inside'
    );
  });

  it('requires a link to check the word boundaries', () => {
    const args = prepare();
    args.composition.tracks.pop();
    expect(() => splitLinkedNarration(args)).toThrow(
      'Linked subtitles required'
    );
  });
});
