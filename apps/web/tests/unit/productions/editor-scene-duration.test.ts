import type {
  CompositionShapeElement,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  formatSceneDurationSeconds,
  getSceneDurationBounds,
  parseSceneDurationSeconds,
  updateSceneDuration
} from '@/features/productions/editor-scene-duration';

const id = (suffix: number) =>
  `550e8400-e29b-41d4-a716-${String(suffix).padStart(12, '0')}`;

const firstSceneId = id(1);
const secondSceneId = id(2);

const shape: CompositionShapeElement = {
  id: id(3),
  name: 'Rectángulo',
  type: 'SHAPE',
  transform: {
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0
  },
  visible: true,
  opacity: 1,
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
    () => firstSceneId
  );

  if (composition.mode !== 'TEMPORAL') {
    throw new Error('Expected temporal composition.');
  }

  return {
    ...composition,
    scenes: [
      {
        id: firstSceneId,
        name: 'Escena 1',
        durationMs: 5000,
        layers: []
      },
      {
        id: secondSceneId,
        name: 'Escena 2',
        durationMs: 5000,
        layers: []
      }
    ]
  };
}

describe('scene duration input', () => {
  it.each([
    ['5', 5000],
    ['7.5', 7500],
    ['7,5', 7500],
    ['0.001', 1],
    [' 3.25 ', 3250],
    ['10.050', 10050]
  ])('converts %s to %s milliseconds', (value, expected) => {
    expect(parseSceneDurationSeconds(value)).toBe(expected);
  });

  it.each([
    '',
    '0',
    '-2',
    '1.0001',
    'NaN',
    'Infinity',
    '1e3',
    '2.5.1',
    '9007199254740992'
  ])('rejects invalid input: %s', (value) => {
    expect(parseSceneDurationSeconds(value)).toBeNull();
  });

  it.each([
    [5000, '5'],
    [7500, '7.5'],
    [1, '0.001'],
    [10050, '10.05']
  ])('formats %s milliseconds as %s seconds', (value, expected) => {
    expect(formatSceneDurationSeconds(value)).toBe(expected);
  });
});

