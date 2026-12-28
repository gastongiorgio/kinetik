import { z } from 'zod';

import { compositionResourceChecksumSchema } from '../compositions/composition-resources.schema.js';

export const voiceProfileIdentitySchema = z.strictObject({
  id: z
    .string()
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  version: z.number().int().positive()
});

export const voiceLocaleSchema = z
  .string()
  .regex(/^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-(?:[A-Z]{2}|[0-9]{3}))?$/);

export const voiceReferenceIdentitySchema = z.strictObject({
  id: z.uuid(),
  checksum: compositionResourceChecksumSchema
});

export const voiceReferenceSchema = voiceReferenceIdentitySchema.extend({
  transcript: z.string().trim().min(1).max(10000)
});

export const voiceCommercialUseStatusSchema = z.enum([
  'PENDING_VERIFICATION',
  'AUTHORIZED',
  'PROHIBITED'
]);

export const voiceProvenanceSchema = z.strictObject({
  type: z.enum(['SYNTHETIC', 'RECORDED']),
  provider: z.string().trim().min(1).max(120).nullable(),
  source: z.string().trim().min(1).max(500),
  privateEvaluationAllowed: z.boolean(),
  commercialUseStatus: voiceCommercialUseStatusSchema
});

export const voiceUsePurposeSchema = z.enum([
  'PRIVATE_EVALUATION',
  'COMMERCIAL'
]);

export const voiceProfileSchema = voiceProfileIdentitySchema.extend({
  name: z.string().trim().min(1).max(120),
  gender: z.enum(['MALE', 'FEMALE', 'UNSPECIFIED']),
  locale: voiceLocaleSchema,
  reference: voiceReferenceSchema,
  provenance: voiceProvenanceSchema
});

export type VoiceProfileIdentity = z.infer<typeof voiceProfileIdentitySchema>;
export type VoiceLocale = z.infer<typeof voiceLocaleSchema>;
export type VoiceReferenceIdentity = z.infer<
  typeof voiceReferenceIdentitySchema
>;
export type VoiceReference = z.infer<typeof voiceReferenceSchema>;
export type VoiceCommercialUseStatus = z.infer<
  typeof voiceCommercialUseStatusSchema
>;
export type VoiceProvenance = z.infer<typeof voiceProvenanceSchema>;
export type VoiceUsePurpose = z.infer<typeof voiceUsePurposeSchema>;
export type VoiceProfile = z.infer<typeof voiceProfileSchema>;

export function isVoiceUseAllowed(
  provenance: VoiceProvenance,
  purpose: VoiceUsePurpose
): boolean {
  return purpose === 'COMMERCIAL'
    ? provenance.commercialUseStatus === 'AUTHORIZED'
    : provenance.privateEvaluationAllowed;
}
