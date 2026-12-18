import { describe, expect, it } from 'vitest';

import {
  evaluateCompositionVisualFrame,
  temporalCompositionDocumentSchema,
  type CompositionShapeElement,
  type TemporalCompositionDocument,
  type CompositionTemporalElement,
  type CompositionTemporalLayer,
  type CompositionVideoElement
} from '../../src/index.js';

function id(value: number): string {
  return `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;
}

function createShape(
  value: number,
  flags: Partial<
    Pick<CompositionShapeElement, 'visible' | 'locked' | 'opacity'>
  > = {}
): CompositionShapeElement {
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
    },
    ...flags
  };
}

function createVideo(value: number): CompositionVideoElement {
  return {
    ...createShape(value),
    name: `Video ${value}`,
    type: 'VIDEO',
    properties: {
      resourceId: id(200),
      fit: 'COVER',
      sourceStartMs: 1500,
      audioGain: 1
    }
  };
}

function layer(
  element: CompositionTemporalElement,
  startMs: number,
  durationMs: number
): CompositionTemporalLayer {
  return {
    element,
    startMs,
    durationMs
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

    resources: [
      {
        id: id(200),
        assetFileId: null,
        name: 'Video',
        checksum: 'a'.repeat(64),
        mediaType: 'VIDEO',
        durationMs: 10000
      },
      {
        id: id(201),
        assetFileId: null,
        name: 'Audio',
        checksum: 'b'.repeat(64),
        mediaType: 'AUDIO',
        durationMs: 12000
      }
    ],

    scenes: [
      {
        id: id(1),
        name: 'Escena 1',
        durationMs: 5000,
        layers: [
          layer(createShape(10, { locked: true }), 1000, 3000),
          layer(createShape(11), 2000, 2000),
          layer(createShape(12, { visible: false }), 0, 5000),
          layer(createShape(13, { opacity: 0 }), 2000, 1000)
        ]
      },
      {
        id: id(2),
        name: 'Escena 2',
        durationMs: 4000,
        layers: [layer(createShape(20), 500, 1000)]
      }
    ],

    tracks: [
      {
        id: id(100),
        name: 'Pista visual 1',
        enabled: true,
        type: 'OVERLAY',
        items: [
          layer(createVideo(30), 3500, 2500),
          layer(createShape(31), 1000, 1000)
        ]
      },
      {
        id: id(101),
        name: 'Pista visual 2',
        enabled: true,
        type: 'OVERLAY',
        items: [layer(createShape(32), 2000, 2000)]
      },
      {
        id: id(102),
        name: 'Pista desactivada',
        enabled: false,
        type: 'OVERLAY',
        items: [layer(createShape(33), 0, 9000)]
      },
      {
        id: id(103),
        name: 'Pista con elemento oculto',
        enabled: true,
        type: 'OVERLAY',
        items: [layer(createShape(34, { visible: false }), 0, 9000)]
      },
      {
        id: id(104),
        name: 'Narración',
        enabled: true,
        type: 'AUDIO',
        purpose: 'NARRATION',
        items: [
          {
            id: id(40),
            resourceId: id(201),
            startMs: 2000,
            durationMs: 3000,
            sourceStartMs: 0,
            gain: 1
          }
        ]
      }
    ]
  });
}

function frameAt(composition: TemporalCompositionDocument, timeMs: number) {
  const frame = evaluateCompositionVisualFrame(composition, timeMs);

  if (frame === null) {
    throw new Error('Expected an active visual frame.');
  }

  return frame;
}

describe('evaluateCompositionVisualFrame', () => {
  it.each([
    [0, []],
    [999, []],
    [1000, [10, 31]],
    [1999, [10, 31]],
    [2000, [10, 11, 13, 32]],
    [2999, [10, 11, 13, 32]],
    [3000, [10, 11, 32]],
    [3499, [10, 11, 32]],
    [3500, [10, 11, 30, 32]],
    [3999, [10, 11, 30, 32]],
    [4000, [30]],
    [4999, [30]],
    [5000, [30]],
    [5499, [30]],
    [5500, [20, 30]],
    [5999, [20, 30]],
    [6000, [20]],
    [6499, [20]],
    [6500, []],
    [8999, []]
  ] as const)(
    'returns the active layers in stacking order at %s ms',
    (timeMs, expectedIds) => {
      const frame = frameAt(createComposition(), timeMs);

      expect(frame.layers.map((item) => item.element.id)).toEqual(
        expectedIds.map(id)
      );
    }
  );

  it('returns the active scene and total composition duration', () => {
    const frame = frameAt(createComposition(), 5500);

    expect(frame.timeMs).toBe(5500);
    expect(frame.totalDurationMs).toBe(9000);

    expect(frame.scene).toEqual({
      sceneId: id(2),
      startMs: 5000,
      endMs: 9000,
      durationMs: 4000,
      localTimeMs: 500
    });
  });

  it('converts scene-local intervals to absolute intervals', () => {
    const frame = frameAt(createComposition(), 5750);

    expect(frame.layers[0]).toMatchObject({
      origin: {
        type: 'SCENE',
        sceneId: id(2)
      },
      element: {
        id: id(20)
      },
      globalStartMs: 5500,
      durationMs: 1000,
      offsetMs: 250
    });
  });

  it('preserves global layer timing across scene boundaries', () => {
    const composition = createComposition();

    const before = frameAt(composition, 4999);
    const after = frameAt(composition, 5000);

    expect(before.scene.sceneId).toBe(id(1));
    expect(after.scene.sceneId).toBe(id(2));

    expect(before.layers[0]).toMatchObject({
      origin: {
        type: 'OVERLAY',
        trackId: id(100)
      },
      globalStartMs: 3500,
      durationMs: 2500,
      offsetMs: 1499
    });

    expect(after.layers[0]).toMatchObject({
      origin: {
        type: 'OVERLAY',
        trackId: id(100)
      },
      globalStartMs: 3500,
      durationMs: 2500,
      offsetMs: 1500
    });
  });

  it('preserves the properties of an active video element', () => {
    const frame = frameAt(createComposition(), 5000);

    expect(frame.layers[0].element).toMatchObject({
      id: id(30),
      type: 'VIDEO',
      properties: {
        resourceId: id(200),
        fit: 'COVER',
        sourceStartMs: 1500,
        audioGain: 1
      }
    });
  });

  it('does not exclude locked or fully transparent elements', () => {
    const frame = frameAt(createComposition(), 2500);

    expect(
      frame.layers.find((item) => item.element.id === id(10))
    ).toMatchObject({
      element: {
        locked: true
      }
    });

    expect(
      frame.layers.find((item) => item.element.id === id(13))
    ).toMatchObject({
      element: {
        opacity: 0
      }
    });
  });

  it('returns a valid empty frame when no visual layer is active', () => {
    const frame = frameAt(createComposition(), 0);

    expect(frame.scene.sceneId).toBe(id(1));
    expect(frame.layers).toEqual([]);
  });

  it.each([
    -1,
    0.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    9000,
    9001
  ])('rejects invalid or unavailable time: %s', (timeMs) => {
    expect(
      evaluateCompositionVisualFrame(createComposition(), timeMs)
    ).toBeNull();
  });

  it('evaluates the composition without modifying its document', () => {
    const composition = createComposition();
    const original = structuredClone(composition);

    frameAt(composition, 1000);
    frameAt(composition, 3500);
    frameAt(composition, 5750);

    expect(composition).toEqual(original);
  });

  it('references the existing element without creating a second model', () => {
    const composition = createComposition();
    const frame = frameAt(composition, 1000);

    expect(frame.layers[0].element).toBe(
      composition.scenes[0].layers[0].element
    );
  });
});
