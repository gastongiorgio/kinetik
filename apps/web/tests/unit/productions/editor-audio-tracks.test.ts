import type {
  MediaAsset,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  canInsertAudioAsset,
  insertAudioClip,
  removeAudioClip,
  getAudioClipMoveBounds,
  moveAudioClip,
  relocateAudioClip,
  type AudioInsertionInput,
  type AudioTrackUpdateResult
} from '@/features/productions/editor-audio-tracks';

import {
  asset,
  projectId,
  productionId,
  anotherProjectId
} from '../resources/fixtures';

const id = (suffix: number) =>
  `550e8400-e29b-41d4-a716-${String(suffix).padStart(12, '0')}`;

function createComposition(): TemporalCompositionDocument {
  const composition = createInitialComposition(
    {
      mode: 'TEMPORAL',
      contentType: 'REEL'
    },
    () => id(70)
  );

  if (composition.mode !== 'TEMPORAL') {
    throw new Error('Expected temporal composition.');
  }

  composition.scenes.push({
    id: id(71),
    name: 'Escena 2',
    durationMs: 5000,
    layers: []
  });

  return composition;
}

function createAudio(durationMs = 3000): MediaAsset {
  return {
    ...structuredClone(asset),
    id: id(80),
    name: 'Audio de prueba',
    file: {
      ...asset.file,
      id: id(81),
      originalFileName: 'audio.wav',
      metadata: {
        mediaType: 'AUDIO',
        format: 'WAV',
        durationMs,
        audioCodec: 'pcm_s16le',
        sampleRate: 44100,
        channels: 1
      }
    }
  };
}

function createInput(
  overrides: Partial<AudioInsertionInput> = {}
): AudioInsertionInput {
  return {
    asset: createAudio(),
    projectId,
    productionId,
    trackId: id(90),
    clipId: id(91),
    resourceId: id(92),
    purpose: 'MUSIC',
    startMs: 0,
    ...overrides
  };
}

function unwrap(result: AudioTrackUpdateResult): TemporalCompositionDocument {
  if (!result.ok) {
    throw new Error(result.message);
  }

  return result.composition;
}

