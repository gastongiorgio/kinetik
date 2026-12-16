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
  getGlobalLayerMoveBounds,
  moveGlobalLayer,
  relocateGlobalLayer,
  getGlobalLayerTrimBounds,
  trimGlobalLayer,
  setGlobalLayerInterval,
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

describe('Global visual layer movement', () => {
  const trackId = '550e8400-e29b-41d4-a716-446655440090';

  const previousElementId = '550e8400-e29b-41d4-a716-446655440091';

  const nextElementId = '550e8400-e29b-41d4-a716-446655440092';

  function createGlobalComposition(video = false) {
    const composition = video ? createVideoComposition() : createComposition();

    const layer = structuredClone(composition.scenes[0].layers[0]);

    return {
      ...composition,
      scenes: composition.scenes.map((scene) => ({
        ...scene,
        layers: []
      })),
      tracks: [
        {
          id: trackId,
          name: 'Pista visual',
          type: 'OVERLAY' as const,
          enabled: true,
          items: [layer]
        }
      ]
    };
  }

  const targetTrackId = '550e8400-e29b-41d4-a716-446655440097';

  const createdTrackId = '550e8400-e29b-41d4-a716-446655440098';

  function createRelocationComposition() {
    const composition = createGlobalComposition();

    composition.tracks.push({
      id: targetTrackId,
      name: 'Pista de destino',
      type: 'OVERLAY',
      enabled: true,
      items: [
        {
          element: {
            ...structuredClone(element),
            id: nextElementId
          },
          startMs: 6000,
          durationMs: 2000
        }
      ]
    });

    return composition;
  }

  it('moves an element to an existing track and removes its empty origin', () => {
    const composition = createRelocationComposition();

    const snapshot = structuredClone(composition);

    const next = unwrap(
      relocateGlobalLayer(
        composition,
        trackId,
        elementId,
        {
          kind: 'existing',
          trackId: targetTrackId
        },
        2000
      )
    );

    expect(next.tracks).toHaveLength(1);

    expect(next.tracks[0]).toMatchObject({
      id: targetTrackId,
      items: [
        snapshot.tracks[1].items[0],
        {
          ...snapshot.tracks[0].items[0],
          startMs: 2000
        }
      ]
    });

    expect(next.scenes).toEqual(snapshot.scenes);
    expect(next.resources).toEqual(snapshot.resources);
    expect(composition).toEqual(snapshot);
  });

  it('preserves the source track when it still contains other elements', () => {
    const composition = createRelocationComposition();

    composition.tracks[0].items.push({
      element: {
        ...structuredClone(element),
        id: previousElementId
      },
      startMs: 0,
      durationMs: 500
    });

    const next = unwrap(
      relocateGlobalLayer(
        composition,
        trackId,
        elementId,
        {
          kind: 'existing',
          trackId: targetTrackId
        },
        2000
      )
    );

    expect(next.tracks).toHaveLength(2);

    expect(next.tracks[0]).toMatchObject({
      id: trackId,
      items: [composition.tracks[0].items[1]]
    });
  });

  it('rejects occupied destination intervals without changing the original document', () => {
    const composition = createRelocationComposition();

    const snapshot = structuredClone(composition);

    expect(
      relocateGlobalLayer(
        composition,
        trackId,
        elementId,
        {
          kind: 'existing',
          trackId: targetTrackId
        },
        5000
      ).ok
    ).toBe(false);

    expect(composition).toEqual(snapshot);
  });

  it.each(['above', 'below'] as const)(
    'creates a visual track %s an existing track',
    (placement) => {
      const composition = createRelocationComposition();

      const next = unwrap(
        relocateGlobalLayer(
          composition,
          trackId,
          elementId,
          {
            kind: 'new',
            trackId: createdTrackId,
            referenceTrackId: targetTrackId,
            placement
          },
          4500
        )
      );

      expect(next.tracks.map((candidate) => candidate.id)).toEqual(
        placement === 'above'
          ? [targetTrackId, createdTrackId]
          : [createdTrackId, targetTrackId]
      );

      expect(
        next.tracks.find((candidate) => candidate.id === createdTrackId)
      ).toMatchObject({
        type: 'OVERLAY',
        enabled: true,
        items: [
          {
            ...composition.tracks[0].items[0],
            startMs: 4500
          }
        ]
      });
    }
  );

  it('rejects a disabled destination track', () => {
    const composition = createRelocationComposition();

    composition.tracks[1].enabled = false;

    expect(
      relocateGlobalLayer(
        composition,
        trackId,
        elementId,
        {
          kind: 'existing',
          trackId: targetTrackId
        },
        2000
      ).ok
    ).toBe(false);
  });

  it('rejects relocation of a locked element', () => {
    const composition = createRelocationComposition();

    composition.tracks[0].items[0].element.locked = true;

    expect(
      relocateGlobalLayer(
        composition,
        trackId,
        elementId,
        {
          kind: 'existing',
          trackId: targetTrackId
        },
        2000
      ).ok
    ).toBe(false);
  });

  it('rejects conflicting identifiers for new tracks', () => {
    expect(
      relocateGlobalLayer(
        createRelocationComposition(),
        trackId,
        elementId,
        {
          kind: 'new',
          trackId: targetTrackId,
          referenceTrackId: targetTrackId,
          placement: 'above'
        },
        2000
      ).ok
    ).toBe(false);
  });

  it('rejects positions outside the composition duration', () => {
    expect(
      relocateGlobalLayer(
        createRelocationComposition(),
        trackId,
        elementId,
        {
          kind: 'existing',
          trackId: targetTrackId
        },
        8001
      ).ok
    ).toBe(false);
  });

  it('preserves the horizontal movement rules when remaining in the same track', () => {
    const composition = createRelocationComposition();

    expect(
      relocateGlobalLayer(
        composition,
        trackId,
        elementId,
        {
          kind: 'existing',
          trackId
        },
        4500
      )
    ).toEqual(moveGlobalLayer(composition, trackId, elementId, 4500));
  });

  describe('global numeric interval editing', () => {
    it('changes the start and duration atomically across scenes', () => {
      const composition = createGlobalComposition();

      const snapshot = structuredClone(composition);

      const next = unwrap(
        setGlobalLayerInterval(composition, trackId, elementId, 4500, 3500)
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 4500,
            durationMs: 3500,
            element: snapshot.tracks[0].items[0].element
          }
        ]
      });

      expect(next.scenes).toEqual(snapshot.scenes);
      expect(next.resources).toEqual(snapshot.resources);
      expect(composition).toEqual(snapshot);
    });

    it('supports positioning an element at zero seconds', () => {
      const next = unwrap(
        setGlobalLayerInterval(
          createGlobalComposition(),
          trackId,
          elementId,
          0,
          5000
        )
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 0,
            durationMs: 5000
          }
        ]
      });
    });

    it('supports millisecond precision', () => {
      const next = unwrap(
        setGlobalLayerInterval(
          createGlobalComposition(),
          trackId,
          elementId,
          1234,
          2345
        )
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 1234,
            durationMs: 2345
          }
        ]
      });
    });

    it('preserves the video source start during numeric editing', () => {
      const composition = createGlobalComposition(true);

      const next = unwrap(
        setGlobalLayerInterval(composition, trackId, elementId, 6000, 3000)
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 6000,
            durationMs: 3000,
            element: {
              properties: {
                sourceStartMs: 500
              }
            }
          }
        ]
      });

      expect(next.resources).toEqual(composition.resources);
    });

    it('rejects durations exceeding the available video source', () => {
      expect(
        setGlobalLayerInterval(
          createGlobalComposition(true),
          trackId,
          elementId,
          1000,
          3501
        ).ok
      ).toBe(false);
    });

    it.each([
      [-1, 1000],
      [9500, 1000],
      [1000, 99],
      [1000, 0],
      [1000.5, 1000],
      [1000, 1000.5],
      [Number.NaN, 1000],
      [1000, Number.POSITIVE_INFINITY]
    ])('rejects invalid numeric intervals: %s, %s', (startMs, durationMs) => {
      const composition = createGlobalComposition();

      const snapshot = structuredClone(composition);

      expect(
        setGlobalLayerInterval(
          composition,
          trackId,
          elementId,
          startMs,
          durationMs
        ).ok
      ).toBe(false);

      expect(composition).toEqual(snapshot);
    });

    it('rejects occupied intervals in the same track', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].items.push({
        element: {
          ...structuredClone(element),
          id: nextElementId
        },
        startMs: 4000,
        durationMs: 2000
      });

      expect(
        setGlobalLayerInterval(composition, trackId, elementId, 3000, 2000).ok
      ).toBe(false);
    });

    it('supports positioning an element after another item in the same track', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].items.push({
        element: {
          ...structuredClone(element),
          id: nextElementId
        },
        startMs: 4000,
        durationMs: 2000
      });

      const next = unwrap(
        setGlobalLayerInterval(composition, trackId, elementId, 6000, 2000)
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 6000,
            durationMs: 2000
          },
          {
            startMs: 4000,
            durationMs: 2000
          }
        ]
      });
    });

    it('preserves identity for unchanged intervals', () => {
      const composition = createGlobalComposition();

      expect(
        unwrap(
          setGlobalLayerInterval(composition, trackId, elementId, 1000, 2000)
        )
      ).toBe(composition);
    });

    it('protects locked elements', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].items[0].element.locked = true;

      expect(
        setGlobalLayerInterval(composition, trackId, elementId, 5000, 2000).ok
      ).toBe(false);
    });

    it('protects disabled tracks', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].enabled = false;

      expect(
        setGlobalLayerInterval(composition, trackId, elementId, 5000, 2000).ok
      ).toBe(false);
    });
  });

  describe('global visual trimming', () => {
    it('calculates trim bounds using the complete composition duration', () => {
      const composition = createGlobalComposition();

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-start')
      ).toEqual({
        minMs: 0,
        maxMs: 2900,
        currentMs: 1000
      });

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-end')
      ).toEqual({
        minMs: 1100,
        maxMs: 10000,
        currentMs: 3000
      });
    });

    it('extends a visual element across scene boundaries', () => {
      const composition = createGlobalComposition();

      const snapshot = structuredClone(composition);

      const next = unwrap(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 8000)
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 1000,
            durationMs: 7000,
            element: snapshot.tracks[0].items[0].element
          }
        ]
      });

      expect(next.scenes).toEqual(snapshot.scenes);
      expect(composition).toEqual(snapshot);
    });

    it('keeps the trailing edge fixed when trimming the leading edge', () => {
      const next = unwrap(
        trimGlobalLayer(
          createGlobalComposition(),
          trackId,
          elementId,
          'trim-start',
          2000
        )
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 2000,
            durationMs: 1000
          }
        ]
      });
    });

    it('limits trimming using neighboring elements in the same track', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].items.push(
        {
          element: {
            ...structuredClone(element),
            id: previousElementId
          },
          startMs: 0,
          durationMs: 500
        },
        {
          element: {
            ...structuredClone(element),
            id: nextElementId
          },
          startMs: 7000,
          durationMs: 1000
        }
      );

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-start')
          ?.minMs
      ).toBe(500);

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-end')
          ?.maxMs
      ).toBe(7000);

      expect(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 7001).ok
      ).toBe(false);

      expect(
        trimGlobalLayer(composition, trackId, elementId, 'trim-start', 499).ok
      ).toBe(false);
    });

    it('enforces the minimum editable duration', () => {
      const composition = createGlobalComposition();

      expect(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 1099).ok
      ).toBe(false);

      const next = unwrap(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 1100)
      );

      expect(next.tracks[0]).toMatchObject({
        items: [{ durationMs: 100 }]
      });
    });

    it('preserves existing intervals shorter than the editing minimum', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].items[0].durationMs = 50;

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-end')
          ?.minMs
      ).toBe(1050);

      expect(
        unwrap(
          trimGlobalLayer(composition, trackId, elementId, 'trim-end', 1050)
        )
      ).toBe(composition);
    });

    it('calculates video trim bounds from the original source duration', () => {
      const composition = createGlobalComposition(true);

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-start')
      ).toEqual({
        minMs: 500,
        maxMs: 2900,
        currentMs: 1000
      });

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-end')
      ).toEqual({
        minMs: 1100,
        maxMs: 4500,
        currentMs: 3000
      });
    });

    it('advances the video source when trimming the leading edge', () => {
      const composition = createGlobalComposition(true);

      const next = unwrap(
        trimGlobalLayer(composition, trackId, elementId, 'trim-start', 1500)
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 1500,
            durationMs: 1500,
            element: {
              properties: {
                sourceStartMs: 1000
              }
            }
          }
        ]
      });

      expect(next.resources).toEqual(composition.resources);
    });

    it('restores trimmed video content without changing the source resource', () => {
      const composition = createGlobalComposition(true);

      const shortened = unwrap(
        trimGlobalLayer(composition, trackId, elementId, 'trim-start', 2000)
      );

      const restored = unwrap(
        trimGlobalLayer(shortened, trackId, elementId, 'trim-start', 1000)
      );

      expect(restored).toEqual(composition);
    });

    it('extends a video trailing edge without changing its source start', () => {
      const composition = createGlobalComposition(true);

      const next = unwrap(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 4500)
      );

      expect(next.tracks[0]).toMatchObject({
        items: [
          {
            startMs: 1000,
            durationMs: 3500,
            element: {
              properties: {
                sourceStartMs: 500
              }
            }
          }
        ]
      });

      expect(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 4501).ok
      ).toBe(false);
    });

    it.each([-1, 10001, 1200.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects invalid trim positions: %s',
      (valueMs) => {
        expect(
          trimGlobalLayer(
            createGlobalComposition(),
            trackId,
            elementId,
            'trim-end',
            valueMs
          ).ok
        ).toBe(false);
      }
    );

    it('preserves composition identity for unchanged trim positions', () => {
      const composition = createGlobalComposition();

      expect(
        unwrap(
          trimGlobalLayer(composition, trackId, elementId, 'trim-end', 3000)
        )
      ).toBe(composition);
    });

    it('protects locked elements from trimming', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].items[0].element.locked = true;

      expect(
        getGlobalLayerTrimBounds(composition, trackId, elementId, 'trim-end')
      ).toBeNull();

      expect(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 5000).ok
      ).toBe(false);
    });

    it('protects disabled tracks from trimming', () => {
      const composition = createGlobalComposition();

      composition.tracks[0].enabled = false;

      expect(
        trimGlobalLayer(composition, trackId, elementId, 'trim-end', 5000).ok
      ).toBe(false);
    });
  });

  it('uses the complete composition duration as its movement boundary', () => {
    const composition = createGlobalComposition();

    expect(getGlobalLayerMoveBounds(composition, trackId, elementId)).toEqual({
      minMs: 0,
      maxMs: 8000,
      currentMs: 1000
    });
  });

  it.each([0, 4500, 6000, 8000])(
    'moves a global element to %s milliseconds without changing scenes',
    (startMs) => {
      const composition = createGlobalComposition();

      const snapshot = structuredClone(composition);

      const result = moveGlobalLayer(composition, trackId, elementId, startMs);

      const next = unwrap(result);

      expect(next.scenes).toEqual(snapshot.scenes);

      expect(next.tracks[0]).toMatchObject({
        id: trackId,
        items: [
          {
            ...snapshot.tracks[0].items[0],
            startMs
          }
        ]
      });

      expect(next.resources).toEqual(snapshot.resources);

      expect(composition).toEqual(snapshot);
    }
  );

  it('preserves the video source interval during movement', () => {
    const composition = createGlobalComposition(true);

    const next = unwrap(moveGlobalLayer(composition, trackId, elementId, 6500));

    expect(next.tracks[0]).toMatchObject({
      items: [
        {
          startMs: 6500,
          durationMs: 2000,
          element: {
            type: 'VIDEO',
            properties: {
              sourceStartMs: 500
            }
          }
        }
      ]
    });

    expect(next.resources).toEqual(composition.resources);
  });

  it('limits movement to the available space between neighboring elements', () => {
    const composition = createGlobalComposition();

    const items = composition.tracks[0].items;

    items.push(
      {
        element: {
          ...structuredClone(element),
          id: previousElementId
        },
        startMs: 0,
        durationMs: 500
      },
      {
        element: {
          ...structuredClone(element),
          id: nextElementId
        },
        startMs: 7000,
        durationMs: 1000
      }
    );

    expect(getGlobalLayerMoveBounds(composition, trackId, elementId)).toEqual({
      minMs: 500,
      maxMs: 5000,
      currentMs: 1000
    });

    expect(moveGlobalLayer(composition, trackId, elementId, 499).ok).toBe(
      false
    );

    expect(moveGlobalLayer(composition, trackId, elementId, 5001).ok).toBe(
      false
    );

    const next = unwrap(moveGlobalLayer(composition, trackId, elementId, 5000));

    expect(next.tracks[0]).toMatchObject({
      items: [
        {
          startMs: 5000,
          durationMs: 2000
        },
        items[1],
        items[2]
      ]
    });
  });

  it('does not restrict movement based on elements in other visual tracks', () => {
    const composition = createGlobalComposition();

    composition.tracks.push({
      id: '550e8400-e29b-41d4-a716-446655440093',
      name: 'Otra pista',
      type: 'OVERLAY',
      enabled: true,
      items: [
        {
          element: {
            ...structuredClone(element),
            id: nextElementId
          },
          startMs: 4000,
          durationMs: 5000
        }
      ]
    });

    const next = unwrap(moveGlobalLayer(composition, trackId, elementId, 6000));

    expect(next.tracks[1]).toEqual(composition.tracks[1]);
  });

  it.each([-1, 8001, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid global positions: %s',
    (startMs) => {
      expect(
        moveGlobalLayer(createGlobalComposition(), trackId, elementId, startMs)
          .ok
      ).toBe(false);
    }
  );

  it('preserves composition identity for unchanged movement', () => {
    const composition = createGlobalComposition();

    expect(unwrap(moveGlobalLayer(composition, trackId, elementId, 1000))).toBe(
      composition
    );
  });

  it('protects locked global elements', () => {
    const composition = createGlobalComposition();

    composition.tracks[0].items[0].element.locked = true;

    expect(
      getGlobalLayerMoveBounds(composition, trackId, elementId)
    ).toBeNull();

    expect(moveGlobalLayer(composition, trackId, elementId, 6000).ok).toBe(
      false
    );
  });

  it('protects disabled visual tracks', () => {
    const composition = createGlobalComposition();

    composition.tracks[0].enabled = false;

    expect(
      getGlobalLayerMoveBounds(composition, trackId, elementId)
    ).toBeNull();

    expect(moveGlobalLayer(composition, trackId, elementId, 6000).ok).toBe(
      false
    );
  });

  it('rejects unknown tracks and elements', () => {
    const composition = createGlobalComposition();

    expect(
      getGlobalLayerMoveBounds(composition, 'unknown', elementId)
    ).toBeNull();

    expect(
      getGlobalLayerMoveBounds(composition, trackId, 'unknown')
    ).toBeNull();
  });

  it('supports case-insensitive identifiers', () => {
    const composition = createGlobalComposition();

    expect(
      moveGlobalLayer(
        composition,
        trackId.toUpperCase(),
        elementId.toUpperCase(),
        6000
      ).ok
    ).toBe(true);
  });
});
