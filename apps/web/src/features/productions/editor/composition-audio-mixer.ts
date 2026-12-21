import { resolveAudioPlaybackGain } from './composition-audio-playback';

export interface CompositionAudioConnection {
  setGain(gain: number): boolean;
  dispose(): void;
}

export interface CompositionAudioMixer {
  resume(): Promise<boolean>;
  isRunning(): boolean;
  connect(media: HTMLMediaElement): CompositionAudioConnection | null;
  dispose(): Promise<boolean>;
}

interface MediaConnectionRecord {
  readonly source: MediaElementAudioSourceNode;
  readonly gainNode: GainNode;
  connection: CompositionAudioConnection | null;
}

const GAIN_TIME_CONSTANT_SECONDS = 0.01;
const GAIN_SETTLE_SECONDS = 0.08;

function disconnectNode(node: AudioNode): void {
  try {
    node.disconnect();
  } catch {
    // Continuar liberando las demas conexiones.
  }
}

/**
 * Comparte un contexto de audio entre todas las fuentes multimedia.
 * El contexto se crea exclusivamente al solicitar su activacion.
 */
export function createCompositionAudioMixer(
  createContext: () => AudioContext = () => new AudioContext()
): CompositionAudioMixer {
  let context: AudioContext | null = null;
  let pendingResume: Promise<boolean> | null = null;
  let pendingDispose: Promise<boolean> | null = null;
  let disposed = false;

  const records = new WeakMap<HTMLMediaElement, MediaConnectionRecord>();
  const activeConnections = new Set<CompositionAudioConnection>();

  function isRunning(): boolean {
    return !disposed && context?.state === 'running';
  }

  function resume(): Promise<boolean> {
    if (disposed) {
      return Promise.resolve(false);
    }

    try {
      context ??= createContext();

      if (context.state === 'running') {
        return Promise.resolve(true);
      }

      if (context.state === 'closed') {
        return Promise.resolve(false);
      }

      if (pendingResume !== null) {
        return pendingResume;
      }

      const attempt = context.resume().then(
        () => isRunning(),
        () => false
      );

      pendingResume = attempt;

      void attempt.then(() => {
        if (pendingResume === attempt) {
          pendingResume = null;
        }
      });

      return attempt;
    } catch {
      return Promise.resolve(false);
    }
  }

  function connect(media: HTMLMediaElement): CompositionAudioConnection | null {
    const currentContext = context;

    if (
      disposed ||
      currentContext === null ||
      currentContext.state === 'closed'
    ) {
      return null;
    }

    let record = records.get(media);

    if (record?.connection) {
      return record.connection;
    }

    try {
      if (record === undefined) {
        const gainNode = currentContext.createGain();
        gainNode.gain.value = 0;

        const source = currentContext.createMediaElementSource(media);

        record = { source, gainNode, connection: null };
        records.set(media, record);
      }

      const { source, gainNode } = record;
      const parameter = gainNode.gain;
      const now = currentContext.currentTime;

      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(0, now);

      source.connect(gainNode);
      gainNode.connect(currentContext.destination);
    } catch {
      if (record !== undefined) {
        disconnectNode(record.source);
        disconnectNode(record.gainNode);
      }

      return null;
    }

    const connectedRecord = record;
    let active = true;
    let requestedGain = 0;

    const connection: CompositionAudioConnection = {
      setGain(gain) {
        if (!active || disposed || currentContext.state === 'closed') {
          return false;
        }

        const next = resolveAudioPlaybackGain(gain);

        if (next === requestedGain) {
          return true;
        }

        const parameter = connectedRecord.gainNode.gain;
        const now = currentContext.currentTime;

        try {
          parameter.cancelScheduledValues(now);
          parameter.setTargetAtTime(next, now, GAIN_TIME_CONSTANT_SECONDS);
          parameter.setValueAtTime(next, now + GAIN_SETTLE_SECONDS);
          requestedGain = next;

          return true;
        } catch {
          connection.dispose();
          return false;
        }
      },

      dispose() {
        if (!active) {
          return;
        }

        active = false;

        disconnectNode(connectedRecord.source);
        disconnectNode(connectedRecord.gainNode);

        connectedRecord.connection = null;
        activeConnections.delete(connection);
      }
    };

    connectedRecord.connection = connection;
    activeConnections.add(connection);

    return connection;
  }

  function dispose(): Promise<boolean> {
    if (pendingDispose !== null) {
      return pendingDispose;
    }

    disposed = true;
    pendingResume = null;

    for (const connection of activeConnections) {
      connection.dispose();
    }

    const currentContext = context;
    context = null;

    if (currentContext === null || currentContext.state === 'closed') {
      pendingDispose = Promise.resolve(true);
      return pendingDispose;
    }

    try {
      pendingDispose = currentContext.close().then(
        () => true,
        () => false
      );
    } catch {
      pendingDispose = Promise.resolve(false);
    }

    return pendingDispose;
  }

  return { resume, isRunning, connect, dispose };
}
