import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CompositionVideoPreview } from '@/features/productions/editor/composition-video-preview';

import { mockMedia } from './mock-composition-video';
import { CompositionVideoAudioContext } from '@/features/productions/editor/composition-video-audio';

const source = '/api/resources/video/content';

function getVideo(container: HTMLElement): HTMLVideoElement {
  const video = container.querySelector('video');

  if (!video) {
    throw new Error('Expected a video element.');
  }

  return video;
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
  it('routes video sound through the shared mixer only while playing', async () => {
    const connection = {
      setGain: vi.fn(() => true),
      dispose: vi.fn()
    };
    let running = false;
    const mixer = {
      resume: vi.fn(async () => true),
      isRunning: vi.fn(() => running),
      connect: vi.fn(() => connection),
      dispose: vi.fn(async () => true)
    };
    const access = { getMixer: () => mixer, onFailure: vi.fn() };

    function view(sourceTimeMs: number, isPlaying: boolean, audioGain: number) {
      return (
        <CompositionVideoAudioContext.Provider value={access}>
          <CompositionVideoPreview
            source={source}
            objectFit="cover"
            target={{ sourceTimeMs, isPlaying }}
            audioGain={audioGain}
            onError={vi.fn()}
          />
        </CompositionVideoAudioContext.Provider>
      );
    }

    const { container, rerender, unmount } = render(view(500, false, 2.5));
    const video = getVideo(container);
    const media = mockMedia(video);

    media.loadMetadata();

    expect(video.muted).toBe(true);
    expect(mixer.connect).not.toHaveBeenCalled();

    await act(async () => {
      rerender(view(500, true, 2.5));
    });

    expect(media.play).toHaveBeenCalledTimes(1);
    expect(video.muted).toBe(true);
    expect(mixer.connect).not.toHaveBeenCalled();

    running = true;
    rerender(view(550, true, 2.5));

    expect(mixer.connect).toHaveBeenCalledExactlyOnceWith(video);
    expect(connection.setGain).toHaveBeenLastCalledWith(2.5);
    expect(video.muted).toBe(false);

    media.state.seeking = true;
    fireEvent.seeking(video);

    expect(video.muted).toBe(true);
    expect(connection.setGain).toHaveBeenLastCalledWith(0);

    media.state.seeking = false;
    fireEvent.seeked(video);

    expect(video.muted).toBe(false);

    rerender(view(550, true, 0));

    expect(video.muted).toBe(true);
    expect(connection.setGain).toHaveBeenLastCalledWith(0);

    rerender(view(550, true, 0.7));

    expect(video.muted).toBe(false);
    expect(connection.setGain).toHaveBeenLastCalledWith(0.7);
    expect(mixer.connect).toHaveBeenCalledTimes(1);

    rerender(view(700, false, 0.7));

    expect(video.muted).toBe(true);
    expect(media.pause).toHaveBeenCalledTimes(1);
    expect(connection.setGain).toHaveBeenLastCalledWith(0);

    await act(async () => {
      rerender(view(700, true, 0.7));
    });

    expect(video.muted).toBe(false);
    expect(getVideo(container)).toBe(video);

    rerender(view(12000, true, 0.7));

    expect(video.muted).toBe(true);
    expect(connection.setGain).toHaveBeenLastCalledWith(0);

    unmount();

    expect(connection.dispose).toHaveBeenCalledTimes(1);
    expect(video.muted).toBe(true);
    expect(access.onFailure).not.toHaveBeenCalled();
  });

  it('keeps playing video silently when the audio connection fails', async () => {
    const mixer = {
      resume: vi.fn(async () => true),
      isRunning: vi.fn(() => true),
      connect: vi.fn(() => null),
      dispose: vi.fn(async () => true)
    };
    const access = { getMixer: () => mixer, onFailure: vi.fn() };
    const onError = vi.fn();

    const { container } = render(
      <CompositionVideoAudioContext.Provider value={access}>
        <CompositionVideoPreview
          source={source}
          objectFit="cover"
          target={{ sourceTimeMs: 0, isPlaying: true }}
          audioGain={1}
          onError={onError}
        />
      </CompositionVideoAudioContext.Provider>
    );

    const video = getVideo(container);
    const media = mockMedia(video);

    await act(async () => {
      media.loadMetadata();
    });

    expect(media.play).toHaveBeenCalledTimes(1);
    expect(video.muted).toBe(true);
    expect(access.onFailure).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.canPlay(video);

    expect(access.onFailure).toHaveBeenCalledTimes(1);
  });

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
    expect(media.load).toHaveBeenCalledTimes(1);
    expect(video).not.toHaveAttribute('src');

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
    expect(media.load).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveAttribute('src');

    const second = getVideo(container);
    expect(second).not.toBe(first);
    expect(second).toHaveAttribute('src', '/api/resources/second/content');

    const next = mockMedia(second);

    await act(async () => {
      next.loadMetadata();
    });

    expect(next.seek).toHaveBeenCalledWith(2.5);
    expect(next.play).toHaveBeenCalledTimes(1);
  });

  it('restores the media source after StrictMode effect cleanup', () => {
    const view = createView();
    const { container, unmount } = render(
      <StrictMode>{view(0, false)}</StrictMode>
    );

    const video = getVideo(container);

    expect(video).toHaveAttribute('src', source);
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(1);

    unmount();

    expect(video).not.toHaveAttribute('src');
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(2);
  });

  it('stops a late play completion after the media source has been released', async () => {
    const view = createView();
    const { container, unmount } = render(view(1000, true));
    const video = getVideo(container);
    const media = mockMedia(video);

    let finish: () => void = () => {
      throw new Error('Playback was not requested');
    };

    media.play.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            media.state.paused = false;
            resolve();
          };
        })
    );

    media.loadMetadata();
    expect(media.play).toHaveBeenCalledTimes(1);

    unmount();

    await act(async () => {
      finish();
    });

    expect(media.state.paused).toBe(true);
    expect(video).not.toHaveAttribute('src');
    expect(media.load).toHaveBeenCalledTimes(1);
  });

  it('does not let a disposed session pause a new session on the same element', async () => {
    const firstAccess = { getMixer: () => null, onFailure: vi.fn() };
    const secondAccess = { getMixer: () => null, onFailure: vi.fn() };

    function view(access: typeof firstAccess) {
      return (
        <CompositionVideoAudioContext.Provider value={access}>
          <CompositionVideoPreview
            source={source}
            objectFit="cover"
            target={{ sourceTimeMs: 1000, isPlaying: true }}
            onError={vi.fn()}
          />
        </CompositionVideoAudioContext.Provider>
      );
    }

    const { container, rerender } = render(view(firstAccess));
    const video = getVideo(container);
    const media = mockMedia(video);

    let finish: () => void = () => {
      throw new Error('Playback was not requested');
    };

    media.play.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );

    media.loadMetadata();
    expect(media.play).toHaveBeenCalledTimes(1);

    rerender(view(secondAccess));

    expect(getVideo(container)).toBe(video);
    expect(video).toHaveAttribute('src', source);
    expect(media.load).toHaveBeenCalledTimes(1);

    await act(async () => {
      media.loadMetadata();
    });

    expect(media.play).toHaveBeenCalledTimes(2);
    expect(media.state.paused).toBe(false);
    expect(media.pause).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
    });

    expect(media.state.paused).toBe(false);
    expect(media.pause).toHaveBeenCalledTimes(1);
    expect(media.load).toHaveBeenCalledTimes(1);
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
    expect(media.load).toHaveBeenCalledTimes(1);
    expect(video).not.toHaveAttribute('src');

    fireEvent.error(video);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(media.load).toHaveBeenCalledTimes(1);

    rerender(view(1500, true));
    fireEvent.canPlay(video);

    expect(media.play).toHaveBeenCalledTimes(1);
    expect(media.seek).toHaveBeenCalledTimes(1);
  });
});
