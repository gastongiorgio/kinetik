import {
  subtitleSegmentationResultSchema,
  transcriptionResultSchema,
  type SubtitleSegmentationResult,
  type TranscriptionResult
} from '@kinetik/contracts';

import { segmentSubtitles } from './segment-subtitles.js';

// Incrementar cuando cambien las reglas que determinan los bloques.
export const SUBTITLE_SEGMENTATION_VERSION = '1';

export function segmentTranscription(
  transcription: TranscriptionResult
): SubtitleSegmentationResult {
  const validated = transcriptionResultSchema.parse(transcription);

  const groups = segmentSubtitles(validated.words);

  return subtitleSegmentationResultSchema.parse({
    transcription: validated,
    algorithmVersion: SUBTITLE_SEGMENTATION_VERSION,
    groups
  });
}
