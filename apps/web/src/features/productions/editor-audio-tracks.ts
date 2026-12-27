import type { QuietRange } from './editor-narration-silence';
import {
  appendNarrationSubtitles,
  pruneNarrationInsertions,
  narrationResultSchema,
  type AppendNarrationSubtitlesInput,
  mediaAssetSchema,
  syncNarrationSubtitles,
  splitLinkedNarration,
  compositionAudioGainSchema,
  temporalCompositionDocumentSchema,
  type CompositionAudioClip,
  type CompositionAudioPurpose,
  type CompositionAudioResource,
  type CompositionDocument,
  type MediaAsset,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

import { updateSceneDuration } from './editor-scene-duration';
import { canAccessMediaAsset } from './create-media-insertion';
import { getTotalDurationMs } from './editor-time';
import {
  MIN_LAYER_EDIT_DURATION_MS,
  type LayerTimingBounds
} from './editor-layer-timing';

export type AudioTrackUpdateResult =
  | {
      ok: true;
      composition: TemporalCompositionDocument;
    }
  | {
      ok: false;
      message: string;
    };

export interface AudioInsertionInput {
  asset: MediaAsset;
  projectId: string;
  productionId: string;
  trackId: string;
  clipId: string;
  resourceId: string;
  purpose: CompositionAudioPurpose;
  startMs: number;
}

const audioTrackNames: Record<CompositionAudioPurpose, string> = {
  NARRATION: 'Narración',
  MUSIC: 'Música',
  SOUND_EFFECT: 'Efectos de sonido'
};

function sameId(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

export function canInsertAudioAsset(
  asset: MediaAsset,
  mode: CompositionDocument['mode'],
  projectId: string,
  productionId: string
): boolean {
  const metadata = asset.file.metadata;

  return (
    mode === 'TEMPORAL' &&
    metadata.mediaType === 'AUDIO' &&
    typeof metadata.durationMs === 'number' &&
    Number.isSafeInteger(metadata.durationMs) &&
    metadata.durationMs > 0 &&
    canAccessMediaAsset(asset, projectId, productionId)
  );
}

export function insertAudioClip(
  composition: CompositionDocument,
  input: AudioInsertionInput
): AudioTrackUpdateResult {
  if (composition.mode !== 'TEMPORAL') {
    return {
      ok: false,
      message: 'Este contenido no admite pistas de audio.'
    };
  }

  const parsedAsset = mediaAssetSchema.safeParse(input.asset);

  if (
    !parsedAsset.success ||
    !canInsertAudioAsset(
      parsedAsset.data,
      composition.mode,
      input.projectId,
      input.productionId
    )
  ) {
    return {
      ok: false,
      message: 'El recurso de audio no está disponible.'
    };
  }

  const asset = parsedAsset.data;
  const metadata = asset.file.metadata;

  if (metadata.mediaType !== 'AUDIO' || metadata.durationMs === null) {
    return {
      ok: false,
      message: 'No se conoce la duración del audio.'
    };
  }

  const totalDurationMs = getTotalDurationMs(composition.scenes);

  const { startMs } = input;

  if (
    !Number.isSafeInteger(startMs) ||
    startMs < 0 ||
    startMs >= totalDurationMs
  ) {
    return {
      ok: false,
      message: 'El inicio del audio debe estar dentro del contenido.'
    };
  }

  const remainingMs = totalDurationMs - startMs;
  if (input.purpose === 'NARRATION' && metadata.durationMs > remainingMs) {
    return {
      ok: false,
      message: `Faltan ${metadata.durationMs - remainingMs} ms para insertar la narración completa.`
    };
  }
  const durationMs = Math.min(metadata.durationMs, remainingMs);

  const existingResource = composition.resources.find(
    (resource): resource is CompositionAudioResource =>
      resource.mediaType === 'AUDIO' &&
      resource.assetFileId !== null &&
      sameId(resource.assetFileId, asset.file.id) &&
      resource.checksum.toLowerCase() === asset.file.checksum.toLowerCase() &&
      resource.durationMs === metadata.durationMs
  );

  const resource: CompositionAudioResource = existingResource ?? {
    id: input.resourceId,
    assetFileId: asset.file.id,
    name: asset.name,
    checksum: asset.file.checksum,
    mediaType: 'AUDIO',
    durationMs: metadata.durationMs
  };

  const clip: CompositionAudioClip = {
    id: input.clipId,
    // The initial clip UUID remains the insertion key even if that clip is removed.
    ...(input.purpose === 'NARRATION'
      ? { narrationInsertionId: input.clipId }
      : {}),
    resourceId: resource.id,
    startMs,
    durationMs,
    sourceStartMs: 0,
    gain: 1
  };

  const endMs = startMs + durationMs;

  const target = composition.tracks.find(
    (track) =>
      track.type === 'AUDIO' &&
      track.enabled &&
      track.purpose === input.purpose &&
      track.items.every(
        (item) =>
          item.startMs >= endMs || item.startMs + item.durationMs <= startMs
      )
  );

  const tracks = target
    ? composition.tracks.map((track) =>
        track.type === 'AUDIO' && sameId(track.id, target.id)
          ? {
              ...track,
              items: [...track.items, clip].sort(
                (first, second) => first.startMs - second.startMs
              )
            }
          : track
      )
    : [
        ...composition.tracks,
        {
          id: input.trackId,
          name: audioTrackNames[input.purpose],
          enabled: true,
          type: 'AUDIO' as const,
          purpose: input.purpose,
          items: [clip]
        }
      ];

  const result = temporalCompositionDocumentSchema.safeParse({
    ...composition,
    resources: existingResource
      ? composition.resources
      : [...composition.resources, resource],
    tracks
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'El audio no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

export type LinkedNarrationInput = Omit<
  AudioInsertionInput,
  'purpose' | 'startMs'
> &
  Pick<
    AppendNarrationSubtitlesInput,
    'result' | 'name' | 'style' | 'createId'
  > & {
    pause?: NarrationPause;
    quiet?: QuietRange[];
    startMs: number | 'AUTO';
  };

// Solo se reservan los intervalos de voz habilitados. La música puede sonar en paralelo.
function nextVoiceStart(
  doc: TemporalCompositionDocument,
  durationMs: number,
  fromMs = 0
): number {
  const clips = doc.tracks
    .flatMap((track) =>
      track.type === 'AUDIO' && track.enabled && track.purpose === 'NARRATION'
        ? track.items
        : []
    )
    .sort((a, b) => a.startMs - b.startMs);
  let cursor = fromMs;
  for (const clip of clips) {
    if (clip.startMs - cursor >= durationMs) return cursor;
    cursor = Math.max(cursor, clip.startMs + clip.durationMs);
  }
  return cursor;
}
export function firstNarrationGap(
  doc: TemporalCompositionDocument,
  durationMs: number,
  fromMs = 0
) {
  const start = nextVoiceStart(doc, durationMs, fromMs);
  return getTotalDurationMs(doc.scenes) - start >= durationMs ? start : null;
}

export interface NarrationExtension {
  durationMs: number;
  extraMs: number;
  startMs: number;
  sceneId: string;
  totalMs: number;
}

export function prepareNarrationPlacement(
  doc: TemporalCompositionDocument,
  durationMs: number,
  at: number | 'AUTO',
  confirmed?: NarrationExtension
):
  | string
  | NarrationExtension
  | { composition: TemporalCompositionDocument; startMs: number } {
  const totalMs = getTotalDurationMs(doc.scenes);
  if (
    !Number.isSafeInteger(durationMs) ||
    durationMs <= 0 ||
    (at !== 'AUTO' && (!Number.isSafeInteger(at) || at < 0 || at > totalMs))
  )
    return 'Revisá la duración y el inicio de la narración.';
  const startMs = nextVoiceStart(doc, durationMs, at === 'AUTO' ? 0 : at);
  if (at !== 'AUTO' && startMs !== at)
    return 'Ya hay otra voz en ese intervalo. Elegí otro inicio o buscá espacio libre.';
  const extraMs = startMs + durationMs - totalMs;
  if (extraMs <= 0) return { composition: doc, startMs };
  const last = doc.scenes.at(-1);
  if (!last) return 'Agregá una escena para insertar la voz.';
  const plan = { startMs, durationMs, extraMs, totalMs, sceneId: last.id };
  if (
    !confirmed ||
    confirmed.sceneId !== last.id ||
    confirmed.totalMs !== totalMs ||
    confirmed.startMs !== startMs ||
    confirmed.extraMs !== extraMs ||
    confirmed.durationMs !== durationMs
  )
    return plan;
  const updated = updateSceneDuration(doc, last.id, last.durationMs + extraMs);
  return updated.ok
    ? { composition: updated.composition, startMs }
    : updated.message;
}

export type NarrationPause = 'AUTO' | number;

// The source word times already include breathing room. Only fill the deficit.
export function planNarrationPauses(
  result: LinkedNarrationInput['result'],
  pause: NarrationPause,
  quiet: QuietRange[] = []
) {
  const aligned = structuredClone(result);
  let skipped = 0;
  const { words, source } = aligned.output.transcription;
  if (pause !== 'AUTO' && (!Number.isSafeInteger(pause) || pause < 0))
    throw new Error('Invalid pause');
  const edge = pause === 'AUTO' ? 150 : pause;
  const leadMs = Math.max(0, edge - words[0]!.startMs);
  const tailMs = Math.max(0, edge - (source.durationMs - words.at(-1)!.endMs));
  const cuts: { atMs: number; shiftMs: number }[] = [];
  let shiftMs = 0;
  for (let i = 1; pause !== 0 && i < words.length; i++) {
    const prev = words[i - 1]!,
      next = words[i]!;
    const text = prev.text.trim().replace(/["'»”’)\]]+$/u, '');
    if (
      !/[.!?…]$/u.test(text) ||
      /^(?:Sr|Sra|Dr|Dra|Ud|Uds|Ej|Prof|Lic|etc|[A-Z])\.$/iu.test(text)
    )
      continue;
    // Word timestamps can extend into the next phrase. Cut only in measured quiet audio.
    const boundary = (prev.endMs + next.startMs) / 2;
    const candidates = quiet
      .filter(
        (q) =>
          q.endMs - q.startMs >= 150 &&
          q.startMs >= prev.startMs + 40 &&
          q.endMs <= next.endMs - 40 &&
          q.startMs <= boundary + 500 &&
          q.endMs >= boundary - 500
      )
      .sort((a, b) => b.endMs - b.startMs - (a.endMs - a.startMs));
    const best = candidates[0];
    if (
      !best ||
      (candidates[1] &&
        candidates[1].endMs - candidates[1].startMs >=
          (best.endMs - best.startMs) * 0.8)
    ) {
      skipped++;
      continue;
    }
    prev.endMs = best.startMs;
    next.startMs = best.endMs;
    const gap = best.endMs - best.startMs;
    const target =
      pause === 'AUTO' ? (/[!?…]$/u.test(text) ? 350 : 250) : pause;
    if (target <= gap) continue;
    shiftMs += target - gap;
    cuts.push({ atMs: prev.endMs + Math.floor(gap / 2), shiftMs });
  }
  for (const group of aligned.output.groups) {
    group.startMs = words[group.startWordIndex]!.startMs;
    group.endMs = words[group.endWordIndexExclusive - 1]!.endMs;
  }
  return {
    aligned,
    skipped,
    leadMs,
    cuts,
    durationMs: source.durationMs + leadMs + shiftMs + tailMs
  };
}

// Work backwards so every cut is in the original clip and there is room to move each suffix.
function spaceNarration(
  doc: TemporalCompositionDocument,
  clipId: string,
  cuts: ReturnType<typeof planNarrationPauses>['cuts'],
  createId: () => string
) {
  if (!cuts.length) return doc;
  const track = doc.tracks.find(
    (t) => t.type === 'AUDIO' && t.items.some((c) => c.id === clipId)
  );
  if (track?.type !== 'AUDIO') throw new Error('Missing narration');
  const start = track.items.find((c) => c.id === clipId)!.startMs;
  let current = doc;
  for (const cut of [...cuts].reverse()) {
    const atMs = start + cut.atMs;
    const split = splitLinkedNarration({
      composition: current,
      clipId,
      atMs,
      createId
    });
    const audio = split.tracks.find((t) => t.id === track.id);
    const right =
      audio?.type === 'AUDIO' && audio.items.find((c) => c.startMs === atMs);
    if (!right) throw new Error('Missing fragment');
    const moved = relocateAudioClip(
      split,
      track.id,
      right.id,
      { kind: 'existing', trackId: track.id },
      atMs + cut.shiftMs
    );
    if (!moved.ok) throw new Error(moved.message);
    current = moved.composition;
  }
  return current;
}

export function insertLinkedNarration(
  composition: CompositionDocument,
  input: LinkedNarrationInput
): AudioTrackUpdateResult {
  const {
    result,
    name,
    style,
    createId,
    startMs,
    pause = 0,
    quiet,
    ...audio
  } = input;
  const parsed = narrationResultSchema.safeParse(result);
  if (
    !parsed.success ||
    parsed.data.kind !== 'SUBTITLE_GENERATION' ||
    !sameId(parsed.data.productionId, audio.productionId) ||
    !sameId(parsed.data.output.transcription.input.audioAssetId, audio.asset.id)
  ) {
    return {
      ok: false,
      message:
        'Los subtítulos no corresponden a esta producción o a este audio.'
    };
  }
  const timing = planNarrationPauses(parsed.data, pause, quiet);
  const position =
    startMs === 'AUTO'
      ? composition.mode === 'TEMPORAL'
        ? firstNarrationGap(composition, timing.durationMs)
        : null
      : startMs;
  if (
    position === null ||
    composition.mode !== 'TEMPORAL' ||
    (pause !== 0 &&
      firstNarrationGap(composition, timing.durationMs, position) !== position)
  )
    return {
      ok: false,
      message: 'No hay un intervalo libre para la narración completa.'
    };
  const inserted = insertAudioClip(composition, {
    ...audio,
    purpose: 'NARRATION',
    startMs: position + timing.leadMs
  });
  if (!inserted.ok) return inserted;
  try {
    return {
      ok: true,
      composition: spaceNarration(
        appendNarrationSubtitles({
          composition: inserted.composition,
          productionId: audio.productionId,
          clipId: audio.clipId,
          result: timing.aligned,
          name,
          style:
            composition.tracks.find((t) => t.type === 'SUBTITLE')?.style ??
            style,
          createId
        }),
        audio.clipId,
        timing.cuts,
        createId
      )
    };
  } catch {
    return {
      ok: false,
      message:
        'No se pudo vincular la narración con sus subtítulos. El borrador sigue sin cambios.'
    };
  }
}

export function removeAudioClip(
  composition: CompositionDocument,
  trackId: string,
  clipId: string
): AudioTrackUpdateResult {
  if (composition.mode !== 'TEMPORAL') {
    return {
      ok: false,
      message: 'Este contenido no admite pistas de audio.'
    };
  }

  const track = composition.tracks.find((candidate) =>
    sameId(candidate.id, trackId)
  );

  if (
    !track ||
    track.type !== 'AUDIO' ||
    !track.items.some((clip) => sameId(clip.id, clipId))
  ) {
    return {
      ok: false,
      message: 'El elemento de audio no existe.'
    };
  }

  const remainingItems = track.items.filter((clip) => !sameId(clip.id, clipId));

  const tracks =
    remainingItems.length === 0
      ? composition.tracks.filter((candidate) => !sameId(candidate.id, trackId))
      : composition.tracks.map((candidate) =>
          sameId(candidate.id, trackId)
            ? {
                ...track,
                items: remainingItems
              }
            : candidate
        );

  const result = temporalCompositionDocumentSchema.safeParse(
    pruneNarrationInsertions({
      ...composition,
      tracks: tracks.map((candidate) => {
        if (
          candidate.type !== 'SUBTITLE' ||
          !candidate.narrationLink ||
          !sameId(candidate.narrationLink.clipId, clipId)
        )
          return candidate;
        const detached = { ...candidate };
        delete detached.narrationLink;
        return detached;
      })
    })
  );

  if (!result.success) {
    return {
      ok: false,
      message: 'No se pudo eliminar el elemento de audio.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

export type AudioClipDestination =
  | {
      kind: 'existing';
      trackId: string;
    }
  | {
      kind: 'new';
      trackId: string;
      referenceTrackId: string;
      placement: 'above' | 'below';
    };

function getAudioMoveContext(
  composition: CompositionDocument,
  trackId: string,
  clipId: string
) {
  if (composition.mode !== 'TEMPORAL') {
    return null;
  }

  const track = composition.tracks.find((candidate) =>
    sameId(candidate.id, trackId)
  );

  if (!track || track.type !== 'AUDIO' || !track.enabled) {
    return null;
  }

  const clip = track.items.find((candidate) => sameId(candidate.id, clipId));

  if (!clip) {
    return null;
  }

  return {
    composition,
    track,
    clip,
    totalDurationMs: getTotalDurationMs(composition.scenes)
  };
}

export function getAudioClipMoveBounds(
  composition: CompositionDocument,
  trackId: string,
  clipId: string
): LayerTimingBounds | null {
  const context = getAudioMoveContext(composition, trackId, clipId);

  if (!context) {
    return null;
  }

  const { track, clip, totalDurationMs } = context;

  const endMs = clip.startMs + clip.durationMs;

  let minMs = 0;

  let maxMs = totalDurationMs - clip.durationMs;

  for (const item of track.items) {
    if (sameId(item.id, clip.id)) {
      continue;
    }

    const itemEndMs = item.startMs + item.durationMs;

    if (itemEndMs <= clip.startMs) {
      minMs = Math.max(minMs, itemEndMs);
    } else if (item.startMs >= endMs) {
      maxMs = Math.min(maxMs, item.startMs - clip.durationMs);
    } else {
      return null;
    }
  }

  if (minMs > maxMs) {
    return null;
  }

  return {
    minMs,
    maxMs,
    currentMs: clip.startMs
  };
}

export function relocateAudioClip(
  composition: CompositionDocument,
  sourceTrackId: string,
  clipId: string,
  destination: AudioClipDestination,
  startMs: number
): AudioTrackUpdateResult {
  const context = getAudioMoveContext(composition, sourceTrackId, clipId);

  if (!context) {
    return {
      ok: false,
      message: 'El audio no admite desplazamientos.'
    };
  }

  const { track, clip, totalDurationMs } = context;

  if (
    !Number.isSafeInteger(startMs) ||
    startMs < 0 ||
    startMs > totalDurationMs - clip.durationMs
  ) {
    return {
      ok: false,
      message: 'La posición debe permanecer dentro del contenido.'
    };
  }

  const sameTrack =
    destination.kind === 'existing' && sameId(destination.trackId, track.id);

  const currentTracks = context.composition.tracks;

  if (sameTrack) {
    const bounds = getAudioClipMoveBounds(composition, sourceTrackId, clipId);

    if (!bounds || startMs < bounds.minMs || startMs > bounds.maxMs) {
      return {
        ok: false,
        message: 'La posición supera el espacio disponible de la pista.'
      };
    }

    if (startMs === clip.startMs) {
      return {
        ok: true,
        composition: context.composition
      };
    }
  }

  const nextClip: CompositionAudioClip = {
    ...clip,
    startMs
  };

  const endMs = startMs + clip.durationMs;

  if (destination.kind === 'existing' && !sameTrack) {
    const target = currentTracks.find((candidate) =>
      sameId(candidate.id, destination.trackId)
    );

    if (
      !target ||
      target.type !== 'AUDIO' ||
      !target.enabled ||
      target.purpose !== track.purpose
    ) {
      return {
        ok: false,
        message: 'La pista de destino no es compatible.'
      };
    }

    const overlaps = target.items.some(
      (item) => item.startMs < endMs && item.startMs + item.durationMs > startMs
    );

    if (overlaps) {
      return {
        ok: false,
        message: 'El intervalo está ocupado por otro audio.'
      };
    }
  }

  const synced = syncNarrationSubtitles(currentTracks, clip, nextClip);
  if (!synced) return subtitleConflict();

  const tracks = synced.map((candidate) => {
    if (candidate.type !== 'AUDIO') {
      return candidate;
    }

    const isSource = sameId(candidate.id, track.id);

    const isTarget =
      destination.kind === 'existing' &&
      sameId(candidate.id, destination.trackId);

    if (!isSource && !isTarget) {
      return candidate;
    }

    let items = candidate.items;

    if (isSource) {
      items = items.filter((item) => !sameId(item.id, clipId));
    }

    if (isTarget) {
      items = [...items, nextClip].sort(
        (first, second) => first.startMs - second.startMs
      );
    }

    return {
      ...candidate,
      items
    };
  });

  if (destination.kind === 'new') {
    if (
      currentTracks.some((candidate) =>
        sameId(candidate.id, destination.trackId)
      )
    ) {
      return {
        ok: false,
        message: 'La nueva pista ya existe.'
      };
    }

    const referenceIndex = tracks.findIndex(
      (candidate) =>
        candidate.type === 'AUDIO' &&
        sameId(candidate.id, destination.referenceTrackId)
    );

    if (referenceIndex === -1) {
      return {
        ok: false,
        message: 'La pista de referencia no existe.'
      };
    }

    const insertionIndex =
      destination.placement === 'above' ? referenceIndex : referenceIndex + 1;

    tracks.splice(insertionIndex, 0, {
      id: destination.trackId,
      type: 'AUDIO',
      purpose: track.purpose,
      enabled: true,
      name: audioTrackNames[track.purpose],
      items: [nextClip]
    });
  }

  const result = temporalCompositionDocumentSchema.safeParse({
    ...context.composition,
    tracks: tracks.filter(
      (candidate) =>
        candidate.type !== 'AUDIO' ||
        !sameId(candidate.id, track.id) ||
        candidate.items.length > 0
    )
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'El traslado no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

export function moveAudioClip(
  composition: CompositionDocument,
  trackId: string,
  clipId: string,
  startMs: number
): AudioTrackUpdateResult {
  return relocateAudioClip(
    composition,
    trackId,
    clipId,
    {
      kind: 'existing',
      trackId
    },
    startMs
  );
}

export type AudioClipTrimEdge = 'trim-start' | 'trim-end';

type AudioMoveContext = NonNullable<ReturnType<typeof getAudioMoveContext>>;

function getAudioSourceDuration(context: AudioMoveContext): number | null {
  const resource = context.composition.resources.find((candidate) =>
    sameId(candidate.id, context.clip.resourceId)
  );

  if (!resource || resource.mediaType !== 'AUDIO') {
    return null;
  }

  return resource.durationMs ?? Number.MAX_SAFE_INTEGER;
}

function subtitleConflict(): AudioTrackUpdateResult {
  return {
    ok: false,
    message:
      'No se pudo sincronizar la narración sin perder cambios en los subtítulos.'
  };
}

function replaceAudioClip(
  context: AudioMoveContext,
  clip: CompositionAudioClip
): AudioTrackUpdateResult {
  const synced = syncNarrationSubtitles(
    context.composition.tracks,
    context.clip,
    clip
  );
  if (!synced) return subtitleConflict();

  const result = temporalCompositionDocumentSchema.safeParse({
    ...context.composition,
    tracks: synced.map((track) =>
      track.type === 'AUDIO' && sameId(track.id, context.track.id)
        ? {
            ...track,
            items: track.items
              .map((item) => (sameId(item.id, clip.id) ? clip : item))
              .sort((first, second) => first.startMs - second.startMs)
          }
        : track
    )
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

export function getAudioClipTrimBounds(
  composition: CompositionDocument,
  trackId: string,
  clipId: string,
  edge: AudioClipTrimEdge
): LayerTimingBounds | null {
  const context = getAudioMoveContext(composition, trackId, clipId);

  const movementBounds = getAudioClipMoveBounds(composition, trackId, clipId);

  if (!context || !movementBounds) {
    return null;
  }

  const sourceDurationMs = getAudioSourceDuration(context);

  if (sourceDurationMs === null) {
    return null;
  }

  const { clip } = context;

  const endMs = clip.startMs + clip.durationMs;

  const minDurationMs = Math.min(MIN_LAYER_EDIT_DURATION_MS, clip.durationMs);

  if (edge === 'trim-start') {
    return {
      minMs: Math.max(movementBounds.minMs, clip.startMs - clip.sourceStartMs),
      maxMs: endMs - minDurationMs,
      currentMs: clip.startMs
    };
  }

  return {
    minMs: clip.startMs + minDurationMs,
    maxMs: Math.min(
      movementBounds.maxMs + clip.durationMs,
      clip.startMs +
        Math.min(
          context.totalDurationMs - clip.startMs,
          sourceDurationMs - clip.sourceStartMs
        )
    ),
    currentMs: endMs
  };
}

export function trimAudioClip(
  composition: CompositionDocument,
  trackId: string,
  clipId: string,
  edge: AudioClipTrimEdge,
  valueMs: number
): AudioTrackUpdateResult {
  const context = getAudioMoveContext(composition, trackId, clipId);

  const bounds = getAudioClipTrimBounds(composition, trackId, clipId, edge);

  if (!context || !bounds) {
    return {
      ok: false,
      message: 'El audio no admite recortes temporales.'
    };
  }

  if (
    !Number.isSafeInteger(valueMs) ||
    valueMs < bounds.minMs ||
    valueMs > bounds.maxMs
  ) {
    return {
      ok: false,
      message: 'El recorte supera los límites disponibles.'
    };
  }

  if (valueMs === bounds.currentMs) {
    return {
      ok: true,
      composition: context.composition
    };
  }

  const { clip } = context;

  if (edge === 'trim-start') {
    const deltaMs = valueMs - clip.startMs;

    return replaceAudioClip(context, {
      ...clip,
      startMs: valueMs,
      durationMs: clip.durationMs - deltaMs,
      sourceStartMs: clip.sourceStartMs + deltaMs
    });
  }

  return replaceAudioClip(context, {
    ...clip,
    durationMs: valueMs - clip.startMs
  });
}

export function setAudioClipInterval(
  composition: CompositionDocument,
  trackId: string,
  clipId: string,
  startMs: number,
  durationMs: number
): AudioTrackUpdateResult {
  const context = getAudioMoveContext(composition, trackId, clipId);

  if (!context) {
    return {
      ok: false,
      message: 'El audio no admite modificaciones temporales.'
    };
  }

  const { clip, track, totalDurationMs } = context;

  const sourceDurationMs = getAudioSourceDuration(context);

  const minDurationMs = Math.min(MIN_LAYER_EDIT_DURATION_MS, clip.durationMs);

  if (
    !Number.isSafeInteger(startMs) ||
    !Number.isSafeInteger(durationMs) ||
    startMs < 0 ||
    startMs >= totalDurationMs ||
    durationMs < minDurationMs ||
    durationMs > totalDurationMs - startMs
  ) {
    return {
      ok: false,
      message: 'El intervalo debe permanecer dentro del contenido.'
    };
  }

  if (
    sourceDurationMs === null ||
    durationMs > sourceDurationMs - clip.sourceStartMs
  ) {
    return {
      ok: false,
      message: 'La duración supera el fragmento disponible del audio original.'
    };
  }

  if (startMs === clip.startMs && durationMs === clip.durationMs) {
    return {
      ok: true,
      composition: context.composition
    };
  }

  const endMs = startMs + durationMs;

  const overlaps = track.items.some(
    (item) =>
      !sameId(item.id, clip.id) &&
      item.startMs < endMs &&
      item.startMs + item.durationMs > startMs
  );

  if (overlaps) {
    return {
      ok: false,
      message: 'El intervalo está ocupado por otro audio.'
    };
  }

  return replaceAudioClip(context, {
    ...clip,
    startMs,
    durationMs
  });
}

export function setAudioClipGain(
  composition: CompositionDocument,
  trackId: string,
  clipId: string,
  gain: number
): AudioTrackUpdateResult {
  const context = getAudioMoveContext(composition, trackId, clipId);

  if (!context) {
    return {
      ok: false,
      message: 'El audio no está disponible para edición.'
    };
  }

  if (!compositionAudioGainSchema.safeParse(gain).success) {
    return {
      ok: false,
      message: 'Ingresá un volumen válido entre 0 y 400 %.'
    };
  }

  if (gain === context.clip.gain) {
    return {
      ok: true,
      composition: context.composition
    };
  }

  return replaceAudioClip(context, {
    ...context.clip,
    gain
  });
}
