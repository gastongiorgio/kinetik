import { z } from 'zod';
import { compositionResourceChecksumSchema } from './composition-resources.schema.js';

import {
  compositionDurationMsSchema,
  compositionStartMsSchema,
  isCompositionTimeRangeSafe
} from './composition-time.schema.js';

import { compositionAudioGainSchema } from './composition-temporal-elements.schema.js';

import { compositionTemporalLayerSchema } from './composition-structure.schema.js';

import { compositionSafeAreaPolicySchema } from './composition-safe-area.schema.js';

import {
  compositionColorSchema,
  compositionTextPropertiesSchema,
  compositionTransformSchema
} from './composition-visual-elements.schema.js';

const compositionTrackNameSchema = z
  .string()
  .min(1)
  .max(120)
  .refine((value) => value.trim().length > 0, {
    message: 'Track name must not be blank.'
  });

const compositionSubtitleTextSchema = z
  .string()
  .refine((value) => value.trim().length > 0, {
    message: 'Subtitle text must not be blank.'
  });

const compositionTrackShape = {
  id: z.uuid(),
  name: compositionTrackNameSchema,
  enabled: z.boolean()
};

export const compositionAudioPurposeSchema = z.enum([
  'NARRATION',
  'MUSIC',
  'SOUND_EFFECT'
]);

export const compositionAudioClipSchema = z
  .strictObject({
    id: z.uuid(),
    resourceId: z.uuid(),
    // Stable across cuts. Older drafts have no reliable insertion identity.
    narrationInsertionId: z.uuid().optional(),
    startMs: compositionStartMsSchema,
    durationMs: compositionDurationMsSchema,
    sourceStartMs: compositionStartMsSchema,
    gain: compositionAudioGainSchema
  })
  .superRefine((clip, ctx) => {
    if (!isCompositionTimeRangeSafe(clip.startMs, clip.durationMs)) {
      ctx.addIssue({
        code: 'custom',
        path: ['durationMs'],
        message: 'Audio clip time range exceeds the safe integer range.'
      });
    }

    if (!isCompositionTimeRangeSafe(clip.sourceStartMs, clip.durationMs)) {
      ctx.addIssue({
        code: 'custom',
        path: ['sourceStartMs'],
        message: 'Audio source time range exceeds the safe integer range.'
      });
    }
  });

export const compositionAudioTrackSchema = z
  .strictObject({
    ...compositionTrackShape,
    type: z.literal('AUDIO'),
    purpose: compositionAudioPurposeSchema,
    items: z.array(compositionAudioClipSchema)
  })
  .superRefine((track, ctx) => {
    if (track.purpose === 'NARRATION') return;
    for (const [index, clip] of track.items.entries()) {
      if (clip.narrationInsertionId !== undefined)
        ctx.addIssue({
          code: 'custom',
          path: ['items', index, 'narrationInsertionId'],
          message:
            'Only narration clips can carry a narration insertion identifier.'
        });
    }
  });

export const compositionSubtitleWordSchema = z.strictObject({
  text: compositionSubtitleTextSchema,
  startMs: compositionStartMsSchema,
  durationMs: compositionDurationMsSchema
});

export const compositionSubtitleBlockSchema = z
  .strictObject({
    id: z.uuid(),
    text: compositionSubtitleTextSchema,
    startMs: compositionStartMsSchema,
    durationMs: compositionDurationMsSchema,
    words: z.array(compositionSubtitleWordSchema)
  })
  .superRefine((block, ctx) => {
    if (!isCompositionTimeRangeSafe(block.startMs, block.durationMs)) {
      ctx.addIssue({
        code: 'custom',
        path: ['durationMs'],
        message: 'Subtitle block time range exceeds the safe integer range.'
      });
    }

    let previousEndMs = 0;

    for (const [index, word] of block.words.entries()) {
      if (word.startMs < previousEndMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['words', index, 'startMs'],
          message: 'Subtitle words must be ordered and must not overlap.'
        });
      }

      if (
        word.startMs >= block.durationMs ||
        word.durationMs > block.durationMs - word.startMs
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['words', index, 'durationMs'],
          message: 'Subtitle word must remain within the block duration.'
        });
      }

      if (isCompositionTimeRangeSafe(word.startMs, word.durationMs)) {
        previousEndMs = Math.max(previousEndMs, word.startMs + word.durationMs);
      }
    }
  });

export const compositionSubtitlePresentationSchema = z.enum([
  'CLASSIC',
  'KARAOKE',
  'WORD_BY_WORD'
]);

export const compositionSubtitleStyleSchema = z.strictObject({
  transform: compositionTransformSchema,
  opacity: z.number().min(0).max(1),
  safeAreaPolicy: compositionSafeAreaPolicySchema.optional(),
  presentation: compositionSubtitlePresentationSchema.optional(),
  highlightColor: compositionColorSchema.optional(),
  textStyle: compositionTextPropertiesSchema.omit({
    text: true
  })
});

