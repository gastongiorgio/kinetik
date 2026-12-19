import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CompositionVideoPreview } from '@/features/productions/editor/composition-video-preview';

const source = '/api/resources/video/content';

function getVideo(container: HTMLElement): HTMLVideoElement {
  const video = container.querySelector('video');

  if (!video) {
    throw new Error('Expected a video element.');
  }

  return video;
}

function mockMedia(video: HTMLVideoElement) {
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

  Object.defineProperties(video, {
    play: { configurable: true, value: play },
    pause: { configurable: true, value: pause }
  });

  function loadMetadata() {
    state.readyState = 1;
    fireEvent.loadedMetadata(video);
  }

  return { state, seek, play, pause, loadMetadata };
}

function createView(onError = vi.fn()) {
  return (sourceTimeMs: number, isPlaying: boolean, mediaSource = source) => (
    <CompositionVideoPreview
      source={mediaSource}
      objectFit="cover"
      target={{ sourceTimeMs, isPlaying }}
      onError={onError}
    />
  );
}

describe('CompositionVideoPreview', () => {
  it('waits for metadata and starts at the requested source time', () => {
    const view = createView();
    const { container } = render(view(3500, true));
    const video = getVideo(container);
    const media = mockMedia(video);

    expect(video).toHaveAttribute('src', source);
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveStyle({ objectFit: 'cover' });
    expect(media.play).not.toHaveBeenCalled();
    expect(media.seek).not.toHaveBeenCalled();

    media.loadMetadata();

    expect(media.seek).toHaveBeenCalledWith(3.5);
    expect(media.play).toHaveBeenCalledTimes(1);
  });

  it('seeks while paused and starts without replacing the video element', () => {
    const view = createView();
    const { container, rerender } = render(view(2500, false));
    const video = getVideo(container);
    const media = mockMedia(video);

    media.loadMetadata();

    expect(media.seek).toHaveBeenCalledWith(2.5);
    expect(media.play).not.toHaveBeenCalled();

    rerender(view(2500, true));

    expect(getVideo(container)).toBe(video);
    expect(media.seek).toHaveBeenCalledTimes(1);
    expect(media.play).toHaveBeenCalledTimes(1);
  });

  it('corrects drift without restarting ongoing playback', async () => {
    const view = createView();
    const { container, rerender } = render(view(1000, true));
    const media = mockMedia(getVideo(container));

    await act(async () => {
      media.loadMetadata();
    });

    media.state.currentTime = 1.02;
    rerender(view(1050, true));

    expect(media.seek).toHaveBeenCalledTimes(1);

    rerender(view(1600, true));

    expect(media.seek).toHaveBeenLastCalledWith(1.6);
    expect(media.play).toHaveBeenCalledTimes(1);
  });

  it('pauses and applies the latest position after a pending seek', async () => {
    const view = createView();
    const { container, rerender } = render(view(1000, true));
    const video = getVideo(container);
    const media = mockMedia(video);

    await act(async () => {
      media.loadMetadata();
    });

    media.state.seeking = true;
    rerender(view(2500, false));

    expect(media.pause).toHaveBeenCalledTimes(1);
    expect(media.seek).toHaveBeenCalledTimes(1);

    rerender(view(3200, false));

    media.state.seeking = false;
    fireEvent.seeked(video);

    expect(media.seek).toHaveBeenLastCalledWith(3.2);
    expect(media.play).toHaveBeenCalledTimes(1);
  });

  it('does not repeat a paused seek because of rounded media time', () => {
    const view = createView();
    const { container } = render(view(1234, false));
    const video = getVideo(container);
    const media = mockMedia(video);

    media.loadMetadata();

    media.state.currentTime = 1.2;
    fireEvent.seeked(video);
    fireEvent.canPlay(video);

    expect(media.seek).toHaveBeenCalledTimes(1);
  });

  it('cancels a pending play attempt without reporting a stale rejection', async () => {
    const view = createView();
    const { container, rerender } = render(view(1000, true));
    const media = mockMedia(getVideo(container));

    let rejectPlay: ((reason: Error) => void) | undefined;

    const pending = new Promise<void>((_resolve, reject) => {
      rejectPlay = reject;
    });

    media.play.mockImplementationOnce(() => pending);

    media.loadMetadata();
    rerender(view(1100, true));

    expect(media.play).toHaveBeenCalledTimes(1);

    rerender(view(1100, false));

    expect(media.pause).toHaveBeenCalledTimes(1);
    expect(rejectPlay).toBeDefined();

    await act(async () => {
      rejectPlay?.(new Error('Interrupted playback'));
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(media.play).toHaveBeenCalledTimes(1);
  });

  it('reports a rejected start and retries only after a new playback intent', async () => {
    const view = createView();
    const { container, rerender } = render(view(1000, true));
    const video = getVideo(container);
    const media = mockMedia(video);

    media.play.mockRejectedValueOnce(new Error('Playback denied'));

    await act(async () => {
      media.loadMetadata();
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'No se pudo reproducir el video'
    );

    rerender(view(1200, true));
    fireEvent.canPlay(video);

    expect(media.play).toHaveBeenCalledTimes(1);

    rerender(view(1200, false));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await act(async () => {
      rerender(view(1200, true));
    });

    expect(media.play).toHaveBeenCalledTimes(2);
  });

  it('recovers from a failed seek after a new paused position is requested', () => {
    const view = createView();
    const { container, rerender } = render(view(1000, false));
    const media = mockMedia(getVideo(container));

    media.seek.mockImplementationOnce(() => {
      throw new Error('Seek failed');
    });

    media.loadMetadata();

    expect(screen.getByRole('status')).toHaveTextContent(
      'No se pudo posicionar el video'
    );

    rerender(view(2500, false));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(media.seek).toHaveBeenLastCalledWith(2.5);
    expect(media.play).not.toHaveBeenCalled();
  });

  it('stops the media at its actual duration without restarting it', async () => {
    const view = createView();
    const { container, rerender } = render(view(9000, true));
    const media = mockMedia(getVideo(container));

    await act(async () => {
      media.loadMetadata();
    });

    rerender(view(10000, true));

    expect(media.pause).toHaveBeenCalledTimes(1);
    expect(media.seek).toHaveBeenLastCalledWith(9.999);

    rerender(view(11000, true));

    expect(media.play).toHaveBeenCalledTimes(1);
    expect(media.pause).toHaveBeenCalledTimes(1);
  });

  it('stops playback and removes event listeners on unmount', async () => {
    const view = createView();
    const { container, unmount } = render(view(1500, true));
    const video = getVideo(container);
    const media = mockMedia(video);

    await act(async () => {
      media.loadMetadata();
    });

    unmount();

    expect(media.pause).toHaveBeenCalledTimes(1);

    media.state.currentTime = 0;
    fireEvent.loadedMetadata(video);
    fireEvent.canPlay(video);

    expect(media.play).toHaveBeenCalledTimes(1);
    expect(media.seek).toHaveBeenCalledTimes(1);
  });

  it('creates a fresh media session only when the source changes', async () => {
    const view = createView();
    const { container, rerender } = render(view(1500, true));
    const first = getVideo(container);
    const media = mockMedia(first);

    await act(async () => {
      media.loadMetadata();
    });

    rerender(view(2500, true, '/api/resources/second/content'));

    expect(media.pause).toHaveBeenCalledTimes(1);

    const second = getVideo(container);
    expect(second).not.toBe(first);

    const next = mockMedia(second);

    await act(async () => {
      next.loadMetadata();
    });

    expect(next.seek).toHaveBeenCalledWith(2.5);
    expect(next.play).toHaveBeenCalledTimes(1);
  });

  it('reports a resource error and stops synchronizing the failed video', async () => {
    const onError = vi.fn();
    const view = createView(onError);
    const { container, rerender } = render(view(1000, true));
    const video = getVideo(container);
    const media = mockMedia(video);

    await act(async () => {
      media.loadMetadata();
    });

    fireEvent.error(video);

    expect(onError).toHaveBeenCalledTimes(1);
    expect(media.pause).toHaveBeenCalledTimes(1);

    rerender(view(1500, true));
    fireEvent.canPlay(video);

    expect(media.play).toHaveBeenCalledTimes(1);
    expect(media.seek).toHaveBeenCalledTimes(1);
  });
});
