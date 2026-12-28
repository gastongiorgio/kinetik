import {
  temporalCompositionDocumentSchema,
  type TemporalCompositionDocument
} from '../compositions/composition-document.schema.js';
import type {
  CompositionAudioClip,
  NarrationLink,
  CompositionSubtitleStyle
} from '../compositions/composition-tracks.schema.js';
import {
  narrationResultSchema,
  type NarrationResult
} from './narration-operation.schema.js';
import { projectNarrationBlocks } from './sync-narration-subtitles.js';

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

  const link: NarrationLink = {
    clipId: clip.id,
    resultId: result.id,
    ...source,
    groups: result.output.groups.map((group) => ({
      id: input.createId(),
      words: result.output.transcription.words
        .slice(group.startWordIndex, group.endWordIndexExclusive)
        .map(({ text, startMs, endMs }) => ({
          text,
          startMs,
          durationMs: endMs - startMs
        }))
    }))
  };
  const items = projectNarrationBlocks(link, clip);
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
        narrationLink: link,
        items
      }
    ]
  });
}
