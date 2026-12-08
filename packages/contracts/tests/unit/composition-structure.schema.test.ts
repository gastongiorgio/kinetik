import { describe, expect, it } from 'vitest';

import {
  compositionPageSchema,
  compositionPagesSchema,
  compositionSceneSchema,
  compositionScenesSchema,
  compositionStaticLayerSchema,
  compositionTemporalLayerSchema,
  type CompositionPage,
  type CompositionScene,
  type CompositionTextElement
} from '../../src/index.js';

const firstContainerId = '550e8400-e29b-41d4-a716-446655440000';

const secondContainerId = '550e8400-e29b-41d4-a716-446655440001';

const firstElementId = '550e8400-e29b-41d4-a716-446655440002';

const secondElementId = '550e8400-e29b-41d4-a716-446655440003';

const textElement: CompositionTextElement = {
  id: firstElementId,
  name: 'Título',
  type: 'TEXT',
  transform: {
    x: 100,
    y: 200,
    width: 800,
    height: 160,
    rotation: 0
  },
  opacity: 1,
  visible: true,
  properties: {
    text: 'Contenido de prueba',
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
};

const staticLayer = {
  element: textElement
};

const temporalLayer = {
  element: textElement,
  startMs: 1000,
  durationMs: 3000
};

const page: CompositionPage = {
  id: firstContainerId,
  name: 'Página de prueba',
  layers: [staticLayer]
};

const scene: CompositionScene = {
  id: firstContainerId,
  name: 'Escena de prueba',
  durationMs: 8000,
  layers: [temporalLayer]
};

describe('compositionStaticLayerSchema', () => {
  it('accepts a valid static layer', () => {
    expect(compositionStaticLayerSchema.parse(staticLayer)).toEqual(
      staticLayer
    );
  });

  it('rejects temporal properties', () => {
    expect(compositionStaticLayerSchema.safeParse(temporalLayer).success).toBe(
      false
    );
  });

  it('rejects an invalid visual element', () => {
    expect(
      compositionStaticLayerSchema.safeParse({
        element: {
          ...textElement,
          opacity: 2
        }
      }).success
    ).toBe(false);
  });

  it('rejects a redundant layer identifier', () => {
    expect(
      compositionStaticLayerSchema.safeParse({
        ...staticLayer,
        id: secondElementId
      }).success
    ).toBe(false);
  });

  it('rejects a redundant z-index', () => {
    expect(
      compositionStaticLayerSchema.safeParse({
        ...staticLayer,
        zIndex: 1
      }).success
    ).toBe(false);
  });
});

describe('compositionTemporalLayerSchema', () => {
  it('accepts a valid temporal layer', () => {
    expect(compositionTemporalLayerSchema.parse(temporalLayer)).toEqual(
      temporalLayer
    );
  });

  it('accepts an element starting at zero', () => {
    const layer = {
      ...temporalLayer,
      startMs: 0
    };

    expect(compositionTemporalLayerSchema.parse(layer)).toEqual(layer);
  });

  it.each([
    -1,
    0.5,
    '1000',
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    undefined
  ])('rejects invalid start time %s', (startMs) => {
    expect(
      compositionTemporalLayerSchema.safeParse({
        ...temporalLayer,
        startMs
      }).success
    ).toBe(false);
  });

  it.each([
    0,
    -1,
    0.5,
    '3000',
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    undefined
  ])('rejects invalid duration %s', (durationMs) => {
    expect(
      compositionTemporalLayerSchema.safeParse({
        ...temporalLayer,
        durationMs
      }).success
    ).toBe(false);
  });

  it('rejects a redundant end time', () => {
    expect(
      compositionTemporalLayerSchema.safeParse({
        ...temporalLayer,
        endMs: 4000
      }).success
    ).toBe(false);
  });

  it('rejects a temporal layer without timing', () => {
    expect(compositionTemporalLayerSchema.safeParse(staticLayer).success).toBe(
      false
    );
  });
});

describe('compositionPageSchema', () => {
  it('accepts a valid page', () => {
    expect(compositionPageSchema.parse(page)).toEqual(page);
  });

  it('accepts an empty editable page', () => {
    const emptyPage = {
      ...page,
      layers: []
    };

    expect(compositionPageSchema.parse(emptyPage)).toEqual(emptyPage);
  });

  it('preserves layer order', () => {
    const secondLayer = {
      element: {
        ...textElement,
        id: secondElementId
      }
    };

    const orderedPage = {
      ...page,
      layers: [secondLayer, staticLayer]
    };

    expect(compositionPageSchema.parse(orderedPage)).toEqual(orderedPage);
  });

  it('rejects temporal layers', () => {
    expect(
      compositionPageSchema.safeParse({
        ...page,
        layers: [temporalLayer]
      }).success
    ).toBe(false);
  });

  it('rejects a page duration', () => {
    expect(
      compositionPageSchema.safeParse({
        ...page,
        durationMs: 8000
      }).success
    ).toBe(false);
  });

  it.each(['', '   ', 'a'.repeat(121)])(
    'rejects invalid page name %s',
    (name) => {
      expect(
        compositionPageSchema.safeParse({
          ...page,
          name
        }).success
      ).toBe(false);
    }
  );

  it('rejects invalid page identifiers', () => {
    expect(
      compositionPageSchema.safeParse({
        ...page,
        id: 'invalid-id'
      }).success
    ).toBe(false);
  });

  it('requires a layer collection', () => {
    expect(
      compositionPageSchema.safeParse({
        ...page,
        layers: undefined
      }).success
    ).toBe(false);
  });

  it('rejects editor-specific page properties', () => {
    expect(
      compositionPageSchema.safeParse({
        ...page,
        selected: true
      }).success
    ).toBe(false);
  });
});

describe('compositionSceneSchema', () => {
  it('accepts a valid scene', () => {
    expect(compositionSceneSchema.parse(scene)).toEqual(scene);
  });

  it('accepts an empty editable scene', () => {
    const emptyScene = {
      ...scene,
      layers: []
    };

    expect(compositionSceneSchema.parse(emptyScene)).toEqual(emptyScene);
  });

  it('accepts a layer covering the entire scene', () => {
    const fullScene = {
      ...scene,
      layers: [
        {
          ...temporalLayer,
          startMs: 0,
          durationMs: scene.durationMs
        }
      ]
    };

    expect(compositionSceneSchema.parse(fullScene)).toEqual(fullScene);
  });

  it('accepts a layer ending exactly at the scene boundary', () => {
    const boundedScene = {
      ...scene,
      layers: [
        {
          ...temporalLayer,
          startMs: 5000,
          durationMs: 3000
        }
      ]
    };

    expect(compositionSceneSchema.parse(boundedScene)).toEqual(boundedScene);
  });

  it('accepts overlapping visual layers', () => {
    const overlappingScene = {
      ...scene,
      layers: [
        temporalLayer,
        {
          element: {
            ...textElement,
            id: secondElementId
          },
          startMs: 2000,
          durationMs: 4000
        }
      ]
    };

    expect(compositionSceneSchema.parse(overlappingScene)).toEqual(
      overlappingScene
    );
  });

  it.each([
    0,
    -1,
    0.5,
    '8000',
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    undefined
  ])('rejects invalid scene duration %s', (durationMs) => {
    expect(
      compositionSceneSchema.safeParse({
        ...scene,
        durationMs
      }).success
    ).toBe(false);
  });

  it.each([8000, 9000])(
    'rejects a layer starting outside the scene at %s',
    (startMs) => {
      const result = compositionSceneSchema.safeParse({
        ...scene,
        layers: [
          {
            ...temporalLayer,
            startMs
          }
        ]
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              path: ['layers', 0, 'startMs']
            })
          ])
        );
      }
    }
  );

  it('rejects a layer extending beyond the scene', () => {
    const result = compositionSceneSchema.safeParse({
      ...scene,
      layers: [
        {
          ...temporalLayer,
          startMs: 6000,
          durationMs: 3000
        }
      ]
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['layers', 0, 'durationMs']
          })
        ])
      );
    }
  });

  it('rejects static layers without timing', () => {
    expect(
      compositionSceneSchema.safeParse({
        ...scene,
        layers: [staticLayer]
      }).success
    ).toBe(false);
  });

  it('rejects a redundant scene start time', () => {
    expect(
      compositionSceneSchema.safeParse({
        ...scene,
        startMs: 0
      }).success
    ).toBe(false);
  });

  it('rejects invalid scene identifiers', () => {
    expect(
      compositionSceneSchema.safeParse({
        ...scene,
        id: 'invalid-id'
      }).success
    ).toBe(false);
  });

  it('rejects blank scene names', () => {
    expect(
      compositionSceneSchema.safeParse({
        ...scene,
        name: '   '
      }).success
    ).toBe(false);
  });

  it('requires a layer collection', () => {
    expect(
      compositionSceneSchema.safeParse({
        ...scene,
        layers: undefined
      }).success
    ).toBe(false);
  });
});

