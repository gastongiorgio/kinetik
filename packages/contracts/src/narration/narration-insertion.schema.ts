import { z } from 'zod';
import { compositionResourceChecksumSchema } from '../compositions/composition-resources.schema.js';
import { compositionAudioGainSchema } from '../compositions/composition-temporal-elements.schema.js';
import {
  compositionDurationMsSchema,
  compositionStartMsSchema,
  isCompositionTimeRangeSafe
} from '../compositions/composition-time.schema.js';
import {
  transcriptionLanguageSchema,
  transcriptionMethodSchema
} from './transcription.schema.js';

const sourceShape = {
  audioAssetId: z.uuid(),
  assetFileId: z.uuid(),
  checksum: compositionResourceChecksumSchema
};

export const narrationInsertionOriginSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...sourceShape,
    kind: z.literal('SPEECH_SYNTHESIS'),
    speechResultId: z.uuid()
  }),
  z.strictObject({ ...sourceShape, kind: z.literal('IMPORTED_AUDIO') })
]);
export const narrationInsertionSubtitlesSchema = z.discriminatedUnion(
  'enabled',
  [
    z.strictObject({ enabled: z.literal(false) }),
    z.strictObject({
      enabled: z.literal(true),
      resultId: z.uuid(),
      language: transcriptionLanguageSchema,
      method: transcriptionMethodSchema,
      pause: z.union([z.literal('AUTO'), compositionStartMsSchema])
    })
  ]
);

const fragmentSchema = z
  .strictObject({
    clipId: z.uuid(),
    trackId: z.uuid(),
    startMs: compositionStartMsSchema,
    sourceStartMs: compositionStartMsSchema,
    durationMs: compositionDurationMsSchema,
    gain: compositionAudioGainSchema,
    trackEnabled: z.boolean()
  })
  .superRefine((clip, ctx) => {
    for (const key of ['startMs', 'sourceStartMs'] as const) {
      if (!isCompositionTimeRangeSafe(clip[key], clip.durationMs))
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message:
            'Narration fragment time range exceeds the safe integer range.'
        });
    }
  });

const subtitleReferenceSchema = z.strictObject({
  trackId: z.uuid(),
  clipId: z.uuid(),
  // SHA-256 of the versioned link and block projection, excluding style.
  contentChecksum: compositionResourceChecksumSchema
});

export const narrationInsertionSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    narrationInsertionId: z.uuid(),
    origin: narrationInsertionOriginSchema,
    subtitles: narrationInsertionSubtitlesSchema,
    placementStartMs: compositionStartMsSchema,
    baseline: z.strictObject({
      fragments: z.array(fragmentSchema).min(1),
      subtitleTracks: z.array(subtitleReferenceSchema)
    })
  })
  .superRefine((record, ctx) => {
    const clips = new Set<string>();
    const subtitleTracks = new Set<string>();
    for (const [index, clip] of record.baseline.fragments.entries()) {
      const key = clip.clipId.toLowerCase();
      if (clips.has(key))
        ctx.addIssue({
          code: 'custom',
          path: ['baseline', 'fragments', index, 'clipId'],
          message: 'Duplicate baseline clip identifier.'
        });
      clips.add(key);
      if (clip.startMs < record.placementStartMs)
        ctx.addIssue({
          code: 'custom',
          path: ['baseline', 'fragments', index, 'startMs'],
          message: 'Baseline fragment precedes the original placement.'
        });
    }
    for (const [index, track] of record.baseline.subtitleTracks.entries()) {
      const key = track.trackId.toLowerCase();
      if (subtitleTracks.has(key))
        ctx.addIssue({
          code: 'custom',
          path: ['baseline', 'subtitleTracks', index, 'trackId'],
          message: 'Duplicate baseline subtitle track identifier.'
        });
      subtitleTracks.add(key);
      if (!clips.has(track.clipId.toLowerCase()))
        ctx.addIssue({
          code: 'custom',
          path: ['baseline', 'subtitleTracks', index, 'clipId'],
          message: 'Baseline subtitles must reference a baseline fragment.'
        });
    }
    if (record.subtitles.enabled !== record.baseline.subtitleTracks.length > 0)
      ctx.addIssue({
        code: 'custom',
        path: ['baseline', 'subtitleTracks'],
        message:
          'Baseline subtitle references must match the original subtitle option.'
      });
  });

export const narrationInsertionsSchema = z
  .array(narrationInsertionSchema)
  .superRefine((records, ctx) => {
    const ids = new Set<string>();
    for (const [index, record] of records.entries()) {
      const key = record.narrationInsertionId.toLowerCase();
      if (ids.has(key))
        ctx.addIssue({
          code: 'custom',
          path: [index, 'narrationInsertionId'],
          message: 'Duplicate narration insertion record.'
        });
      ids.add(key);
    }
  });

export type NarrationInsertionOrigin = z.infer<
  typeof narrationInsertionOriginSchema
>;
export type NarrationInsertionSubtitles = z.infer<
  typeof narrationInsertionSubtitlesSchema
>;
export type NarrationInsertion = z.infer<typeof narrationInsertionSchema>;
