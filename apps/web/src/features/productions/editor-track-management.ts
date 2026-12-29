import {
  temporalCompositionDocumentSchema,
  pruneNarrationInsertions,
  getSafeAreaBounds,
  splitLinkedNarration,
  projectNarrationBlocks,
  editLinkedSubtitleText,
  retimeSubtitleWords,
  type CompositionAudioClip,
  type CompositionSubtitleTrack,
  type CompositionAudioPurpose,
  type CompositionDocument,
  type CompositionTrack,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

export interface NarrationMismatch {
  trackId: string;
  clipId: string;
  blockId: string | null;
  atMs: number;
  repair: CompositionSubtitleTrack | null;
}

// The link uses source times; visible words use times relative to their block.
export function findNarrationMismatches(
  doc: CompositionDocument
): NarrationMismatch[] {
  if (doc.mode !== 'TEMPORAL') return [];
  const clips = new Map<string, CompositionAudioClip>();
  for (const track of doc.tracks)
    if (track.type === 'AUDIO')
      for (const clip of track.items) clips.set(clip.id.toLowerCase(), clip);
  const issues: NarrationMismatch[] = [];
  for (const track of doc.tracks) {
    if (track.type !== 'SUBTITLE' || !track.narrationLink) continue;
    const link = track.narrationLink;
    const clip = clips.get(link.clipId.toLowerCase());
    if (!clip) continue; // Rejected during document validation.
    const expected = projectNarrationBlocks(link, clip);
    let safe = track.items.length === expected.length;
    let first: NarrationMismatch | undefined;
    for (let i = 0; i < Math.max(track.items.length, expected.length); i++) {
      const item = track.items[i],
        ref = expected[i];
      const ambiguous =
        !item ||
        !ref ||
        item.id !== ref.id ||
        item.words.length !== ref.words.length;
      if (ambiguous) safe = false;
      let atMs = ref?.startMs ?? item?.startMs ?? clip.startMs;
      if (item && ref && !ambiguous) {
        const tokens = item.text.split(' ');
        if (
          tokens.length !== item.words.length ||
          item.words.some(
            (w, j) => w.text !== tokens[j] && w.text !== ref.words[j]!.text
          )
        )
          safe = false;
        const j = item.words.findIndex(
          (w, k) =>
            w.startMs !== ref.words[k]!.startMs ||
            w.durationMs !== ref.words[k]!.durationMs
        );
        if (
          item.startMs === ref.startMs &&
          item.durationMs === ref.durationMs
        ) {
          if (j < 0) continue;
          atMs += ref.words[j]!.startMs;
        }
      }
      first ??= {
        trackId: track.id,
        clipId: clip.id,
        blockId: item?.id ?? null,
        atMs,
        repair: null
      };
    }
    if (!first) continue;
    if (safe)
      first.repair = {
        ...track,
        items: track.items.map((item, i) => ({
          ...item,
          startMs: expected[i]!.startMs,
          durationMs: expected[i]!.durationMs,
          words: item.words.map((w, j) => ({
            ...w,
            startMs: expected[i]!.words[j]!.startMs,
            durationMs: expected[i]!.words[j]!.durationMs
          }))
        }))
      };
    issues.push(first);
  }
  return issues.sort((a, b) => a.atMs - b.atMs);
}

export type TrackManagementChange =
  | { kind: 'set-subtitle-style'; style: CompositionSubtitleTrack['style'] }
  | { kind: 'repair-narration' }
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
  const result = temporalCompositionDocumentSchema.safeParse(
    pruneNarrationInsertions({
      ...composition,
      tracks
    })
  );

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
    case 'repair-narration': {
      const issue = findNarrationMismatches(context.composition).find(
        (i) => i.trackId === track.id
      );
      if (!issue?.repair)
        return {
          ok: false,
          message: 'No se pudo sincronizar sin riesgo de perder cambios.'
        };
      updated = issue.repair;
      break;
    }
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
    case 'set-subtitle-style': {
      if (track.type !== 'SUBTITLE')
        return { ok: false, message: 'Elegí una pista de subtítulos.' };
      return replaceTracks(
        context.composition,
        context.composition.tracks.map((t) =>
          t.type === 'SUBTITLE' ? { ...t, style: change.style } : t
        )
      );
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
      if (track.narrationLink) {
        const clipId = track.narrationLink.clipId;
        const clip = context.composition.tracks
          .flatMap((candidate) =>
            candidate.type === 'AUDIO' ? candidate.items : []
          )
          .find((item) => sameId(item.id, clipId));
        const edited = clip
          ? editLinkedSubtitleText(track, clip, block.id, tokens)
          : null;
        if (!edited)
          return {
            ok: false,
            message:
              'No se pudo ajustar la sincronización. Revisá los tiempos del subtítulo.'
          };
        updated = edited;
        break;
      }
      const words = retimeSubtitleWords(block.words, tokens);
      if (!words)
        return {
          ok: false,
          message: 'El texto no cabe en el intervalo del subtítulo.'
        };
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

export function defaultSubtitleStyle(
  { width, height }: TemporalCompositionDocument['canvas'],
  safe?: TemporalCompositionDocument['safeArea']
): CompositionSubtitleTrack['style'] {
  const box = safe?.enabled
    ? getSafeAreaBounds(safe.margins, { width, height })
    : null;
  const pad = box ? Math.min(width * 0.02, box.width / 12, box.height / 12) : 0;
  const w = box
    ? Math.min(width * 0.84, box.width - 2 * pad)
    : Math.round(width * 0.84);
  const h = box
    ? Math.min(height * 0.18, box.height - 2 * pad)
    : Math.round(height * 0.18);
  return {
    transform: {
      x: box ? box.left + (box.width - w) / 2 : Math.round(width * 0.08),
      y: box ? box.bottom - pad - h : Math.round(height * 0.67),
      width: w,
      height: h,
      rotation: 0
    },
    opacity: 1,
    textStyle: {
      fontFamily: 'Geist',
      fontSize: Math.round(Math.min(width, height) * 0.05),
      fontWeight: 600,
      fontStyle: 'NORMAL',
      color: '#FFFFFF',
      alignment: 'CENTER',
      verticalAlignment: 'MIDDLE',
      lineHeight: 1.2,
      letterSpacing: 0
    }
  };
}
