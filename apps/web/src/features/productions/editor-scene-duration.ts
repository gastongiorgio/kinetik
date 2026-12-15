import {
  temporalCompositionDocumentSchema,
  type CompositionDocument,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

import { getSceneTimeRanges, getTotalDurationMs } from './editor-time';

export type SceneDurationUpdateResult =
  | {
      ok: true;
      composition: TemporalCompositionDocument;
    }
  | {
      ok: false;
      message: string;
    };

export function parseSceneDurationSeconds(value: string): number | null {
  const normalized = value.trim().replace(',', '.');

  const match = /^(\d+)(?:\.(\d{1,3}))?$/.exec(normalized);

  if (!match) {
    return null;
  }

  const seconds = Number(match[1]);

  const milliseconds = Number((match[2] ?? '').padEnd(3, '0'));

  const durationMs = seconds * 1000 + milliseconds;

  return Number.isSafeInteger(durationMs) && durationMs > 0 ? durationMs : null;
}

export function formatSceneDurationSeconds(durationMs: number): string {
  const seconds = Math.floor(durationMs / 1000);

  const milliseconds = String(durationMs % 1000)
    .padStart(3, '0')
    .replace(/0+$/, '');

  return milliseconds ? `${seconds}.${milliseconds}` : String(seconds);
}

export function updateSceneDuration(
  composition: CompositionDocument,
  sceneId: string,
  durationMs: number
): SceneDurationUpdateResult {
  if (composition.mode !== 'TEMPORAL') {
    return {
      ok: false,
      message: 'Este contenido no tiene duración temporal.'
    };
  }

  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
    return {
      ok: false,
      message: 'Ingresá una duración mayor que cero.'
    };
  }

  const index = composition.scenes.findIndex(
    (scene) => scene.id.toLowerCase() === sceneId.toLowerCase()
  );

  const scene = composition.scenes[index];

  if (!scene) {
    return {
      ok: false,
      message: 'La escena no está disponible.'
    };
  }

  if (scene.durationMs === durationMs) {
    return {
      ok: true,
      composition
    };
  }

  if (
    scene.layers.some(
      (layer) =>
        layer.startMs >= durationMs ||
        layer.durationMs > durationMs - layer.startMs
    )
  ) {
    return {
      ok: false,
      message: 'Hay elementos que quedarían fuera de la escena.'
    };
  }

  const totalDurationMs = getTotalDurationMs(composition.scenes);

  const otherScenesDurationMs = totalDurationMs - scene.durationMs;

  if (durationMs > Number.MAX_SAFE_INTEGER - otherScenesDurationMs) {
    return {
      ok: false,
      message: 'La duración total supera el límite admitido.'
    };
  }

  const nextTotalDurationMs = otherScenesDurationMs + durationMs;

  if (
    composition.tracks.some((track) =>
      track.items.some(
        (item) =>
          item.startMs >= nextTotalDurationMs ||
          item.durationMs > nextTotalDurationMs - item.startMs
      )
    )
  ) {
    return {
      ok: false,
      message: 'Hay pistas que quedarían fuera del contenido.'
    };
  }

  const range = getSceneTimeRanges(composition.scenes)[index];

  const affectedStartMs =
    range.startMs + Math.min(scene.durationMs, durationMs);

  if (
    index < composition.scenes.length - 1 &&
    composition.tracks.some((track) =>
      track.items.some(
        (item) => item.startMs + item.durationMs > affectedStartMs
      )
    )
  ) {
    return {
      ok: false,
      message: 'El cambio afectaría la posición de pistas existentes.'
    };
  }

  const result = temporalCompositionDocumentSchema.safeParse({
    ...composition,
    scenes: composition.scenes.map((candidate, candidateIndex) =>
      candidateIndex === index
        ? {
            ...candidate,
            durationMs
          }
        : candidate
    )
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'La duración no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}