describe('compositionPagesSchema', () => {
  const secondPage: CompositionPage = {
    ...page,
    id: secondContainerId,
    layers: [
      {
        element: {
          ...textElement,
          id: secondElementId
        }
      }
    ]
  };

  it('accepts a single page', () => {
    expect(compositionPagesSchema.parse([page])).toEqual([page]);
  });

  it('accepts multiple pages and preserves their order', () => {
    const pages = [secondPage, page];

    expect(compositionPagesSchema.parse(pages)).toEqual(pages);
  });

  it('accepts pages sharing the same name', () => {
    expect(compositionPagesSchema.safeParse([page, secondPage]).success).toBe(
      true
    );
  });

  it('preserves pages through JSON serialization', () => {
    const pages = [page, secondPage];

    const restored: unknown = JSON.parse(JSON.stringify(pages));

    expect(compositionPagesSchema.parse(restored)).toEqual(pages);
  });

  it('rejects empty page collections', () => {
    expect(compositionPagesSchema.safeParse([]).success).toBe(false);
  });

  it('rejects duplicate page identifiers', () => {
    const result = compositionPagesSchema.safeParse([
      page,
      {
        ...secondPage,
        id: page.id
      }
    ]);

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: [1, 'id']
          })
        ])
      );
    }
  });

  it('rejects duplicate element identifiers within a page', () => {
    const result = compositionPagesSchema.safeParse([
      {
        ...page,
        layers: [staticLayer, staticLayer]
      }
    ]);

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: [0, 'layers', 1, 'element', 'id']
          })
        ])
      );
    }
  });

  it('rejects duplicate element identifiers across pages', () => {
    expect(
      compositionPagesSchema.safeParse([
        page,
        {
          ...secondPage,
          layers: [staticLayer]
        }
      ]).success
    ).toBe(false);
  });

  it('detects identifier collisions between pages and elements', () => {
    expect(
      compositionPagesSchema.safeParse([
        {
          ...page,
          id: textElement.id
        }
      ]).success
    ).toBe(false);
  });

  it('detects duplicate UUIDs regardless of letter case', () => {
    expect(
      compositionPagesSchema.safeParse([
        page,
        {
          ...secondPage,
          id: page.id.toUpperCase()
        }
      ]).success
    ).toBe(false);
  });
});

