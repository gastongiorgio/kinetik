import { describe, expect, it } from 'vitest';
import {
  appendNarrationSubtitles,
  syncNarrationSubtitles,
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
