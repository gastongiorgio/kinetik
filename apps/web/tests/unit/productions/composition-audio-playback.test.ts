import { describe, expect, it } from 'vitest';

import {
  evaluateCompositionFrame,
  temporalCompositionDocumentSchema,
  type CompositionAudioClip,
  type CompositionAudioPurpose,
  type CompositionAudioTrack
} from '@kinetik/contracts';

import {
  createCompositionAudioPlaybackTargets,
  resolveAudioPlaybackGain,
  resolveAudioPlaybackUpdate,
  type AudioPlaybackSnapshot,
  type AudioPlaybackTarget
} from '@/features/productions/editor/composition-audio-playback';

const id = (value: number) =>
  `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;

function clip(
  value: number,
  startMs: number,
  durationMs: number,
  sourceStartMs: number,
  gain: number
): CompositionAudioClip {
  return {
    id: id(value),
    resourceId: id(100),
    startMs,
    durationMs,
    sourceStartMs,
    gain
  };
}

function track(
  value: number,
  purpose: CompositionAudioPurpose,
  items: CompositionAudioClip[],
  enabled = true
): CompositionAudioTrack {
  return {
    id: id(value),
    name: `Pista ${value}`,
    type: 'AUDIO',
    purpose,
    enabled,
    items
  };
}

function createComposition() {
  return temporalCompositionDocumentSchema.parse({
    schemaVersion: 1,
    contentType: 'REEL',
    mode: 'TEMPORAL',
    canvas: {
      width: 1080,
      height: 1920,
      backgroundColor: '#FFFFFF'
    },
    timing: { fps: 30 },
    output: { format: 'MP4' },
    safeArea: {
      enabled: false,
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    },
    resources: [
      {
        id: id(100),
        assetFileId: null,
        name: 'Audio',
        checksum: 'a'.repeat(64),
        mediaType: 'AUDIO',
        durationMs: 20000
      }
    ],
    scenes: [
      { id: id(1), name: 'Escena 1', durationMs: 6000, layers: [] },
      { id: id(2), name: 'Escena 2', durationMs: 6000, layers: [] }
    ],
    tracks: [
      track(10, 'MUSIC', [clip(20, 0, 12000, 250, 0.5)]),
      track(11, 'NARRATION', [clip(21, 2000, 5000, 1500, 2.5)]),
      track(12, 'SOUND_EFFECT', [clip(22, 6000, 1000, 300, 0)]),
      track(13, 'MUSIC', [clip(23, 0, 12000, 0, 4)], false)
    ]
  });
}

function createAudio(
  changes: Partial<AudioPlaybackSnapshot> = {}
): AudioPlaybackSnapshot {
  return {
    currentTime: 0,
    duration: 10,
    readyState: 4,
    paused: true,
    seeking: false,
    ended: false,
    ...changes
  };
}

function createTarget(
  sourceTimeMs: number,
  isPlaying = true
): AudioPlaybackTarget {
  return {
    resourceId: id(100),
    sourceTimeMs,
    gain: 1,
    isPlaying
  };
}

describe('createCompositionAudioPlaybackTargets', () => {
  it('keeps simultaneous clips independent even with the same resource', () => {
    const frame = evaluateCompositionFrame(createComposition(), 6000);

    const targets = createCompositionAudioPlaybackTargets(frame, true);

    expect(targets).toEqual(
      new Map([
        [
          id(20),
          {
            resourceId: id(100),
            sourceTimeMs: 6250,
            gain: 0.5,
            isPlaying: true
          }
        ],
        [
          id(21),
          {
            resourceId: id(100),
            sourceTimeMs: 5500,
            gain: 2.5,
            isPlaying: true
          }
        ],
        [
          id(22),
          { resourceId: id(100), sourceTimeMs: 300, gain: 0, isPlaying: true }
        ]
      ])
    );
  });

  it('preserves source time across scene boundaries', () => {
    const composition = createComposition();

    const before = createCompositionAudioPlaybackTargets(
      evaluateCompositionFrame(composition, 5999),
      true
    );
    const after = createCompositionAudioPlaybackTargets(
      evaluateCompositionFrame(composition, 6000),
      true
    );

    expect(before.get(id(20))?.sourceTimeMs).toBe(6249);
    expect(after.get(id(20))?.sourceTimeMs).toBe(6250);
  });

  it('excludes clips at their exact end and disabled tracks', () => {
    const frame = evaluateCompositionFrame(createComposition(), 7000);

    const targets = createCompositionAudioPlaybackTargets(frame, true);

    expect([...targets.keys()]).toEqual([id(20)]);
  });

  it('preserves active targets when playback is paused', () => {
    const frame = evaluateCompositionFrame(createComposition(), 6000);

    const targets = createCompositionAudioPlaybackTargets(frame, false);

    expect(targets.size).toBe(3);
    expect(targets.get(id(21))).toMatchObject({
      sourceTimeMs: 5500,
      gain: 2.5,
      isPlaying: false
    });
  });

  it('returns no targets outside the composition', () => {
    const frame = evaluateCompositionFrame(createComposition(), 12000);

    expect(createCompositionAudioPlaybackTargets(frame, true).size).toBe(0);
    expect(createCompositionAudioPlaybackTargets(null, true).size).toBe(0);
  });
});

describe('resolveAudioPlaybackGain', () => {
  it.each([0, 0.5, 1, 2.5, 4])('preserves valid gain %s', (gain) => {
    expect(resolveAudioPlaybackGain(gain)).toBe(gain);
  });

  it.each([-1, 4.001, Number.NaN, Number.POSITIVE_INFINITY])(
    'silences invalid gain %s',
    (gain) => {
      expect(resolveAudioPlaybackGain(gain)).toBe(0);
    }
  );
});

describe('resolveAudioPlaybackUpdate', () => {
  it('waits for metadata before seeking or playing', () => {
    expect(
      resolveAudioPlaybackUpdate(
        createTarget(2500),
        createAudio({ readyState: 0, duration: Number.NaN })
      )
    ).toEqual({ seekToSeconds: null, action: null });
  });

  it('seeks to the clipped source before starting playback', () => {
    expect(
      resolveAudioPlaybackUpdate(createTarget(3500), createAudio())
    ).toEqual({ seekToSeconds: 3.5, action: null });
  });

  it('waits for a pending seek before starting audible playback', () => {
    expect(
      resolveAudioPlaybackUpdate(
        createTarget(3500),
        createAudio({ currentTime: 3.5, seeking: true })
      )
    ).toEqual({ seekToSeconds: null, action: null });
  });

  it('starts when the paused source is aligned', () => {
    expect(
      resolveAudioPlaybackUpdate(
        createTarget(3500),
        createAudio({ currentTime: 3.5 })
      )
    ).toEqual({ seekToSeconds: null, action: 'play' });
  });

  it.each([3.46, 3.57, 3.6])(
    'avoids an unnecessary seek with small drift (%s)',
    (currentTime) => {
      expect(
        resolveAudioPlaybackUpdate(
          createTarget(3500),
          createAudio({ currentTime, paused: false })
        )
      ).toEqual({ seekToSeconds: null, action: null });
    }
  );

  it('corrects significant drift while playing', () => {
    expect(
      resolveAudioPlaybackUpdate(
        createTarget(3500),
        createAudio({ currentTime: 3.8, paused: false })
      )
    ).toEqual({ seekToSeconds: 3.5, action: null });
  });

  it('pauses and aligns the source with the playhead', () => {
    expect(
      resolveAudioPlaybackUpdate(
        createTarget(3500, false),
        createAudio({ currentTime: 3.8, paused: false })
      )
    ).toEqual({ seekToSeconds: 3.5, action: 'pause' });
  });

  it('seeks while paused without starting playback', () => {
    expect(
      resolveAudioPlaybackUpdate(
        createTarget(6000, false),
        createAudio({ currentTime: 1 })
      )
    ).toEqual({ seekToSeconds: 6, action: null });
  });

  it('pauses an inactive clip without seeking', () => {
    expect(
      resolveAudioPlaybackUpdate(null, createAudio({ paused: false }))
    ).toEqual({ seekToSeconds: null, action: 'pause' });
  });

  it.each([10000, 12000])(
    'stops an exhausted source without holding its last instant (%s)',
    (sourceTimeMs) => {
      expect(
        resolveAudioPlaybackUpdate(
          createTarget(sourceTimeMs),
          createAudio({ currentTime: 9.5, paused: false })
        )
      ).toEqual({ seekToSeconds: null, action: 'pause' });
    }
  );

  it('can resume an exhausted source after moving backward', () => {
    expect(
      resolveAudioPlaybackUpdate(
        createTarget(2000),
        createAudio({ currentTime: 10, ended: true })
      )
    ).toEqual({ seekToSeconds: 2, action: null });

    expect(
      resolveAudioPlaybackUpdate(
        createTarget(2000),
        createAudio({ currentTime: 2 })
      )
    ).toEqual({ seekToSeconds: null, action: 'play' });
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'pauses when the target source time is invalid (%s)',
    (sourceTimeMs) => {
      expect(
        resolveAudioPlaybackUpdate(
          createTarget(sourceTimeMs),
          createAudio({ paused: false })
        )
      ).toEqual({ seekToSeconds: null, action: 'pause' });
    }
  );

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'pauses when the real media duration is invalid (%s)',
    (duration) => {
      expect(
        resolveAudioPlaybackUpdate(
          createTarget(3500),
          createAudio({ duration, paused: false })
        )
      ).toEqual({ seekToSeconds: null, action: 'pause' });
    }
  );
});
