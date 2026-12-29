import type {
  CompositionAudioClip,
  CompositionSubtitleBlock,
  CompositionSubtitleTrack,
  CompositionSubtitleWord,
  CompositionTracks,
  NarrationLink
} from '../compositions/composition-tracks.schema.js';
import { retimeSubtitleWords } from '../compositions/composition-subtitle-edit.js';

function overlaps(word: CompositionSubtitleWord, clip: CompositionAudioClip) {
  return (
    word.startMs < clip.sourceStartMs + clip.durationMs &&
    word.startMs + word.durationMs > clip.sourceStartMs
  );
}

export function projectNarrationBlocks(
  link: NarrationLink,
  clip: CompositionAudioClip
): CompositionSubtitleBlock[] {
  const blocks: CompositionSubtitleBlock[] = [];
  const from = clip.sourceStartMs;
  const to = from + clip.durationMs;
  for (const group of link.groups) {
    const words = group.words.filter((word) => overlaps(word, clip));
    if (!words.length) continue;
    const start = Math.max(from, words[0]!.startMs);
    const last = words[words.length - 1]!;
    const end = Math.min(to, last.startMs + last.durationMs);
    blocks.push({
      id: group.id,
      text: words.map((word) => word.text).join(' '),
      startMs: clip.startMs + (start - from),
      durationMs: end - start,
      words: words.map((word) => {
        const visibleStart = Math.max(from, word.startMs);
        return {
          text: word.text,
          startMs: visibleStart - start,
          durationMs:
            Math.min(to, word.startMs + word.durationMs) - visibleStart
        };
      })
    });
  }
  return blocks;
}

// Only copy corrections that map unambiguously to the original word timings.
function mergeCorrections(
  link: NarrationLink,
  clip: CompositionAudioClip,
  items: CompositionSubtitleBlock[]
): NarrationLink | null {
  const expected = projectNarrationBlocks(link, clip);
  if (items.length !== expected.length) return null;
  const corrections = new Map<string, string[]>();
  for (const [i, item] of items.entries()) {
    const original = expected[i]!;
    if (
      item.id !== original.id ||
      item.startMs !== original.startMs ||
      item.durationMs !== original.durationMs ||
      item.words.length !== original.words.length
    )
      return null;
    if (
      item.text === original.text &&
      item.words.every((word, j) => {
        const before = original.words[j]!;
        return (
          word.text === before.text &&
          word.startMs === before.startMs &&
          word.durationMs === before.durationMs
        );
      })
    )
      continue;
    const tokens = item.text.trim().split(/\s+/u);
    if (tokens.length !== item.words.length || tokens.join(' ') !== item.text)
      return null;
    for (const [j, word] of item.words.entries()) {
      const before = original.words[j]!;
      if (
        word.startMs !== before.startMs ||
        word.durationMs !== before.durationMs ||
        (word.text !== before.text && word.text !== tokens[j])
      )
        return null;
    }
    if (item.text !== original.text) corrections.set(item.id, tokens);
  }
  if (!corrections.size) return link;
  return {
    ...link,
    groups: link.groups.map((group) => {
      const tokens = corrections.get(group.id);
      if (!tokens) return group;
      let index = 0;
      return {
        ...group,
        words: group.words.map((word) =>
          overlaps(word, clip) ? { ...word, text: tokens[index++]! } : word
        )
      };
    })
  };
}

/**
 * Update the editable link in source coordinates. The saved transcription
 * result remains untouched. Source words outside the visible clip survive.
 */
export function editLinkedSubtitleText(
  track: CompositionSubtitleTrack,
  clip: CompositionAudioClip,
  blockId: string,
  tokens: string[]
): CompositionSubtitleTrack | null {
  const link = track.narrationLink;
  if (!link || link.clipId.toLowerCase() !== clip.id.toLowerCase()) return null;
  const merged = mergeCorrections(link, clip, track.items);
  if (!merged) return null;
  const block = projectNarrationBlocks(merged, clip).find(
    (item) => item.id.toLowerCase() === blockId.toLowerCase()
  );
  const group = merged.groups.find(
    (item) => item.id.toLowerCase() === blockId.toLowerCase()
  );
  if (!block || !group) return null;
  const visible = group.words.filter((word) => overlaps(word, clip));
  const words = retimeSubtitleWords(block.words, tokens);
  if (!words?.length || !visible.length) return null;

  // Redistribute only the visible interval. Preserve the source extent of
  // partially clipped boundary words so restoring the clip does not lose them.
  const sourceStart = clip.sourceStartMs + (block.startMs - clip.startMs);
  const first = visible[0]!;
  const last = visible[visible.length - 1]!;
  const replacement = words.map((word, i) => {
    const startMs = i === 0 ? first.startMs : sourceStart + word.startMs;
    const stop =
      i === words.length - 1
        ? last.startMs + last.durationMs
        : sourceStart + word.startMs + word.durationMs;
    return { text: word.text, startMs, durationMs: stop - startMs };
  });
  const firstIndex = group.words.indexOf(first);
  const nextLink = {
    ...merged,
    groups: merged.groups.map((item) =>
      item === group
        ? {
            ...item,
            words: [
              ...item.words.slice(0, firstIndex),
              ...replacement,
              ...item.words.slice(firstIndex + visible.length)
            ]
          }
        : item
    )
  };
  const items = projectNarrationBlocks(nextLink, clip);
  const corrected = items.find((item) => item.id === block.id);
  if (
    !corrected ||
    corrected.text !== tokens.join(' ') ||
    corrected.startMs !== block.startMs ||
    corrected.durationMs !== block.durationMs
  )
    return null;
  return { ...track, narrationLink: nextLink, items };
}

/** Apply a clip edit atomically. A null result means manual edits need review. */
export function syncNarrationSubtitles(
  tracks: CompositionTracks,
  previous: CompositionAudioClip,
  next: CompositionAudioClip
): CompositionTracks | null {
  if (
    previous.id.toLowerCase() !== next.id.toLowerCase() ||
    previous.resourceId.toLowerCase() !== next.resourceId.toLowerCase()
  )
    return null;
  const delta = next.startMs - previous.startMs;
  const trimmed =
    previous.sourceStartMs !== next.sourceStartMs ||
    previous.durationMs !== next.durationMs;
  if (!trimmed && !delta) return tracks;
  const updated: CompositionTracks = [];
  for (const track of tracks) {
    if (
      track.type !== 'SUBTITLE' ||
      track.narrationLink?.clipId.toLowerCase() !== previous.id.toLowerCase()
    ) {
      updated.push(track);
      continue;
    }
    if (!trimmed) {
      updated.push({
        ...track,
        items: track.items.map((item) => ({
          ...item,
          startMs: item.startMs + delta
        }))
      });
      continue;
    }
    const link = mergeCorrections(track.narrationLink, previous, track.items);
    if (!link || next.durationMs > link.durationMs - next.sourceStartMs)
      return null;
    updated.push({
      ...track,
      narrationLink: link,
      items: projectNarrationBlocks(link, next)
    });
  }
  return updated;
}
