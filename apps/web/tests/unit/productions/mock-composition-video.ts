import { fireEvent } from '@testing-library/react';
import { vi } from 'vitest';

export function mockMedia(video: HTMLVideoElement) {
  const state = {
    currentTime: 0,
    duration: 10,
    readyState: 0,
    paused: true,
    seeking: false,
    ended: false
  };

  const seek = vi.fn((position: number) => {
    state.currentTime = position;
  });

  for (const key of Object.keys(state) as (keyof typeof state)[]) {
    Object.defineProperty(video, key, {
      configurable: true,
      get: () => state[key],
      ...(key === 'currentTime' ? { set: seek } : {})
    });
  }

  const play = vi.fn(async () => {
    state.paused = false;
  });

  const pause = vi.fn(() => {
    state.paused = true;
  });

  const load = vi.fn(() => {
    state.readyState = 0;
    state.currentTime = 0;
    state.paused = true;
    state.seeking = false;
    state.ended = false;
  });

  Object.defineProperties(video, {
    play: { configurable: true, value: play },
    pause: { configurable: true, value: pause },
    load: { configurable: true, value: load }
  });

  function loadMetadata() {
    state.readyState = 1;
    fireEvent.loadedMetadata(video);
  }

  return { state, seek, play, pause, load, loadMetadata };
}
