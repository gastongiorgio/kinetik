import { describe, expect, it } from 'vitest';

import {
  evaluateCompositionFrame,
  evaluateCompositionVisualFrame,
  temporalCompositionDocumentSchema,
  type CompositionAudioClip,
  type CompositionAudioPurpose,
  type CompositionAudioTrack,
  type CompositionOverlayTrack,
  type CompositionSubtitleBlock,
  type CompositionSubtitleStyle,
  type CompositionSubtitleTrack,
  type CompositionTemporalElement,
  type CompositionTemporalLayer,
  type CompositionVideoElement,
  type TemporalCompositionDocument
} from '../../src/index.js';

function id(value: number): string {
  return `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;
}

const transform = {
  x: 100,
  y: 200,
  width: 800,
  height: 160,
  rotation: 0
};

const subtitleStyle: CompositionSubtitleStyle = {
  transform,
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
};

function video(
  value: number,
  sourceStartMs: number,
  audioGain: number,
  flags: Partial<Pick<CompositionVideoElement, 'visible' | 'opacity'>> = {}
): CompositionVideoElement {
  return {
    id: id(value),
    name: `Video ${value}`,
    type: 'VIDEO',
    transform,
    visible: true,
    opacity: 1,
    properties: {
      resourceId: id(300),
      fit: 'COVER',
      sourceStartMs,
      audioGain
    },
    ...flags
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

function overlayTrack(
  value: number,
  items: CompositionTemporalLayer[],
  enabled = true
): CompositionOverlayTrack {
  return {
    id: id(value),
    name: `Pista visual ${value}`,
    type: 'OVERLAY',
    enabled,
    items
  };
}

function audioClip(
  value: number,
  startMs: number,
  durationMs: number,
  sourceStartMs: number,
  gain: number
): CompositionAudioClip {
  return {
    id: id(value),
    resourceId: id(301),
    startMs,
    durationMs,
    sourceStartMs,
    gain
  };
}

function audioTrack(
  value: number,
  purpose: CompositionAudioPurpose,
  items: CompositionAudioClip[],
  enabled = true
): CompositionAudioTrack {
  return {
    id: id(value),
    name: `Pista de audio ${value}`,
    type: 'AUDIO',
    purpose,
    enabled,
    items
  };
}

function subtitleTrack(
  value: number,
  items: CompositionSubtitleBlock[],
  enabled = true
): CompositionSubtitleTrack {
  return {
    id: id(value),
    name: `Subtítulos ${value}`,
    type: 'SUBTITLE',
    enabled,
    style: subtitleStyle,
    items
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
        id: id(300),
        assetFileId: null,
        name: 'Video',
        checksum: 'a'.repeat(64),
        mediaType: 'VIDEO',
        durationMs: 20000
      },
      {
        id: id(301),
        assetFileId: null,
        name: 'Audio',
        checksum: 'b'.repeat(64),
        mediaType: 'AUDIO',
        durationMs: 20000
      }
    ],

    scenes: [
      {
        id: id(1),
        name: 'Escena 1',
        durationMs: 4000,
        layers: [
          layer(video(10, 2000, 0), 500, 1500),
          {
            startMs: 0,
            durationMs: 4000,
            element: {
              id: id(12),
              name: 'Forma',
              type: 'SHAPE',
              transform,
              visible: true,
              opacity: 1,
              properties: {
                shape: 'RECTANGLE',
                fillColor: '#336699',
                stroke: null,
                cornerRadius: 0
              }
            }
          }
        ]
      },
      {
        id: id(2),
        name: 'Escena 2',
        durationMs: 3000,
        layers: [layer(video(11, 5000, 0.5), 250, 1000)]
      }
    ],

    tracks: [
      overlayTrack(200, [layer(video(20, 1000, 2), 2500, 3000)]),

      overlayTrack(201, [layer(video(21, 0, 1, { visible: false }), 0, 7000)]),

      overlayTrack(202, [layer(video(22, 0, 1), 0, 7000)], false),

      overlayTrack(203, [
        layer(video(23, 700, 1.5, { opacity: 0 }), 3000, 1000)
      ]),

      audioTrack(210, 'NARRATION', [audioClip(40, 1000, 4000, 1500, 2.5)]),

      audioTrack(211, 'MUSIC', [audioClip(41, 0, 7000, 250, 0.5)]),

      audioTrack(212, 'SOUND_EFFECT', [audioClip(42, 3000, 1500, 300, 0)]),

      audioTrack(213, 'MUSIC', [audioClip(43, 0, 7000, 0, 4)], false),

      subtitleTrack(220, [
        {
          id: id(50),
          text: 'Hola, estamos creando',
          startMs: 2000,
          durationMs: 3000,
          words: [
            {
              text: 'Hola,',
              startMs: 0,
              durationMs: 600
            },
            {
              text: 'estamos',
              startMs: 1000,
              durationMs: 1000
            },
            {
              text: 'creando',
              startMs: 2000,
              durationMs: 1000
            }
          ]
        },
        {
          id: id(51),
          text: 'Publicá tu contenido.',
          startMs: 5000,
          durationMs: 2000,
          words: []
        }
      ]),

      subtitleTrack(221, [
        {
          id: id(52),
          text: 'Texto adicional',
          startMs: 3500,
          durationMs: 1000,
          words: []
        }
      ]),

      subtitleTrack(
        222,
        [
          {
            id: id(53),
            text: 'Pista desactivada',
            startMs: 0,
            durationMs: 7000,
            words: []
          }
        ],
        false
      )
    ]
  });
}

function frameAt(composition: TemporalCompositionDocument, timeMs: number) {
  const frame = evaluateCompositionFrame(composition, timeMs);

  if (frame === null) {
    throw new Error('Expected an active composition frame.');
  }

  return frame;
}

describe('evaluateCompositionFrame', () => {
  describe('video evaluation', () => {
    it.each([
      [499, []],
      [500, [[10, 2000]]],
      [1999, [[10, 3499]]],
      [2000, []],
      [2500, [[20, 1000]]],
      [
        3000,
        [
          [20, 1500],
          [23, 700]
        ]
      ],
      [
        3999,
        [
          [20, 2499],
          [23, 1699]
        ]
      ],
      [4000, [[20, 2500]]],
      [
        4250,
        [
          [11, 5000],
          [20, 2750]
        ]
      ],
      [
        5249,
        [
          [11, 5999],
          [20, 3749]
        ]
      ],
      [5250, [[20, 3750]]],
      [5499, [[20, 3999]]],
      [5500, []]
    ] as const)(
      'resolves active video source positions at %s ms',
      (timeMs, expected) => {
        const frame = frameAt(createComposition(), timeMs);

        expect(
          frame.videos.map((item) => [item.element.id, item.sourceTimeMs])
        ).toEqual(
          expected.map(([value, sourceTimeMs]) => [id(value), sourceTimeMs])
        );
      }
    );

    it('preserves video audio gain independently of visual opacity', () => {
      const composition = createComposition();

      const silent = frameAt(composition, 500);
      const transparent = frameAt(composition, 3000);

      expect(silent.videos[0].element.properties.audioGain).toBe(0);

      expect(
        transparent.videos.find((item) => item.element.id === id(23))?.element
      ).toMatchObject({
        opacity: 0,
        properties: {
          audioGain: 1.5
        }
      });
    });

    it('preserves nonvideo elements in the visual frame', () => {
      const frame = frameAt(createComposition(), 0);

      expect(frame.layers.map((item) => item.element.id)).toEqual([id(12)]);

      expect(frame.videos).toEqual([]);
    });
  });

  describe('audio evaluation', () => {
    it.each([
      [0, [[41, 250]]],
      [999, [[41, 1249]]],
      [
        1000,
        [
          [40, 1500],
          [41, 1250]
        ]
      ],
      [
        3000,
        [
          [40, 3500],
          [41, 3250],
          [42, 300]
        ]
      ],
      [
        4000,
        [
          [40, 4500],
          [41, 4250],
          [42, 1300]
        ]
      ],
      [
        4499,
        [
          [40, 4999],
          [41, 4749],
          [42, 1799]
        ]
      ],
      [
        4500,
        [
          [40, 5000],
          [41, 4750]
        ]
      ],
      [5000, [[41, 5250]]],
      [6999, [[41, 7249]]]
    ] as const)(
      'resolves active audio source positions at %s ms',
      (timeMs, expected) => {
        const frame = frameAt(createComposition(), timeMs);

        expect(
          frame.audioClips.map((item) => [item.clip.id, item.sourceTimeMs])
        ).toEqual(
          expected.map(([value, sourceTimeMs]) => [id(value), sourceTimeMs])
        );
      }
    );

    it('preserves track purpose, clip gain and offset', () => {
      const frame = frameAt(createComposition(), 3250);

      expect(frame.audioClips[0]).toMatchObject({
        trackId: id(210),
        purpose: 'NARRATION',
        offsetMs: 2250,
        sourceTimeMs: 3750,
        clip: {
          id: id(40),
          gain: 2.5
        }
      });

      expect(frame.audioClips[1].purpose).toBe('MUSIC');

      expect(frame.audioClips[2]).toMatchObject({
        purpose: 'SOUND_EFFECT',
        offsetMs: 250,
        sourceTimeMs: 550,
        clip: {
          gain: 0
        }
      });
    });

    it('does not duplicate video audio as independent audio clips', () => {
      const frame = frameAt(createComposition(), 3000);

      expect(frame.videos).toHaveLength(2);
      expect(frame.audioClips).toHaveLength(3);
    });
  });

  describe('subtitle evaluation', () => {
    it.each([
      [1999, []],
      [2000, [[50, 0]]],
      [2599, [[50, 0]]],
      [2600, [[50, null]]],
      [2999, [[50, null]]],
      [3000, [[50, 1]]],
      [
        3500,
        [
          [50, 1],
          [52, null]
        ]
      ],
      [
        3999,
        [
          [50, 1],
          [52, null]
        ]
      ],
      [
        4000,
        [
          [50, 2],
          [52, null]
        ]
      ],
      [4500, [[50, 2]]],
      [4999, [[50, 2]]],
      [5000, [[51, null]]],
      [6999, [[51, null]]]
    ] as const)(
      'resolves active subtitle blocks and words at %s ms',
      (timeMs, expected) => {
        const frame = frameAt(createComposition(), timeMs);

        expect(
          frame.subtitles.map((item) => [item.block.id, item.activeWordIndex])
        ).toEqual(expected.map(([value, wordIndex]) => [id(value), wordIndex]));
      }
    );

    it('preserves subtitle text, style and block-relative offset', () => {
      const frame = frameAt(createComposition(), 3250);

      expect(frame.subtitles[0]).toMatchObject({
        trackId: id(220),
        offsetMs: 1250,
        activeWordIndex: 1,
        block: {
          text: 'Hola, estamos creando'
        },
        style: subtitleStyle
      });
    });

    it('preserves manual subtitles without word timing', () => {
      const frame = frameAt(createComposition(), 5500);

      expect(frame.subtitles[0]).toMatchObject({
        offsetMs: 500,
        activeWordIndex: null,
        block: {
          text: 'Publicá tu contenido.',
          words: []
        }
      });
    });
  });

  it('preserves the shared visual frame evaluation', () => {
    const composition = createComposition();
    const frame = frameAt(composition, 4250);

    const visualFrame = evaluateCompositionVisualFrame(composition, 4250);

    expect(frame).toMatchObject({
      timeMs: 4250,
      totalDurationMs: 7000,
      scene: {
        sceneId: id(2),
        localTimeMs: 250
      }
    });

    expect(frame.layers).toEqual(visualFrame?.layers);
  });

  it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, 7000, 7001])(
    'rejects invalid or unavailable time: %s',
    (timeMs) => {
      expect(evaluateCompositionFrame(createComposition(), timeMs)).toBeNull();
    }
  );

  it('does not modify the composition document', () => {
    const composition = createComposition();

    const original = structuredClone(composition);

    frameAt(composition, 0);
    frameAt(composition, 3000);
    frameAt(composition, 4250);
    frameAt(composition, 6999);

    expect(composition).toEqual(original);
  });
});