// Source times stay independent of the visible clip, even after a trim.
export const narrationLinkSchema = z
  .strictObject({
    clipId: z.uuid(),
    resultId: z.uuid(),
    assetFileId: z.uuid(),
    checksum: compositionResourceChecksumSchema,
    durationMs: compositionDurationMsSchema,
    groups: z
      .array(
        z.strictObject({
          id: z.uuid(),
          words: z.array(compositionSubtitleWordSchema).min(1)
        })
      )
      .min(1)
  })
  .superRefine((link, ctx) => {
    let previousEnd = 0;
    const ids = new Set<string>();
    for (const [i, group] of link.groups.entries()) {
      const key = group.id.toLowerCase();
      if (ids.has(key))
        ctx.addIssue({
          code: 'custom',
          path: ['groups', i, 'id'],
          message: 'Duplicate source group identifier.'
        });
      ids.add(key);
      for (const [j, word] of group.words.entries()) {
        if (
          word.startMs < previousEnd ||
          word.durationMs > link.durationMs - word.startMs
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['groups', i, 'words', j],
            message: 'Source words must be ordered and within the audio.'
          });
        }
        previousEnd = word.startMs + word.durationMs;
      }
    }
  });

export type NarrationLink = z.infer<typeof narrationLinkSchema>;

export const compositionSubtitleTrackSchema = z
  .strictObject({
    ...compositionTrackShape,
    type: z.literal('SUBTITLE'),
    style: compositionSubtitleStyleSchema,
    narrationLink: narrationLinkSchema.optional(),
    items: z.array(compositionSubtitleBlockSchema)
  })
  .superRefine((track, ctx) => {
    let previousEndMs = 0;

    for (const [index, block] of track.items.entries()) {
      if (block.startMs < previousEndMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['items', index, 'startMs'],
          message:
            'Subtitle blocks must be ordered and must not overlap within a track.'
        });
      }

      if (isCompositionTimeRangeSafe(block.startMs, block.durationMs)) {
        previousEndMs = Math.max(
          previousEndMs,
          block.startMs + block.durationMs
        );
      }
    }
  });

export const compositionOverlayTrackSchema = z.strictObject({
  ...compositionTrackShape,
  type: z.literal('OVERLAY'),
  items: z.array(compositionTemporalLayerSchema)
});

export const compositionTrackSchema = z.discriminatedUnion('type', [
  compositionAudioTrackSchema,
  compositionSubtitleTrackSchema,
  compositionOverlayTrackSchema
]);

export const compositionTracksSchema = z
  .array(compositionTrackSchema)
  .superRefine((tracks, ctx) => {
    const seenIds = new Set<string>();
    const narrationResources = new Map<string, string>();

    function registerId(id: string, path: (string | number)[]): void {
      const normalizedId = id.toLowerCase();

      if (seenIds.has(normalizedId)) {
        ctx.addIssue({
          code: 'custom',
          path,
          message: 'Track and track item identifiers must be unique.'
        });

        return;
      }

      seenIds.add(normalizedId);
    }

    for (const [trackIndex, track] of tracks.entries()) {
      registerId(track.id, [trackIndex, 'id']);
      if (track.type === 'AUDIO' && track.purpose === 'NARRATION') {
        for (const [index, clip] of track.items.entries()) {
          const key = clip.narrationInsertionId?.toLowerCase();
          if (!key) continue;
          const resource = clip.resourceId.toLowerCase();
          const previous = narrationResources.get(key);
          if (previous && previous !== resource) {
            ctx.addIssue({
              code: 'custom',
              path: [trackIndex, 'items', index, 'narrationInsertionId'],
              message:
                'A narration insertion must reference a single audio resource.'
            });
          } else narrationResources.set(key, resource);
        }
      }

      if (track.type === 'OVERLAY') {
        for (const [itemIndex, item] of track.items.entries()) {
          registerId(item.element.id, [
            trackIndex,
            'items',
            itemIndex,
            'element',
            'id'
          ]);
        }
      } else {
        for (const [itemIndex, item] of track.items.entries()) {
          registerId(item.id, [trackIndex, 'items', itemIndex, 'id']);
        }
      }
    }
  });

export type CompositionAudioPurpose = z.infer<
  typeof compositionAudioPurposeSchema
>;

export type CompositionAudioClip = z.infer<typeof compositionAudioClipSchema>;

export type CompositionAudioTrack = z.infer<typeof compositionAudioTrackSchema>;

export type CompositionSubtitleWord = z.infer<
  typeof compositionSubtitleWordSchema
>;

export type CompositionSubtitleBlock = z.infer<
  typeof compositionSubtitleBlockSchema
>;

export type CompositionSubtitleStyle = z.infer<
  typeof compositionSubtitleStyleSchema
>;

export type CompositionSubtitlePresentation = z.infer<
  typeof compositionSubtitlePresentationSchema
>;

export type CompositionSubtitleTrack = z.infer<
  typeof compositionSubtitleTrackSchema
>;

export type CompositionOverlayTrack = z.infer<
  typeof compositionOverlayTrackSchema
>;

export type CompositionTrack = z.infer<typeof compositionTrackSchema>;

export type CompositionTracks = z.infer<typeof compositionTracksSchema>;

export type CompositionTrackType = CompositionTrack['type'];
