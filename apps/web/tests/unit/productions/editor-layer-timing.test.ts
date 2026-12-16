import type {
  CompositionShapeElement,
  CompositionVideoElement,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  clampLayerTimingValue,
  getSceneLayerTimingBounds,
  updateSceneLayerTiming,
  type LayerTimingChange,
  type LayerTimingUpdateResult
} from '@/features/productions/editor-layer-timing';

const sceneId = '550e8400-e29b-41d4-a716-446655440001';

const elementId = '550e8400-e29b-41d4-a716-446655440002';

const resourceId = '550e8400-e29b-41d4-a716-446655440003';

const secondSceneId = '550e8400-e29b-41d4-a716-446655440004';

const secondElementId = '550e8400-e29b-41d4-a716-446655440005';

const element: CompositionShapeElement = {
  id: elementId,
  name: 'Rectángulo',
  type: 'SHAPE',
  transform: {
    x: 100,
    y: 100,
    width: 300,
    height: 200,
    rotation: 0
  },
  opacity: 1,
  visible: true,
  properties: {
    shape: 'RECTANGLE',
    fillColor: '#336699',
    stroke: null,
    cornerRadius: 0
  }
};

function createComposition(): TemporalCompositionDocument {
  const composition = createInitialComposition(
    {
      contentType: 'REEL',
      mode: 'TEMPORAL'
    },
    () => sceneId
  );

  if (composition.mode !== 'TEMPORAL') {
    throw new Error('Expected temporal composition.');
  }

  return {
    ...composition,
    scenes: [
      {
        id: sceneId,
        name: 'Escena 1',
        durationMs: 5000,
        layers: [
          {
            element: structuredClone(element),
            startMs: 1000,
            durationMs: 2000
          }
        ]
      },
      {
        id: secondSceneId,
        name: 'Escena 2',
        durationMs: 5000,
        layers: [
          {
            element: {
              ...structuredClone(element),
              id: secondElementId
            },
            startMs: 0,
            durationMs: 5000
          }
        ]
      }
    ]
  };
}

function createVideoComposition(): TemporalCompositionDocument {
  const composition = createComposition();

  const video: CompositionVideoElement = {
    ...structuredClone(element),
    type: 'VIDEO',
    properties: {
      resourceId,
      fit: 'CONTAIN',
      sourceStartMs: 500,
      audioGain: 1
    }
  };

  composition.resources = [
    {
      id: resourceId,
      assetFileId: null,
      name: 'Video de prueba',
      checksum: 'a'.repeat(64),
      mediaType: 'VIDEO',
      durationMs: 4000
    }
  ];

  composition.scenes[0].layers[0].element = video;

  return composition;
}

function update(
  composition: TemporalCompositionDocument,
  change: LayerTimingChange
) {
  return updateSceneLayerTiming(composition, sceneId, elementId, change);
}

function unwrap(result: LayerTimingUpdateResult): TemporalCompositionDocument {
  if (!result.ok) {
    throw new Error(result.message);
  }

  return result.composition;
}