describe('Editor audio tracks', () => {
  it('creates an independent audio track', () => {
    const composition = createComposition();

    const snapshot = structuredClone(composition);

    const input = createInput();

    const next = unwrap(insertAudioClip(composition, input));

    expect(next.tracks).toEqual([
      {
        id: input.trackId,
        name: 'Música',
        type: 'AUDIO',
        enabled: true,
        purpose: 'MUSIC',
        items: [
          {
            id: input.clipId,
            resourceId: input.resourceId,
            startMs: 0,
            durationMs: 3000,
            sourceStartMs: 0,
            gain: 1
          }
        ]
      }
    ]);

    expect(next.resources).toMatchObject([
      {
        id: input.resourceId,
        mediaType: 'AUDIO',
        assetFileId: input.asset.file.id,
        durationMs: 3000
      }
    ]);

    expect(next.scenes).toEqual(snapshot.scenes);
    expect(composition).toEqual(snapshot);
  });

  it('inserts audio across scene boundaries', () => {
    const next = unwrap(
      insertAudioClip(
        createComposition(),
        createInput({
          startMs: 4000
        })
      )
    );

    expect(next.tracks[0]).toMatchObject({
      items: [
        {
          startMs: 4000,
          durationMs: 3000
        }
      ]
    });
  });

  it('limits initial audio duration to the remaining composition time', () => {
    const next = unwrap(
      insertAudioClip(
        createComposition(),
        createInput({
          asset: createAudio(20000),
          startMs: 2000
        })
      )
    );

    expect(next.tracks[0]).toMatchObject({
      items: [
        {
          startMs: 2000,
          durationMs: 8000
        }
      ]
    });

    expect(next.resources[0]).toMatchObject({
      durationMs: 20000
    });
  });

  it('reuses compatible tracks and resource references', () => {
    const composition = unwrap(
      insertAudioClip(createComposition(), createInput())
    );

    const next = unwrap(
      insertAudioClip(
        composition,
        createInput({
          startMs: 3000,
          trackId: id(93),
          clipId: id(94),
          resourceId: id(95)
        })
      )
    );

    expect(next.tracks).toHaveLength(1);
    expect(next.resources).toHaveLength(1);

    expect(next.tracks[0]).toMatchObject({
      id: id(90),
      items: [
        {
          id: id(91),
          resourceId: id(92),
          startMs: 0
        },
        {
          id: id(94),
          resourceId: id(92),
          startMs: 3000
        }
      ]
    });
  });

  it('creates a separate track when the interval is occupied', () => {
    const composition = unwrap(
      insertAudioClip(createComposition(), createInput())
    );

    const next = unwrap(
      insertAudioClip(
        composition,
        createInput({
          startMs: 1000,
          trackId: id(93),
          clipId: id(94),
          resourceId: id(95)
        })
      )
    );

    expect(next.tracks).toHaveLength(2);
    expect(next.resources).toHaveLength(1);

    expect(next.tracks[1]).toMatchObject({
      id: id(93),
      items: [
        {
          id: id(94),
          startMs: 1000
        }
      ]
    });
  });

  it.each([
    ['NARRATION', 'Narración'],
    ['SOUND_EFFECT', 'Efectos de sonido']
  ] as const)('creates independent tracks for %s', (purpose, name) => {
    const composition = unwrap(
      insertAudioClip(createComposition(), createInput())
    );

    const next = unwrap(
      insertAudioClip(
        composition,
        createInput({
          purpose,
          startMs: 3000,
          trackId: id(93),
          clipId: id(94),
          resourceId: id(95)
        })
      )
    );

    expect(next.tracks).toHaveLength(2);

    expect(next.tracks[1]).toMatchObject({
      purpose,
      name
    });
  });

  it('does not reuse disabled audio tracks', () => {
    const composition = unwrap(
      insertAudioClip(createComposition(), createInput())
    );

    composition.tracks[0].enabled = false;

    const next = unwrap(
      insertAudioClip(
        composition,
        createInput({
          startMs: 3000,
          trackId: id(93),
          clipId: id(94)
        })
      )
    );

    expect(next.tracks).toHaveLength(2);
    expect(next.tracks[0].enabled).toBe(false);
    expect(next.tracks[1].enabled).toBe(true);
  });

  it('rejects audio insertion into static compositions', () => {
    const composition = createInitialComposition({
      mode: 'STATIC',
      contentType: 'CAROUSEL'
    });

    expect(insertAudioClip(composition, createInput()).ok).toBe(false);
  });

  it('rejects non-audio resources', () => {
    expect(
      insertAudioClip(createComposition(), createInput({ asset })).ok
    ).toBe(false);
  });

  it('rejects unavailable audio resources', () => {
    const audio = createAudio();

    audio.file.availability = 'DELETED';

    expect(
      insertAudioClip(createComposition(), createInput({ asset: audio })).ok
    ).toBe(false);
  });

  it('enforces resource scope restrictions', () => {
    const audio = createAudio();

    audio.scope = {
      type: 'PROJECT',
      projectId: anotherProjectId
    };

    expect(
      canInsertAudioAsset(audio, 'TEMPORAL', projectId, productionId)
    ).toBe(false);

    expect(
      insertAudioClip(createComposition(), createInput({ asset: audio })).ok
    ).toBe(false);
  });

  it.each([-1, 10000, 1.5, Number.NaN])(
    'rejects invalid audio positions: %s',
    (startMs) => {
      expect(
        insertAudioClip(createComposition(), createInput({ startMs })).ok
      ).toBe(false);
    }
  );

  it('rejects duplicate clip identifiers', () => {
    const composition = unwrap(
      insertAudioClip(createComposition(), createInput())
    );

    expect(
      insertAudioClip(
        composition,
        createInput({
          startMs: 3000,
          trackId: id(93)
        })
      ).ok
    ).toBe(false);
  });

  it('removes the track when its last audio clip is deleted', () => {
    const composition = unwrap(
      insertAudioClip(createComposition(), createInput())
    );

    const snapshot = structuredClone(composition);

    const next = unwrap(removeAudioClip(composition, id(90), id(91)));

    expect(next.tracks).toHaveLength(0);

    expect(next.resources).toEqual(snapshot.resources);

    expect(next.scenes).toEqual(snapshot.scenes);
    expect(composition).toEqual(snapshot);
  });

  it('preserves tracks containing other audio clips', () => {
    const initial = unwrap(insertAudioClip(createComposition(), createInput()));

    const composition = unwrap(
      insertAudioClip(
        initial,
        createInput({
          startMs: 3000,
          clipId: id(94)
        })
      )
    );

    const next = unwrap(removeAudioClip(composition, id(90), id(91)));

    expect(next.tracks).toHaveLength(1);

    expect(next.tracks[0]).toMatchObject({
      id: id(90),
      items: [
        {
          id: id(94),
          startMs: 3000
        }
      ]
    });
  });

  it('rejects removal of unknown audio clips', () => {
    const composition = unwrap(
      insertAudioClip(createComposition(), createInput())
    );

    expect(removeAudioClip(composition, id(90), id(99)).ok).toBe(false);
  });
});

