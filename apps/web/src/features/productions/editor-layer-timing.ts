import {
  temporalCompositionDocumentSchema,
  type CompositionDocument,
  type CompositionTemporalLayer,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

export const MIN_LAYER_EDIT_DURATION_MS = 100;

export type LayerTimingOperation = 'move' | 'trim-start' | 'trim-end';

export type LayerTimingChange =
  | {
      kind: LayerTimingOperation;
      valueMs: number;
    }
  | {
      kind: 'set-interval';
      startMs: number;
      durationMs: number;
    };

export interface LayerTimingBounds {
  minMs: number;
  maxMs: number;
  currentMs: number;
}

export type LayerTimingUpdateResult =
  | {
      ok: true;
      composition: TemporalCompositionDocument;
    }
  | {
      ok: false;
      message: string;
    };

interface LayerTimingContext {
  composition: TemporalCompositionDocument;
  sceneIndex: number;
  layerIndex: number;
  sceneDurationMs: number;
  layer: CompositionTemporalLayer;
  sourceStartMs: number;
  sourceDurationMs: number;
  minDurationMs: number;
}

function sameId(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

function getLayerContext(
  composition: CompositionDocument,
  sceneId: string,
  elementId: string
): LayerTimingContext | null {
  if (composition.mode !== 'TEMPORAL') {
    return null;
  }

  const sceneIndex = composition.scenes.findIndex((scene) =>
    sameId(scene.id, sceneId)
  );

  const scene = composition.scenes[sceneIndex];

  if (!scene) {
    return null;
  }

  const layerIndex = scene.layers.findIndex((layer) =>
    sameId(layer.element.id, elementId)
  );

  const layer = scene.layers[layerIndex];

  if (!layer || layer.element.locked) {
    return null;
  }

  let sourceStartMs = 0;
  let sourceDurationMs = Number.MAX_SAFE_INTEGER;

  if (layer.element.type === 'VIDEO') {
    const element = layer.element;

    const resource = composition.resources.find((candidate) =>
      sameId(candidate.id, element.properties.resourceId)
    );

    if (!resource || resource.mediaType !== 'VIDEO') {
      return null;
    }

    sourceStartMs = element.properties.sourceStartMs;
    sourceDurationMs = resource.durationMs ?? Number.MAX_SAFE_INTEGER;
  }

  return {
    composition,
    sceneIndex,
    layerIndex,
    sceneDurationMs: scene.durationMs,
    layer,
    sourceStartMs,
    sourceDurationMs,
    minDurationMs: Math.min(MIN_LAYER_EDIT_DURATION_MS, layer.durationMs)
  };
}

function resolveBounds(
  context: LayerTimingContext,
  operation: LayerTimingOperation
): LayerTimingBounds {
  const {
    layer,
    sceneDurationMs,
    sourceStartMs,
    sourceDurationMs,
    minDurationMs
  } = context;

  const startMs = layer.startMs;
  const endMs = startMs + layer.durationMs;

  switch (operation) {
    case 'move':
      return {
        minMs: 0,
        maxMs: sceneDurationMs - layer.durationMs,
        currentMs: startMs
      };

    case 'trim-start':
      return {
        minMs:
          layer.element.type === 'VIDEO'
            ? Math.max(0, startMs - sourceStartMs)
            : 0,
        maxMs: endMs - minDurationMs,
        currentMs: startMs
      };

    case 'trim-end':
      return {
        minMs: startMs + minDurationMs,
        maxMs:
          startMs +
          Math.min(sceneDurationMs - startMs, sourceDurationMs - sourceStartMs),
        currentMs: endMs
      };
  }
}

export function getSceneLayerTimingBounds(
  composition: CompositionDocument,
  sceneId: string,
  elementId: string,
  operation: LayerTimingOperation
): LayerTimingBounds | null {
  const context = getLayerContext(composition, sceneId, elementId);

  return context ? resolveBounds(context, operation) : null;
}

export function clampLayerTimingValue(
  valueMs: number,
  bounds: LayerTimingBounds
): number {
  if (!Number.isFinite(valueMs)) {
    return bounds.currentMs;
  }

  return Math.min(bounds.maxMs, Math.max(bounds.minMs, Math.round(valueMs)));
}

export function updateSceneLayerTiming(
  composition: CompositionDocument,
  sceneId: string,
  elementId: string,
  change: LayerTimingChange
): LayerTimingUpdateResult {
  const context = getLayerContext(composition, sceneId, elementId);

  if (!context) {
    return {
      ok: false,
      message: 'El elemento no admite modificaciones temporales.'
    };
  }

  const { layer } = context;

  let startMs = layer.startMs;
  let durationMs = layer.durationMs;
  let sourceStartMs = context.sourceStartMs;

  if (change.kind === 'set-interval') {
    startMs = change.startMs;
    durationMs = change.durationMs;
  } else {
    const bounds = resolveBounds(context, change.kind);

    if (
      !Number.isSafeInteger(change.valueMs) ||
      change.valueMs < bounds.minMs ||
      change.valueMs > bounds.maxMs
    ) {
      return {
        ok: false,
        message: 'El cambio supera los límites temporales del elemento.'
      };
    }

    switch (change.kind) {
      case 'move':
        startMs = change.valueMs;
        break;

      case 'trim-start': {
        const deltaMs = change.valueMs - layer.startMs;

        startMs = change.valueMs;
        durationMs = layer.durationMs - deltaMs;

        if (layer.element.type === 'VIDEO') {
          sourceStartMs += deltaMs;
        }

        break;
      }

      case 'trim-end':
        durationMs = change.valueMs - layer.startMs;
        break;
    }
  }

  if (
    !Number.isSafeInteger(startMs) ||
    !Number.isSafeInteger(durationMs) ||
    startMs < 0 ||
    durationMs < context.minDurationMs ||
    startMs >= context.sceneDurationMs ||
    durationMs > context.sceneDurationMs - startMs
  ) {
    return {
      ok: false,
      message: 'El intervalo debe permanecer dentro de la escena.'
    };
  }

  if (
    layer.element.type === 'VIDEO' &&
    (!Number.isSafeInteger(sourceStartMs) ||
      sourceStartMs < 0 ||
      sourceStartMs >= context.sourceDurationMs ||
      durationMs > context.sourceDurationMs - sourceStartMs)
  ) {
    return {
      ok: false,
      message: 'El intervalo supera la duración del video original.'
    };
  }

  if (
    startMs === layer.startMs &&
    durationMs === layer.durationMs &&
    sourceStartMs === context.sourceStartMs
  ) {
    return {
      ok: true,
      composition: context.composition
    };
  }

  const nextLayer: CompositionTemporalLayer = {
    ...layer,
    startMs,
    durationMs,
    element:
      layer.element.type === 'VIDEO'
        ? {
            ...layer.element,
            properties: {
              ...layer.element.properties,
              sourceStartMs
            }
          }
        : layer.element
  };

  const result = temporalCompositionDocumentSchema.safeParse({
    ...context.composition,
    scenes: context.composition.scenes.map((scene, sceneIndex) =>
      sceneIndex === context.sceneIndex
        ? {
            ...scene,
            layers: scene.layers.map((candidate, layerIndex) =>
              layerIndex === context.layerIndex ? nextLayer : candidate
            )
          }
        : scene
    )
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'El intervalo no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

function getGlobalMoveContext(
  composition: CompositionDocument,
  trackId: string,
  elementId: string
) {
  if (composition.mode !== 'TEMPORAL') {
    return null;
  }

  const track = composition.tracks.find(
    (candidate) => candidate.id.toLowerCase() === trackId.toLowerCase()
  );

  if (!track || track.type !== 'OVERLAY' || !track.enabled) {
    return null;
  }

  const layer = track.items.find(
    (item) => item.element.id.toLowerCase() === elementId.toLowerCase()
  );

  if (!layer || layer.element.locked) {
    return null;
  }

  const totalDurationMs = composition.scenes.reduce(
    (total, scene) => total + scene.durationMs,
    0
  );

  return {
    composition,
    track,
    layer,
    totalDurationMs
  };
}

export function getGlobalLayerMoveBounds(
  composition: CompositionDocument,
  trackId: string,
  elementId: string
): LayerTimingBounds | null {
  const context = getGlobalMoveContext(composition, trackId, elementId);

  if (!context) {
    return null;
  }

  const { track, layer, totalDurationMs } = context;

  const { startMs, durationMs } = layer;

  const endMs = startMs + durationMs;

  let minMs = 0;

  let maxMs = totalDurationMs - durationMs;

  for (const item of track.items) {
    if (item.element.id === layer.element.id) {
      continue;
    }

    const itemEndMs = item.startMs + item.durationMs;

    if (itemEndMs <= startMs) {
      minMs = Math.max(minMs, itemEndMs);
    } else if (item.startMs >= endMs) {
      maxMs = Math.min(maxMs, item.startMs - durationMs);
    } else {
      // Existing overlapping items require explicit
      // track reorganization before horizontal movement.
      return null;
    }
  }

  if (minMs > maxMs) {
    return null;
  }

  return {
    minMs,
    maxMs,
    currentMs: startMs
  };
}

export function moveGlobalLayer(
  composition: CompositionDocument,
  trackId: string,
  elementId: string,
  startMs: number
): LayerTimingUpdateResult {
  const context = getGlobalMoveContext(composition, trackId, elementId);

  const bounds = getGlobalLayerMoveBounds(composition, trackId, elementId);

  if (!context || !bounds) {
    return {
      ok: false,
      message: 'El elemento no admite desplazamientos temporales.'
    };
  }

  if (
    !Number.isSafeInteger(startMs) ||
    startMs < bounds.minMs ||
    startMs > bounds.maxMs
  ) {
    return {
      ok: false,
      message: 'La posición supera los límites disponibles de la pista.'
    };
  }

  if (startMs === context.layer.startMs) {
    return {
      ok: true,
      composition: context.composition
    };
  }

  const result = temporalCompositionDocumentSchema.safeParse({
    ...context.composition,
    tracks: context.composition.tracks.map((track) =>
      track.type === 'OVERLAY' && track.id === context.track.id
        ? {
            ...track,
            items: track.items.map((item) =>
              item.element.id === context.layer.element.id
                ? {
                    ...item,
                    startMs
                  }
                : item
            )
          }
        : track
    )
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'La posición no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}