describe('Editor layer timing', () => {
  it('isolates mutable element fixtures between compositions', () => {
    const first = createComposition();

    const firstElement = first.scenes[0].layers[0].element;

    firstElement.locked = true;
    firstElement.transform.x = 999;

    const second = createComposition();
    const video = createVideoComposition();

    expect(firstElement.locked).toBe(true);

    expect(second.scenes[0].layers[0].element.locked).not.toBe(true);
    expect(second.scenes[1].layers[0].element.locked).not.toBe(true);
    expect(video.scenes[0].layers[0].element.locked).not.toBe(true);

    expect(second.scenes[0].layers[0].element.transform.x).toBe(100);
    expect(second.scenes[1].layers[0].element.transform.x).toBe(100);
    expect(video.scenes[0].layers[0].element.transform.x).toBe(100);

    expect(second.scenes[0].layers[0].element).not.toBe(firstElement);
    expect(second.scenes[0].layers[0].element.transform).not.toBe(
      second.scenes[1].layers[0].element.transform
    );
  });

  it('calculates movement and resize boundaries', () => {
    const composition = createComposition();

    expect(
      getSceneLayerTimingBounds(composition, sceneId, elementId, 'move')
    ).toEqual({
      minMs: 0,
      maxMs: 3000,
      currentMs: 1000
    });

    expect(
      getSceneLayerTimingBounds(composition, sceneId, elementId, 'trim-start')
    ).toEqual({
      minMs: 0,
      maxMs: 2900,
      currentMs: 1000
    });

    expect(
      getSceneLayerTimingBounds(composition, sceneId, elementId, 'trim-end')
    ).toEqual({
      minMs: 1100,
      maxMs: 5000,
      currentMs: 3000
    });
  });

  it('moves an element without changing its duration or geometry', () => {
    const composition = createComposition();

    const next = unwrap(
      update(composition, {
        kind: 'move',
        valueMs: 2500
      })
    );

    expect(next.scenes[0].layers[0]).toEqual({
      element,
      startMs: 2500,
      durationMs: 2000
    });

    expect(next.scenes[1]).toEqual(composition.scenes[1]);

    expect(composition.scenes[0].layers[0].startMs).toBe(1000);
  });

  it('resizes the leading edge while preserving the end', () => {
    const next = unwrap(
      update(createComposition(), {
        kind: 'trim-start',
        valueMs: 1500
      })
    );

    expect(next.scenes[0].layers[0]).toMatchObject({
      startMs: 1500,
      durationMs: 1500
    });
  });

  it('resizes the trailing edge while preserving the start', () => {
    const next = unwrap(
      update(createComposition(), {
        kind: 'trim-end',
        valueMs: 4000
      })
    );

    expect(next.scenes[0].layers[0]).toMatchObject({
      startMs: 1000,
      durationMs: 3000
    });
  });

  it('updates both timing values atomically', () => {
    const next = unwrap(
      update(createComposition(), {
        kind: 'set-interval',
        startMs: 2000,
        durationMs: 500
      })
    );

    expect(next.scenes[0].layers[0]).toMatchObject({
      startMs: 2000,
      durationMs: 500
    });
  });

  it('preserves the original composition for unchanged timing', () => {
    const composition = createComposition();

    expect(
      unwrap(
        update(composition, {
          kind: 'move',
          valueMs: 1000
        })
      )
    ).toBe(composition);
  });

  it.each([
    -1,
    3001,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER
  ])('rejects invalid movement values: %s', (valueMs) => {
    const composition = createComposition();

    expect(
      update(composition, {
        kind: 'move',
        valueMs
      }).ok
    ).toBe(false);

    expect(composition.scenes[0].layers[0].startMs).toBe(1000);
  });

  it('rejects intervals shorter than the editing minimum', () => {
    expect(
      update(createComposition(), {
        kind: 'trim-start',
        valueMs: 2950
      }).ok
    ).toBe(false);

    expect(
      update(createComposition(), {
        kind: 'set-interval',
        startMs: 0,
        durationMs: 99
      }).ok
    ).toBe(false);
  });

  it('supports existing elements shorter than 100 milliseconds', () => {
    const composition = createComposition();

    composition.scenes[0].layers[0].durationMs = 50;

    const next = unwrap(
      update(composition, {
        kind: 'move',
        valueMs: 4000
      })
    );

    expect(next.scenes[0].layers[0]).toMatchObject({
      startMs: 4000,
      durationMs: 50
    });
  });

  it('rejects intervals outside the owning scene', () => {
    expect(
      update(createComposition(), {
        kind: 'set-interval',
        startMs: 4000,
        durationMs: 2000
      }).ok
    ).toBe(false);
  });

  it('prevents timing updates on locked elements', () => {
    const composition = createComposition();

    composition.scenes[0].layers[0].element.locked = true;

    expect(
      getSceneLayerTimingBounds(composition, sceneId, elementId, 'move')
    ).toBeNull();

    expect(
      update(composition, {
        kind: 'move',
        valueMs: 2000
      }).ok
    ).toBe(false);
  });

  it('rejects unknown elements and scenes', () => {
    const composition = createComposition();

    expect(
      updateSceneLayerTiming(composition, 'unknown', elementId, {
        kind: 'move',
        valueMs: 100
      }).ok
    ).toBe(false);

    expect(
      updateSceneLayerTiming(composition, sceneId, secondElementId, {
        kind: 'move',
        valueMs: 100
      }).ok
    ).toBe(false);
  });

  it('does not expose temporal operations for static compositions', () => {
    const composition = createInitialComposition({
      contentType: 'CAROUSEL',
      mode: 'STATIC'
    });

    expect(
      getSceneLayerTimingBounds(composition, sceneId, elementId, 'move')
    ).toBeNull();

    expect(
      updateSceneLayerTiming(composition, sceneId, elementId, {
        kind: 'move',
        valueMs: 100
      }).ok
    ).toBe(false);
  });

  it('clamps pointer values without altering the original bounds', () => {
    const bounds = {
      minMs: 100,
      maxMs: 2000,
      currentMs: 1000
    };

    expect(clampLayerTimingValue(-100, bounds)).toBe(100);
    expect(clampLayerTimingValue(3000, bounds)).toBe(2000);
    expect(clampLayerTimingValue(500.6, bounds)).toBe(501);
    expect(clampLayerTimingValue(Number.NaN, bounds)).toBe(1000);
  });

  it('preserves the video source interval when moving', () => {
    const composition = createVideoComposition();

    const next = unwrap(
      update(composition, {
        kind: 'move',
        valueMs: 2500
      })
    );

    expect(next.scenes[0].layers[0]).toMatchObject({
      startMs: 2500,
      durationMs: 2000,
      element: {
        properties: {
          sourceStartMs: 500
        }
      }
    });
  });

  it('advances the video source when trimming its leading edge', () => {
    const next = unwrap(
      update(createVideoComposition(), {
        kind: 'trim-start',
        valueMs: 1500
      })
    );

    expect(next.scenes[0].layers[0]).toMatchObject({
      startMs: 1500,
      durationMs: 1500,
      element: {
        properties: {
          sourceStartMs: 1000
        }
      }
    });
  });

  it('restores earlier video content when extending the leading edge', () => {
    const next = unwrap(
      update(createVideoComposition(), {
        kind: 'trim-start',
        valueMs: 500
      })
    );

    expect(next.scenes[0].layers[0]).toMatchObject({
      startMs: 500,
      durationMs: 2500,
      element: {
        properties: {
          sourceStartMs: 0
        }
      }
    });
  });

  it('limits leading edge extension to the available video source', () => {
    const composition = createVideoComposition();

    expect(
      getSceneLayerTimingBounds(composition, sceneId, elementId, 'trim-start')
    ).toEqual({
      minMs: 500,
      maxMs: 2900,
      currentMs: 1000
    });

    expect(
      update(composition, {
        kind: 'trim-start',
        valueMs: 499
      }).ok
    ).toBe(false);
  });

  it('limits trailing edge extension to the available video source', () => {
    const composition = createVideoComposition();

    expect(
      getSceneLayerTimingBounds(composition, sceneId, elementId, 'trim-end')
    ).toEqual({
      minMs: 1100,
      maxMs: 4500,
      currentMs: 3000
    });

    expect(
      update(composition, {
        kind: 'trim-end',
        valueMs: 4501
      }).ok
    ).toBe(false);

    const next = unwrap(
      update(composition, {
        kind: 'trim-end',
        valueMs: 4500
      })
    );

    expect(next.scenes[0].layers[0].durationMs).toBe(3500);

    expect(next.resources).toEqual(composition.resources);
  });

  it('validates numeric timing against the available video source', () => {
    const composition = createVideoComposition();

    const invalid = update(composition, {
      kind: 'set-interval',
      startMs: 0,
      durationMs: 4000
    });

    expect(invalid).toEqual({
      ok: false,
      message: 'El intervalo supera la duración del video original.'
    });

    const valid = unwrap(
      update(composition, {
        kind: 'set-interval',
        startMs: 0,
        durationMs: 3500
      })
    );

    expect(valid.scenes[0].layers[0]).toMatchObject({
      startMs: 0,
      durationMs: 3500,
      element: {
        properties: {
          sourceStartMs: 500
        }
      }
    });
  });
});
