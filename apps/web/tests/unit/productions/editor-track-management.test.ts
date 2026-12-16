import type { TemporalCompositionDocument } from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  removeCompositionTrack,
  updateCompositionTrack,
  type TrackManagementResult
} from '@/features/productions/editor-track-management';

const id = (suffix: number) =>
  `550e8400-e29b-41d4-a716-${String(suffix).padStart(12, '0')}`;

const visualTrackId = id(10);
const audioTrackId = id(20);
const subtitleTrackId = id(30);

const trackIds = [visualTrackId, audioTrackId, subtitleTrackId];

function createComposition(): TemporalCompositionDocument {
  const composition = createInitialComposition(
    {
      mode: 'TEMPORAL',
      contentType: 'REEL'
    },
    () => id(1)
  );

  if (composition.mode !== 'TEMPORAL') {
    throw new Error('Expected temporal composition.');
  }

  composition.resources.push({
    id: id(40),
    assetFileId: id(41),
    name: 'Audio de prueba',
    checksum: 'a'.repeat(64),
    mediaType: 'AUDIO',
    durationMs: 10000
  });

  composition.tracks.push(
    {
      id: visualTrackId,
      name: 'Pista visual',
      enabled: true,
      type: 'OVERLAY',
      items: [
        {
          startMs: 0,
          durationMs: 2000,
          element: {
            id: id(11),
            type: 'SHAPE',
            name: 'Rectángulo',
            visible: true,
            opacity: 1,
            transform: {
              x: 100,
              y: 100,
              width: 300,
              height: 200,
              rotation: 0
            },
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
      id: audioTrackId,
      name: 'Música',
      enabled: true,
      type: 'AUDIO',
      purpose: 'MUSIC',
      items: [
        {
          id: id(21),
          resourceId: id(40),
          startMs: 1000,
          durationMs: 3000,
          sourceStartMs: 500,
          gain: 0.8
        }
      ]
    },
    {
      id: subtitleTrackId,
      name: 'Subtítulos',
      type: 'SUBTITLE',
      enabled: true,
      style: {
        transform: {
          x: 90,
          y: 1500,
          width: 900,
          height: 200,
          rotation: 0
        },
        opacity: 1,
        textStyle: {
          fontFamily: 'Arial',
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
      items: [
        {
          id: id(31),
          text: 'Hola a todos',
          startMs: 0,
          durationMs: 2000,
          words: []
        }
      ]
    }
  );

  return composition;
}

function unwrap(result: TrackManagementResult): TemporalCompositionDocument {
  if (!result.ok) {
    throw new Error(result.message);
  }

  return result.composition;
}

describe('Composition track management', () => {
  it.each(trackIds)(
    'renames track %s without changing its items or order',
    (trackId) => {
      const composition = createComposition();

      const snapshot = structuredClone(composition);

      const next = unwrap(
        updateCompositionTrack(composition, trackId, {
          kind: 'rename',
          name: '  Nuevo nombre  '
        })
      );

      expect(next.tracks).toEqual(
        snapshot.tracks.map((track) =>
          track.id === trackId
            ? {
                ...track,
                name: 'Nuevo nombre'
              }
            : track
        )
      );

      expect(next.scenes).toEqual(snapshot.scenes);
      expect(next.resources).toEqual(snapshot.resources);
      expect(composition).toEqual(snapshot);
    }
  );

  it.each(['', '   ', 'a'.repeat(121)])(
    'rejects invalid track names: %s',
    (name) => {
      const composition = createComposition();

      expect(
        updateCompositionTrack(composition, visualTrackId, {
          kind: 'rename',
          name
        }).ok
      ).toBe(false);
    }
  );

  it.each(trackIds)(
    'disables and restores track %s without losing its contents',
    (trackId) => {
      const composition = createComposition();

      const disabled = unwrap(
        updateCompositionTrack(composition, trackId, {
          kind: 'set-enabled',
          enabled: false
        })
      );

      expect(
        disabled.tracks.find((track) => track.id === trackId)?.enabled
      ).toBe(false);

      expect(disabled.tracks).toHaveLength(3);

      const restored = unwrap(
        updateCompositionTrack(disabled, trackId, {
          kind: 'set-enabled',
          enabled: true
        })
      );

      expect(restored).toEqual(composition);
    }
  );

  it.each(['NARRATION', 'SOUND_EFFECT'] as const)(
    'changes the audio purpose to %s without modifying the clips',
    (purpose) => {
      const composition = createComposition();

      const next = unwrap(
        updateCompositionTrack(composition, audioTrackId, {
          kind: 'set-purpose',
          purpose
        })
      );

      expect(next.tracks[1]).toEqual({
        ...composition.tracks[1],
        purpose
      });

      expect(next.resources).toEqual(composition.resources);

      expect(next.tracks[0]).toEqual(composition.tracks[0]);

      expect(next.tracks[2]).toEqual(composition.tracks[2]);
    }
  );

  it.each([visualTrackId, subtitleTrackId])(
    'rejects audio classification for non-audio track %s',
    (trackId) => {
      expect(
        updateCompositionTrack(createComposition(), trackId, {
          kind: 'set-purpose',
          purpose: 'NARRATION'
        }).ok
      ).toBe(false);
    }
  );

  it('preserves identity when the requested settings are unchanged', () => {
    const composition = createComposition();

    expect(
      unwrap(
        updateCompositionTrack(composition, audioTrackId, {
          kind: 'rename',
          name: 'Música'
        })
      )
    ).toBe(composition);

    expect(
      unwrap(
        updateCompositionTrack(composition, audioTrackId, {
          kind: 'set-enabled',
          enabled: true
        })
      )
    ).toBe(composition);

    expect(
      unwrap(
        updateCompositionTrack(composition, audioTrackId, {
          kind: 'set-purpose',
          purpose: 'MUSIC'
        })
      )
    ).toBe(composition);
  });

  it.each(trackIds)(
    'removes track %s without changing scenes or original resources',
    (trackId) => {
      const composition = createComposition();

      const snapshot = structuredClone(composition);

      const next = unwrap(removeCompositionTrack(composition, trackId));

      expect(next.tracks).toEqual(
        snapshot.tracks.filter((track) => track.id !== trackId)
      );

      expect(next.resources).toEqual(snapshot.resources);

      expect(next.scenes).toEqual(snapshot.scenes);

      expect(composition).toEqual(snapshot);
    }
  );

  it('protects tracks containing locked visual elements', () => {
    const composition = createComposition();

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items[0].element.locked = true;

    const snapshot = structuredClone(composition);

    const result = removeCompositionTrack(composition, visualTrackId);

    expect(result.ok).toBe(false);

    expect(composition).toEqual(snapshot);
  });

  it('allows administration of disabled tracks', () => {
    const composition = createComposition();

    composition.tracks[1].enabled = false;

    const renamed = unwrap(
      updateCompositionTrack(composition, audioTrackId, {
        kind: 'rename',
        name: 'Narración principal'
      })
    );

    expect(renamed.tracks[1]).toMatchObject({
      name: 'Narración principal',
      enabled: false
    });

    expect(
      unwrap(removeCompositionTrack(renamed, audioTrackId)).tracks
    ).toHaveLength(2);
  });

  it('rejects operations on unknown tracks', () => {
    const composition = createComposition();

    expect(
      updateCompositionTrack(composition, id(99), {
        kind: 'set-enabled',
        enabled: false
      }).ok
    ).toBe(false);

    expect(removeCompositionTrack(composition, id(99)).ok).toBe(false);
  });

  it('rejects track management in static compositions', () => {
    const composition = createInitialComposition({
      mode: 'STATIC',
      contentType: 'CAROUSEL'
    });

    expect(
      updateCompositionTrack(composition, audioTrackId, {
        kind: 'rename',
        name: 'Nueva pista'
      }).ok
    ).toBe(false);

    expect(removeCompositionTrack(composition, audioTrackId).ok).toBe(false);
  });
});
