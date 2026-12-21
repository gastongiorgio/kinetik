import { z } from 'zod';

import { compositionResourceChecksumSchema } from '../compositions/composition-resources.schema.js';
import { audioFileMetadataSchema } from '../resources/media-asset.schema.js';
import {
  isVoiceUseAllowed,
  voiceProfileIdentitySchema,
  voiceProvenanceSchema,
  voiceReferenceIdentitySchema,
  voiceUsePurposeSchema
} from './voice-profile.schema.js';

export const speechSynthesisInputSchema = z.strictObject({
  voiceProfile: voiceProfileIdentitySchema,
  text: z.string().trim().min(1).max(10000),
  purpose: voiceUsePurposeSchema
});

export const speechSynthesisEngineSchema = z.strictObject({
  id: z.string().trim().min(1).max(80),
  version: z.string().trim().min(1).max(120),
  model: z.string().trim().min(1).max(255),
  modelRevision: z.string().trim().min(1).max(120),
  parameters: z.record(
    z.string().min(1).max(80),
    z.union([z.string().max(500), z.number(), z.boolean(), z.null()])
  )
});

export const synthesizedAudioSchema = z.strictObject({
  checksum: compositionResourceChecksumSchema,
  sizeBytes: z.number().int().positive(),
  metadata: audioFileMetadataSchema.extend({
    format: z.literal('WAV')
  })
});

export const speechSynthesisResultSchema = z
  .strictObject({
    input: speechSynthesisInputSchema,
    reference: voiceReferenceIdentitySchema,
    provenance: voiceProvenanceSchema,
    engine: speechSynthesisEngineSchema,
    audio: synthesizedAudioSchema
  })
  .superRefine((result, ctx) => {
    if (!isVoiceUseAllowed(result.provenance, result.input.purpose)) {
      ctx.addIssue({
        code: 'custom',
        path: ['input', 'purpose'],
        message: 'Voice use is not authorized for the requested purpose.'
      });
    }
  });

export type SpeechSynthesisInput = z.infer<typeof speechSynthesisInputSchema>;
export type SpeechSynthesisEngine = z.infer<typeof speechSynthesisEngineSchema>;
export type SynthesizedAudio = z.infer<typeof synthesizedAudioSchema>;
export type SpeechSynthesisResult = z.infer<typeof speechSynthesisResultSchema>;
