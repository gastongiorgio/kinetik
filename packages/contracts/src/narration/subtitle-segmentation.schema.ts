import { z } from 'zod';

import {
  compositionDurationMsSchema,
  compositionStartMsSchema
} from '../compositions/composition-time.schema.js';
import { transcriptionResultSchema } from './transcription.schema.js';

export const subtitleGroupSchema = z
  .strictObject({
    text: z.string().trim().min(1),
    startMs: compositionStartMsSchema,
    endMs: compositionDurationMsSchema,
    startWordIndex: z.number().int().nonnegative(),
    endWordIndexExclusive: z.number().int().positive()
  })
  .superRefine((group, ctx) => {
    if (group.endMs <= group.startMs) {
      ctx.addIssue({
        code: 'custom',
        path: ['endMs'],
        message: 'Group end time must be greater than its start time.'
      });
    }

    if (group.endWordIndexExclusive <= group.startWordIndex) {
      ctx.addIssue({
        code: 'custom',
        path: ['endWordIndexExclusive'],
        message: 'Subtitle group must contain at least one word.'
      });
    }
  });

export const subtitleSegmentationResultSchema = z
  .strictObject({
    transcription: transcriptionResultSchema,
    algorithmVersion: z.string().trim().min(1).max(120),
    groups: z.array(subtitleGroupSchema).min(1)
  })
  .superRefine((result, ctx) => {
    const words = result.transcription.words;
    let nextWordIndex = 0;

    for (const [index, group] of result.groups.entries()) {
      if (group.startWordIndex !== nextWordIndex) {
        ctx.addIssue({
          code: 'custom',
          path: ['groups', index, 'startWordIndex'],
          message:
            'Groups must cover consecutive words without gaps or duplicates.'
        });
        continue;
      }

      if (
        !Number.isSafeInteger(group.startWordIndex) ||
        !Number.isSafeInteger(group.endWordIndexExclusive) ||
        group.startWordIndex < 0 ||
        group.startWordIndex >= words.length ||
        group.endWordIndexExclusive > words.length ||
        group.endWordIndexExclusive <= group.startWordIndex
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['groups', index, 'endWordIndexExclusive'],
          message: 'Group word range must remain within the transcription.'
        });
        continue;
      }

      const groupWords = words.slice(
        group.startWordIndex,
        group.endWordIndexExclusive
      );

      if (group.text !== groupWords.map((word) => word.text).join(' ')) {
        ctx.addIssue({
          code: 'custom',
          path: ['groups', index, 'text'],
          message:
            'Group text must match the corresponding transcription words.'
        });
      }

      if (group.startMs !== groupWords[0]!.startMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['groups', index, 'startMs'],
          message: 'Group must start at the first included word.'
        });
      }

      if (group.endMs !== groupWords[groupWords.length - 1]!.endMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['groups', index, 'endMs'],
          message: 'Group must end at the last included word.'
        });
      }

      nextWordIndex = group.endWordIndexExclusive;
    }

    if (nextWordIndex !== words.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['groups'],
        message: 'Subtitle groups must include every transcription word.'
      });
    }
  });

export type SubtitleGroup = z.infer<typeof subtitleGroupSchema>;
export type SubtitleSegmentationResult = z.infer<
  typeof subtitleSegmentationResultSchema
>;
