import {
  isVoiceUseAllowed,
  voiceProfileIdentitySchema,
  voiceProfileSchema,
  voiceUsePurposeSchema,
  type VoiceProfile,
  type VoiceProfileIdentity,
  type VoiceUsePurpose
} from '@kinetik/contracts';

export class VoiceCatalog {
  private readonly profiles = new Map<string, VoiceProfile>();

  constructor(profiles: readonly VoiceProfile[]) {
    for (const candidate of profiles) {
      const profile = voiceProfileSchema.parse(candidate);
      const key = this.key(profile);

      if (this.profiles.has(key)) {
        throw new Error('DUPLICATE_VOICE_PROFILE');
      }

      this.profiles.set(key, profile);
    }
  }

  list(purpose: VoiceUsePurpose) {
    const validatedPurpose = voiceUsePurposeSchema.parse(purpose);

    return [...this.profiles.values()]
      .filter((profile) =>
        isVoiceUseAllowed(profile.provenance, validatedPurpose)
      )
      .map(({ id, version, name, gender, locale }) => ({
        id,
        version,
        name,
        gender,
        locale
      }));
  }

  resolve(
    identity: VoiceProfileIdentity,
    purpose: VoiceUsePurpose
  ): VoiceProfile {
    const validatedIdentity = voiceProfileIdentitySchema.parse(identity);
    const validatedPurpose = voiceUsePurposeSchema.parse(purpose);

    const profile = this.profiles.get(this.key(validatedIdentity));

    if (!profile) {
      throw new Error('VOICE_PROFILE_NOT_FOUND');
    }

    if (!isVoiceUseAllowed(profile.provenance, validatedPurpose)) {
      throw new Error('VOICE_USE_NOT_ALLOWED');
    }

    return structuredClone(profile);
  }

  private key(identity: VoiceProfileIdentity): string {
    return `${identity.id}:${identity.version}`;
  }
}
