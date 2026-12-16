import { describe, expect, it } from 'vitest';

import {
  convertSceneLayersToGlobalTracks,
  temporalCompositionDocumentSchema,
  type CompositionShapeElement,
  type GlobalLayerConversionResult,
  type TemporalCompositionDocument
} from '../../src/index.js';

function id(value: number): string {
  return `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;
}

function createShape(value: number): CompositionShapeElement {
  return {
    id: id(value),
    name: `Forma ${value}`,
    type: 'SHAPE',
    visible: true,
    opacity: 1,
    transform: {
      x: 100,
      y: 200,
      width: 300,
      height: 200,
      rotation: 15
    },
    properties: {
      shape: 'RECTANGLE',
      fillColor: '#336699',
      stroke: null,
      cornerRadius: 0
    }
  };
}

function createComposition(): TemporalCompositionDocument {
  return temporalCompositionDocumentSchema.parse({
    schemaVersion: 1,
    contentType: 'REEL',
    mode: 'TEMPORAL',

    canvas: {
      width: 1080,
      height: 1920,
      backgroundColor: '#FFFFFF'
    },

    timing: {
      fps: 30
    },

    output: {
      format: 'MP4'
    },

    safeArea: {
      enabled: false,
      margins: {
        top: 0,
        bottom: 0,
        left: 0,
        right: 0
      }
    },

    resources: [],

    scenes: [
      {
        id: id(1),
        name: 'Escena 1',
        durationMs: 6000,
        layers: [
          {
            element: createShape(10),
            startMs: 1000,
            durationMs: 3000
          },
          {
            element: createShape(11),
            startMs: 2000,
            durationMs: 3000
          }
        ]
      },
      {
        id: id(2),
        name: 'Escena 2',
        durationMs: 4000,
        layers: [
          {
            element: createShape(12),
            startMs: 1000,
            durationMs: 2000
          }
        ]
      }
    ],

    tracks: []
  });
}

function createTrackIdFactory() {
  let next = 100;

  return () => id(next++);
}

function unwrap(
  result: GlobalLayerConversionResult
): TemporalCompositionDocument {
  if (!result.ok) {
    throw new Error(result.message);
  }

  return result.composition;
}

describe('Global layer conversion', () => {
  it('converts local intervals to absolute composition intervals', () => {
    const original = createComposition();

    const result = unwrap(
      convertSceneLayersToGlobalTracks(original, createTrackIdFactory())
    );

    expect(result.tracks[0]).toMatchObject({
      type: 'OVERLAY',
      items: [
        {
          element: { id: id(10) },
          startMs: 1000,
          durationMs: 3000
        },
        {
          element: { id: id(12) },
          startMs: 7000,
          durationMs: 2000
        }
      ]
    });
  });

  it('preserves stacking order while reusing compatible rows', () => {
    const result = unwrap(
      convertSceneLayersToGlobalTracks(
        createComposition(),
        createTrackIdFactory()
      )
    );

    expect(result.tracks).toHaveLength(2);

    expect(result.tracks[0]).toMatchObject({
      id: id(100),
      type: 'OVERLAY',
      items: [{ element: { id: id(10) } }, { element: { id: id(12) } }]
    });

    expect(result.tracks[1]).toMatchObject({
      id: id(101),
      type: 'OVERLAY',
      items: [{ element: { id: id(11) } }]
    });
  });

  it('preserves scene identity duration and the original document', () => {
    const original = createComposition();

    const snapshot = structuredClone(original);

    const result = unwrap(
      convertSceneLayersToGlobalTracks(original, createTrackIdFactory())
    );

    expect(result.scenes).toEqual(
      snapshot.scenes.map((scene) => ({
        ...scene,
        layers: []
      }))
    );

    expect(original).toEqual(snapshot);
    expect(result.canvas).toEqual(snapshot.canvas);
    expect(result.resources).toEqual(snapshot.resources);

    expect(temporalCompositionDocumentSchema.safeParse(result).success).toBe(
      true
    );
  });

  it('preserves visual properties visibility and locks', () => {
    const original = createComposition();

    const element = original.scenes[0].layers[0].element;

    element.locked = true;
    element.visible = false;
    element.opacity = 0.5;

    const result = unwrap(
      convertSceneLayersToGlobalTracks(original, createTrackIdFactory())
    );

    expect(result.tracks[0]).toMatchObject({
      items: [{ element }, { element: original.scenes[1].layers[0].element }]
    });
  });

  it('preserves existing global tracks and their absolute intervals', () => {
    const original = createComposition();

    original.tracks.push({
      id: id(50),
      name: 'Superposición existente',
      type: 'OVERLAY',
      enabled: true,
      items: [
        {
          element: createShape(51),
          startMs: 4000,
          durationMs: 4000
        }
      ]
    });

    const existing = structuredClone(original.tracks);

    const result = unwrap(
      convertSceneLayersToGlobalTracks(original, createTrackIdFactory())
    );

    expect(result.tracks).toHaveLength(3);
    expect(result.tracks.slice(2)).toEqual(existing);
  });

  it('preserves the video source interval and resource reference', () => {
    const original = createComposition();

    original.resources.push({
      id: id(70),
      assetFileId: null,
      name: 'Video de prueba',
      checksum: 'a'.repeat(64),
      mediaType: 'VIDEO',
      durationMs: 5000
    });

    const video = {
      ...createShape(12),
      type: 'VIDEO' as const,
      properties: {
        resourceId: id(70),
        fit: 'CONTAIN' as const,
        sourceStartMs: 500,
        audioGain: 1
      }
    };

    original.scenes[1].layers[0].element = video;

    const result = unwrap(
      convertSceneLayersToGlobalTracks(original, createTrackIdFactory())
    );

    expect(result.tracks[0]).toMatchObject({
      items: [
        { element: { id: id(10) } },
        {
          element: video,
          startMs: 7000,
          durationMs: 2000
        }
      ]
    });

    expect(result.resources).toEqual(original.resources);
  });

  it('returns the same document when no local layers exist', () => {
    const original = createComposition();

    const converted = unwrap(
      convertSceneLayersToGlobalTracks(original, createTrackIdFactory())
    );

    const result = unwrap(
      convertSceneLayersToGlobalTracks(converted, () => {
        throw new Error('No track identifiers should be created.');
      })
    );

    expect(result).toBe(converted);
  });

  it('rejects duplicate track identifiers without modifying the input', () => {
    const original = createComposition();

    const snapshot = structuredClone(original);

    const result = convertSceneLayersToGlobalTracks(original, () => id(100));

    expect(result.ok).toBe(false);
    expect(original).toEqual(snapshot);
  });

  it('rejects track identifiers colliding with existing elements', () => {
    const original = createComposition();

    const result = convertSceneLayersToGlobalTracks(original, () => id(10));

    expect(result.ok).toBe(false);
  });

  it('rejects an invalid original composition', () => {
    const original = createComposition();

    original.scenes[0].layers[0].durationMs = 10000;

    const result = convertSceneLayersToGlobalTracks(
      original,
      createTrackIdFactory()
    );

    expect(result).toEqual({
      ok: false,
      message: 'La composición original no es válida.'
    });
  });
});
