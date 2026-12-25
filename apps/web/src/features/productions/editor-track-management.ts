import {
  temporalCompositionDocumentSchema,
  splitLinkedNarration,
  type CompositionAudioPurpose,
  type CompositionDocument,
  type CompositionTrack,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

export type TrackManagementChange =
  | { kind: 'split-before-subtitle'; blockId: string; text: string }
  | { kind: 'edit-subtitle'; blockId: string; text: string }
  | {
      kind: 'rename';
      name: string;
    }
  | {
      kind: 'set-enabled';
      enabled: boolean;
    }
  | {
      kind: 'set-purpose';
      purpose: CompositionAudioPurpose;
    };

export type TrackManagementResult =
  | {
      ok: true;
      composition: TemporalCompositionDocument;
    }
  | {
      ok: false;
      message: string;
    };

function sameId(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

function getTrackContext(composition: CompositionDocument, trackId: string) {
  if (composition.mode !== 'TEMPORAL') {
    return null;
  }

  const track = composition.tracks.find((candidate) =>
    sameId(candidate.id, trackId)
  );

  return track ? { composition, track } : null;
}

function replaceTracks(
  composition: TemporalCompositionDocument,
  tracks: CompositionTrack[]
): TrackManagementResult {
  const result = temporalCompositionDocumentSchema.safeParse({
    ...composition,
    tracks
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'El cambio no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

export function updateCompositionTrack(
  composition: CompositionDocument,
  trackId: string,
  change: TrackManagementChange
): TrackManagementResult {
  const context = getTrackContext(composition, trackId);

  if (!context) {
    return {
      ok: false,
      message: 'La pista no está disponible.'
    };
  }

  const { track } = context;

  let updated: CompositionTrack;

  switch (change.kind) {
    case 'split-before-subtitle': {
      if (track.type !== 'SUBTITLE' || !track.narrationLink)
        return {
          ok: false,
          message: 'Este subtítulo no tiene una narración vinculada.'
        };
      const index = track.items.findIndex((b) => sameId(b.id, change.blockId));
      const block = track.items[index];
      const previous = track.items[index - 1];
      if (!block || !previous)
        return { ok: false, message: 'Elegí un bloque posterior al primero.' };
      const end = previous.startMs + previous.durationMs;
      if (end > block.startMs)
        return {
          ok: false,
          message:
            'Los subtítulos se superponen. Revisá sus tiempos antes de dividir.'
        };
      const edited = updateCompositionTrack(context.composition, trackId, {
        kind: 'edit-subtitle',
        blockId: block.id,
        text: change.text
      });
      if (!edited.ok) return edited;
      // Prefer the middle of an existing gap so neither fragment loses speech.
      const atMs = end + Math.floor((block.startMs - end) / 2);
      try {
        return {
          ok: true,
          composition: splitLinkedNarration({
            composition: edited.composition,
            clipId: track.narrationLink.clipId,
            atMs,
            createId: () => crypto.randomUUID()
          })
        };
      } catch {
        return {
          ok: false,
          message:
            'No se pudo dividir sin afectar la sincronización. Revisá las palabras y sus tiempos.'
        };
      }
    }
    case 'edit-subtitle': {
      if (track.type !== 'SUBTITLE')
        return { ok: false, message: 'Elegí una pista de subtítulos.' };
      const block = track.items.find((item) => sameId(item.id, change.blockId));
      if (!block)
        return { ok: false, message: 'El subtítulo ya no está disponible.' };
      const text = change.text.trim().replace(/\s+/gu, ' ');
      if (!text)
        return { ok: false, message: 'Escribí el texto del subtítulo.' };
      if (text === block.text)
        return { ok: true, composition: context.composition };
      const tokens = text.split(' ');
      if (
        (block.words.length || track.narrationLink) &&
        tokens.length !== block.words.length
      ) {
        return {
          ok: false,
          message:
            'Para conservar la sincronización, mantené la misma cantidad de palabras.'
        };
      }
      // The source transcript stays intact. Linked trims merge visible corrections by timestamp.
      const words = block.words.map((word, index) => ({
        ...word,
        text: tokens[index]!
      }));
      updated = {
        ...track,
        items: track.items.map((item) =>
          item === block ? { ...block, text, words } : item
        )
      };
      break;
    }
    case 'rename': {
      const name = change.name.trim();

      if (name.length === 0 || name.length > 120) {
        return {
          ok: false,
          message: 'Ingresá un nombre de entre 1 y 120 caracteres.'
        };
      }

      updated = name === track.name ? track : { ...track, name };

      break;
    }

    case 'set-enabled': {
      updated =
        change.enabled === track.enabled
          ? track
          : {
              ...track,
              enabled: change.enabled
            };

      break;
    }

    case 'set-purpose': {
      if (track.type !== 'AUDIO') {
        return {
          ok: false,
          message: 'Solo las pistas de audio admiten esta clasificación.'
        };
      }

      updated =
        change.purpose === track.purpose
          ? track
          : {
              ...track,
              purpose: change.purpose
            };

      break;
    }
  }

  if (updated === track) {
    return {
      ok: true,
      composition: context.composition
    };
  }

  return replaceTracks(
    context.composition,
    context.composition.tracks.map((candidate) =>
      sameId(candidate.id, trackId) ? updated : candidate
    )
  );
}

export function removeCompositionTrack(
  composition: CompositionDocument,
  trackId: string
): TrackManagementResult {
  const context = getTrackContext(composition, trackId);

  if (!context) {
    return {
      ok: false,
      message: 'La pista no está disponible.'
    };
  }

  const { track } = context;

  if (
    track.type === 'OVERLAY' &&
    track.items.some((item) => item.element.locked)
  ) {
    return {
      ok: false,
      message: 'La pista contiene elementos bloqueados.'
    };
  }

  return replaceTracks(
    context.composition,
    context.composition.tracks.filter(
      (candidate) => !sameId(candidate.id, trackId)
    )
  );
}
