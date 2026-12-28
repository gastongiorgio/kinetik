import { describe, expect, it } from 'vitest';

import {
  compositionAudioClipSchema,
  compositionAudioTrackSchema,
  compositionOverlayTrackSchema,
  compositionPageSchema,
  compositionSceneSchema,
  compositionStaticLayerSchema,
  compositionSubtitleBlockSchema,
  compositionSubtitleStyleSchema,
  getCompositionSubtitleDisplay,
  compositionSubtitleTrackSchema,
  compositionTemporalLayerSchema,
  compositionTrackSchema,
  compositionTracksSchema,
  compositionVideoElementSchema,
  compositionVisualElementSchema,
  type CompositionAudioClip,
  type CompositionAudioTrack,
  type CompositionOverlayTrack,
  type CompositionSubtitleBlock,
  type CompositionSubtitleTrack,
  type CompositionTextElement,
  type CompositionVideoElement
} from '../../src/index.js';

function createId(value: number): string {
  return `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;
}

const transform = {
  x: 100,
  y: 200,
  width: 800,
  height: 160,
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

const textElement: CompositionTextElement = {
  id: createId(1),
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

const videoElement: CompositionVideoElement = {
  id: createId(2),
  name: 'Video de prueba',
  type: 'VIDEO',
  transform,
  opacity: 1,
  visible: true,
  properties: {
    resourceId: createId(100),
    fit: 'COVER',
    sourceStartMs: 6000,
    audioGain: 0
  }
};

const videoLayer = {
  element: videoElement,
  startMs: 2000,
  durationMs: 5000
};

const audioClip: CompositionAudioClip = {
  id: createId(3),
  resourceId: createId(101),
  startMs: 0,
  durationMs: 5000,
  sourceStartMs: 1000,
  gain: 1
};

const audioTrack: CompositionAudioTrack = {
  id: createId(4),
  name: 'Narración',
  type: 'AUDIO',
  enabled: true,
  purpose: 'NARRATION',
  items: [audioClip]
};

const subtitleBlock: CompositionSubtitleBlock = {
  id: createId(5),
  text: 'Aprendé a ahorrar.',
  startMs: 1000,
  durationMs: 3000,
  words: [
    {
      text: 'Aprendé',
      startMs: 0,
      durationMs: 900
    },
    {
      text: 'a',
      startMs: 1000,
      durationMs: 200
    },
    {
      text: 'ahorrar.',
      startMs: 1300,
      durationMs: 1700
    }
  ]
};

const subtitleTrack: CompositionSubtitleTrack = {
  id: createId(6),
  name: 'Subtítulos',
  type: 'SUBTITLE',
  enabled: true,
  style: {
    transform,
    opacity: 1,
    textStyle
  },
  items: [subtitleBlock]
};

describe('subtitle presentation', () => {
  it('keeps old styles intact and validates optional presentation and color', () => {
    expect(compositionSubtitleStyleSchema.parse(subtitleTrack.style)).toEqual(
      subtitleTrack.style
    );
    for (const presentation of ['CLASSIC', 'KARAOKE', 'WORD_BY_WORD']) {
      const style = {
        ...subtitleTrack.style,
        presentation,
        highlightColor: '#FACC15'
      };
      expect(compositionSubtitleStyleSchema.parse(style)).toEqual(style);
    }
    expect(
      compositionSubtitleStyleSchema.safeParse({
        ...subtitleTrack.style,
        presentation: 'OTHER'
      }).success
    ).toBe(false);
    expect(
      compositionSubtitleStyleSchema.safeParse({
        ...subtitleTrack.style,
        highlightColor: 'yellow'
      }).success
    ).toBe(false);
  });
  it('highlights the correct occurrence without changing the visible text', () => {
    const block = {
      text: 'Sí, sí, sí.',
      words: [{ text: 'Sí,' }, { text: 'sí,' }, { text: 'sí.' }]
    };
    expect(getCompositionSubtitleDisplay(block, {}, 1)).toEqual({
      text: block.text
    });
    expect(
      getCompositionSubtitleDisplay(
        block,
        { presentation: 'KARAOKE', highlightColor: '#FF0000' },
        1
      )
    ).toEqual({
      text: block.text,
      highlight: { start: 4, end: 7, color: '#FF0000' }
    });
    expect(
      getCompositionSubtitleDisplay(block, { presentation: 'KARAOKE' }, 0)
    ).toEqual({
      text: block.text,
      highlight: { start: 0, end: 3, color: '#FACC15' }
    });
    expect(
      getCompositionSubtitleDisplay(block, { presentation: 'KARAOKE' }, null)
    ).toEqual({ text: block.text });
  });
  it('displays only the timed word and preserves phrases without reliable word mapping', () => {
    const block = {
      text: 'Uno dos.',
      words: [{ text: 'Uno' }, { text: 'dos.' }]
    };
    const style = { presentation: 'WORD_BY_WORD' } as const;
    expect(getCompositionSubtitleDisplay(block, style, 1)).toEqual({
      text: 'dos.'
    });
    expect(getCompositionSubtitleDisplay(block, style, null)).toEqual({
      text: ''
    });
    for (const presentation of ['KARAOKE', 'WORD_BY_WORD'] as const) {
      expect(
        getCompositionSubtitleDisplay(
          { ...block, words: [] },
          { presentation },
          null
        )
      ).toEqual({ text: block.text });
      const corrected = { ...block, text: 'Tres cuatro.' };
      expect(
        getCompositionSubtitleDisplay(corrected, { presentation }, 1)
      ).toEqual({ text: corrected.text });
    }
  });
});

const overlayTrack: CompositionOverlayTrack = {
  id: createId(7),
  name: 'Superposición',
  type: 'OVERLAY',
  enabled: true,
  items: [
    {
      element: textElement,
      startMs: 0,
      durationMs: 10000
    }
  ]
};

describe('compositionVideoElementSchema', () => {
  it('accepts a valid video element', () => {
    expect(compositionVideoElementSchema.parse(videoElement)).toEqual(
      videoElement
    );
  });

  it.each(['CONTAIN', 'COVER', 'STRETCH'])(
    'accepts video fit mode %s',
    (fit) => {
      const element = {
        ...videoElement,
        properties: {
          ...videoElement.properties,
          fit
        }
      };

      expect(compositionVideoElementSchema.parse(element)).toEqual(element);
    }
  );

  it.each([0, 0.25, 1, 2, 4])('accepts audio gain %s', (audioGain) => {
    const element = {
      ...videoElement,
      properties: {
        ...videoElement.properties,
        audioGain
      }
    };

    expect(compositionVideoElementSchema.parse(element)).toEqual(element);
  });

  it.each([
    { field: 'resourceId', value: 'invalid-id' },
    { field: 'resourceId', value: 'media/video.mp4' },
    { field: 'fit', value: 'UNKNOWN' },
    { field: 'sourceStartMs', value: -1 },
    { field: 'sourceStartMs', value: 0.5 },
    { field: 'sourceStartMs', value: '1000' },
    { field: 'sourceStartMs', value: Number.NaN },
    { field: 'audioGain', value: -0.1 },
    { field: 'audioGain', value: 4.1 },
    { field: 'audioGain', value: Number.POSITIVE_INFINITY },
    { field: 'audioGain', value: undefined }
  ])('rejects invalid video property $field: $value', ({ field, value }) => {
    expect(
      compositionVideoElementSchema.safeParse({
        ...videoElement,
        properties: {
          ...videoElement.properties,
          [field]: value
        }
      }).success
    ).toBe(false);
  });

  it('rejects unknown video properties', () => {
    expect(
      compositionVideoElementSchema.safeParse({
        ...videoElement,
        properties: {
          ...videoElement.properties,
          filePath: 'video.mp4'
        }
      }).success
    ).toBe(false);
  });
});

describe('temporal video layers', () => {
  it('accepts a valid video layer', () => {
    expect(compositionTemporalLayerSchema.parse(videoLayer)).toEqual(
      videoLayer
    );
  });

  it('accepts video inside a temporal scene', () => {
    const scene = {
      id: createId(8),
      name: 'Escena',
      durationMs: 8000,
      layers: [videoLayer]
    };

    expect(compositionSceneSchema.parse(scene)).toEqual(scene);
  });

  it('rejects video in the static visual element schema', () => {
    expect(compositionVisualElementSchema.safeParse(videoElement).success).toBe(
      false
    );
  });

  it('rejects video in a static layer', () => {
    expect(
      compositionStaticLayerSchema.safeParse({
        element: videoElement
      }).success
    ).toBe(false);
  });

  it('rejects video in a static page', () => {
    expect(
      compositionPageSchema.safeParse({
        id: createId(8),
        name: 'Página',
        layers: [{ element: videoElement }]
      }).success
    ).toBe(false);
  });

  it('rejects video extending beyond a scene', () => {
    expect(
      compositionSceneSchema.safeParse({
        id: createId(8),
        name: 'Escena',
        durationMs: 6000,
        layers: [videoLayer]
      }).success
    ).toBe(false);
  });

  it('rejects unsafe layer time ranges', () => {
    expect(
      compositionTemporalLayerSchema.safeParse({
        ...videoLayer,
        startMs: Number.MAX_SAFE_INTEGER
      }).success
    ).toBe(false);
  });

  it('rejects unsafe video source time ranges', () => {
    expect(
      compositionTemporalLayerSchema.safeParse({
        ...videoLayer,
        element: {
          ...videoElement,
          properties: {
            ...videoElement.properties,
            sourceStartMs: Number.MAX_SAFE_INTEGER
          }
        }
      }).success
    ).toBe(false);
  });

  it('accepts a source end at the safe integer boundary', () => {
    const layer = {
      ...videoLayer,
      element: {
        ...videoElement,
        properties: {
          ...videoElement.properties,
          sourceStartMs: Number.MAX_SAFE_INTEGER - videoLayer.durationMs
        }
      }
    };

    expect(compositionTemporalLayerSchema.parse(layer)).toEqual(layer);
  });
});

describe('compositionAudioClipSchema', () => {
  it('accepts a valid audio clip', () => {
    expect(compositionAudioClipSchema.parse(audioClip)).toEqual(audioClip);
  });

  it.each([0, 0.25, 1, 2, 4])('accepts clip gain %s', (gain) => {
    expect(
      compositionAudioClipSchema.safeParse({
        ...audioClip,
        gain
      }).success
    ).toBe(true);
  });

  it.each([
    { field: 'id', value: 'invalid-id' },
    { field: 'resourceId', value: 'invalid-id' },
    { field: 'startMs', value: -1 },
    { field: 'startMs', value: 0.5 },
    { field: 'durationMs', value: 0 },
    { field: 'durationMs', value: -1 },
    { field: 'durationMs', value: 0.5 },
    { field: 'sourceStartMs', value: -1 },
    { field: 'sourceStartMs', value: 0.5 },
    { field: 'gain', value: -1 },
    { field: 'gain', value: 4.1 },
    { field: 'gain', value: Number.NaN },
    { field: 'gain', value: '1' }
  ])('rejects invalid audio property $field: $value', ({ field, value }) => {
    expect(
      compositionAudioClipSchema.safeParse({
        ...audioClip,
        [field]: value
      }).success
    ).toBe(false);
  });

  it.each(['startMs', 'sourceStartMs'])(
    'rejects unsafe audio ranges in %s',
    (field) => {
      expect(
        compositionAudioClipSchema.safeParse({
          ...audioClip,
          [field]: Number.MAX_SAFE_INTEGER
        }).success
      ).toBe(false);
    }
  );

  it('rejects physical audio file paths', () => {
    expect(
      compositionAudioClipSchema.safeParse({
        ...audioClip,
        filePath: 'audio.wav'
      }).success
    ).toBe(false);
  });
});

describe('compositionAudioTrackSchema', () => {
  it('limits insertion identifiers to narration and rejects invalid IDs', () => {
    const clip = { ...audioClip, narrationInsertionId: createId(99) };
    for (const purpose of ['MUSIC', 'SOUND_EFFECT']) {
      expect(
        compositionAudioTrackSchema.safeParse({
          ...audioTrack,
          purpose,
          items: [clip]
        }).success
      ).toBe(false);
    }
    expect(
      compositionAudioClipSchema.safeParse({
        ...clip,
        narrationInsertionId: 'bad'
      }).success
    ).toBe(false);
  });
  it('rejects one insertion spanning different resources across tracks', () => {
    const clip = { ...audioClip, narrationInsertionId: createId(99) };
    const a = { ...audioTrack, purpose: 'NARRATION', items: [clip] };
    const b = {
      ...a,
      id: createId(431),
      items: [
        {
          ...clip,
          id: createId(432),
          narrationInsertionId: createId(99).toUpperCase()
        }
      ]
    };
    expect(compositionTracksSchema.safeParse([a, b]).success).toBe(true);
    b.items[0]!.resourceId = createId(433);
    expect(compositionTracksSchema.safeParse([a, b]).success).toBe(false);
  });
  it.each(['NARRATION', 'MUSIC', 'SOUND_EFFECT'])(
    'accepts audio purpose %s',
    (purpose) => {
      const track = {
        ...audioTrack,
        purpose
      };

      expect(compositionAudioTrackSchema.parse(track)).toEqual(track);
    }
  );

  it('accepts overlapping audio clips', () => {
    const track = {
      ...audioTrack,
      items: [
        audioClip,
        {
          ...audioClip,
          id: createId(9),
          startMs: 2000
        }
      ]
    };

    expect(compositionAudioTrackSchema.parse(track)).toEqual(track);
  });

  it('accepts an empty audio track', () => {
    expect(
      compositionAudioTrackSchema.safeParse({
        ...audioTrack,
        items: []
      }).success
    ).toBe(true);
  });

  it('accepts a disabled audio track', () => {
    const track = {
      ...audioTrack,
      enabled: false
    };

    expect(compositionAudioTrackSchema.parse(track)).toEqual(track);
  });

  it('rejects an unsupported audio purpose', () => {
    expect(
      compositionAudioTrackSchema.safeParse({
        ...audioTrack,
        purpose: 'UNKNOWN'
      }).success
    ).toBe(false);
  });

  it('rejects subtitle blocks inside audio tracks', () => {
    expect(
      compositionAudioTrackSchema.safeParse({
        ...audioTrack,
        items: [subtitleBlock]
      }).success
    ).toBe(false);
  });
});

describe('compositionSubtitleBlockSchema', () => {
  it('accepts a semantic block with word-level timing', () => {
    expect(compositionSubtitleBlockSchema.parse(subtitleBlock)).toEqual(
      subtitleBlock
    );
  });

  it('accepts manual subtitles without word-level timing', () => {
    const block = {
      ...subtitleBlock,
      words: []
    };

    expect(compositionSubtitleBlockSchema.parse(block)).toEqual(block);
  });

  it('preserves text, punctuation and whitespace', () => {
    const block = {
      ...subtitleBlock,
      text: ' Aprendé\n a ahorrar. '
    };

    expect(compositionSubtitleBlockSchema.parse(block)).toEqual(block);
  });

  it('accepts consecutive words sharing a time boundary', () => {
    const block = {
      ...subtitleBlock,
      words: [
        {
          text: 'Hola',
          startMs: 0,
          durationMs: 1000
        },
        {
          text: 'mundo',
          startMs: 1000,
          durationMs: 2000
        }
      ]
    };

    expect(compositionSubtitleBlockSchema.parse(block)).toEqual(block);
  });

  it.each([
    { field: 'text', value: '' },
    { field: 'text', value: '   ' },
    { field: 'startMs', value: -1 },
    { field: 'durationMs', value: 0 },
    { field: 'durationMs', value: 0.5 },
    { field: 'words', value: undefined }
  ])('rejects invalid subtitle block property $field', ({ field, value }) => {
    expect(
      compositionSubtitleBlockSchema.safeParse({
        ...subtitleBlock,
        [field]: value
      }).success
    ).toBe(false);
  });

  it.each([
    { text: '', startMs: 0, durationMs: 100 },
    { text: '   ', startMs: 0, durationMs: 100 },
    { text: 'Hola', startMs: -1, durationMs: 100 },
    { text: 'Hola', startMs: 0, durationMs: 0 },
    { text: 'Hola', startMs: 0.5, durationMs: 100 },
    { text: 'Hola', startMs: 3000, durationMs: 100 },
    { text: 'Hola', startMs: 2900, durationMs: 200 }
  ])('rejects an invalid word: %j', (word) => {
    expect(
      compositionSubtitleBlockSchema.safeParse({
        ...subtitleBlock,
        words: [word]
      }).success
    ).toBe(false);
  });

  it('rejects overlapping words', () => {
    const result = compositionSubtitleBlockSchema.safeParse({
      ...subtitleBlock,
      words: [
        {
          text: 'Hola',
          startMs: 0,
          durationMs: 1500
        },
        {
          text: 'mundo',
          startMs: 1000,
          durationMs: 1000
        }
      ]
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['words', 1, 'startMs']
          })
        ])
      );
    }
  });

  it('rejects out-of-order words', () => {
    expect(
      compositionSubtitleBlockSchema.safeParse({
        ...subtitleBlock,
        words: [...subtitleBlock.words].reverse()
      }).success
    ).toBe(false);
  });

  it('rejects unsafe subtitle block time ranges', () => {
    expect(
      compositionSubtitleBlockSchema.safeParse({
        ...subtitleBlock,
        startMs: Number.MAX_SAFE_INTEGER
      }).success
    ).toBe(false);
  });
});

describe('compositionSubtitleTrackSchema', () => {
  it('accepts a styled subtitle track', () => {
    expect(compositionSubtitleTrackSchema.parse(subtitleTrack)).toEqual(
      subtitleTrack
    );
  });

  it('accepts an empty subtitle track', () => {
    expect(
      compositionSubtitleTrackSchema.safeParse({
        ...subtitleTrack,
        items: []
      }).success
    ).toBe(true);
  });

  it('accepts consecutive subtitle blocks', () => {
    const track = {
      ...subtitleTrack,
      items: [
        subtitleBlock,
        {
          ...subtitleBlock,
          id: createId(9),
          startMs: 4000
        }
      ]
    };

    expect(compositionSubtitleTrackSchema.parse(track)).toEqual(track);
  });

  it('rejects overlapping subtitle blocks', () => {
    const result = compositionSubtitleTrackSchema.safeParse({
      ...subtitleTrack,
      items: [
        subtitleBlock,
        {
          ...subtitleBlock,
          id: createId(9),
          startMs: 3999
        }
      ]
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['items', 1, 'startMs']
          })
        ])
      );
    }
  });

  it('rejects out-of-order subtitle blocks', () => {
    expect(
      compositionSubtitleTrackSchema.safeParse({
        ...subtitleTrack,
        items: [
          subtitleBlock,
          {
            ...subtitleBlock,
            id: createId(9),
            startMs: 0
          }
        ]
      }).success
    ).toBe(false);
  });

  it('rejects invalid subtitle appearance', () => {
    expect(
      compositionSubtitleTrackSchema.safeParse({
        ...subtitleTrack,
        style: {
          ...subtitleTrack.style,
          opacity: 2
        }
      }).success
    ).toBe(false);
  });

  it('rejects redundant text inside track styling', () => {
    expect(
      compositionSubtitleTrackSchema.safeParse({
        ...subtitleTrack,
        style: {
          ...subtitleTrack.style,
          textStyle: {
            ...textStyle,
            text: 'Unexpected text'
          }
        }
      }).success
    ).toBe(false);
  });

  it('rejects audio clips inside subtitle tracks', () => {
    expect(
      compositionSubtitleTrackSchema.safeParse({
        ...subtitleTrack,
        items: [audioClip]
      }).success
    ).toBe(false);
  });
});

describe('compositionOverlayTrackSchema', () => {
  it('accepts global visual elements', () => {
    expect(compositionOverlayTrackSchema.parse(overlayTrack)).toEqual(
      overlayTrack
    );
  });

  it('accepts global video layers', () => {
    const track = {
      ...overlayTrack,
      items: [videoLayer]
    };

    expect(compositionOverlayTrackSchema.parse(track)).toEqual(track);
  });

  it('accepts overlapping overlay layers', () => {
    const track = {
      ...overlayTrack,
      items: [...overlayTrack.items, videoLayer]
    };

    expect(compositionOverlayTrackSchema.parse(track)).toEqual(track);
  });

  it('rejects elements without timing', () => {
    expect(
      compositionOverlayTrackSchema.safeParse({
        ...overlayTrack,
        items: [{ element: textElement }]
      }).success
    ).toBe(false);
  });

  it('rejects audio clips inside overlay tracks', () => {
    expect(
      compositionOverlayTrackSchema.safeParse({
        ...overlayTrack,
        items: [audioClip]
      }).success
    ).toBe(false);
  });
});

describe('compositionTrackSchema', () => {
  it.each([audioTrack, subtitleTrack, overlayTrack])(
    'accepts a $type track',
    (track) => {
      expect(compositionTrackSchema.parse(track)).toEqual(track);
    }
  );

  it.each([
    { field: 'id', value: 'invalid-id' },
    { field: 'name', value: '' },
    { field: 'name', value: '   ' },
    { field: 'name', value: 'a'.repeat(121) },
    { field: 'enabled', value: 'true' },
    { field: 'enabled', value: undefined },
    { field: 'type', value: 'UNKNOWN' },
    { field: 'items', value: undefined }
  ])('rejects invalid track property $field', ({ field, value }) => {
    expect(
      compositionTrackSchema.safeParse({
        ...audioTrack,
        [field]: value
      }).success
    ).toBe(false);
  });

  it('rejects editor-specific track properties', () => {
    expect(
      compositionTrackSchema.safeParse({
        ...audioTrack,
        selected: true
      }).success
    ).toBe(false);
  });
});

describe('compositionTracksSchema', () => {
  const tracks = [audioTrack, subtitleTrack, overlayTrack];

  it('accepts an empty track collection', () => {
    expect(compositionTracksSchema.parse([])).toEqual([]);
  });

  it('accepts mixed track types and preserves their order', () => {
    expect(compositionTracksSchema.parse(tracks)).toEqual(tracks);
  });

  it('preserves tracks through JSON serialization', () => {
    const restored: unknown = JSON.parse(JSON.stringify(tracks));

    expect(compositionTracksSchema.parse(restored)).toEqual(tracks);
  });

  it('rejects duplicate track identifiers', () => {
    expect(
      compositionTracksSchema.safeParse([
        audioTrack,
        {
          ...subtitleTrack,
          id: audioTrack.id
        }
      ]).success
    ).toBe(false);
  });

  it('rejects duplicate track identifiers regardless of case', () => {
    expect(
      compositionTracksSchema.safeParse([
        audioTrack,
        {
          ...subtitleTrack,
          id: audioTrack.id.toUpperCase()
        }
      ]).success
    ).toBe(false);
  });

  it('rejects duplicate audio clip identifiers', () => {
    const result = compositionTracksSchema.safeParse([
      {
        ...audioTrack,
        items: [audioClip, audioClip]
      }
    ]);

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: [0, 'items', 1, 'id']
          })
        ])
      );
    }
  });

  it('rejects duplicate subtitle block identifiers', () => {
    expect(
      compositionTracksSchema.safeParse([
        {
          ...subtitleTrack,
          items: [
            subtitleBlock,
            {
              ...subtitleBlock,
              startMs: 4000
            }
          ]
        }
      ]).success
    ).toBe(false);
  });

  it('rejects duplicate overlay element identifiers', () => {
    expect(
      compositionTracksSchema.safeParse([
        {
          ...overlayTrack,
          items: [...overlayTrack.items, ...overlayTrack.items]
        }
      ]).success
    ).toBe(false);
  });

  it('rejects identifier collisions across track item types', () => {
    expect(
      compositionTracksSchema.safeParse([
        audioTrack,
        {
          ...subtitleTrack,
          items: [
            {
              ...subtitleBlock,
              id: audioClip.id
            }
          ]
        }
      ]).success
    ).toBe(false);
  });

  it('rejects identifier collisions between tracks and items', () => {
    expect(
      compositionTracksSchema.safeParse([
        {
          ...audioTrack,
          id: audioClip.id
        }
      ]).success
    ).toBe(false);
  });

  it('rejects identifier collisions involving overlay elements', () => {
    expect(
      compositionTracksSchema.safeParse([
        {
          ...audioTrack,
          id: textElement.id
        },
        overlayTrack
      ]).success
    ).toBe(false);
  });

  it('allows multiple clips referencing the same resource', () => {
    const track = {
      ...audioTrack,
      items: [
        audioClip,
        {
          ...audioClip,
          id: createId(9),
          startMs: 6000
        }
      ]
    };

    expect(compositionTracksSchema.parse([track])).toEqual([track]);
  });
});
