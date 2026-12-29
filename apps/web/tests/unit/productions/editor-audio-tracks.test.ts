import { createElement } from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import { EditorTimelineAudio } from '@/features/productions/editor/editor-timeline-audio';
import { findQuietRanges } from '@/features/productions/editor-narration-silence';
import {
  createProductionDraftSchema,
  updateProductionDraftSchema
} from '@kinetik/contracts';
import type {
  MediaAsset,
  NarrationInsertion,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { describe, expect, it, vi } from 'vitest';

import {
  findNarrationMismatches,
  removeCompositionTrack,
  updateCompositionTrack
} from '@/features/productions/editor-track-management';
import { apiClient } from '@/lib/api/client';
import {
  createProductionDraft,
  getProductionDraft,
  updateProductionDraft
} from '@/lib/api/production-drafts';
import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  insertLinkedNarration,
  planNarrationPauses,
  type LinkedNarrationInput,
  canInsertAudioAsset,
  insertAudioClip,
  removeAudioClip,
  getAudioClipMoveBounds,
  moveAudioClip,
  relocateAudioClip,
  getAudioClipTrimBounds,
  trimAudioClip,
  setAudioClipInterval,
  setAudioClipGain,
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

describe('persisted narration insertions', () => {
  function configured() {
    const input = createInput({
      purpose: 'NARRATION',
      asset: createAudio(1000)
    });
    const first = unwrap(insertAudioClip(createComposition(), input));
    const record: NarrationInsertion = {
      schemaVersion: 1,
      narrationInsertionId: input.clipId,
      origin: {
        kind: 'IMPORTED_AUDIO',
        audioAssetId: input.asset.id,
        assetFileId: input.asset.file.id,
        checksum: input.asset.file.checksum
      },
      subtitles: { enabled: false },
      placementStartMs: 0,
      baseline: {
        fragments: [
          {
            clipId: input.clipId,
            trackId: input.trackId,
            startMs: 0,
            sourceStartMs: 0,
            durationMs: 1000,
            gain: 1,
            trackEnabled: true
          }
        ],
        subtitleTracks: []
      }
    };
    const tracks = first.tracks.map((t) =>
      t.type === 'AUDIO'
        ? {
            ...t,
            items: [
              { ...t.items[0]!, durationMs: 500 },
              {
                ...t.items[0]!,
                id: id(93),
                startMs: 500,
                sourceStartMs: 500,
                durationMs: 500
              }
            ]
          }
        : t
    );
    return {
      doc: { ...first, tracks, narrationInsertions: [record] },
      input,
      record
    };
  }
  it('retains the configuration when removing the first clip and clears it after the last', () => {
    const { doc, input, record } = configured();
    const partial = unwrap(removeAudioClip(doc, input.trackId, input.clipId));
    expect(partial.narrationInsertions).toEqual([record]);
    const removed = unwrap(removeAudioClip(partial, input.trackId, id(93)));
    expect(removed.narrationInsertions).toEqual([]);
    expect(removed.resources).toEqual(doc.resources);
    expect(doc.narrationInsertions).toEqual([record]);
  });
  it('clears the record after removing its entire unlinked audio track', () => {
    const { doc, input } = configured();
    const result = removeCompositionTrack(doc, input.trackId);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.composition.narrationInsertions).toEqual([]);
  });
});

