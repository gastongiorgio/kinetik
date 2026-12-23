import type {
  CompositionAudioClip,
  CompositionSubtitleBlock,
  CompositionSubtitleWord,
  CompositionTracks,
  NarrationLink
} from '../compositions/composition-tracks.schema.js';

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
