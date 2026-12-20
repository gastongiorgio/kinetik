import { useCallback, useEffect, useReducer } from 'react';

interface PlaybackClock {
  readonly startedAtMs: number;
  readonly startTimeMs: number;
}

interface PlaybackState {
  readonly durationMs: number;
  readonly positionMs: number;
  readonly clock: PlaybackClock | null;
}

type PlaybackAction =
  | {
      type: 'play';
      nowMs: number;
    }
  | {
      type: 'pause';
      nowMs: number;
    }
  | {
      type: 'seek';
      positionMs: number;
      nowMs: number;
    }
  | {
      type: 'tick';
      nowMs: number;
    }
  | {
      type: 'duration-changed';
      durationMs: number;
    };

function normalizeDurationMs(durationMs: number): number {
  return Number.isSafeInteger(durationMs) && durationMs > 0 ? durationMs : 0;
}

function createPlaybackState(durationMs: number): PlaybackState {
  return {
    durationMs,
    positionMs: 0,
    clock: null
  };
}

function advancePlayback(state: PlaybackState, nowMs: number): PlaybackState {
  if (state.clock === null) {
    return state;
  }

  const elapsedMs = Math.max(0, nowMs - state.clock.startedAtMs);

  const positionMs = Math.min(
    state.durationMs,
    Math.max(state.positionMs, Math.floor(state.clock.startTimeMs + elapsedMs))
  );

  if (positionMs === state.durationMs) {
    return {
      ...state,
      positionMs,
      clock: null
    };
  }

  if (positionMs === state.positionMs) {
    return state;
  }

  return {
    ...state,
    positionMs
  };
}

function playbackReducer(
  state: PlaybackState,
  action: PlaybackAction
): PlaybackState {
  switch (action.type) {
    case 'play': {
      if (state.clock !== null || state.durationMs === 0) {
        return state;
      }

      const positionMs =
        state.positionMs === state.durationMs ? 0 : state.positionMs;

      return {
        ...state,
        positionMs,
        clock: {
          startedAtMs: action.nowMs,
          startTimeMs: positionMs
        }
      };
    }

    case 'pause': {
      if (state.clock === null) {
        return state;
      }

      return {
        ...advancePlayback(state, action.nowMs),
        clock: null
      };
    }

    case 'seek': {
      if (!Number.isFinite(action.positionMs)) {
        return state;
      }

      const positionMs = Math.min(
        state.durationMs,
        Math.max(0, Math.round(action.positionMs))
      );

      return {
        ...state,
        positionMs,
        clock:
          state.clock !== null && positionMs < state.durationMs
            ? {
                startedAtMs: action.nowMs,
                startTimeMs: positionMs
              }
            : null
      };
    }

    case 'tick':
      return advancePlayback(state, action.nowMs);

    case 'duration-changed': {
      if (action.durationMs === state.durationMs) {
        return state;
      }

      return {
        durationMs: action.durationMs,
        positionMs: Math.min(state.positionMs, action.durationMs),
        clock: null
      };
    }
  }
}

/**
 * Controla la posición temporal de una composición sin modificar
 * su documento ni depender de un motor multimedia.
 *
 * El tiempo se obtiene de un reloj monotónico y no de la cantidad
 * de fotogramas recibidos.
 */
export function useCompositionPlayback(durationMs: number) {
  const normalizedDurationMs = normalizeDurationMs(durationMs);

  const [state, dispatch] = useReducer(
    playbackReducer,
    normalizedDurationMs,
    createPlaybackState
  );

  if (state.durationMs !== normalizedDurationMs) {
    dispatch({
      type: 'duration-changed',
      durationMs: normalizedDurationMs
    });
  }

  const isPlaying = state.clock !== null;

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    let active = true;

    function update(nowMs: number) {
      if (!active) {
        return;
      }

      dispatch({
        type: 'tick',
        nowMs
      });

      frameId = requestAnimationFrame(update);
    }

    let frameId = requestAnimationFrame(update);

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
    };
  }, [isPlaying]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        dispatch({
          type: 'pause',
          nowMs: performance.now()
        });
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const play = useCallback(() => {
    if (document.visibilityState === 'hidden') {
      return;
    }

    dispatch({
      type: 'play',
      nowMs: performance.now()
    });
  }, []);

  const pause = useCallback(() => {
    dispatch({
      type: 'pause',
      nowMs: performance.now()
    });
  }, []);

  const seek = useCallback((positionMs: number) => {
    dispatch({
      type: 'seek',
      positionMs,
      nowMs: performance.now()
    });
  }, []);

  const frameTimeMs =
    state.durationMs === 0
      ? null
      : Math.min(state.positionMs, state.durationMs - 1);

  return {
    durationMs: state.durationMs,
    positionMs: state.positionMs,
    frameTimeMs,
    isPlaying,
    play,
    pause,
    seek
  };
}