describe('updateSceneDuration', () => {
  it('increases a scene duration without modifying other scenes', () => {
    const composition = createComposition();

    const result = updateSceneDuration(composition, firstSceneId, 7500);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      throw new Error(result.message);
    }

    expect(result.composition.scenes[0].durationMs).toBe(7500);

    expect(result.composition.scenes[1]).toEqual(composition.scenes[1]);

    expect(composition.scenes[0].durationMs).toBe(5000);
  });

  it('reduces the duration of an empty scene', () => {
    const result = updateSceneDuration(createComposition(), firstSceneId, 2000);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.composition.scenes[0].durationMs).toBe(2000);
    }
  });

  it('preserves the original document for an unchanged duration', () => {
    const composition = createComposition();

    const result = updateSceneDuration(composition, firstSceneId, 5000);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.composition).toBe(composition);
    }
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid duration: %s',
    (durationMs) => {
      expect(
        updateSceneDuration(createComposition(), firstSceneId, durationMs).ok
      ).toBe(false);
    }
  );

  it('rejects an unknown scene', () => {
    expect(updateSceneDuration(createComposition(), id(50), 2000).ok).toBe(
      false
    );
  });

  it('rejects static compositions', () => {
    const composition = createInitialComposition({
      contentType: 'CAROUSEL',
      mode: 'STATIC'
    });

    expect(updateSceneDuration(composition, id(1), 2000).ok).toBe(false);
  });

  it('preserves layer intervals when increasing a scene duration', () => {
    const composition = createComposition();

    composition.scenes[0].layers = [
      {
        element: shape,
        startMs: 1000,
        durationMs: 3000
      }
    ];

    const result = updateSceneDuration(composition, firstSceneId, 8000);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.composition.scenes[0].layers).toEqual(
        composition.scenes[0].layers
      );
    }
  });

  it('accepts a duration ending exactly at the last layer boundary', () => {
    const composition = createComposition();

    composition.scenes[0].layers = [
      {
        element: shape,
        startMs: 1000,
        durationMs: 3000
      }
    ];

    expect(updateSceneDuration(composition, firstSceneId, 4000).ok).toBe(true);
  });

  it('rejects shortening that would truncate a layer', () => {
    const composition = createComposition();

    composition.scenes[0].layers = [
      {
        element: shape,
        startMs: 1000,
        durationMs: 3000
      }
    ];

    const result = updateSceneDuration(composition, firstSceneId, 3999);

    expect(result.ok).toBe(false);

    expect(composition.scenes[0].durationMs).toBe(5000);
  });

  it('rejects a total duration beyond the safe integer range', () => {
    expect(
      updateSceneDuration(
        createComposition(),
        firstSceneId,
        Number.MAX_SAFE_INTEGER
      ).ok
    ).toBe(false);
  });

  function createCompositionWithGlobalTrack(
    startMs = 5000,
    durationMs = 1000,
    enabled = true
  ): TemporalCompositionDocument {
    const composition = createComposition();

    composition.tracks = [
      {
        id: id(4),
        name: 'Superposiciones',
        enabled,
        type: 'OVERLAY',
        items: [
          {
            element: structuredClone(shape),
            startMs,
            durationMs
          }
        ]
      }
    ];

    return composition;
  }

  it.each([7000, 2000, 1000])(
    'changes an earlier scene to %s milliseconds without moving global tracks',
    (durationMs) => {
      const composition = createCompositionWithGlobalTrack();

      const snapshot = structuredClone(composition);

      const result = updateSceneDuration(composition, firstSceneId, durationMs);

      if (!result.ok) {
        throw new Error(result.message);
      }

      expect(result.composition.scenes[0].durationMs).toBe(durationMs);

      expect(result.composition.scenes[1]).toEqual(snapshot.scenes[1]);

      expect(result.composition.tracks).toEqual(snapshot.tracks);

      expect(composition).toEqual(snapshot);
    }
  );

  it('calculates scene bounds from the remaining composition duration', () => {
    const composition = createCompositionWithGlobalTrack();

    expect(getSceneDurationBounds(composition, firstSceneId)).toEqual({
      minDurationMs: 1000,
      maxDurationMs: Number.MAX_SAFE_INTEGER - 5000
    });

    expect(updateSceneDuration(composition, firstSceneId, 999)).toEqual({
      ok: false,
      message: 'Hay pistas que quedarían fuera del contenido.'
    });

    expect(updateSceneDuration(composition, firstSceneId, 1000).ok).toBe(true);
  });

  it('protects disabled global tracks when calculating duration bounds', () => {
    const composition = createCompositionWithGlobalTrack(3000, 4000, false);

    expect(
      getSceneDurationBounds(composition, firstSceneId)?.minDurationMs
    ).toBe(2000);

    expect(updateSceneDuration(composition, firstSceneId, 1999).ok).toBe(false);

    const result = updateSceneDuration(composition, firstSceneId, 2000);

    if (!result.ok) {
      throw new Error(result.message);
    }

    expect(result.composition.tracks).toEqual(composition.tracks);
  });

  it('preserves local layer bounds when they exceed the global duration requirement', () => {
    const composition = createCompositionWithGlobalTrack(3000, 4000);

    composition.scenes[0].layers = [
      {
        element: {
          ...structuredClone(shape),
          id: id(5)
        },
        startMs: 1000,
        durationMs: 3000
      }
    ];

    expect(
      getSceneDurationBounds(composition, firstSceneId)?.minDurationMs
    ).toBe(4000);

    expect(updateSceneDuration(composition, firstSceneId, 3999).ok).toBe(false);

    expect(updateSceneDuration(composition, firstSceneId, 4000).ok).toBe(true);
  });

  it('retains the minimum scene duration when global tracks fit within the remaining time', () => {
    const composition = createCompositionWithGlobalTrack(0, 1000);

    expect(
      getSceneDurationBounds(composition, firstSceneId)?.minDurationMs
    ).toBe(100);

    expect(updateSceneDuration(composition, firstSceneId, 99).ok).toBe(false);

    expect(updateSceneDuration(composition, firstSceneId, 100).ok).toBe(true);
  });

  it('allows extending the last scene without changing global tracks', () => {
    const composition = createComposition();

    composition.tracks = [
      {
        id: id(4),
        name: 'Superposiciones',
        enabled: true,
        type: 'OVERLAY',
        items: [
          {
            element: shape,
            startMs: 5000,
            durationMs: 1000
          }
        ]
      }
    ];

    const result = updateSceneDuration(composition, secondSceneId, 7000);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.composition.tracks).toEqual(composition.tracks);
    }
  });

  it('rejects shortening that would truncate a global track', () => {
    const composition = createComposition();

    composition.tracks = [
      {
        id: id(4),
        name: 'Superposiciones',
        enabled: true,
        type: 'OVERLAY',
        items: [
          {
            element: shape,
            startMs: 7000,
            durationMs: 3000
          }
        ]
      }
    ];

    expect(updateSceneDuration(composition, secondSceneId, 4000).ok).toBe(
      false
    );
  });
});
