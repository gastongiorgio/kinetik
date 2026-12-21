import { describe, expect, it, vi } from 'vitest';

import { createCompositionAudioMixer } from '@/features/productions/editor/composition-audio-mixer';

function createMockGain() {
  return {
    gain: {
      value: 1,
      cancelScheduledValues: vi.fn(),
      setTargetAtTime: vi.fn(),
      setValueAtTime: vi.fn()
    },
    connect: vi.fn(),
    disconnect: vi.fn()
  };
}

function createMockSource() {
  return {
    connect: vi.fn(),
    disconnect: vi.fn()
  };
}

function createMockContext(initialState: AudioContextState = 'suspended') {
  let state = initialState;
  const gains: ReturnType<typeof createMockGain>[] = [];
  const sources: ReturnType<typeof createMockSource>[] = [];

  const mock = {
    get state() {
      return state;
    },
    currentTime: 3,
    destination: {},
    resume: vi.fn(() => {
      state = 'running';
      return Promise.resolve();
    }),
    close: vi.fn(() => {
      state = 'closed';
      return Promise.resolve();
    }),
    createGain: vi.fn(() => {
      const gain = createMockGain();
      gains.push(gain);
      return gain;
    }),
    createMediaElementSource: vi.fn<
      (media: HTMLMediaElement) => ReturnType<typeof createMockSource>
    >(() => {
      const source = createMockSource();
      sources.push(source);
      return source;
    })
  };

  const factory = vi.fn(() => mock as unknown as AudioContext);

  return {
    mock,
    gains,
    sources,
    factory,
    setState(next: AudioContextState) {
      state = next;
    }
  };
}

