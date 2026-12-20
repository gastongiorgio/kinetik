import { describe, expect, it, vi } from 'vitest';

import { createCompositionAudioController } from '@/features/productions/editor/composition-audio-controller';
import type {
  CompositionAudioConnection,
  CompositionAudioMixer
} from '@/features/productions/editor/composition-audio-mixer';
import type { AudioPlaybackTarget } from '@/features/productions/editor/composition-audio-playback';

class FakeAudio extends EventTarget {
  preload = '';
  loop = true;
  muted = false;
  volume = 0.5;
  src = '';
  readyState = 4;
  duration = 10;
  paused = true;
  seeking = false;
  ended = false;
  private position = 0;

  readonly seek = vi.fn((time: number) => {
    this.position = time;
    this.seeking = true;
    this.ended = false;
  });

  get currentTime() {
    return this.position;
  }

  set currentTime(time: number) {
    this.seek(time);
  }

  readonly play = vi.fn(() => {
    this.paused = false;
    return Promise.resolve();
  });

  readonly pause = vi.fn(() => {
    this.paused = true;
  });

  readonly removeAttribute = vi.fn((name: string) => {
    if (name === 'src') {
      this.src = '';
    }
  });

  readonly load = vi.fn();

  setPosition(time: number) {
    this.position = time;
  }

  completeSeek() {
    this.seeking = false;
    this.dispatchEvent(new Event('seeked'));
  }

  loadMetadata() {
    this.readyState = 4;
    this.dispatchEvent(new Event('loadedmetadata'));
  }
}

function target(
  sourceTimeMs: number,
  changes: Partial<AudioPlaybackTarget> = {}
): AudioPlaybackTarget {
  return {
    resourceId: 'resource',
    sourceTimeMs,
    gain: 1,
    isPlaying: true,
    ...changes
  };
}

const sources = new Map([['resource', '/audio.mp3']]);

function setup(initialRunning = true) {
  let running = initialRunning;
  const elements: FakeAudio[] = [];
  const connections: {
    setGain: ReturnType<typeof vi.fn<(gain: number) => boolean>>;
    dispose: ReturnType<typeof vi.fn<() => void>>;
  }[] = [];

  const mixer = {
    resume: vi.fn(() => Promise.resolve(true)),
    isRunning: vi.fn(() => running),
    connect: vi.fn<
      (media: HTMLMediaElement) => CompositionAudioConnection | null
    >(() => {
      const connection = {
        setGain: vi.fn<(gain: number) => boolean>(() => true),
        dispose: vi.fn<() => void>()
      };
      connections.push(connection);
      return connection;
    }),
    dispose: vi.fn(() => Promise.resolve(true))
  } satisfies CompositionAudioMixer;

  const createAudio = vi.fn(() => {
    const media = new FakeAudio();
    elements.push(media);
    return media as unknown as HTMLAudioElement;
  });

  const onFailure = vi.fn();

  const controller = createCompositionAudioController(mixer, {
    createAudio,
    onFailure
  });

  return {
    controller,
    mixer,
    createAudio,
    elements,
    connections,
    onFailure,
    setRunning(next: boolean) {
      running = next;
    },
    update(
      entries: [string, AudioPlaybackTarget][],
      availableSources: ReadonlyMap<string, string> = sources
    ) {
      controller.update(new Map(entries), availableSources);
    }
  };
}

