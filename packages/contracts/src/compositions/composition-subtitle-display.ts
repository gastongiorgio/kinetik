import type {
  CompositionSubtitleStyle,
  CompositionSubtitleWord
} from './composition-tracks.schema.js';

export const DEFAULT_SUBTITLE_HIGHLIGHT_COLOR = '#FACC15';

type SubtitleText = {
  readonly text: string;
  readonly words: readonly Pick<CompositionSubtitleWord, 'text'>[];
};

export interface CompositionSubtitleDisplay {
  readonly text: string;
  readonly highlight?: {
    readonly start: number;
    readonly end: number;
    readonly color: string;
  };
}

// Only use word timing when it describes the visible, possibly corrected text.
export function hasMatchingSubtitleWords(block: SubtitleText): boolean {
  return (
    block.words.length > 0 &&
    block.words.map((word) => word.text).join(' ') === block.text
  );
}

/** Shared presentation rule for preview and future rendering. No timing is modified. */
export function getCompositionSubtitleDisplay(
  block: SubtitleText,
  style: Pick<CompositionSubtitleStyle, 'presentation' | 'highlightColor'>,
  activeWordIndex: number | null
): CompositionSubtitleDisplay {
  const presentation = style.presentation ?? 'CLASSIC';
  if (presentation === 'CLASSIC' || !hasMatchingSubtitleWords(block)) {
    return { text: block.text };
  }
  const active =
    activeWordIndex === null ? undefined : block.words[activeWordIndex];
  if (presentation === 'WORD_BY_WORD') return { text: active?.text ?? '' };
  if (!active || activeWordIndex === null) return { text: block.text };

  const start = block.words
    .slice(0, activeWordIndex)
    .reduce((length, word) => length + word.text.length + 1, 0);
  return {
    text: block.text,
    highlight: {
      start,
      end: start + active.text.length,
      color: style.highlightColor ?? DEFAULT_SUBTITLE_HIGHLIGHT_COLOR
    }
  };
}