describe('Audio clip movement', () => {
  function createMovementComposition() {
    return unwrap(
      insertAudioClip(
        createComposition(),
        createInput({
          startMs: 1000
        })
      )
    );
  }

  function createTwoTrackComposition() {
    return unwrap(
      insertAudioClip(
        createMovementComposition(),
        createInput({
          startMs: 2000,
          trackId: id(93),
          clipId: id(94)
        })
      )
    );
  }

  it('calculates movement bounds across the complete composition', () => {
    expect(
      getAudioClipMoveBounds(createMovementComposition(), id(90), id(91))
    ).toEqual({
      minMs: 0,
      maxMs: 7000,
      currentMs: 1000
    });
  });

  it('moves audio across scenes without changing its source or duration', () => {
    const composition = createMovementComposition();

    const snapshot = structuredClone(composition);

    const next = unwrap(moveAudioClip(composition, id(90), id(91), 6000));

    expect(next.tracks[0]).toMatchObject({
      items: [
        {
          id: id(91),
          resourceId: id(92),
          startMs: 6000,
          durationMs: 3000,
          sourceStartMs: 0,
          gain: 1
        }
      ]
    });

    expect(next.scenes).toEqual(snapshot.scenes);
    expect(next.resources).toEqual(snapshot.resources);
    expect(composition).toEqual(snapshot);
  });

  it('limits horizontal movement before neighboring clips', () => {
    const composition = unwrap(
      insertAudioClip(
        createMovementComposition(),
        createInput({
          startMs: 6000,
          clipId: id(94)
        })
      )
    );

    expect(getAudioClipMoveBounds(composition, id(90), id(91))).toEqual({
      minMs: 0,
      maxMs: 3000,
      currentMs: 1000
    });

    expect(moveAudioClip(composition, id(90), id(91), 3001).ok).toBe(false);
  });

  it.each([-1, 7001, 1.5, Number.NaN])(
    'rejects invalid audio positions: %s',
    (startMs) => {
      expect(
        moveAudioClip(createMovementComposition(), id(90), id(91), startMs).ok
      ).toBe(false);
    }
  );

  it('preserves composition identity for unchanged movement', () => {
    const composition = createMovementComposition();

    expect(unwrap(moveAudioClip(composition, id(90), id(91), 1000))).toBe(
      composition
    );
  });

  it('moves audio into a compatible track and removes its empty origin', () => {
    const composition = createTwoTrackComposition();

    const next = unwrap(
      relocateAudioClip(
        composition,
        id(90),
        id(91),
        {
          kind: 'existing',
          trackId: id(93)
        },
        5000
      )
    );

    expect(next.tracks).toHaveLength(1);

    expect(next.tracks[0]).toMatchObject({
      id: id(93),
      purpose: 'MUSIC',
      items: [
        {
          id: id(94),
          startMs: 2000
        },
        {
          id: id(91),
          startMs: 5000
        }
      ]
    });

    expect(next.resources).toEqual(composition.resources);
  });

  it('rejects occupied intervals in the destination track', () => {
    const composition = createTwoTrackComposition();

    const snapshot = structuredClone(composition);

    expect(
      relocateAudioClip(
        composition,
        id(90),
        id(91),
        {
          kind: 'existing',
          trackId: id(93)
        },
        3000
      ).ok
    ).toBe(false);

    expect(composition).toEqual(snapshot);
  });

  it.each(['above', 'below'] as const)(
    'creates an audio track %s a reference track',
    (placement) => {
      const composition = createTwoTrackComposition();

      const next = unwrap(
        relocateAudioClip(
          composition,
          id(90),
          id(91),
          {
            kind: 'new',
            trackId: id(95),
            referenceTrackId: id(93),
            placement
          },
          4000
        )
      );

      expect(next.tracks.map((track) => track.id)).toEqual(
        placement === 'above' ? [id(95), id(93)] : [id(93), id(95)]
      );

      expect(next.tracks.find((track) => track.id === id(95))).toMatchObject({
        type: 'AUDIO',
        purpose: 'MUSIC',
        items: [
          {
            id: id(91),
            startMs: 4000,
            durationMs: 3000
          }
        ]
      });
    }
  );

  it('prevents movement from disabled audio tracks', () => {
    const composition = createMovementComposition();

    composition.tracks[0].enabled = false;

    expect(getAudioClipMoveBounds(composition, id(90), id(91))).toBeNull();

    expect(moveAudioClip(composition, id(90), id(91), 5000).ok).toBe(false);
  });

  it('rejects disabled destination tracks', () => {
    const composition = createTwoTrackComposition();

    composition.tracks[1].enabled = false;

    expect(
      relocateAudioClip(
        composition,
        id(90),
        id(91),
        {
          kind: 'existing',
          trackId: id(93)
        },
        5000
      ).ok
    ).toBe(false);
  });

  it('preserves the audio purpose during relocation', () => {
    const composition = unwrap(
      insertAudioClip(
        createMovementComposition(),
        createInput({
          purpose: 'NARRATION',
          startMs: 5000,
          trackId: id(93),
          clipId: id(94)
        })
      )
    );

    expect(
      relocateAudioClip(
        composition,
        id(90),
        id(91),
        {
          kind: 'existing',
          trackId: id(93)
        },
        0
      ).ok
    ).toBe(false);
  });

  it('rejects identifiers already used by existing tracks', () => {
    expect(
      relocateAudioClip(
        createTwoTrackComposition(),
        id(90),
        id(91),
        {
          kind: 'new',
          trackId: id(93),
          referenceTrackId: id(93),
          placement: 'above'
        },
        4000
      ).ok
    ).toBe(false);
  });
});
