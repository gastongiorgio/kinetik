import { act, cleanup, renderHook } from '@testing-library/react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCompositionPlayback } from '@/features/productions/editor/use-composition-playback';

describe('useCompositionPlayback', () => {
  let nowMs: number;
  let nextFrameId: number;

  let scheduledFrames: Map<number, FrameRequestCallback>;

  beforeEach(() => {
    nowMs = 0;
    nextFrameId = 0;
    scheduledFrames = new Map();

    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);

    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => {
        const frameId = ++nextFrameId;

        scheduledFrames.set(frameId, callback);

        return frameId;
      })
    );

    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((frameId: number) => {
        scheduledFrames.delete(frameId);
      })
    );
  });

  afterEach(() => {
    cleanup();

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function advanceClock(elapsedMs: number) {
    act(() => {
      nowMs += elapsedMs;

      const frames = [...scheduledFrames.values()];

      scheduledFrames.clear();

      for (const frame of frames) {
        frame(nowMs);
      }
    });
  }

  it('starts paused at the beginning of the composition', () => {
    const { result } = renderHook(() => useCompositionPlayback(5000));

    expect(result.current).toMatchObject({
      durationMs: 5000,
      positionMs: 0,
      frameTimeMs: 0,
      isPlaying: false
    });

    expect(scheduledFrames.size).toBe(0);
  });

  it('uses elapsed clock time instead of counting animation frames', () => {
    const { result } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.play();
    });

    expect(result.current.isPlaying).toBe(true);

    advanceClock(16);

    expect(result.current.positionMs).toBe(16);

    advanceClock(84);

    expect(result.current.positionMs).toBe(100);

    advanceClock(650);

    expect(result.current.positionMs).toBe(750);
    expect(result.current.frameTimeMs).toBe(750);
  });

  it('pauses at the actual elapsed time and resumes from that position', () => {
    const { result } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.play();
    });

    advanceClock(250);

    nowMs += 25;

    act(() => {
      result.current.pause();
    });

    expect(result.current.positionMs).toBe(275);
    expect(result.current.isPlaying).toBe(false);
    expect(scheduledFrames.size).toBe(0);

    advanceClock(1000);

    expect(result.current.positionMs).toBe(275);

    act(() => {
      result.current.play();
    });

    advanceClock(200);

    expect(result.current.positionMs).toBe(475);
    expect(result.current.isPlaying).toBe(true);
  });

  it('seeks to an integer position while paused', () => {
    const { result } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.seek(1250.6);
    });

    expect(result.current.positionMs).toBe(1251);
    expect(result.current.frameTimeMs).toBe(1251);
    expect(result.current.isPlaying).toBe(false);

    advanceClock(500);

    expect(result.current.positionMs).toBe(1251);
  });

  it('clamps seek positions to the valid playback range', () => {
    const { result } = renderHook(() => useCompositionPlayback(1000));

    act(() => {
      result.current.seek(-500);
    });

    expect(result.current.positionMs).toBe(0);

    act(() => {
      result.current.seek(2000);
    });

    expect(result.current.positionMs).toBe(1000);
    expect(result.current.frameTimeMs).toBe(999);
    expect(result.current.isPlaying).toBe(false);
  });

  it('continues playing from the new position when seeking during playback', () => {
    const { result } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.play();
    });

    advanceClock(1000);

    act(() => {
      result.current.seek(3000);
    });

    expect(result.current.positionMs).toBe(3000);
    expect(result.current.isPlaying).toBe(true);

    advanceClock(250);

    expect(result.current.positionMs).toBe(3250);
    expect(result.current.isPlaying).toBe(true);
  });

  it('stops at the total duration and preserves the last available frame', () => {
    const { result } = renderHook(() => useCompositionPlayback(1000));

    act(() => {
      result.current.play();
    });

    advanceClock(1500);

    expect(result.current).toMatchObject({
      durationMs: 1000,
      positionMs: 1000,
      frameTimeMs: 999,
      isPlaying: false
    });

    expect(scheduledFrames.size).toBe(0);
  });

  it('restarts from the beginning when playing after reaching the end', () => {
    const { result } = renderHook(() => useCompositionPlayback(1000));

    act(() => {
      result.current.play();
    });

    advanceClock(1000);

    act(() => {
      result.current.play();
    });

    expect(result.current.positionMs).toBe(0);
    expect(result.current.isPlaying).toBe(true);

    advanceClock(100);

    expect(result.current.positionMs).toBe(100);
  });

  it('pauses automatically when seeking to the end during playback', () => {
    const { result } = renderHook(() => useCompositionPlayback(1000));

    act(() => {
      result.current.play();
    });

    advanceClock(250);

    act(() => {
      result.current.seek(1000);
    });

    expect(result.current.positionMs).toBe(1000);
    expect(result.current.frameTimeMs).toBe(999);
    expect(result.current.isPlaying).toBe(false);
    expect(scheduledFrames.size).toBe(0);
  });

  it('pauses and clamps playback when the duration changes', () => {
    const { result, rerender } = renderHook(
      ({ durationMs }) => useCompositionPlayback(durationMs),
      {
        initialProps: {
          durationMs: 5000
        }
      }
    );

    act(() => {
      result.current.play();
    });

    advanceClock(2000);

    rerender({
      durationMs: 1500
    });

    expect(result.current).toMatchObject({
      durationMs: 1500,
      positionMs: 1500,
      frameTimeMs: 1499,
      isPlaying: false
    });

    expect(scheduledFrames.size).toBe(0);

    rerender({
      durationMs: 3000
    });

    expect(result.current.positionMs).toBe(1500);
    expect(result.current.isPlaying).toBe(false);
  });

  it.each([0, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'does not play an invalid or empty duration: %s',
    (durationMs) => {
      const { result } = renderHook(() => useCompositionPlayback(durationMs));

      act(() => {
        result.current.play();
      });

      expect(result.current).toMatchObject({
        durationMs: 0,
        positionMs: 0,
        frameTimeMs: null,
        isPlaying: false
      });

      expect(scheduledFrames.size).toBe(0);
    }
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'ignores unavailable seek positions: %s',
    (positionMs) => {
      const { result } = renderHook(() => useCompositionPlayback(1000));

      act(() => {
        result.current.seek(300);
        result.current.seek(positionMs);
      });

      expect(result.current.positionMs).toBe(300);
      expect(result.current.frameTimeMs).toBe(300);
    }
  );

  it('does not start duplicate animation loops', () => {
    const { result } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.play();
      result.current.play();
    });

    expect(scheduledFrames.size).toBe(1);

    advanceClock(100);

    expect(result.current.positionMs).toBe(100);
    expect(scheduledFrames.size).toBe(1);
  });

  it('pauses at the current clock time when the document becomes hidden', () => {
    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('visible');

    const { result } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.play();
    });

    advanceClock(250);
    nowMs += 25;

    act(() => {
      visibility.mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.positionMs).toBe(275);
    expect(result.current.frameTimeMs).toBe(275);
    expect(result.current.isPlaying).toBe(false);
    expect(scheduledFrames.size).toBe(0);

    advanceClock(10000);

    expect(result.current.positionMs).toBe(275);

    act(() => {
      visibility.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.positionMs).toBe(275);
    expect(result.current.isPlaying).toBe(false);
    expect(scheduledFrames.size).toBe(0);

    act(() => {
      result.current.play();
    });

    advanceClock(200);

    expect(result.current.positionMs).toBe(475);
    expect(result.current.isPlaying).toBe(true);
    expect(scheduledFrames.size).toBe(1);
  });

  it('does not start playback while the document is hidden', () => {
    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden');

    const { result } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.seek(1000);
      result.current.play();
    });

    expect(result.current.positionMs).toBe(1000);
    expect(result.current.isPlaying).toBe(false);
    expect(scheduledFrames.size).toBe(0);

    act(() => {
      visibility.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.isPlaying).toBe(false);

    act(() => {
      result.current.play();
    });

    advanceClock(500);

    expect(result.current.positionMs).toBe(1500);
    expect(result.current.isPlaying).toBe(true);
  });

  it('removes the visibility listener when unmounted', () => {
    const addListener = vi.spyOn(document, 'addEventListener');
    const removeListener = vi.spyOn(document, 'removeEventListener');

    const { unmount } = renderHook(() => useCompositionPlayback(5000));

    const registration = addListener.mock.calls.find(
      ([event]) => event === 'visibilitychange'
    );

    expect(registration).toBeDefined();

    unmount();

    expect(removeListener).toHaveBeenCalledWith(
      'visibilitychange',
      registration?.[1]
    );
  });

  it('cancels scheduled animation frames when unmounted', () => {
    const { result, unmount } = renderHook(() => useCompositionPlayback(5000));

    act(() => {
      result.current.play();
    });

    expect(scheduledFrames.size).toBe(1);

    unmount();

    expect(scheduledFrames.size).toBe(0);
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });
});
