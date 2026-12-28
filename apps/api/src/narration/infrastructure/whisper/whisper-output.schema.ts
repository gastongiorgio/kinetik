import { z } from 'zod';

const whisperTokenSchema = z.object({
  text: z.string(),
  id: z.number().int(),
  t_dtw: z.number().int().optional()
});

const whisperSegmentSchema = z.object({
  text: z.string(),
  offsets: z.object({
    from: z.number().int(),
    to: z.number().int()
  }),
  tokens: z.array(whisperTokenSchema).optional()
});

export const whisperOutputSchema = z.object({
  transcription: z.array(whisperSegmentSchema)
});

export type WhisperSegment = z.infer<typeof whisperSegmentSchema>;