describe('createCompositionAudioMixer', () => {
  it('does not create a context or connect media before activation', () => {
    const { factory } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    expect(mixer.isRunning()).toBe(false);
    expect(mixer.connect({} as HTMLAudioElement)).toBeNull();
    expect(factory).not.toHaveBeenCalled();
  });

  it('lazily creates and resumes a single context', async () => {
    const { factory, mock } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    expect(await mixer.resume()).toBe(true);
    expect(await mixer.resume()).toBe(true);
    expect(mixer.isRunning()).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(mock.resume).toHaveBeenCalledTimes(1);
  });

  it('shares a pending activation request', async () => {
    const { factory, mock, setState } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    let finish: () => void = () => {
      throw new Error('Resume was not requested');
    };

    mock.resume.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            setState('running');
            resolve();
          };
        })
    );

    const first = mixer.resume();
    const second = mixer.resume();

    expect(first).toBe(second);
    expect(mock.resume).toHaveBeenCalledTimes(1);
    expect(mixer.isRunning()).toBe(false);

    finish();

    expect(await first).toBe(true);
    expect(await second).toBe(true);
  });

  it('allows activation to be retried after a rejected resume', async () => {
    const { factory, mock } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    mock.resume.mockRejectedValueOnce(new Error('Blocked'));

    expect(await mixer.resume()).toBe(false);
    expect(await mixer.resume()).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(mock.resume).toHaveBeenCalledTimes(2);
  });

  it('handles a failure to create the context', async () => {
    const { factory } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    factory.mockImplementationOnce(() => {
      throw new Error('Unavailable');
    });

    expect(await mixer.resume()).toBe(false);
    expect(mixer.isRunning()).toBe(false);
    expect(await mixer.resume()).toBe(true);
  });

  it('connects audio and video to independent gain nodes', async () => {
    const { factory, mock, gains, sources } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    const audio = {} as HTMLAudioElement;
    const video = {} as HTMLVideoElement;

    const first = mixer.connect(audio);
    const second = mixer.connect(video);

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(first).not.toBe(second);
    expect(mock.createMediaElementSource).toHaveBeenNthCalledWith(1, audio);
    expect(mock.createMediaElementSource).toHaveBeenNthCalledWith(2, video);
    expect(sources[0].connect).toHaveBeenCalledWith(gains[0]);
    expect(sources[1].connect).toHaveBeenCalledWith(gains[1]);
    expect(gains[0].connect).toHaveBeenCalledWith(mock.destination);
    expect(gains[1].connect).toHaveBeenCalledWith(mock.destination);
    expect(gains[0].gain.value).toBe(0);
    expect(gains[1].gain.value).toBe(0);
  });

  it('preserves gain above unity and schedules a smooth change', async () => {
    const { factory, gains } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    const connection = mixer.connect({} as HTMLAudioElement);

    expect(connection?.setGain(4)).toBe(true);
    expect(gains[0].gain.setTargetAtTime).toHaveBeenCalledWith(4, 3, 0.01);
    expect(gains[0].gain.setValueAtTime).toHaveBeenLastCalledWith(4, 3.08);

    expect(connection?.setGain(4)).toBe(true);
    expect(gains[0].gain.setTargetAtTime).toHaveBeenCalledTimes(1);
  });

  it('keeps each source gain independent and silences invalid values', async () => {
    const { factory, gains } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    const first = mixer.connect({} as HTMLAudioElement);
    const second = mixer.connect({} as HTMLAudioElement);

    first?.setGain(2.5);
    second?.setGain(0.5);
    first?.setGain(Number.NaN);

    expect(gains[0].gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 3, 0.01);
    expect(gains[0].gain.setValueAtTime).toHaveBeenLastCalledWith(0, 3.08);
    expect(gains[1].gain.setTargetAtTime).toHaveBeenLastCalledWith(
      0.5,
      3,
      0.01
    );
  });

  it('does not duplicate connections for the same media element', async () => {
    const { factory, mock, sources } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    const media = {} as HTMLAudioElement;

    const first = mixer.connect(media);
    const second = mixer.connect(media);

    expect(second).toBe(first);
    expect(mock.createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(sources[0].connect).toHaveBeenCalledTimes(1);
  });

  it('reuses the native source when the same element reconnects', async () => {
    const { factory, mock, gains, sources } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    const media = {} as HTMLVideoElement;
    const first = mixer.connect(media);

    first?.setGain(2);
    first?.dispose();
    first?.dispose();

    expect(sources[0].disconnect).toHaveBeenCalledTimes(1);

    const second = mixer.connect(media);

    expect(second).not.toBe(first);
    expect(mock.createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(mock.createGain).toHaveBeenCalledTimes(1);
    expect(sources[0].connect).toHaveBeenCalledTimes(2);
    expect(gains[0].gain.setValueAtTime).toHaveBeenLastCalledWith(0, 3);
    expect(first?.setGain(1)).toBe(false);
    expect(second?.setGain(1)).toBe(true);
  });

  it('rejects a failed source creation without exposing a connection', async () => {
    const { factory, mock } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    mock.createMediaElementSource.mockImplementationOnce(() => {
      throw new Error('Cannot create source');
    });

    const media = {} as HTMLAudioElement;

    expect(mixer.connect(media)).toBeNull();
    expect(mixer.connect(media)).not.toBeNull();
  });

  it('reuses a source after a failed graph connection', async () => {
    const { factory, mock, gains, sources } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    mock.createGain.mockImplementationOnce(() => {
      const gain = createMockGain();
      gain.connect.mockImplementationOnce(() => {
        throw new Error('Cannot connect gain');
      });
      gains.push(gain);
      return gain;
    });

    const media = {} as HTMLAudioElement;

    expect(mixer.connect(media)).toBeNull();
    expect(sources[0].disconnect).toHaveBeenCalledTimes(1);
    expect(gains[0].disconnect).toHaveBeenCalledTimes(1);
    expect(mixer.connect(media)).not.toBeNull();
    expect(mock.createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(sources[0].connect).toHaveBeenCalledTimes(2);
  });

  it('can close before activation without creating an audio context', async () => {
    const { factory } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    expect(await mixer.dispose()).toBe(true);
    expect(await mixer.resume()).toBe(false);
    expect(factory).not.toHaveBeenCalled();
  });

  it('disconnects a source when gain automation fails', async () => {
    const { factory, gains, sources } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    const connection = mixer.connect({} as HTMLAudioElement);

    gains[0].gain.setTargetAtTime.mockImplementationOnce(() => {
      throw new Error('Cannot schedule gain');
    });

    expect(connection?.setGain(2)).toBe(false);
    expect(sources[0].disconnect).toHaveBeenCalledTimes(1);
    expect(gains[0].disconnect).toHaveBeenCalledTimes(1);
    expect(connection?.setGain(1)).toBe(false);
  });

  it('disconnects all sources and closes the context only once', async () => {
    const { factory, mock, sources, gains } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    await mixer.resume();

    const first = mixer.connect({} as HTMLAudioElement);
    const second = mixer.connect({} as HTMLVideoElement);

    expect(await mixer.dispose()).toBe(true);
    expect(await mixer.dispose()).toBe(true);

    expect(mock.close).toHaveBeenCalledTimes(1);
    expect(
      sources.every((source) => source.disconnect.mock.calls.length === 1)
    ).toBe(true);
    expect(gains.every((gain) => gain.disconnect.mock.calls.length === 1)).toBe(
      true
    );
    expect(first?.setGain(1)).toBe(false);
    expect(second?.setGain(1)).toBe(false);
    expect(await mixer.resume()).toBe(false);
    expect(mixer.connect({} as HTMLAudioElement)).toBeNull();
  });

  it('does not activate a disposed mixer after a pending resume resolves', async () => {
    const { factory, mock, setState } = createMockContext();
    const mixer = createCompositionAudioMixer(factory);

    let finish: () => void = () => {
      throw new Error('Resume was not requested');
    };

    mock.resume.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            setState('running');
            resolve();
          };
        })
    );

    const activation = mixer.resume();

    expect(await mixer.dispose()).toBe(true);

    finish();

    expect(await activation).toBe(false);
    expect(mixer.isRunning()).toBe(false);
  });
});
