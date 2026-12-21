import type { TemporalCompositionDocument } from './composition-document.schema.js';

import type { CompositionTemporalLayer } from './composition-structure.schema.js';

import type { CompositionTemporalElement } from './composition-temporal-elements.schema.js';

import {
  getSceneAtTime,
  getSceneTimeRanges,
  getTimeRangeOffsetMs,
  type SceneTimePosition
} from './composition-timeline.js';

export type CompositionVisualLayerOrigin =
  | {
      readonly type: 'SCENE';
      readonly sceneId: string;
    }
  | {
      readonly type: 'OVERLAY';
      readonly trackId: string;
    };

export interface EvaluatedCompositionVisualLayer {
  readonly origin: CompositionVisualLayerOrigin;
  readonly element: CompositionTemporalElement;
  readonly globalStartMs: number;
  readonly durationMs: number;
  readonly offsetMs: number;
}

export interface CompositionVisualFrame {
  readonly timeMs: number;
  readonly totalDurationMs: number;
  readonly scene: SceneTimePosition;
  readonly layers: readonly EvaluatedCompositionVisualLayer[];
}

function appendActiveLayer(
  layers: EvaluatedCompositionVisualLayer[],
  layer: CompositionTemporalLayer,
  origin: CompositionVisualLayerOrigin,
  globalStartMs: number,
  timeMs: number
): void {
  if (!layer.element.visible) {
    return;
  }

  const offsetMs = getTimeRangeOffsetMs(
    globalStartMs,
    layer.durationMs,
    timeMs
  );

  if (offsetMs === null) {
    return;
  }

  layers.push({
    origin,
    element: layer.element,
    globalStartMs,
    durationMs: layer.durationMs,
    offsetMs
  });
}

/**
 * Evalúa un instante de una composición temporal previamente validada.
 *
 * Conserva el orden visual desde el fondo hacia el frente.
 * La proyección referencia los elementos originales sin modificar
 * el documento de composición.
 */
export function evaluateCompositionVisualFrame(
  composition: TemporalCompositionDocument,
  timeMs: number
): CompositionVisualFrame | null {
  const ranges = getSceneTimeRanges(composition.scenes);

  const scenePosition = getSceneAtTime(ranges, timeMs);

  if (scenePosition === null) {
    return null;
  }

  const scene = composition.scenes.find(
    (candidate) => candidate.id === scenePosition.sceneId
  );

  if (!scene) {
    return null;
  }

  const layers: EvaluatedCompositionVisualLayer[] = [];

  for (const layer of scene.layers) {
    appendActiveLayer(
      layers,
      layer,
      {
        type: 'SCENE',
        sceneId: scene.id
      },
      scenePosition.startMs + layer.startMs,
      timeMs
    );
  }

  for (const track of composition.tracks) {
    if (track.type !== 'OVERLAY' || !track.enabled) {
      continue;
    }

    for (const layer of track.items) {
      appendActiveLayer(
        layers,
        layer,
        {
          type: 'OVERLAY',
          trackId: track.id
        },
        layer.startMs,
        timeMs
      );
    }
  }

  return {
    timeMs,
    totalDurationMs: ranges[ranges.length - 1]?.endMs ?? 0,
    scene: scenePosition,
    layers
  };
}
