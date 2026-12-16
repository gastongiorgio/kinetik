import {
  temporalCompositionDocumentSchema,
  type TemporalCompositionDocument
} from './composition-document.schema.js';

import type { CompositionTemporalLayer } from './composition-structure.schema.js';

import type { CompositionOverlayTrack } from './composition-tracks.schema.js';

export type GlobalLayerConversionResult =
  | {
      ok: true;
      composition: TemporalCompositionDocument;
    }
  | {
      ok: false;
      message: string;
    };

/**
 * Converts scene-local visual layers into global overlay tracks.
 *
 * Preserves absolute timing and the relative stacking order of
 * the original scene layers. Existing global tracks are retained.
 *
 * The operation is explicit and does not mutate its input.
 */
export function convertSceneLayersToGlobalTracks(
  composition: TemporalCompositionDocument,
  createTrackId: () => string
): GlobalLayerConversionResult {
  const original = temporalCompositionDocumentSchema.safeParse(composition);

  if (!original.success) {
    return {
      ok: false,
      message: 'La composición original no es válida.'
    };
  }

  const rows: CompositionTemporalLayer[][] = [];

  let sceneStartMs = 0;

  for (const scene of composition.scenes) {
    for (const [layerIndex, layer] of scene.layers.entries()) {
      const row = rows[layerIndex] ?? [];

      row.push({
        ...layer,
        startMs: sceneStartMs + layer.startMs
      });

      rows[layerIndex] = row;
    }

    sceneStartMs += scene.durationMs;
  }

  if (rows.length === 0) {
    return {
      ok: true,
      composition
    };
  }

  const globalTracks: CompositionOverlayTrack[] = rows.map((items, index) => ({
    id: createTrackId(),
    name: `Pista visual ${index + 1}`,
    enabled: true,
    type: 'OVERLAY',
    items
  }));

  const candidate = {
    ...composition,

    scenes: composition.scenes.map((scene) => ({
      ...scene,
      layers: []
    })),

    // Converted scene layers remain below existing overlays.
    tracks: [...globalTracks, ...composition.tracks]
  };

  const result = temporalCompositionDocumentSchema.safeParse(candidate);

  if (!result.success) {
    return {
      ok: false,
      message: 'No fue posible convertir las capas a pistas globales.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}
