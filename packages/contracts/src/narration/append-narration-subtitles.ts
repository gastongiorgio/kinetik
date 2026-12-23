import {
  temporalCompositionDocumentSchema,
  type TemporalCompositionDocument
} from '../compositions/composition-document.schema.js';
import type {
  CompositionAudioClip,
  CompositionSubtitleBlock,
  CompositionSubtitleStyle
} from '../compositions/composition-tracks.schema.js';
import {
  narrationResultSchema,
  type NarrationResult
} from './narration-operation.schema.js';
import type { SubtitleSegmentationResult } from './subtitle-segmentation.schema.js';

export interface AppendNarrationSubtitlesInput {
  productionId: string;
  composition: TemporalCompositionDocument;
  clipId: string;
  result: Extract<NarrationResult, { kind: 'SUBTITLE_GENERATION' }>;
  name: string;
  style: CompositionSubtitleStyle;
  createId: () => string;
}

function sameId(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function projectBlocks(
  output: SubtitleSegmentationResult,
  clip: CompositionAudioClip,
  createId: () => string
): CompositionSubtitleBlock[] {
  const blocks: CompositionSubtitleBlock[] = [];
  const from = clip.sourceStartMs;
  const to = from + clip.durationMs;
  for (const group of output.groups) {
    if (group.endMs <= from) continue;
    if (group.startMs >= to) break;
    // Half-open intervals exclude words that only touch the trim boundary.
    const words = output.transcription.words
      .slice(group.startWordIndex, group.endWordIndexExclusive)
      .filter((word) => word.startMs < to && word.endMs > from);
    if (!words.length) continue;

    const start = Math.max(from, words[0]!.startMs);
    const end = Math.min(to, words[words.length - 1]!.endMs);
    blocks.push({
      id: createId(),
      text: words.map((word) => word.text).join(' '),
      startMs: clip.startMs + (start - from),
      durationMs: end - start,
      words: words.map((word) => {
        const visibleStart = Math.max(from, word.startMs);
        return {
          text: word.text,
          startMs: visibleStart - start,
          durationMs: Math.min(to, word.endMs) - visibleStart
        };
      })
    });
  }
  return blocks;
}

/** Return a new draft document without replacing manually edited tracks. */
export function appendNarrationSubtitles(
  input: AppendNarrationSubtitlesInput
): TemporalCompositionDocument {
  const result = narrationResultSchema.parse(input.result);
  if (
    result.kind !== 'SUBTITLE_GENERATION' ||
    !sameId(input.productionId, result.productionId)
  ) {
    throw new Error('Incompatible subtitle result for this production');
  }
  const document = temporalCompositionDocumentSchema.parse(input.composition);
  let clip: CompositionAudioClip | undefined;
  for (const track of document.tracks) {
    if (track.type !== 'AUDIO' || track.purpose !== 'NARRATION') continue;
    clip = track.items.find((item) => sameId(item.id, input.clipId));
    if (clip) break;
  }
  if (!clip) throw new Error('Narration clip not found');

  const { resourceId } = clip;
  const resource = document.resources.find((item) =>
    sameId(item.id, resourceId)
  );
  const { source } = result.output.transcription;
  if (
    resource?.mediaType !== 'AUDIO' ||
    !resource.assetFileId ||
    !sameId(resource.assetFileId, source.assetFileId) ||
    resource.checksum.toLowerCase() !== source.checksum.toLowerCase() ||
    (resource.durationMs !== null &&
      resource.durationMs !== source.durationMs) ||
    clip.sourceStartMs + clip.durationMs > source.durationMs
  ) {
    throw new Error('Subtitle source does not match the narration clip');
  }

  const items = projectBlocks(result.output, clip, input.createId);
  if (!items.length)
    throw new Error('No transcribed words in the narration clip');
  return temporalCompositionDocumentSchema.parse({
    ...document,
    tracks: [
      ...document.tracks,
      {
        type: 'SUBTITLE',
        id: input.createId(),
        enabled: true,
        name: input.name,
        style: input.style,
        items
      }
    ]
  });
}
