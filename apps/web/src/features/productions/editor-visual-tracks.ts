import type { CompositionDocument } from '@kinetik/contracts';

/**
 * Removes unused visual tracks without changing the
 * remaining track identities or stacking order.
 */
export function removeEmptyVisualTracks(
  composition: CompositionDocument
): CompositionDocument {
  if (composition.mode !== 'TEMPORAL') {
    return composition;
  }

  const tracks = composition.tracks.filter(
    (track) => track.type !== 'OVERLAY' || track.items.length > 0
  );

  if (tracks.length === composition.tracks.length) {
    return composition;
  }

  return {
    ...composition,
    tracks
  };
}
