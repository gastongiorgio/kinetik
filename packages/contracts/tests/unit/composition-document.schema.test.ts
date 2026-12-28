import { describe, expect, it } from 'vitest';

import {
  compositionDocumentSchema,
  staticCompositionDocumentSchema,
  temporalCompositionDocumentSchema,
  narrationInsertionSchema,
  pruneNarrationInsertions,
  createProductionDraftSchema,
  updateProductionDraftSchema,
  productionDraftSchema,
  type NarrationInsertion,
  type CompositionAudioClip,
  type CompositionAudioResource,
  type CompositionAudioTrack,
  type CompositionImageElement,
  type CompositionImageResource,
  type CompositionOverlayTrack,
  type CompositionSafeArea,
  type CompositionSubtitleBlock,
  type CompositionSubtitleTrack,
  type CompositionTemporalLayer,
  type CompositionTextElement,
  type CompositionTrack,
  type CompositionVideoElement,
  type CompositionVideoResource,
  type StaticCompositionDocument,
  type TemporalCompositionDocument
} from '../../src/index.js';

function createId(value: number): string {
  return `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;
}

const canvas = {
  width: 1080,
  height: 1920,
  backgroundColor: '#FFFFFF'
};

const safeArea: CompositionSafeArea = {
  enabled: true,
  margins: {
    top: 270 / 1920,
    bottom: 680 / 1920,
    left: 120 / 1080,
    right: 300 / 1080
  }
};

const transform = {
  x: 150,
  y: 300,
  width: 600,
  height: 200,
  rotation: 0
};

const textStyle = {
  fontFamily: 'Geist',
  fontSize: 48,
  fontWeight: 600,
  fontStyle: 'NORMAL',
  color: '#FFFFFF',
  alignment: 'CENTER',
  verticalAlignment: 'MIDDLE',
  lineHeight: 1.2,
  letterSpacing: 0
} as const;

const imageResource: CompositionImageResource = {
  id: createId(100),
  assetFileId: createId(200),
  name: 'Imagen de prueba',
  mediaType: 'IMAGE',
  checksum: 'ab'.repeat(32)
};

const videoResource: CompositionVideoResource = {
  id: createId(101),
  assetFileId: createId(201),
  name: 'Video de prueba',
  mediaType: 'VIDEO',
  checksum: 'cd'.repeat(32),
  durationMs: 11000
};

const audioResource: CompositionAudioResource = {
  id: createId(102),
  assetFileId: createId(202),
  name: 'Narración de prueba',
  mediaType: 'AUDIO',
  checksum: 'ef'.repeat(32),
  durationMs: 19000
};

const imageElement: CompositionImageElement = {
  id: createId(1),
  name: 'Imagen',
  type: 'IMAGE',
  transform,
  opacity: 1,
  visible: true,
  properties: {
    resourceId: imageResource.id,
    fit: 'COVER'
  }
};

const videoElement: CompositionVideoElement = {
  id: createId(2),
  name: 'Video',
  type: 'VIDEO',
  transform,
  opacity: 1,
  visible: true,
  properties: {
    resourceId: videoResource.id,
    fit: 'COVER',
    sourceStartMs: 6000,
    audioGain: 0
  }
};

const textElement: CompositionTextElement = {
  id: createId(3),
  name: 'Título',
  type: 'TEXT',
  transform,
  opacity: 1,
  visible: true,
  properties: {
    text: 'Contenido de prueba',
    ...textStyle
  }
};

const videoLayer = {
  element: videoElement,
  startMs: 2000,
  durationMs: 5000
};

const audioClip: CompositionAudioClip = {
  id: createId(30),
  resourceId: audioResource.id,
  startMs: 0,
  durationMs: 18000,
  sourceStartMs: 1000,
  gain: 1
};

const audioTrack: CompositionAudioTrack = {
  id: createId(20),
  name: 'Narración',
  type: 'AUDIO',
  enabled: true,
  purpose: 'NARRATION',
  items: [audioClip]
};

const subtitleBlock: CompositionSubtitleBlock = {
  id: createId(31),
  text: 'Hola mundo.',
  startMs: 7000,
  durationMs: 4000,
  words: [
    {
      text: 'Hola',
      startMs: 0,
      durationMs: 1500
    },
    {
      text: 'mundo.',
      startMs: 1500,
      durationMs: 2500
    }
  ]
};

const subtitleTrack: CompositionSubtitleTrack = {
  id: createId(21),
  name: 'Subtítulos',
  type: 'SUBTITLE',
  enabled: true,
  style: {
    transform,
    opacity: 1,
    textStyle,
    safeAreaPolicy: 'WARN'
  },
  items: [subtitleBlock]
};

const overlayTrack: CompositionOverlayTrack = {
  id: createId(22),
  name: 'Superposición',
  type: 'OVERLAY',
  enabled: true,
  items: [
    {
      element: {
        ...textElement,
        id: createId(32)
      },
      startMs: 0,
      durationMs: 18000
    }
  ]
};

const carousel: StaticCompositionDocument = {
  schemaVersion: 1,
  contentType: 'CAROUSEL',
  mode: 'STATIC',
  canvas: {
    ...canvas,
    height: 1350
  },
  safeArea,
  resources: [imageResource],
  pages: [
    {
      id: createId(40),
      name: 'Portada',
      layers: [{ element: imageElement }]
    },
    {
      id: createId(41),
      name: 'Contenido',
      layers: [{ element: textElement }]
    }
  ],
  output: {
    format: 'PNG'
  }
};

const staticStory: StaticCompositionDocument = {
  ...carousel,
  contentType: 'STORY',
  canvas,
  pages: [carousel.pages[0]]
};

const reel: TemporalCompositionDocument = {
  schemaVersion: 1,
  contentType: 'REEL',
  mode: 'TEMPORAL',
  canvas,
  safeArea,
  timing: {
    fps: 30
  },
  resources: [imageResource, videoResource, audioResource],
  scenes: [
    {
      id: createId(10),
      name: 'Introducción',
      durationMs: 8000,
      layers: [videoLayer]
    },
    {
      id: createId(11),
      name: 'Desarrollo',
      durationMs: 10000,
      layers: [
        {
          element: imageElement,
          startMs: 0,
          durationMs: 10000
        }
      ]
    }
  ],
  tracks: [audioTrack, subtitleTrack, overlayTrack],
  output: {
    format: 'MP4'
  }
};

const animatedStory: TemporalCompositionDocument = {
  ...reel,
  contentType: 'STORY'
};

function withVideoLayer(
  layer: CompositionTemporalLayer
): TemporalCompositionDocument {
  return {
    ...reel,
    scenes: [
      {
        ...reel.scenes[0],
        layers: [layer]
      },
      reel.scenes[1]
    ]
  };
}

function withAudioClip(
  clip: CompositionAudioClip
): TemporalCompositionDocument {
  return {
    ...reel,
    tracks: [
      {
        ...audioTrack,
        items: [clip]
      },
      subtitleTrack,
      overlayTrack
    ]
  };
}

function withTracks(tracks: CompositionTrack[]): TemporalCompositionDocument {
  return {
    ...reel,
    tracks
  };
}

function expectInvalid(document: unknown, path?: (string | number)[]): void {
  const result = compositionDocumentSchema.safeParse(document);

  expect(result.success).toBe(false);

  if (!result.success && path !== undefined) {
    expect(result.error.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path })])
    );
  }
}

describe('compositionDocumentSchema', () => {
  describe('supported compositions', () => {
    const documents = [carousel, staticStory, reel, animatedStory];

    it.each(documents)('accepts $contentType in $mode mode', (document) => {
      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it.each(documents)(
      'preserves $contentType in $mode mode through JSON serialization',
      (document) => {
        const restored: unknown = JSON.parse(JSON.stringify(document));

        expect(compositionDocumentSchema.parse(restored)).toEqual(document);
      }
    );

    it('accepts a blank static composition', () => {
      const document = {
        ...carousel,
        resources: [],
        pages: [
          {
            ...carousel.pages[0],
            layers: []
          }
        ]
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it('accepts a blank temporal composition', () => {
      const document = {
        ...reel,
        resources: [],
        scenes: [
          {
            ...reel.scenes[0],
            layers: []
          }
        ],
        tracks: []
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it('accepts unused resources in the catalog', () => {
      const document = {
        ...carousel,
        resources: [imageResource, audioResource]
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it('accepts multiple elements referencing the same resource', () => {
      const document = {
        ...carousel,
        pages: [
          {
            ...carousel.pages[0],
            layers: [
              { element: imageElement },
              {
                element: {
                  ...imageElement,
                  id: createId(4)
                }
              }
            ]
          }
        ]
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it('accepts resource references regardless of UUID letter case', () => {
      const document = {
        ...carousel,
        pages: [
          {
            ...carousel.pages[0],
            layers: [
              {
                element: {
                  ...imageElement,
                  properties: {
                    ...imageElement.properties,
                    resourceId: imageResource.id.toUpperCase()
                  }
                }
              }
            ]
          }
        ]
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });
  });

  describe('document structure', () => {
    it.each([0, 2, '1', undefined])(
      'rejects unsupported schema version %s',
      (schemaVersion) => {
        expectInvalid({
          ...carousel,
          schemaVersion
        });
      }
    );

    it('rejects a static reel', () => {
      expectInvalid({
        ...carousel,
        contentType: 'REEL'
      });
    });

    it('rejects a temporal carousel', () => {
      expectInvalid({
        ...reel,
        contentType: 'CAROUSEL'
      });
    });

    it('rejects an unsupported composition mode', () => {
      expectInvalid({
        ...carousel,
        mode: 'UNKNOWN'
      });
    });

    it('rejects an unsupported output format', () => {
      expectInvalid({
        ...reel,
        output: {
          format: 'PNG'
        }
      });
    });

    it('rejects scenes in static compositions', () => {
      expectInvalid({
        ...carousel,
        scenes: reel.scenes
      });
    });

    it('rejects pages in temporal compositions', () => {
      expectInvalid({
        ...reel,
        pages: carousel.pages
      });
    });

    it('rejects tracks in static compositions', () => {
      expectInvalid({
        ...carousel,
        tracks: []
      });
    });

    it('requires tracks in temporal compositions', () => {
      expectInvalid({
        ...reel,
        tracks: undefined
      });
    });

    it('requires timing in temporal compositions', () => {
      expectInvalid({
        ...reel,
        timing: undefined
      });
    });

    it('rejects timing in static compositions', () => {
      expectInvalid({
        ...carousel,
        timing: reel.timing
      });
    });

    it('requires a resource catalog', () => {
      expectInvalid({
        ...carousel,
        resources: undefined
      });
    });

    it('requires a safe area configuration', () => {
      expectInvalid({
        ...carousel,
        safeArea: undefined
      });
    });

    it('rejects empty page collections', () => {
      expectInvalid({
        ...carousel,
        pages: []
      });
    });

    it('rejects empty scene collections', () => {
      expectInvalid({
        ...reel,
        scenes: []
      });
    });

    it.each([
      { engine: 'hyperframes' },
      { productionId: createId(500) },
      { projectId: createId(501) },
      { revision: 1 },
      { durationMs: 18000 },
      { zoom: 0.5 },
      { selectedElementId: textElement.id }
    ])('rejects unrelated document properties: %j', (extra) => {
      expectInvalid({
        ...reel,
        ...extra
      });
    });
  });

  describe('resource integrity', () => {
    it('rejects an unregistered image resource', () => {
      expectInvalid(
        {
          ...carousel,
          resources: []
        },
        ['pages', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('rejects an incompatible image resource', () => {
      expectInvalid(
        {
          ...carousel,
          resources: [
            {
              ...audioResource,
              id: imageResource.id
            }
          ]
        },
        ['pages', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('validates image references inside temporal scenes', () => {
      expectInvalid(
        {
          ...reel,
          resources: [videoResource, audioResource]
        },
        ['scenes', 1, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('rejects an unregistered video resource', () => {
      expectInvalid(
        {
          ...reel,
          resources: [imageResource, audioResource]
        },
        ['scenes', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('rejects an incompatible video resource', () => {
      expectInvalid(
        withVideoLayer({
          ...videoLayer,
          element: {
            ...videoElement,
            properties: {
              ...videoElement.properties,
              resourceId: imageResource.id
            }
          }
        }),
        ['scenes', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('rejects an unregistered audio resource', () => {
      expectInvalid(
        withAudioClip({
          ...audioClip,
          resourceId: createId(999)
        }),
        ['tracks', 0, 'items', 0, 'resourceId']
      );
    });

    it('rejects an incompatible audio resource', () => {
      expectInvalid(
        withAudioClip({
          ...audioClip,
          resourceId: videoResource.id
        }),
        ['tracks', 0, 'items', 0, 'resourceId']
      );
    });

    it('validates image references in global overlays', () => {
      expectInvalid(
        withTracks([
          {
            ...overlayTrack,
            items: [
              {
                element: {
                  ...imageElement,
                  id: createId(50),
                  properties: {
                    ...imageElement.properties,
                    resourceId: createId(999)
                  }
                },
                startMs: 0,
                durationMs: 18000
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('rejects video in an overlay referencing an incompatible resource', () => {
      expectInvalid(
        withTracks([
          {
            ...overlayTrack,
            items: [
              {
                ...videoLayer,
                element: {
                  ...videoElement,
                  id: createId(50),
                  properties: {
                    ...videoElement.properties,
                    resourceId: audioResource.id
                  }
                }
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('accepts resources with missing historical files', () => {
      const document = {
        ...reel,
        resources: reel.resources.map((resource) => ({
          ...resource,
          assetFileId: null
        }))
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it('accepts resource identifiers independently of content identifiers', () => {
      const document = {
        ...carousel,
        resources: [
          {
            ...imageResource,
            id: imageElement.id
          }
        ],
        pages: [
          {
            ...carousel.pages[0],
            layers: [
              {
                element: {
                  ...imageElement,
                  properties: {
                    ...imageElement.properties,
                    resourceId: imageElement.id
                  }
                }
              }
            ]
          }
        ]
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });
  });

  describe('media source duration', () => {
    it('accepts video ending exactly at the source boundary', () => {
      expect(compositionDocumentSchema.parse(reel)).toEqual(reel);
    });

    it('rejects video exceeding the known source duration', () => {
      expectInvalid(
        withVideoLayer({
          ...videoLayer,
          element: {
            ...videoElement,
            properties: {
              ...videoElement.properties,
              sourceStartMs: 6001
            }
          }
        }),
        ['scenes', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('rejects video starting at the source end', () => {
      expectInvalid(
        withVideoLayer({
          ...videoLayer,
          element: {
            ...videoElement,
            properties: {
              ...videoElement.properties,
              sourceStartMs: 11000
            }
          }
        }),
        ['scenes', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('accepts audio ending exactly at the source boundary', () => {
      expect(compositionDocumentSchema.parse(withAudioClip(audioClip))).toEqual(
        reel
      );
    });

    it('rejects audio exceeding the known source duration', () => {
      expectInvalid(
        withAudioClip({
          ...audioClip,
          sourceStartMs: 1001
        }),
        ['tracks', 0, 'items', 0, 'resourceId']
      );
    });

    it('rejects video overlays exceeding the known source duration', () => {
      expectInvalid(
        withTracks([
          {
            ...overlayTrack,
            items: [
              {
                ...videoLayer,
                durationMs: 5001,
                element: {
                  ...videoElement,
                  id: createId(50)
                }
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('accepts video and audio with unknown source durations', () => {
      const document = {
        ...reel,
        resources: [
          imageResource,
          {
            ...videoResource,
            durationMs: null
          },
          {
            ...audioResource,
            durationMs: null
          }
        ]
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it('preserves known duration constraints for missing historical files', () => {
      expectInvalid(
        {
          ...reel,
          resources: [
            imageResource,
            {
              ...videoResource,
              assetFileId: null,
              durationMs: 10000
            },
            audioResource
          ]
        },
        ['scenes', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });
  });

  describe('global track timing', () => {
    it('accepts global tracks crossing scene boundaries', () => {
      expect(compositionDocumentSchema.parse(reel)).toEqual(reel);
    });

    it('accepts track items ending at the composition boundary', () => {
      expect(
        temporalCompositionDocumentSchema.parse(
          withAudioClip({
            ...audioClip,
            startMs: 13000,
            durationMs: 5000,
            sourceStartMs: 0
          })
        ).tracks
      ).toEqual([
        {
          ...audioTrack,
          items: [
            {
              ...audioClip,
              startMs: 13000,
              durationMs: 5000,
              sourceStartMs: 0
            }
          ]
        },
        subtitleTrack,
        overlayTrack
      ]);
    });

    it.each([18000, 18001])(
      'rejects audio starting outside the composition at %s',
      (startMs) => {
        expectInvalid(
          withAudioClip({
            ...audioClip,
            startMs,
            durationMs: 100
          }),
          ['tracks', 0, 'items', 0, 'startMs']
        );
      }
    );

    it('rejects audio extending beyond the composition', () => {
      expectInvalid(
        withAudioClip({
          ...audioClip,
          startMs: 1
        }),
        ['tracks', 0, 'items', 0, 'durationMs']
      );
    });

    it('rejects subtitles extending beyond the composition', () => {
      expectInvalid(
        withTracks([
          {
            ...subtitleTrack,
            items: [
              {
                ...subtitleBlock,
                startMs: 15000
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'durationMs']
      );
    });

    it('rejects overlays extending beyond the composition', () => {
      expectInvalid(
        withTracks([
          {
            ...overlayTrack,
            items: [
              {
                ...overlayTrack.items[0],
                durationMs: 18001
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'durationMs']
      );
    });

    it('validates timing on disabled tracks', () => {
      expectInvalid(
        withTracks([
          {
            ...audioTrack,
            enabled: false,
            items: [
              {
                ...audioClip,
                startMs: 1
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'durationMs']
      );
    });

    it('validates resources on disabled tracks', () => {
      expectInvalid(
        withTracks([
          {
            ...audioTrack,
            enabled: false,
            items: [
              {
                ...audioClip,
                resourceId: createId(999)
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'resourceId']
      );
    });

    it('validates resource references on hidden visual elements', () => {
      expectInvalid(
        withVideoLayer({
          ...videoLayer,
          element: {
            ...videoElement,
            visible: false,
            properties: {
              ...videoElement.properties,
              resourceId: createId(999)
            }
          }
        }),
        ['scenes', 0, 'layers', 0, 'element', 'properties', 'resourceId']
      );
    });

    it('detects track conflicts after reducing scene duration', () => {
      expectInvalid(
        {
          ...reel,
          scenes: [
            reel.scenes[0],
            {
              ...reel.scenes[1],
              durationMs: 9000,
              layers: []
            }
          ]
        },
        ['tracks', 0, 'items', 0, 'durationMs']
      );
    });
  });

  describe('cross-component identifiers', () => {
    it('rejects collisions between tracks and scenes', () => {
      expectInvalid(
        withTracks([
          {
            ...audioTrack,
            id: reel.scenes[0].id
          }
        ]),
        ['tracks', 0, 'id']
      );
    });

    it('rejects collisions between tracks and scene elements', () => {
      expectInvalid(
        withTracks([
          {
            ...audioTrack,
            id: videoElement.id.toUpperCase()
          }
        ]),
        ['tracks', 0, 'id']
      );
    });

    it('rejects collisions between audio clips and scenes', () => {
      expectInvalid(
        withAudioClip({
          ...audioClip,
          id: reel.scenes[0].id
        }),
        ['tracks', 0, 'items', 0, 'id']
      );
    });

    it('rejects collisions between audio clips and scene elements', () => {
      expectInvalid(
        withAudioClip({
          ...audioClip,
          id: videoElement.id
        }),
        ['tracks', 0, 'items', 0, 'id']
      );
    });

    it('rejects collisions between subtitle blocks and scene elements', () => {
      expectInvalid(
        withTracks([
          {
            ...subtitleTrack,
            items: [
              {
                ...subtitleBlock,
                id: imageElement.id
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'id']
      );
    });

    it('rejects collisions between overlays and scene elements', () => {
      expectInvalid(
        withTracks([
          {
            ...overlayTrack,
            items: [
              {
                ...overlayTrack.items[0],
                element: {
                  ...textElement,
                  id: videoElement.id
                }
              }
            ]
          }
        ]),
        ['tracks', 0, 'items', 0, 'element', 'id']
      );
    });
  });

  describe('nested schema validations', () => {
    it('rejects duplicate page identifiers', () => {
      expectInvalid({
        ...carousel,
        pages: [
          carousel.pages[0],
          {
            ...carousel.pages[1],
            id: carousel.pages[0].id
          }
        ]
      });
    });

    it('rejects duplicate resource identifiers', () => {
      expectInvalid({
        ...carousel,
        resources: [imageResource, imageResource]
      });
    });

    it('rejects duplicate track identifiers', () => {
      expectInvalid(
        withTracks([
          audioTrack,
          {
            ...subtitleTrack,
            id: audioTrack.id
          }
        ])
      );
    });

    it('rejects scene layers exceeding their scene duration', () => {
      expectInvalid(
        withVideoLayer({
          ...videoLayer,
          startMs: 4000
        }),
        ['scenes', 0, 'layers', 0, 'durationMs']
      );
    });

    it('rejects invalid safe area margins', () => {
      expectInvalid(
        {
          ...carousel,
          safeArea: {
            enabled: true,
            margins: {
              ...safeArea.margins,
              left: 0.5,
              right: 0.5
            }
          }
        },
        ['safeArea', 'margins', 'right']
      );
    });

    it('accepts an enforce element outside the safe area while editing', () => {
      const document = {
        ...carousel,
        pages: [
          {
            ...carousel.pages[0],
            layers: [
              {
                element: {
                  ...imageElement,
                  safeAreaPolicy: 'ENFORCE',
                  transform: {
                    ...transform,
                    x: -100,
                    y: -50
                  }
                }
              }
            ]
          }
        ]
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });

    it('preserves disabled safe area configuration', () => {
      const document = {
        ...reel,
        safeArea: {
          ...safeArea,
          enabled: false
        }
      };

      expect(compositionDocumentSchema.parse(document)).toEqual(document);
    });
  });
});

describe('staticCompositionDocumentSchema', () => {
  it('accepts a complete static document', () => {
    expect(staticCompositionDocumentSchema.parse(carousel)).toEqual(carousel);
  });

  it('performs cross-component resource validation directly', () => {
    expect(
      staticCompositionDocumentSchema.safeParse({
        ...carousel,
        resources: []
      }).success
    ).toBe(false);
  });

  it('rejects temporal documents', () => {
    expect(staticCompositionDocumentSchema.safeParse(reel).success).toBe(false);
  });
});

describe('narration insertion records', () => {
  const insertionId = createId(801);
  function configured(): TemporalCompositionDocument {
    const record: NarrationInsertion = {
      schemaVersion: 1,
      narrationInsertionId: insertionId,
      origin: {
        kind: 'SPEECH_SYNTHESIS',
        audioAssetId: createId(802),
        assetFileId: audioResource.assetFileId!,
        checksum: audioResource.checksum,
        speechResultId: createId(803)
      },
      subtitles: { enabled: false },
      placementStartMs: 0,
      baseline: {
        fragments: [
          {
            clipId: audioClip.id,
            trackId: audioTrack.id,
            startMs: audioClip.startMs,
            sourceStartMs: audioClip.sourceStartMs,
            durationMs: audioClip.durationMs,
            gain: audioClip.gain,
            trackEnabled: true
          }
        ],
        subtitleTracks: []
      }
    };
    return {
      ...withTracks([
        {
          ...audioTrack,
          items: [{ ...audioClip, narrationInsertionId: insertionId }]
        }
      ]),
      narrationInsertions: [record]
    };
  }
  it('preserves old drafts and restores configured drafts through JSON', () => {
    expect(temporalCompositionDocumentSchema.parse(reel)).not.toHaveProperty(
      'narrationInsertions'
    );
    const doc = configured();
    expect(
      temporalCompositionDocumentSchema.parse(JSON.parse(JSON.stringify(doc)))
    ).toEqual(doc);
    expect(
      compositionDocumentSchema.safeParse({
        ...carousel,
        narrationInsertions: doc.narrationInsertions
      }).success
    ).toBe(false);
  });
  it('preserves records through draft creation, update and retrieval', () => {
    const doc = configured();
    const create = createProductionDraftSchema.parse(
      JSON.parse(JSON.stringify({ composition: doc }))
    );
    const update = updateProductionDraftSchema.parse({
      composition: create.composition,
      expectedRevision: 1
    });
    const loaded = productionDraftSchema.parse({
      productionId: createId(810),
      composition: update.composition,
      revision: 2,
      createdAt: '2026-12-27T12:00:00.000Z',
      updatedAt: '2026-12-27T12:01:00.000Z'
    });
    expect(loaded.composition).toEqual(doc);
  });
  it('accepts imported audio and explicit subtitle options including zero pause', () => {
    const record = configured().narrationInsertions![0]!;
    const { audioAssetId, assetFileId, checksum } = record.origin;
    const input = {
      ...record,
      origin: { kind: 'IMPORTED_AUDIO', audioAssetId, assetFileId, checksum },
      subtitles: {
        enabled: true,
        resultId: createId(804),
        language: 'es',
        method: 'DTW',
        pause: 0
      },
      baseline: {
        ...record.baseline,
        subtitleTracks: [
          {
            trackId: createId(805),
            clipId: audioClip.id,
            contentChecksum: 'ab'.repeat(32)
          }
        ]
      }
    };
    expect(narrationInsertionSchema.parse(input)).toEqual(input);
    expect(
      narrationInsertionSchema.safeParse({
        ...input,
        subtitles: { ...input.subtitles, pause: -1 }
      }).success
    ).toBe(false);
    expect(
      narrationInsertionSchema.safeParse({
        ...input,
        subtitles: { ...input.subtitles, language: 'ES' }
      }).success
    ).toBe(false);
  });
  it('rejects missing result identity, invalid baseline references and duplicate fragment IDs', () => {
    const record = configured().narrationInsertions![0]!;
    expect(
      narrationInsertionSchema.safeParse({
        ...record,
        origin: { ...record.origin, speechResultId: undefined }
      }).success
    ).toBe(false);
    const baseline = record.baseline;
    expect(
      narrationInsertionSchema.safeParse({
        ...record,
        baseline: {
          ...baseline,
          fragments: [baseline.fragments[0], baseline.fragments[0]]
        }
      }).success
    ).toBe(false);
    expect(
      narrationInsertionSchema.safeParse({
        ...record,
        subtitles: {
          enabled: true,
          resultId: createId(804),
          language: 'es',
          method: 'DTW',
          pause: 'AUTO'
        },
        baseline: {
          ...baseline,
          subtitleTracks: [
            {
              trackId: createId(805),
              clipId: createId(999),
              contentChecksum: 'ab'.repeat(32)
            }
          ]
        }
      }).success
    ).toBe(false);
  });
  it('rejects duplicate records, missing live clips and changed origin', () => {
    const doc = configured();
    const record = doc.narrationInsertions![0]!;
    expectInvalid({
      ...doc,
      narrationInsertions: [
        record,
        {
          ...record,
          narrationInsertionId: record.narrationInsertionId.toUpperCase()
        }
      ]
    });
    expectInvalid({ ...doc, tracks: [] });
    expectInvalid({
      ...doc,
      narrationInsertions: [
        { ...record, origin: { ...record.origin, checksum: '00'.repeat(32) } }
      ]
    });
    expectInvalid({
      ...doc,
      narrationInsertions: [
        { ...record, origin: { ...record.origin, assetFileId: createId(809) } }
      ]
    });
  });
  it('accepts a surviving fragment even after the original clip was removed', () => {
    const doc = configured();
    const moved = {
      ...doc,
      tracks: [
        {
          ...audioTrack,
          items: [
            {
              ...audioClip,
              id: createId(806),
              startMs: 500,
              durationMs: 2000,
              narrationInsertionId: insertionId
            }
          ]
        }
      ]
    };
    const parsed = temporalCompositionDocumentSchema.parse(moved);
    expect(parsed.narrationInsertions).toEqual(doc.narrationInsertions);
    expect(pruneNarrationInsertions(parsed)).toBe(parsed);
  });
  it('removes only orphaned records without changing the old draft or its resources', () => {
    const doc = configured();
    const empty = { ...doc, tracks: [] };
    const next = pruneNarrationInsertions(empty);
    expect(next.narrationInsertions).toEqual([]);
    expect(doc.narrationInsertions).toHaveLength(1);
    expect(next.resources).toBe(doc.resources);
    expect(temporalCompositionDocumentSchema.parse(next)).toEqual(next);
    expect(pruneNarrationInsertions(reel)).toBe(reel);
  });
});

describe('temporalCompositionDocumentSchema', () => {
  it('accepts a complete temporal document', () => {
    expect(temporalCompositionDocumentSchema.parse(reel)).toEqual(reel);
  });

  it('performs cross-component timing validation directly', () => {
    expect(
      temporalCompositionDocumentSchema.safeParse(
        withAudioClip({
          ...audioClip,
          startMs: 1
        })
      ).success
    ).toBe(false);
  });

  it('rejects static documents', () => {
    expect(temporalCompositionDocumentSchema.safeParse(carousel).success).toBe(
      false
    );
  });
});
