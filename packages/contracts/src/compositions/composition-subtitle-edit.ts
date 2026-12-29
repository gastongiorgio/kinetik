import type { CompositionSubtitleWord } from './composition-tracks.schema.js';

interface Anchor {
  old: number;
  next: number;
}

function end(word: CompositionSubtitleWord): number {
  return word.startMs + word.durationMs;
}

// Match unchanged words monotonically, including repetitions. Bound the work
// for unusually long user input; the common prefix and suffix still survive.
function findAnchors(
  words: CompositionSubtitleWord[],
  tokens: string[]
): Anchor[] {
  const anchors: Anchor[] = [];
  let prefix = 0;
  while (
    prefix < words.length &&
    prefix < tokens.length &&
    words[prefix]!.text === tokens[prefix]
  ) {
    anchors.push({ old: prefix, next: prefix });
    prefix++;
  }
  let oldEnd = words.length;
  let nextEnd = tokens.length;
  while (
    oldEnd > prefix &&
    nextEnd > prefix &&
    words[oldEnd - 1]!.text === tokens[nextEnd - 1]
  ) {
    oldEnd--;
    nextEnd--;
  }
  const rows = oldEnd - prefix + 1;
  const cols = nextEnd - prefix + 1;
  if (rows * cols <= 1_000_000) {
    const lcs = new Uint32Array(rows * cols);
    for (let i = rows - 2; i >= 0; i--) {
      for (let j = cols - 2; j >= 0; j--) {
        const k = i * cols + j;
        lcs[k] =
          words[prefix + i]!.text === tokens[prefix + j]
            ? 1 + lcs[k + cols + 1]!
            : Math.max(lcs[k + cols]!, lcs[k + 1]!);
      }
    }
    let i = 0;
    let j = 0;
    while (i < rows - 1 && j < cols - 1) {
      if (words[prefix + i]!.text === tokens[prefix + j]) {
        anchors.push({ old: prefix + i++, next: prefix + j++ });
      } else if (lcs[(i + 1) * cols + j]! >= lcs[i * cols + j + 1]!) {
        i++;
      } else {
        j++;
      }
    }
  }
  for (let i = oldEnd; i < words.length; i++) {
    anchors.push({ old: i, next: nextEnd + i - oldEnd });
  }
  return anchors;
}

function distribute(
  tokens: string[],
  from: number,
  to: number
): CompositionSubtitleWord[] {
  const lengths = tokens.map((token) => Array.from(token).length);
  const weight = lengths.reduce((sum, length) => sum + length, 0);
  const remaining = to - from - tokens.length;
  let cumulative = 0;
  let start = from;
  return tokens.map((text, i) => {
    cumulative += lengths[i]!;
    const stop =
      i === tokens.length - 1
        ? to
        : from + i + 1 + Math.floor(remaining * (cumulative / weight));
    const word = { text, startMs: start, durationMs: stop - start };
    start = stop;
    return word;
  });
}

/**
 * Correct timed words without changing their outer interval. Exact anchors
 * retain their timings unless a neighboring insertion or boundary deletion
 * needs their interval. New timings are estimates, not a fresh alignment.
 * Null means even the available integer milliseconds cannot fit the words.
 */
export function retimeSubtitleWords(
  words: CompositionSubtitleWord[],
  tokens: string[]
): CompositionSubtitleWord[] | null {
  if (!tokens.length || tokens.some((token) => !token.trim())) return null;
  if (!words.length) return [];
  const from = words[0]!.startMs;
  const to = end(words[words.length - 1]!);
  if (tokens.length > to - from) return null;

  const anchors: Anchor[] = [
    { old: -1, next: -1 },
    ...findAnchors(words, tokens),
    { old: words.length, next: tokens.length }
  ];
  const leftEdge = (anchor: Anchor) =>
    anchor.old < 0 ? from : end(words[anchor.old]!);
  const rightEdge = (anchor: Anchor) =>
    anchor.old === words.length ? to : words[anchor.old]!.startMs;

  // Release a neighboring anchor only when its interval is needed. At the
  // outer boundaries a deletion also needs a neighbor to preserve the extent.
  for (let i = 0; i < anchors.length - 1;) {
    const left = anchors[i]!;
    const right = anchors[i + 1]!;
    const count = right.next - left.next - 1;
    const removed = right.old - left.old - 1;
    const boundaryDeletion =
      !count && removed > 0 && (i === 0 || i === anchors.length - 2);
    if (boundaryDeletion || count > rightEdge(right) - leftEdge(left)) {
      if (i + 1 < anchors.length - 1) {
        anchors.splice(i + 1, 1);
      } else if (i > 0) {
        anchors.splice(i--, 1);
      } else {
        return null;
      }
    } else {
      i++;
    }
  }

  const result: CompositionSubtitleWord[] = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const left = anchors[i]!;
    const right = anchors[i + 1]!;
    const changed = tokens.slice(left.next + 1, right.next);
    const previous = words.slice(left.old + 1, right.old);
    if (changed.length && changed.length === previous.length) {
      previous.forEach((word, j) =>
        result.push({ ...word, text: changed[j]! })
      );
    } else if (changed.length) {
      let start = previous[0]?.startMs ?? leftEdge(left);
      let stop = previous.length
        ? end(previous[previous.length - 1]!)
        : rightEdge(right);
      if (stop - start < changed.length) {
        start = leftEdge(left);
        stop = rightEdge(right);
      }
      for (const word of distribute(changed, start, stop)) result.push(word);
    }
    if (right.old < words.length) result.push({ ...words[right.old]! });
  }
  return result;
}