describe('compositionScenesSchema', () => {
  const secondScene: CompositionScene = {
    ...scene,
    id: secondContainerId,
    durationMs: 10000,
    layers: [
      {
        ...temporalLayer,
        element: {
          ...textElement,
          id: secondElementId
        }
      }
    ]
  };

  it('accepts a single scene', () => {
    expect(compositionScenesSchema.parse([scene])).toEqual([scene]);
  });

  it('accepts multiple scenes and preserves their order', () => {
    const scenes = [secondScene, scene];

    expect(compositionScenesSchema.parse(scenes)).toEqual(scenes);
  });

  it('preserves scenes through JSON serialization', () => {
    const scenes = [scene, secondScene];

    const restored: unknown = JSON.parse(JSON.stringify(scenes));

    expect(compositionScenesSchema.parse(restored)).toEqual(scenes);
  });

  it('rejects empty scene collections', () => {
    expect(compositionScenesSchema.safeParse([]).success).toBe(false);
  });

  it('rejects duplicate scene identifiers', () => {
    expect(
      compositionScenesSchema.safeParse([
        scene,
        {
          ...secondScene,
          id: scene.id
        }
      ]).success
    ).toBe(false);
  });

  it('rejects duplicate element identifiers within a scene', () => {
    expect(
      compositionScenesSchema.safeParse([
        {
          ...scene,
          layers: [temporalLayer, temporalLayer]
        }
      ]).success
    ).toBe(false);
  });

  it('rejects duplicate element identifiers across scenes', () => {
    expect(
      compositionScenesSchema.safeParse([
        scene,
        {
          ...secondScene,
          layers: [temporalLayer]
        }
      ]).success
    ).toBe(false);
  });

  it('detects identifier collisions between scenes and elements', () => {
    expect(
      compositionScenesSchema.safeParse([
        {
          ...scene,
          id: textElement.id
        }
      ]).success
    ).toBe(false);
  });

  it('rejects collections containing invalid scenes', () => {
    expect(
      compositionScenesSchema.safeParse([
        scene,
        {
          ...secondScene,
          durationMs: 0
        }
      ]).success
    ).toBe(false);
  });

  it('rejects total durations outside the safe integer range', () => {
    expect(
      compositionScenesSchema.safeParse([
        {
          ...scene,
          durationMs: Number.MAX_SAFE_INTEGER,
          layers: []
        },
        {
          ...secondScene,
          durationMs: 1,
          layers: []
        }
      ]).success
    ).toBe(false);
  });

  it('accepts a total duration at the safe integer boundary', () => {
    const scenes = [
      {
        ...scene,
        durationMs: Number.MAX_SAFE_INTEGER - 1,
        layers: []
      },
      {
        ...secondScene,
        durationMs: 1,
        layers: []
      }
    ];

    expect(compositionScenesSchema.parse(scenes)).toEqual(scenes);
  });
});
