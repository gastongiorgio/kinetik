import {
  temporalCompositionDocumentSchema,
  type TemporalCompositionDocument
} from '../compositions/composition-document.schema.js';
import type { CompositionTracks } from '../compositions/composition-tracks.schema.js';
import { syncNarrationSubtitles } from './sync-narration-subtitles.js';

export interface SplitNarrationInput {
  composition: TemporalCompositionDocument;
  clipId: string;
  atMs: number;
  createId: () => string;
}

/** Split at a global timeline position. Never insert a pause or modify the source audio. */
export function splitLinkedNarration({
  composition,
  clipId,
  atMs,
  createId
}: SplitNarrationInput): TemporalCompositionDocument {
  const document = temporalCompositionDocumentSchema.parse(composition);
  const key = clipId.toLowerCase();
  const track = document.tracks.find(
    (candidate) =>
      candidate.type === 'AUDIO' &&
      candidate.purpose === 'NARRATION' &&
      candidate.items.some((item) => item.id.toLowerCase() === key)
  );
  if (track?.type !== 'AUDIO') throw new Error('Narration clip not found');
  const clip = track.items.find((item) => item.id.toLowerCase() === key)!;
  const offset = atMs - clip.startMs;
  if (!Number.isSafeInteger(atMs) || offset <= 0 || offset >= clip.durationMs) {
    throw new Error('Split must be strictly inside the narration clip');
  }
  const sourceMs = clip.sourceStartMs + offset;
  const leftClip = { ...clip, durationMs: offset };
  const rightClip = {
    ...clip,
    startMs: atMs,
    sourceStartMs: sourceMs,
    durationMs: clip.durationMs - offset
  };
  const rightId = createId();
  const tracks: CompositionTracks = [];
  let linked = false;

  for (const current of document.tracks) {
    if (current === track) {
      tracks.push({
        ...track,
        items: track.items.flatMap((item) =>
          item === clip ? [leftClip, { ...rightClip, id: rightId }] : [item]
        )
      });
      continue;
    }
    if (
      current.type !== 'SUBTITLE' ||
      current.narrationLink?.clipId.toLowerCase() !== key
    ) {
      tracks.push(current);
      continue;
    }
    linked = true;
    const insideWord = current.narrationLink.groups.some((group) =>
      group.words.some(
        (word) =>
          word.startMs < sourceMs && sourceMs < word.startMs + word.durationMs
      )
    );
    if (insideWord) throw new Error('Cannot split inside a transcribed word');

    // Both halves inherit compatible corrections before the new clip receives its own identifiers.
    const left = syncNarrationSubtitles([current], clip, leftClip)?.[0];
    const right = syncNarrationSubtitles([current], clip, rightClip)?.[0];
    if (
      left?.type !== 'SUBTITLE' ||
      right?.type !== 'SUBTITLE' ||
      !right.narrationLink
    ) {
      throw new Error('Cannot split without losing manual subtitle edits');
    }
    const ids = new Map(
      right.narrationLink.groups.map((group) => [group.id, createId()])
    );
    tracks.push(left, {
      ...right,
      id: createId(),
      narrationLink: {
        ...right.narrationLink,
        clipId: rightId,
        groups: right.narrationLink.groups.map((group) => ({
          ...group,
          id: ids.get(group.id)!
        }))
      },
      items: right.items.map((item) => ({ ...item, id: ids.get(item.id)! }))
    });
  }
  if (!linked)
    throw new Error('Linked subtitles required to check word boundaries');
  return temporalCompositionDocumentSchema.parse({ ...document, tracks });
}