describe('createCompositionAudioController', () => {
  it('keeps simultaneous clips of the same resource independent', () => {
    const { update, elements, connections, createAudio } = setup();

    update([
      ['music', target(0, { gain: 0.5 })],
      ['narration', target(0, { gain: 2.5 })]
    ]);

    expect(createAudio).toHaveBeenCalledTimes(2);
    expect(elements[0].src).toBe('/audio.mp3');
    expect(elements[1].src).toBe('/audio.mp3');
    expect(elements[0].play).toHaveBeenCalledTimes(1);
    expect(elements[1].play).toHaveBeenCalledTimes(1);
    expect(connections[0].setGain).toHaveBeenLastCalledWith(0.5);
    expect(connections[1].setGain).toHaveBeenLastCalledWith(2.5);

    update([
      ['music', target(20, { gain: 0.8 })],
      ['narration', target(20, { gain: 2.5 })]
    ]);

    expect(createAudio).toHaveBeenCalledTimes(2);
    expect(connections[0].setGain).toHaveBeenLastCalledWith(0.8);
    expect(elements[0].play).toHaveBeenCalledTimes(1);
  });

  it('does not play or activate the context automatically', () => {
    const { update, elements, mixer, setRunning } = setup(false);

    update([['clip', target(0)]]);

    expect(elements[0].preload).toBe('metadata');
    expect(elements[0].muted).toBe(true);
    expect(elements[0].play).not.toHaveBeenCalled();
    expect(mixer.connect).not.toHaveBeenCalled();
    expect(mixer.resume).not.toHaveBeenCalled();

    setRunning(true);
    update([['clip', target(0)]]);

    expect(elements[0].play).toHaveBeenCalledTimes(1);
    expect(elements[0].muted).toBe(false);
    expect(mixer.connect).toHaveBeenCalledTimes(1);
  });

  it('waits for metadata and positions a clipped source before playing', () => {
    const { update, elements, createAudio, mixer } = setup();

    createAudio.mockImplementationOnce(() => {
      const media = new FakeAudio();
      media.readyState = 0;
      elements.push(media);
      return media as unknown as HTMLAudioElement;
    });

    update([['clip', target(3500)]]);

    expect(elements[0].seek).not.toHaveBeenCalled();
    expect(elements[0].play).not.toHaveBeenCalled();

    elements[0].loadMetadata();

    expect(elements[0].seek).toHaveBeenCalledWith(3.5);
    expect(elements[0].play).not.toHaveBeenCalled();
    expect(mixer.connect).not.toHaveBeenCalled();

    elements[0].completeSeek();

    expect(elements[0].play).toHaveBeenCalledTimes(1);
    expect(mixer.connect).toHaveBeenCalledTimes(1);
  });

  it('starts after a completed seek when the clock has advanced slightly', () => {
    const { update, elements } = setup();

    update([['clip', target(3500)]]);
    update([['clip', target(3540)]]);

    expect(elements[0].play).not.toHaveBeenCalled();

    elements[0].completeSeek();

    expect(elements[0].seek).toHaveBeenCalledTimes(1);
    expect(elements[0].play).toHaveBeenCalledTimes(1);
  });

  it('seeks again before playback if startup drift exceeds tolerance', () => {
    const { update, elements } = setup();

    update([['clip', target(3500)]]);
    update([['clip', target(3700)]]);

    elements[0].completeSeek();

    expect(elements[0].seek).toHaveBeenLastCalledWith(3.7);
    expect(elements[0].play).not.toHaveBeenCalled();

    elements[0].completeSeek();

    expect(elements[0].play).toHaveBeenCalledTimes(1);
  });

  it('corrects large drift without restarting continuous playback', async () => {
    const { update, elements } = setup();

    update([['clip', target(0)]]);
    await Promise.resolve();

    elements[0].setPosition(0.04);
    update([['clip', target(100)]]);

    expect(elements[0].seek).not.toHaveBeenCalled();

    update([['clip', target(600)]]);

    expect(elements[0].seek).toHaveBeenCalledWith(0.6);
    expect(elements[0].play).toHaveBeenCalledTimes(1);
  });

  it('allows paused seeking and resumes the same prepared session', () => {
    const { update, elements, mixer, createAudio } = setup();

    update([['clip', target(2500, { isPlaying: false })]]);

    expect(elements[0].seek).toHaveBeenCalledWith(2.5);

    elements[0].completeSeek();

    expect(elements[0].play).not.toHaveBeenCalled();
    expect(mixer.connect).not.toHaveBeenCalled();

    update([['clip', target(2500)]]);

    expect(elements[0].play).toHaveBeenCalledTimes(1);
    expect(createAudio).toHaveBeenCalledTimes(1);
  });

  it('pauses playback and silences the connection without removing the clip', () => {
    const { update, elements, connections, createAudio } = setup();

    update([['clip', target(0)]]);
    update([['clip', target(0, { isPlaying: false })]]);

    expect(elements[0].pause).toHaveBeenCalled();
    expect(elements[0].muted).toBe(true);
    expect(connections[0].setGain).toHaveBeenLastCalledWith(0);
    expect(connections[0].dispose).not.toHaveBeenCalled();

    update([['clip', target(0)]]);

    expect(elements[0].play).toHaveBeenCalledTimes(2);
    expect(createAudio).toHaveBeenCalledTimes(1);
  });

  it('stops an exhausted source and does not loop it', async () => {
    const { update, elements, connections } = setup();

    update([['clip', target(0)]]);
    await Promise.resolve();

    elements[0].setPosition(9.9);
    update([['clip', target(10000)]]);

    expect(elements[0].pause).toHaveBeenCalled();
    expect(elements[0].seek).not.toHaveBeenCalled();
    expect(elements[0].loop).toBe(false);
    expect(connections[0].setGain).toHaveBeenLastCalledWith(0);
  });

  it('does not restart an ended source until the target moves backward', async () => {
    const { update, elements } = setup();

    update([['clip', target(0)]]);
    await Promise.resolve();

    elements[0].setPosition(9.5);
    update([['clip', target(9500)]]);

    elements[0].ended = true;
    elements[0].paused = true;
    elements[0].dispatchEvent(new Event('ended'));

    update([['clip', target(9600)]]);

    expect(elements[0].play).toHaveBeenCalledTimes(1);
    expect(elements[0].seek).not.toHaveBeenCalled();

    update([['clip', target(5000)]]);
    elements[0].completeSeek();

    expect(elements[0].seek).toHaveBeenCalledWith(5);
    expect(elements[0].play).toHaveBeenCalledTimes(2);
  });

  it('releases clips that leave the evaluated interval', () => {
    const { update, elements, connections } = setup();

    update([
      ['first', target(0)],
      ['second', target(0)]
    ]);

    update([['second', target(0)]]);

    expect(elements[0].pause).toHaveBeenCalled();
    expect(elements[0].src).toBe('');
    expect(elements[0].load).toHaveBeenCalledTimes(1);
    expect(connections[0].dispose).toHaveBeenCalledTimes(1);
    expect(connections[1].dispose).not.toHaveBeenCalled();
    expect(elements[1].paused).toBe(false);
  });

  it('replaces a session when its resource URL changes', () => {
    const { update, elements, connections, createAudio } = setup();

    update([['clip', target(0)]]);
    update([['clip', target(0)]], new Map([['resource', '/replacement.mp3']]));

    expect(createAudio).toHaveBeenCalledTimes(2);
    expect(elements[0].src).toBe('');
    expect(connections[0].dispose).toHaveBeenCalledTimes(1);
    expect(elements[1].src).toBe('/replacement.mp3');
    expect(elements[1].play).toHaveBeenCalledTimes(1);
  });

  it('reports an unavailable resource once and recovers when available', () => {
    const { update, createAudio, onFailure } = setup();

    update([['clip', target(0)]], new Map());
    update([['clip', target(100)]], new Map());

    expect(createAudio).not.toHaveBeenCalled();
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenLastCalledWith('clip', 'resource');

    update([['clip', target(0)]]);

    expect(createAudio).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenLastCalledWith('clip', null);
  });

  it('does not bypass the mixer if a connection cannot be created', () => {
    const { update, mixer, elements, onFailure } = setup();

    mixer.connect.mockReturnValueOnce(null);

    update([['clip', target(0)]]);
    update([['clip', target(0)]]);

    expect(elements[0].play).not.toHaveBeenCalled();
    expect(elements[0].muted).toBe(true);
    expect(mixer.connect).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenLastCalledWith('clip', 'connection');
  });

  it('retries a rejected play only after a playback intent change', async () => {
    const { update, elements, onFailure } = setup();

    update([['clip', target(0, { isPlaying: false })]]);

    elements[0].play.mockRejectedValueOnce(new Error('Blocked'));

    update([['clip', target(0)]]);
    await Promise.resolve();

    expect(onFailure).toHaveBeenLastCalledWith('clip', 'play');

    update([['clip', target(0)]]);

    expect(elements[0].play).toHaveBeenCalledTimes(1);

    update([['clip', target(0, { isPlaying: false })]]);
    update([['clip', target(0)]]);

    expect(onFailure).toHaveBeenLastCalledWith('clip', null);
    expect(elements[0].play).toHaveBeenCalledTimes(2);
  });

  it('stops late play completion after the clip has been removed', async () => {
    const { update, elements, connections } = setup();

    update([['clip', target(0, { isPlaying: false })]]);

    let finish: () => void = () => {
      throw new Error('Playback was not requested');
    };

    elements[0].play.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            elements[0].paused = false;
            resolve();
          };
        })
    );

    update([['clip', target(0)]]);
    update([]);

    finish();
    await Promise.resolve();

    expect(elements[0].paused).toBe(true);
    expect(elements[0].muted).toBe(true);
    expect(connections[0].dispose).toHaveBeenCalledTimes(1);
    expect(elements[0].src).toBe('');
  });

  it('keeps a media error isolated from other active clips', () => {
    const { update, elements, onFailure } = setup();

    update([
      ['first', target(0)],
      ['second', target(0)]
    ]);

    elements[0].dispatchEvent(new Event('error'));

    expect(onFailure).toHaveBeenLastCalledWith('first', 'media');
    expect(elements[0].paused).toBe(true);
    expect(elements[1].paused).toBe(false);
  });

  it('releases every retired audio session across repeated playback cycles', async () => {
    const { controller, update, elements, connections, mixer } = setup();

    for (let index = 0; index < 3; index++) {
      update([['clip', target(0)]]);
      update([]);
    }

    await Promise.resolve();

    expect(elements).toHaveLength(3);
    expect(connections).toHaveLength(3);

    for (const media of elements) {
      expect(media.src).toBe('');
      expect(media.paused).toBe(true);
      expect(media.muted).toBe(true);
      expect(media.load).toHaveBeenCalledTimes(1);
    }

    for (const connection of connections) {
      expect(connection.dispose).toHaveBeenCalledTimes(1);
    }

    controller.dispose();

    expect(mixer.dispose).not.toHaveBeenCalled();

    for (const media of elements) {
      expect(media.load).toHaveBeenCalledTimes(1);
    }
  });

  it('disposes sessions without closing the shared mixer', () => {
    const { controller, update, elements, connections, mixer } = setup();

    update([['clip', target(0)]]);

    controller.dispose();
    controller.dispose();

    update([['other', target(0)]]);

    expect(elements).toHaveLength(1);
    expect(elements[0].load).toHaveBeenCalledTimes(1);
    expect(connections[0].dispose).toHaveBeenCalledTimes(1);
    expect(mixer.dispose).not.toHaveBeenCalled();
  });
});
