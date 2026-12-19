import { describe, expect, it } from 'vitest';

import {
  resolveVideoPlaybackUpdate,
  type VideoPlaybackSnapshot
} from '@/features/productions/editor/composition-video-playback';

function createVideo(
  changes: Partial<VideoPlaybackSnapshot> = {}
): VideoPlaybackSnapshot {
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

describe('resolveVideoPlaybackUpdate', () => {
  it('waits for metadata before seeking or starting playback', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 2500, isPlaying: true },
        createVideo({ readyState: 0, duration: Number.NaN })
      )
    ).toEqual({ seekToSeconds: null, action: null });
  });

  it('can pause even before metadata is available', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 2500, isPlaying: false },
        createVideo({
          readyState: 0,
          duration: Number.NaN,
          paused: false
        })
      )
    ).toEqual({ seekToSeconds: null, action: 'pause' });
  });

  it('starts a clipped video at the evaluated source time', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 3500, isPlaying: true },
        createVideo()
      )
    ).toEqual({ seekToSeconds: 3.5, action: 'play' });
  });

  it('starts an aligned video without seeking again', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 3500, isPlaying: true },
        createVideo({ currentTime: 3.5 })
      )
    ).toEqual({ seekToSeconds: null, action: 'play' });
  });

  it.each([3.46, 3.57, 3.6])(
    'does not seek during continuous playback with small drift (%s)',
    (currentTime) => {
      expect(
        resolveVideoPlaybackUpdate(
          { sourceTimeMs: 3500, isPlaying: true },
          createVideo({ currentTime, paused: false })
        )
      ).toEqual({ seekToSeconds: null, action: null });
    }
  );

  it.each([3.2, 3.8])(
    'corrects significant drift without restarting playback (%s)',
    (currentTime) => {
      expect(
        resolveVideoPlaybackUpdate(
          { sourceTimeMs: 3500, isPlaying: true },
          createVideo({ currentTime, paused: false })
        )
      ).toEqual({ seekToSeconds: 3.5, action: null });
    }
  );

  it('corrects the position and pauses at the evaluated frame', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 3500, isPlaying: false },
        createVideo({ currentTime: 3.55, paused: false })
      )
    ).toEqual({ seekToSeconds: 3.5, action: 'pause' });
  });

  it('avoids redundant seeks when the paused video is already aligned', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 3500, isPlaying: false },
        createVideo({ currentTime: 3.501 })
      )
    ).toEqual({ seekToSeconds: null, action: null });
  });

  it('seeks a paused video without starting playback', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 6000, isPlaying: false },
        createVideo({ currentTime: 1 })
      )
    ).toEqual({ seekToSeconds: 6, action: null });
  });

  it('waits for an in-progress seek instead of overwriting it every tick', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 6000, isPlaying: true },
        createVideo({ currentTime: 2, paused: false, seeking: true })
      )
    ).toEqual({ seekToSeconds: null, action: null });
  });

  it('can pause immediately during an in-progress seek', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 6000, isPlaying: false },
        createVideo({ currentTime: 2, paused: false, seeking: true })
      )
    ).toEqual({ seekToSeconds: null, action: 'pause' });
  });

  it('allows native playback to resume while a seek completes', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 6000, isPlaying: true },
        createVideo({ currentTime: 2, seeking: true })
      )
    ).toEqual({ seekToSeconds: null, action: 'play' });
  });

  it('corrects the newest paused target after the pending seek completes', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 6500, isPlaying: false },
        createVideo({ currentTime: 6 })
      )
    ).toEqual({ seekToSeconds: 6.5, action: null });
  });

  it('does not seek or play past the real media duration', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 12000, isPlaying: true },
        createVideo({ currentTime: 9, paused: false })
      )
    ).toEqual({ seekToSeconds: 9.999, action: 'pause' });
  });

  it('holds the last available position without restarting an exhausted video', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 10000, isPlaying: true },
        createVideo({ currentTime: 9.999, ended: true })
      )
    ).toEqual({ seekToSeconds: null, action: null });
  });

  it('can restart an ended video when the evaluated time goes backward', () => {
    expect(
      resolveVideoPlaybackUpdate(
        { sourceTimeMs: 2000, isPlaying: true },
        createVideo({ currentTime: 10, ended: true })
      )
    ).toEqual({ seekToSeconds: 2, action: 'play' });
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'pauses instead of applying an invalid source time (%s)',
    (sourceTimeMs) => {
      expect(
        resolveVideoPlaybackUpdate(
          { sourceTimeMs, isPlaying: true },
          createVideo({ paused: false })
        )
      ).toEqual({ seekToSeconds: null, action: 'pause' });
    }
  );

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects an invalid or unbounded duration (%s)',
    (duration) => {
      expect(
        resolveVideoPlaybackUpdate(
          { sourceTimeMs: 3500, isPlaying: true },
          createVideo({ duration })
        )
      ).toEqual({ seekToSeconds: null, action: null });
    }
  );
});