describe('Editor audio tracks', () => {
  it('distinguishes two insertions of the same narration asset', () => {
    const input = createInput({
      purpose: 'NARRATION',
      asset: createAudio(1000)
    });
    const first = unwrap(insertAudioClip(createComposition(), input));
    const next = unwrap(
      insertAudioClip(first, {
        ...input,
        startMs: 1000,
        clipId: id(93),
        trackId: id(94),
        resourceId: id(95)
      })
    );
    const track = next.tracks[0]!;
    if (track.type !== 'AUDIO') throw new Error('Missing audio');
    expect(track.items.map((c) => c.narrationInsertionId)).toEqual([
      input.clipId,
      id(93)
    ]);
    expect(track.items[0]!.resourceId).toBe(track.items[1]!.resourceId);
  });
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

describe('Audio clip trimming and gain', () => {
  function createTrimComposition() {
    const composition = unwrap(
      insertAudioClip(
        createComposition(),
        createInput({
          asset: createAudio(6000),
          startMs: 1000
        })
      )
    );

    const track = composition.tracks[0];

    if (track.type !== 'AUDIO') {
      throw new Error('Expected audio track.');
    }

    track.items[0].durationMs = 3000;
    track.items[0].sourceStartMs = 500;

    return composition;
  }

  function getClip(composition: TemporalCompositionDocument) {
    const track = composition.tracks[0];

    if (track.type !== 'AUDIO') {
      throw new Error('Expected audio track.');
    }

    return track.items[0];
  }

  it('calculates trim bounds using the original audio source', () => {
    const composition = createTrimComposition();

    expect(
      getAudioClipTrimBounds(composition, id(90), id(91), 'trim-start')
    ).toEqual({
      minMs: 500,
      maxMs: 3900,
      currentMs: 1000
    });

    expect(
      getAudioClipTrimBounds(composition, id(90), id(91), 'trim-end')
    ).toEqual({
      minMs: 1100,
      maxMs: 6500,
      currentMs: 4000
    });
  });

  it('advances the source when trimming the leading edge', () => {
    const composition = createTrimComposition();

    const snapshot = structuredClone(composition);

    const next = unwrap(
      trimAudioClip(composition, id(90), id(91), 'trim-start', 2000)
    );

    expect(getClip(next)).toMatchObject({
      startMs: 2000,
      durationMs: 2000,
      sourceStartMs: 1500,
      gain: 1
    });

    expect(next.resources).toEqual(snapshot.resources);
    expect(composition).toEqual(snapshot);
  });

  it('recovers previously trimmed audio content', () => {
    const composition = createTrimComposition();

    const shortened = unwrap(
      trimAudioClip(composition, id(90), id(91), 'trim-start', 2000)
    );

    const restored = unwrap(
      trimAudioClip(shortened, id(90), id(91), 'trim-start', 1000)
    );

    expect(restored).toEqual(composition);
  });

  it('extends the trailing edge across scene boundaries', () => {
    const next = unwrap(
      trimAudioClip(createTrimComposition(), id(90), id(91), 'trim-end', 6500)
    );

    expect(getClip(next)).toMatchObject({
      startMs: 1000,
      durationMs: 5500,
      sourceStartMs: 500
    });
  });

  it.each([
    ['trim-start', 499],
    ['trim-start', 3901],
    ['trim-end', 1099],
    ['trim-end', 6501],
    ['trim-end', Number.NaN],
    ['trim-end', 2000.5]
  ] as const)('rejects invalid trim positions: %s %s', (edge, position) => {
    const composition = createTrimComposition();

    expect(trimAudioClip(composition, id(90), id(91), edge, position).ok).toBe(
      false
    );
  });

  it('supports the minimum editable duration of 100 milliseconds', () => {
    const next = unwrap(
      trimAudioClip(createTrimComposition(), id(90), id(91), 'trim-end', 1100)
    );

    expect(getClip(next).durationMs).toBe(100);
  });

  it('limits trimming before neighboring audio clips', () => {
    const composition = createTrimComposition();

    const track = composition.tracks[0];

    if (track.type !== 'AUDIO') {
      throw new Error('Expected audio track.');
    }

    track.items.push({
      ...track.items[0],
      id: id(94),
      startMs: 5000,
      durationMs: 1000
    });

    expect(
      getAudioClipTrimBounds(composition, id(90), id(91), 'trim-end')?.maxMs
    ).toBe(5000);

    expect(
      trimAudioClip(composition, id(90), id(91), 'trim-end', 5001).ok
    ).toBe(false);
  });

  it('edits audio position and duration atomically', () => {
    const composition = createTrimComposition();

    const next = unwrap(
      setAudioClipInterval(composition, id(90), id(91), 5234, 2345)
    );

    expect(getClip(next)).toMatchObject({
      startMs: 5234,
      durationMs: 2345,
      sourceStartMs: 500,
      gain: 1
    });

    expect(next.scenes).toEqual(composition.scenes);
  });

  it.each([
    [-1, 1000],
    [9000, 2000],
    [1000, 99],
    [1000, 5501],
    [1000, Number.NaN]
  ])('rejects invalid audio intervals: %s %s', (startMs, durationMs) => {
    expect(
      setAudioClipInterval(
        createTrimComposition(),
        id(90),
        id(91),
        startMs,
        durationMs
      ).ok
    ).toBe(false);
  });

  it('rejects occupied numeric audio intervals', () => {
    const composition = createTrimComposition();

    const track = composition.tracks[0];

    if (track.type !== 'AUDIO') {
      throw new Error('Expected audio track.');
    }

    track.items.push({
      ...track.items[0],
      id: id(94),
      startMs: 5000,
      durationMs: 1000
    });

    expect(
      setAudioClipInterval(composition, id(90), id(91), 4000, 2000).ok
    ).toBe(false);
  });

  it.each([0, 0.25, 0.5, 2, 4])(
    'updates audio gain without modifying timing: %s',
    (gain) => {
      const composition = createTrimComposition();

      const originalClip = structuredClone(getClip(composition));

      const next = unwrap(setAudioClipGain(composition, id(90), id(91), gain));

      expect(getClip(next)).toEqual({
        ...originalClip,
        gain
      });

      expect(getClip(composition)).toEqual(originalClip);

      expect(next.resources).toEqual(composition.resources);
    }
  );

  it.each([-0.01, 4.01, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid audio gain: %s',
    (gain) => {
      expect(
        setAudioClipGain(createTrimComposition(), id(90), id(91), gain).ok
      ).toBe(false);
    }
  );

  it('preserves composition identity for unchanged settings', () => {
    const composition = createTrimComposition();

    expect(
      unwrap(trimAudioClip(composition, id(90), id(91), 'trim-end', 4000))
    ).toBe(composition);

    expect(
      unwrap(setAudioClipInterval(composition, id(90), id(91), 1000, 3000))
    ).toBe(composition);

    expect(unwrap(setAudioClipGain(composition, id(90), id(91), 1))).toBe(
      composition
    );
  });

  it('prevents editing clips in disabled audio tracks', () => {
    const composition = createTrimComposition();

    composition.tracks[0].enabled = false;

    expect(
      getAudioClipTrimBounds(composition, id(90), id(91), 'trim-end')
    ).toBeNull();

    expect(
      trimAudioClip(composition, id(90), id(91), 'trim-end', 5000).ok
    ).toBe(false);

    expect(
      setAudioClipInterval(composition, id(90), id(91), 2000, 3000).ok
    ).toBe(false);

    expect(setAudioClipGain(composition, id(90), id(91), 0.5).ok).toBe(false);
  });
});

describe('Linked audio edits', () => {
  function linked() {
    const input = createInput({ purpose: 'NARRATION', startMs: 1000 });
    const doc = unwrap(insertAudioClip(createComposition(), input));
    const words = [
      { text: 'Uno', startMs: 0, durationMs: 800 },
      { text: 'dos', startMs: 1000, durationMs: 1000 }
    ];
    doc.tracks.push({
      id: id(93),
      type: 'SUBTITLE',
      name: 'Subtítulos',
      enabled: true,
      style: {
        transform: { x: 100, y: 100, width: 600, height: 100, rotation: 0 },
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
      },
      narrationLink: {
        clipId: input.clipId,
        resultId: id(94),
        assetFileId: input.asset.file.id,
        checksum: input.asset.file.checksum,
        durationMs: 3000,
        groups: [{ id: id(95), words }]
      },
      items: [
        {
          id: id(95),
          text: 'Uno dos',
          startMs: 1000,
          durationMs: 2000,
          words: structuredClone(words)
        }
      ]
    });
    return doc;
  }

  function twoBlocks() {
    const doc = linked();
    const track = doc.tracks[1];
    if (track?.type !== 'SUBTITLE' || !track.narrationLink)
      throw Error('Expected linked track');
    const [one, two] = track.narrationLink.groups[0]!.words;
    track.narrationLink.groups = [
      { id: id(95), words: [one!] },
      { id: id(96), words: [two!] }
    ];
    track.items = [one!, two!].map((word, i) => ({
      id: id(95 + i),
      startMs: 1000 + word.startMs,
      durationMs: word.durationMs,
      text: word.text,
      words: [{ ...word, startMs: 0 }]
    }));
    return doc;
  }
  it('splits linked audio in the gap, applies the correction and preserves absolute timing', () => {
    const doc = twoBlocks();
    const before = structuredClone(doc);
    const result = unwrap(
      updateCompositionTrack(doc, id(93), {
        kind: 'split-before-subtitle',
        blockId: id(96),
        text: '¡Dos!'
      })
    );
    expect(doc).toEqual(before);
    expect(result.scenes).toEqual(doc.scenes);
    expect(result.resources).toEqual(doc.resources);
    const audio = result.tracks[0];
    if (audio?.type !== 'AUDIO') throw Error('Missing audio');
    const second = audio.items[1]!;
    expect(result.tracks).toMatchObject([
      {
        items: [
          { startMs: 1000, durationMs: 900, sourceStartMs: 0 },
          { startMs: 1900, durationMs: 2100, sourceStartMs: 900 }
        ]
      },
      {
        narrationLink: { clipId: id(91) },
        items: [{ text: 'Uno', startMs: 1000 }]
      },
      {
        narrationLink: { clipId: second.id },
        items: [{ text: '¡Dos!', startMs: 2000 }]
      }
    ]);
    const moved = unwrap(
      moveAudioClip(JSON.parse(JSON.stringify(result)), id(90), second.id, 2500)
    );
    expect(moved.tracks[1]).toEqual(result.tracks[1]);
    expect(moved.tracks[2]).toMatchObject({
      items: [{ text: '¡Dos!', startMs: 2600 }]
    });
  });
  it.each([
    [95, 'Uno'],
    [97, 'Texto']
  ] as const)(
    'rejects unsafe split before %s without partial edits',
    (n, text) => {
      const doc = twoBlocks();
      const before = structuredClone(doc);
      expect(
        updateCompositionTrack(doc, id(93), {
          kind: 'split-before-subtitle',
          blockId: id(n),
          text
        }).ok
      ).toBe(false);
      expect(doc).toEqual(before);
    }
  );
  it('retains a visible correction after restoring a trimmed word and moving the clip', () => {
    const original = linked();
    const trimmed = unwrap(
      trimAudioClip(original, id(90), id(91), 'trim-start', 2000)
    );
    const corrected = unwrap(
      updateCompositionTrack(trimmed, id(93), {
        kind: 'edit-subtitle',
        blockId: id(95),
        text: '  ¡Dos!  '
      })
    );
    expect(corrected.tracks[0]).toEqual(trimmed.tracks[0]);
    expect(trimmed.tracks[1]).toMatchObject({ items: [{ text: 'dos' }] });
    const restored = unwrap(
      trimAudioClip(
        JSON.parse(JSON.stringify(corrected)),
        id(90),
        id(91),
        'trim-start',
        1000
      )
    );
    const moved = unwrap(moveAudioClip(restored, id(90), id(91), 5000));
    expect(moved.tracks[1]).toMatchObject({
      items: [
        {
          text: 'Uno ¡Dos!',
          startMs: 5000,
          durationMs: 2000,
          words: [
            { text: 'Uno', startMs: 0, durationMs: 800 },
            { text: '¡Dos!', startMs: 1000, durationMs: 1000 }
          ]
        }
      ]
    });
  });
  it.each(['', '  '])(
    'protects word timings for empty correction %j',
    (text) => {
      const doc = linked();
      const snapshot = structuredClone(doc);
      expect(
        updateCompositionTrack(doc, id(93), {
          kind: 'edit-subtitle',
          blockId: id(95),
          text
        }).ok
      ).toBe(false);
      expect(doc).toEqual(snapshot);
    }
  );
  it('corrects the word count in a linked subtitle and retains the change on trim', () => {
    const doc = linked();
    const before = structuredClone(doc);
    const edited = unwrap(
      updateCompositionTrack(doc, id(93), {
        kind: 'edit-subtitle',
        blockId: id(95),
        text: 'Uno y dos'
      })
    );
    expect(edited.tracks[1]).toMatchObject({
      items: [
        {
          text: 'Uno y dos',
          durationMs: 2000,
          words: [
            { text: 'Uno', startMs: 0, durationMs: 800 },
            { text: 'y', startMs: 800, durationMs: 200 },
            { text: 'dos', startMs: 1000, durationMs: 1000 }
          ]
        }
      ]
    });
    const trimmed = unwrap(
      trimAudioClip(
        JSON.parse(JSON.stringify(edited)),
        id(90),
        id(91),
        'trim-start',
        1800
      )
    );
    expect(trimmed.tracks[1]).toMatchObject({ items: [{ text: 'y dos' }] });
    const restored = unwrap(
      trimAudioClip(trimmed, id(90), id(91), 'trim-start', 1000)
    );
    expect(restored.tracks[1]).toEqual(edited.tracks[1]);
    expect(doc).toEqual(before);
    const removed = unwrap(
      updateCompositionTrack(edited, id(93), {
        kind: 'edit-subtitle',
        blockId: id(95),
        text: 'Uno dos'
      })
    );
    expect(removed.tracks[1]).toMatchObject({
      items: [{ text: 'Uno dos', durationMs: 2000 }]
    });
  });
  it('splits before a corrected subtitle containing more words than the original', () => {
    const next = unwrap(
      updateCompositionTrack(twoBlocks(), id(93), {
        kind: 'split-before-subtitle',
        blockId: id(96),
        text: 'Dos palabras'
      })
    );
    expect(next.tracks[2]).toMatchObject({ items: [{ text: 'Dos palabras' }] });
  });
  it('moves the narration and subtitles together without mutating the original', () => {
    const doc = linked();
    const next = unwrap(moveAudioClip(doc, id(90), id(91), 5000));
    expect(next.tracks[1]).toMatchObject({
      items: [{ startMs: 5000, text: 'Uno dos' }]
    });
    expect(doc.tracks[1]).toMatchObject({ items: [{ startMs: 1000 }] });
  });
  it('recovers hidden words on extending the clip after reopening', () => {
    const doc = linked();
    const next = unwrap(trimAudioClip(doc, id(90), id(91), 'trim-start', 2000));
    expect(next.tracks[1]).toMatchObject({
      items: [{ startMs: 2000, text: 'dos' }]
    });
    const restored = unwrap(
      trimAudioClip(
        JSON.parse(JSON.stringify(next)),
        id(90),
        id(91),
        'trim-start',
        1000
      )
    );
    expect(restored).toEqual(doc);
  });
  it('updates partial words on interval changes', () => {
    const next = unwrap(
      setAudioClipInterval(linked(), id(90), id(91), 3000, 1200)
    );
    expect(next.tracks[1]).toMatchObject({
      items: [
        {
          startMs: 3000,
          durationMs: 1200,
          words: [{ durationMs: 800 }, { durationMs: 200 }]
        }
      ]
    });
  });
  it('preserves subtitles as independent items after deleting their clip', () => {
    const doc = linked();
    const next = unwrap(removeAudioClip(doc, id(90), id(91)));
    expect(next.tracks[0]).not.toHaveProperty('narrationLink');
    expect(next.tracks[0]?.items).toEqual(doc.tracks[1]?.items);
  });
  it('does not overwrite ambiguous corrections on trim', () => {
    const doc = linked();
    const track = doc.tracks[1];
    if (track?.type !== 'SUBTITLE') throw new Error('Missing subtitles');
    track.items[0].text = 'Uno y dos';
    expect(trimAudioClip(doc, id(90), id(91), 'trim-end', 2500)).toMatchObject({
      ok: false,
      message: expect.stringContaining('sincronizar')
    });
    expect(track.items[0].text).toBe('Uno y dos');
  });
});

describe('Linked narration insertion', () => {
  function linkedInput(
    startMs: LinkedNarrationInput['startMs'] = 4000
  ): LinkedNarrationInput {
    const audio = createInput();
    let next = 300;
    return {
      asset: audio.asset,
      projectId,
      productionId,
      trackId: audio.trackId,
      clipId: audio.clipId,
      resourceId: audio.resourceId,
      startMs,
      name: 'Subtítulos',
      createId: () => id(next++),
      style: {
        transform: { x: 100, y: 100, width: 600, height: 100, rotation: 0 },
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
      },

      result: {
        id: id(101),
        productionId,
        kind: 'SUBTITLE_GENERATION',
        createdAt: '2026-12-23T12:00:00.000Z',
        compatibilityKey: 'c'.repeat(64),
        output: {
          algorithmVersion: '1',
          transcription: {
            input: {
              audioAssetId: audio.asset.id,
              language: 'es',
              method: 'DTW'
            },
            source: {
              assetFileId: audio.asset.file.id,
              checksum: audio.asset.file.checksum,
              durationMs: 3000
            },
            engine: {
              id: 'whisper.cpp',
              version: '1',
              model: 'small',
              modelChecksum: 'd'.repeat(64),
              parameters: {}
            },
            text: 'Uno dos',
            words: [
              { text: 'Uno', startMs: 250, endMs: 800 },
              { text: 'dos', startMs: 1100, endMs: 2000 }
            ],
            warnings: []
          },
          groups: [
            {
              text: 'Uno dos',
              startMs: 250,
              endMs: 2000,
              startWordIndex: 0,
              endWordIndexExclusive: 2
            }
          ]
        }
      }
    };
  }
  it('moves each following phrase by the cumulative deficit without changing source offsets', () => {
    const input = spoken();
    const output = input.result.output;
    input.quiet = [...gaps, { startMs: 1950, endMs: 2150 }];
    output.transcription.words[1]!.text = 'dos!';
    output.transcription.words.push({
      text: 'Tres',
      startMs: 2100,
      endMs: 2700
    });
    output.transcription.text = 'Uno. dos! Tres';
    Object.assign(output.groups[0]!, {
      text: output.transcription.text,
      endMs: 2700,
      endWordIndexExclusive: 3
    });
    const next = unwrap(
      insertLinkedNarration(createComposition(), { ...input, pause: 500 })
    );
    expect(next.tracks).toMatchObject([
      {
        items: [
          { startMs: 250, durationMs: 950 },
          { startMs: 1400, sourceStartMs: 950, durationMs: 1100 },
          { startMs: 2800, sourceStartMs: 2050, durationMs: 950 }
        ]
      },
      { items: [{ startMs: 500 }] },
      { items: [{ startMs: 1550 }] },
      { items: [{ startMs: 2900 }] }
    ]);
  });
  it('never inserts an internal cut on speech or when audio analysis is unavailable', () => {
    const { result } = spoken();
    expect(planNarrationPauses(result, 500)).toMatchObject({
      cuts: [],
      skipped: 1
    });
    const samples = new Float32Array(3000).fill(0.3);
    samples.fill(0, 600, 640);
    const quiet = findQuietRanges({
      sampleRate: 1000,
      length: samples.length,
      numberOfChannels: 2,
      getChannelData: (i) => (i ? samples : new Float32Array(3000))
    });
    expect(quiet).toEqual([]);
  });
  it('repairs a late word boundary using the source silence and leaves the transcription intact', () => {
    const input = spoken();
    const samples = new Float32Array(3000).fill(0.2);
    samples.fill(0, 500, 700);
    const quiet = findQuietRanges({
      sampleRate: 1000,
      length: samples.length,
      numberOfChannels: 1,
      getChannelData: () => samples
    });
    const plan = planNarrationPauses(input.result, 500, quiet);
    expect(plan.cuts).toEqual([{ atMs: 600, shiftMs: 300 }]);
    expect(input.result.output.transcription.words[0]!.endMs).toBe(800);
    const doc = unwrap(
      insertLinkedNarration(createComposition(), {
        ...input,
        quiet,
        pause: 500
      })
    );
    expect(doc.tracks).toMatchObject([
      { items: [{ durationMs: 600 }, { sourceStartMs: 600, startMs: 1150 }] },
      { items: [{ startMs: 500, durationMs: 250 }] },
      { items: [{ startMs: 1250 }] }
    ]);
  });
  const gaps = [{ startMs: 800, endMs: 1100 }];
  it('groups linked fragments above the narration, leaves music below and targets the right fragment', () => {
    const music = withAudio(createComposition(), 0, 10000, 120, 'MUSIC');
    const composition = unwrap(
      insertLinkedNarration(music, { ...spoken(), pause: 500 })
    );
    const before = structuredClone(composition);
    const onUpdateTrack = vi.fn().mockReturnValue(null);
    const { container } = render(
      createElement(EditorTimelineAudio, {
        composition,
        durationMs: 10000,
        pixelsPerSecond: 50,
        canEdit: true,
        selectionDisabled: false,
        selectedClipId: null,
        onSelectClip: vi.fn(),
        onRelocateClip: vi.fn(),
        onEditClip: vi.fn(),
        trackActions: {
          onUpdateTrack,
          onDeleteTrack: vi.fn(),
          onDeleteAudioClip: vi.fn()
        }
      })
    );
    const rows = container.querySelectorAll('[data-timeline-track-type]');
    expect(
      Array.from(
        rows,
        (r) =>
          r.getAttribute('data-timeline-audio-purpose') ??
          r.getAttribute('data-timeline-track-type')
      )
    ).toEqual(['SUBTITLE', 'NARRATION', 'MUSIC']);
    const blocks = rows[0]!.querySelectorAll(
      '[data-timeline-subtitle-block-id]'
    );
    expect(blocks).toHaveLength(2);
    const secondId = blocks[1]!.getAttribute('data-timeline-track-id');
    expect(secondId).not.toEqual(
      blocks[0]!.getAttribute('data-timeline-track-id')
    );
    fireEvent.contextMenu(blocks[1]!);
    expect(screen.getByLabelText('Fragmento de subtítulos')).toHaveValue(
      secondId
    );
    fireEvent.click(screen.getByText('Desactivar pista'));
    expect(onUpdateTrack).toHaveBeenCalledWith(secondId, expect.anything());
    expect(composition).toEqual(before);
  });
  function renderLinkedDrag() {
    const input = spoken();
    const composition = unwrap(
      insertLinkedNarration(createComposition(), { ...input, pause: 500 })
    );
    const audio = composition.tracks[0]!;
    if (audio.type !== 'AUDIO') throw new Error('Missing audio');
    const clip = audio.items[1]!;
    const onRelocateClip = vi.fn();
    const { container } = render(
      createElement(EditorTimelineAudio, {
        composition,
        durationMs: 10000,
        pixelsPerSecond: 50,
        canEdit: true,
        selectionDisabled: false,
        selectedClipId: clip.id,
        onSelectClip: vi.fn(),
        onRelocateClip,
        onEditClip: vi.fn(),
        trackActions: {
          onUpdateTrack: vi.fn(),
          onDeleteTrack: vi.fn(),
          onDeleteAudioClip: vi.fn()
        }
      })
    );
    container.setAttribute('data-timeline-viewport', '');
    const blocks = container.querySelectorAll<HTMLButtonElement>(
      '[data-timeline-subtitle-block-id]'
    );
    const button = container.querySelectorAll<HTMLButtonElement>(
      '[data-timeline-audio-clip-id]'
    )[1]!;
    return {
      button,
      block: blocks[1]!,
      first: blocks[0]!,
      onRelocateClip,
      clip,
      audio
    };
  }
  const pointer = {
    pointerId: 4,
    isPrimary: true,
    button: 0,
    clientX: 100,
    clientY: 12
  };
  it.each(['audio', 'subtitle'])(
    'previews both rows while moving from %s',
    (origin) => {
      const { button, block, first, onRelocateClip, clip, audio } =
        renderLinkedDrag();
      const handle = origin === 'audio' ? button : block;
      fireEvent.pointerDown(handle, pointer);
      const moved = { ...pointer, clientX: 125 };
      fireEvent.pointerMove(handle, moved);
      expect(block.dataset.startMs).toBe('2050');
      expect(button.style.left).toBe('95px');
      expect(first.dataset.startMs).toBe('500');
      expect(onRelocateClip).not.toHaveBeenCalled();
      fireEvent.pointerUp(handle, moved);
      expect(onRelocateClip).toHaveBeenCalledWith(
        audio.id,
        clip.id,
        { kind: 'existing', trackId: audio.id },
        1900
      );
      fireEvent.click(handle, { detail: 1 });
      expect(document.querySelector('[name=subtitle]')).toBeNull();
    }
  );
  it('cancels a linked subtitle drag and keeps click editing available', () => {
    const { block, onRelocateClip } = renderLinkedDrag();
    fireEvent.pointerDown(block, pointer);
    fireEvent.pointerMove(block, { ...pointer, clientX: 120 });
    fireEvent.keyDown(block, { key: 'Escape' });
    fireEvent.pointerUp(block, { ...pointer, clientX: 120 });
    fireEvent.click(block, { detail: 1 });
    expect(document.querySelector('[name=subtitle]')).toBeNull();
    expect(block.dataset.startMs).toBe('1550');
    expect(onRelocateClip).not.toHaveBeenCalled();
    fireEvent.pointerDown(block, pointer);
    fireEvent.pointerUp(block, pointer);
    fireEvent.click(block, { detail: 1 });
    expect(document.querySelector('[name=subtitle]')).not.toBeNull();
  });
  function linkedForSync() {
    const doc = unwrap(
      insertLinkedNarration(createComposition(), linkedInput(0))
    );
    const track = doc.tracks[1]!;
    if (track.type !== 'SUBTITLE') throw new Error('Expected subtitles');
    return { doc, track, item: track.items[0]! };
  }
  it('repairs a shifted subtitle without overwriting text, visibility or audio', () => {
    const { doc, track, item } = linkedForSync();
    track.enabled = false;
    item.text = 'Uno dos!';
    item.words[1]!.text = 'dos!';
    expect(findNarrationMismatches(doc)).toEqual([]);
    const good = structuredClone(doc);
    item.startMs += 150;
    expect(findNarrationMismatches(doc)).toMatchObject([
      { trackId: track.id, blockId: item.id, atMs: 250 }
    ]);
    const result = updateCompositionTrack(doc, track.id, {
      kind: 'repair-narration'
    });
    expect(result).toEqual({ ok: true, composition: good });
    expect(item.startMs).toBe(400);
  });
  it('locates a shifted word in timeline time and restores its original duration', () => {
    const { doc, track, item } = linkedForSync();
    const good = structuredClone(doc);
    item.words[1]!.startMs += 50;
    item.words[1]!.durationMs -= 50;
    expect(findNarrationMismatches(doc)[0]?.atMs).toBe(1100);
    expect(
      updateCompositionTrack(doc, track.id, { kind: 'repair-narration' })
    ).toEqual({ ok: true, composition: good });
  });
  it('rejects ambiguous reconstruction and ignores free subtitles', () => {
    const { doc, track, item } = linkedForSync();
    item.id = id(901);
    expect(findNarrationMismatches(doc)[0]?.repair).toBeNull();
    expect(
      updateCompositionTrack(doc, track.id, { kind: 'repair-narration' }).ok
    ).toBe(false);
    track.items = [];
    expect(findNarrationMismatches(doc)[0]).toMatchObject({
      blockId: null,
      repair: null
    });
    delete track.narrationLink;
    expect(findNarrationMismatches(doc)).toEqual([]);
  });
  it('does not reinterpret incompatible text during a repair', () => {
    const { doc, item } = linkedForSync();
    item.startMs += 200;
    item.text = 'Uno y dos';
    expect(findNarrationMismatches(doc)[0]?.repair).toBeNull();
  });
  it('styles every subtitle track including hidden standalone subtitles without moving audio', () => {
    const doc = unwrap(
      insertLinkedNarration(createComposition(), { ...spoken(), pause: 500 })
    );
    const original = doc.tracks[1];
    if (original?.type !== 'SUBTITLE') throw Error('Missing subtitles');
    const separate = {
      ...original,
      id: id(850),
      enabled: false,
      items: original.items.map((b) => ({ ...b, id: id(851) }))
    };
    delete separate.narrationLink;
    doc.tracks.push(separate);
    const before = structuredClone(doc);
    const track = doc.tracks[2];
    if (track?.type !== 'SUBTITLE') throw Error('Missing subtitles');
    const appearance = {
      text: { ...track.style.textStyle, fontSize: 72, color: '#FFCC00' },
      y: 200
    };
    const next = unwrap(
      updateCompositionTrack(doc, track.id, {
        kind: 'set-subtitle-style',
        style: {
          ...track.style,
          textStyle: appearance.text,
          transform: { ...track.style.transform, y: 200 }
        }
      })
    );
    expect(doc).toEqual(before);
    expect(next.tracks[0]).toEqual(doc.tracks[0]);
    expect(next.tracks.slice(1)).toEqual(
      doc.tracks.slice(1).map((t) =>
        t.type === 'SUBTITLE'
          ? {
              ...t,
              style: {
                ...t.style,
                textStyle: appearance.text,
                transform: { ...t.style.transform, y: 200 }
              }
            }
          : t
      )
    );
    expect(findNarrationMismatches(next)).toEqual([]);
    expect(
      updateCompositionTrack(doc, track.id, {
        kind: 'set-subtitle-style',
        style: {
          ...track.style,
          textStyle: { ...appearance.text, fontSize: 0 }
        }
      }).ok
    ).toBe(false);
  });
  it('keeps subtitle styling out of the block editor', () => {
    const { block } = renderLinkedDrag();
    fireEvent.click(block);
    expect(document.querySelector('[name=subtitle]')).not.toBeNull();
    expect(screen.queryByText('Estilo de subtítulos')).toBeNull();
  });
  it('inherits the reel subtitle style on a new insertion', () => {
    const input = spoken();
    const doc = unwrap(insertLinkedNarration(createComposition(), input));
    const first = doc.tracks[1];
    if (first?.type !== 'SUBTITLE') throw Error('Missing subtitles');
    first.style.textStyle.color = '#CC0088';
    let cursor = 870;
    const next = unwrap(
      insertLinkedNarration(doc, {
        ...linkedInput(4000),
        clipId: id(860),
        trackId: id(861),
        createId: () => id(cursor++)
      })
    );
    const tracks = next.tracks.filter((t) => t.type === 'SUBTITLE');
    expect(tracks).toHaveLength(2);
    expect(tracks[1]?.style).toEqual(first.style);
  });
  function spoken() {
    const input = linkedInput(0);
    input.quiet = gaps;
    const output = input.result.output;
    output.transcription.words[0]!.text = 'Uno.';
    output.transcription.text = 'Uno. dos';
    output.groups[0]!.text = 'Uno. dos';
    return input;
  }
  it('adds only missing silence and keeps both fragments aligned within a single display group', () => {
    const doc = createComposition();
    const input = spoken();
    expect(planNarrationPauses(input.result, 500, gaps)).toMatchObject({
      leadMs: 250,
      cuts: [{ atMs: 950, shiftMs: 200 }],
      durationMs: 3450
    });
    const next = unwrap(insertLinkedNarration(doc, { ...input, pause: 500 }));
    expect(next.tracks).toMatchObject([
      {
        type: 'AUDIO',
        items: [
          { startMs: 250, durationMs: 950, sourceStartMs: 0 },
          { startMs: 1400, durationMs: 2050, sourceStartMs: 950 }
        ]
      },
      {
        type: 'SUBTITLE',
        items: [{ text: 'Uno.', startMs: 500, durationMs: 550 }]
      },
      {
        type: 'SUBTITLE',
        items: [{ text: 'dos', startMs: 1550, durationMs: 900 }]
      }
    ]);
    expect(next.scenes).toEqual(doc.scenes);
  });
  it('leaves longer natural gaps and uninterrupted phrases alone', () => {
    expect(planNarrationPauses(spoken().result, 'AUTO').cuts).toEqual([]);
    expect(planNarrationPauses(linkedInput().result, 500).cuts).toEqual([]);
    expect(planNarrationPauses(spoken().result, 0)).toMatchObject({
      durationMs: 3000,
      cuts: []
    });
  });
  it('accounts for both edges before offering a longer scene', () => {
    const input = spoken();
    expect(planNarrationPauses(input.result, 1200, gaps)).toMatchObject({
      leadMs: 950,
      durationMs: 5050
    });
    expect(
      insertLinkedNarration(createComposition(), {
        ...input,
        startMs: 5000,
        pause: 1200
      }).ok
    ).toBe(false);
  });
  it('uses shorter automatic pauses for statements than for questions', () => {
    const { result } = spoken();
    result.output.transcription.words[1]!.startMs = 800;
    expect(
      planNarrationPauses(result, 'AUTO', [{ startMs: 700, endMs: 900 }]).cuts
    ).toEqual([{ atMs: 800, shiftMs: 50 }]);
    result.output.transcription.words[0]!.text = 'Uno?';
    expect(
      planNarrationPauses(result, 'AUTO', [{ startMs: 700, endMs: 900 }]).cuts
    ).toEqual([{ atMs: 800, shiftMs: 150 }]);
  });
  it.each(['IMPORTED', 'GENERATED'] as const)(
    'inserts %s audio across scenes without stretching speech or moving visuals',
    (origin) => {
      const doc = createComposition();
      const before = structuredClone(doc);
      const input = linkedInput();
      input.asset.originType = origin;
      const next = unwrap(insertLinkedNarration(doc, input));
      expect(next.scenes).toEqual(before.scenes);
      expect(doc).toEqual(before);
      expect(next.tracks).toMatchObject([
        {
          type: 'AUDIO',
          purpose: 'NARRATION',
          items: [
            {
              id: input.clipId,
              startMs: 4000,
              durationMs: 3000,
              sourceStartMs: 0
            }
          ]
        },
        {
          type: 'SUBTITLE',
          narrationLink: { clipId: input.clipId, resultId: input.result.id },
          items: [
            {
              startMs: 4250,
              durationMs: 1750,
              words: [
                { startMs: 0, durationMs: 550 },
                { startMs: 850, durationMs: 900 }
              ]
            }
          ]
        }
      ]);
      const moved = unwrap(
        moveAudioClip(next, input.trackId, input.clipId, 6000)
      );
      expect(moved.tracks[1]).toMatchObject({ items: [{ startMs: 6250 }] });
    }
  );
  it('accepts an exact fit and rejects even a one millisecond overflow without shifting', () => {
    const doc = createComposition();
    const before = structuredClone(doc);
    expect(
      unwrap(insertLinkedNarration(doc, linkedInput(7000))).tracks[0]
    ).toMatchObject({ items: [{ startMs: 7000, durationMs: 3000 }] });
    expect(insertLinkedNarration(doc, linkedInput(7001))).toMatchObject({
      ok: false,
      message: expect.stringContaining('1 ms')
    });
    expect(
      insertAudioClip(doc, createInput({ purpose: 'NARRATION', startMs: 7001 }))
        .ok
    ).toBe(false);
    expect(doc).toEqual(before);
  });
  function withAudio(
    doc: TemporalCompositionDocument,
    startMs: number,
    durationMs: number,
    n: number,
    purpose: AudioInsertionInput['purpose'] = 'NARRATION'
  ) {
    const audio = createAudio(durationMs);
    audio.id = id(n + 3);
    audio.file.id = id(n + 4);
    return unwrap(
      insertAudioClip(
        doc,
        createInput({
          purpose,
          asset: audio,
          startMs,
          trackId: id(n),
          clipId: id(n + 1),
          resourceId: id(n + 2)
        })
      )
    );
  }

  it.each([4000, 'AUTO'] as const)(
    'keeps linked timing after creating, reopening and updating a draft at %s',
    async (start) => {
      const music = withAudio(createComposition(), 0, 10000, 120, 'MUSIC');
      const base = withAudio(music, 0, 3500, 130);
      const input = linkedInput(start);
      const inserted = unwrap(insertLinkedNarration(base, input));
      const position = start === 'AUTO' ? 3500 : start;
      const endpoint = `/productions/${productionId}/draft`;
      const timestamp = '2026-12-23T12:00:00.000Z';
      let json = '';
      function save(composition: unknown, revision: number) {
        json = JSON.stringify({
          productionId,
          composition,
          revision,
          createdAt: timestamp,
          updatedAt: timestamp
        });
        return { data: JSON.parse(json) };
      }
      const post = vi
        .spyOn(apiClient, 'post')
        .mockImplementation(async (_url, body: unknown) =>
          save(createProductionDraftSchema.parse(body).composition, 1)
        );
      const put = vi
        .spyOn(apiClient, 'put')
        .mockImplementation(async (_url, body: unknown) =>
          save(updateProductionDraftSchema.parse(body).composition, 2)
        );
      const get = vi
        .spyOn(apiClient, 'get')
        .mockImplementation(async () => ({ data: JSON.parse(json) }));
      try {
        await createProductionDraft(productionId, { composition: inserted });
        expect(post).toHaveBeenCalledExactlyOnceWith(endpoint, {
          composition: inserted
        });
        const reopened = await getProductionDraft(productionId);
        expect(reopened.composition).toEqual(inserted);
        expect(reopened.composition).not.toBe(inserted);
        if (reopened.composition.mode !== 'TEMPORAL')
          throw new Error('Expected reel');
        const voice = reopened.composition.tracks.find(
          (track) => track.type === 'AUDIO' && track.purpose === 'NARRATION'
        );
        if (!voice) throw new Error('Missing narration');
        expect(voice.items[1]).toMatchObject({
          id: input.clipId,
          startMs: position,
          durationMs: 3000
        });
        const moved = unwrap(
          moveAudioClip(reopened.composition, voice.id, input.clipId, 6000)
        );
        await updateProductionDraft(productionId, {
          composition: moved,
          expectedRevision: reopened.revision
        });
        expect(put).toHaveBeenCalledExactlyOnceWith(endpoint, {
          composition: moved,
          expectedRevision: 1
        });
        const final = await getProductionDraft(productionId);
        expect(get).toHaveBeenCalledTimes(2);
        if (final.composition.mode !== 'TEMPORAL')
          throw new Error('Expected reel');
        expect(final.revision).toBe(2);
        expect(final.composition).toEqual(moved);
        expect(final.composition.scenes).toEqual(base.scenes);
        expect(final.composition.resources).toEqual(inserted.resources);
        expect(final.composition.tracks[0]).toEqual(music.tracks[0]);
        expect(final.composition.tracks[1]).toMatchObject({
          items: [
            base.tracks[1].items[0],
            {
              id: input.clipId,
              startMs: 6000,
              durationMs: 3000,
              sourceStartMs: 0
            }
          ]
        });
        expect(final.composition.tracks[2]).toMatchObject({
          type: 'SUBTITLE',
          narrationLink: { clipId: input.clipId, resultId: input.result.id },
          items: [
            {
              startMs: 6250,
              durationMs: 1750,
              words: [
                { startMs: 0, durationMs: 550 },
                { startMs: 850, durationMs: 900 }
              ]
            }
          ]
        });
      } finally {
        post.mockRestore();
        put.mockRestore();
        get.mockRestore();
      }
    }
  );
  it('fits between existing voices across scenes and ignores music', () => {
    const music = withAudio(createComposition(), 0, 10000, 120, 'MUSIC');
    const first = withAudio(music, 0, 3500, 130);
    const doc = withAudio(first, 6500, 3500, 140);
    const next = unwrap(insertLinkedNarration(doc, linkedInput('AUTO')));
    expect(next.tracks[0]).toEqual(music.tracks[0]);
    expect(next.tracks[1]).toMatchObject({
      items: [
        { startMs: 0 },
        { startMs: 3500, durationMs: 3000 },
        { startMs: 6500 }
      ]
    });
    expect(next.tracks[2]).toMatchObject({ items: [{ startMs: 3750 }] });
  });
  it('does not split a voice across disconnected gaps', () => {
    const doc = withAudio(createComposition(), 2500, 5000, 120);
    const before = structuredClone(doc);
    expect(insertLinkedNarration(doc, linkedInput('AUTO')).ok).toBe(false);
    expect(doc).toEqual(before);
  });
  it.each([
    'production',
    'asset',
    'file',
    'checksum',
    'duration',
    'duplicate id'
  ] as const)('keeps the draft intact on a mismatched %s', (field) => {
    const input = linkedInput();
    const { transcription } = input.result.output;
    if (field === 'production') input.result.productionId = id(400);
    if (field === 'asset') transcription.input.audioAssetId = id(401);
    if (field === 'file') transcription.source.assetFileId = id(402);
    if (field === 'checksum') transcription.source.checksum = 'f'.repeat(64);
    if (field === 'duration') transcription.source.durationMs = 3500;
    if (field === 'duplicate id') input.createId = () => input.clipId;
    const doc = createComposition();
    const before = structuredClone(doc);
    expect(insertLinkedNarration(doc, input).ok).toBe(false);
    expect(doc).toEqual(before);
  });
});
