import { describe, expect, it } from 'vitest';

import {
  isVoiceUseAllowed,
  speechSynthesisEngineSchema,
  speechSynthesisInputSchema,
  speechSynthesisResultSchema,
  synthesizedAudioSchema,
  voiceLocaleSchema,
  voiceProfileIdentitySchema,
  voiceProfileSchema,
  voiceProvenanceSchema,
  voiceReferenceSchema
} from '../../src/index.js';

const identity = { id: 'sample-voice', version: 1 };

const reference = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  checksum: 'a'.repeat(64),
  transcript: 'Este es un ejemplo de referencia vocal.'
};

const provenance = {
  type: 'SYNTHETIC',
  provider: 'Example provider',
  source: 'Example synthetic reference',
  privateEvaluationAllowed: true,
  commercialUseStatus: 'PENDING_VERIFICATION'
} as const;

const profile = {
  ...identity,
  name: 'Voz de prueba',
  gender: 'FEMALE',
  locale: 'es-419',
  reference,
  provenance
};

const input = {
  voiceProfile: identity,
  text: 'Una narración en español.\nEl porcentaje es del 12,5 %.',
  purpose: 'PRIVATE_EVALUATION'
};

const engine = {
  id: 'qwen3-tts',
  version: '1.0.0',
  model: 'example/model',
  modelRevision: 'example-revision',
  parameters: {
    seed: 42,
    threads: 8,
    dtype: 'float32',
    normalize: true,
    targetLufs: -16
  }
};

const audio = {
  checksum: 'b'.repeat(64),
  sizeBytes: 480044,
  metadata: {
    mediaType: 'AUDIO',
    format: 'WAV',
    durationMs: 10000,
    audioCodec: 'pcm_s16le',
    sampleRate: 24000,
    channels: 1
  }
};

const result = {
  input,
  reference: {
    id: reference.id,
    checksum: reference.checksum
  },
  provenance,
  engine,
  audio
};

describe('voice profile contracts', () => {
  it('accepts a versioned Latin American Spanish voice', () => {
    expect(voiceProfileSchema.parse(profile)).toEqual(profile);
  });

  it('accepts another version of the same identity', () => {
    expect(voiceProfileSchema.parse({ ...profile, version: 2 }).version).toBe(
      2
    );
  });

  it.each(['', '../voice', 'voice/name', 'Voice A', 'voice--sample'])(
    'rejects invalid voice identifiers: %s',
    (id) => {
      expect(
        voiceProfileIdentitySchema.safeParse({ ...identity, id }).success
      ).toBe(false);
    }
  );

  it.each([0, -1, 1.5, '1'])('rejects invalid versions: %s', (version) => {
    expect(
      voiceProfileIdentitySchema.safeParse({
        ...identity,
        version
      }).success
    ).toBe(false);
  });

  it.each(['es', 'es-419', 'es-AR', 'en-US', 'zh-Hant-TW'])(
    'accepts locale %s',
    (locale) => {
      expect(voiceLocaleSchema.parse(locale)).toBe(locale);
    }
  );

  it.each(['', 'Spanish', 'es_419', 'es-'])('rejects locale %s', (locale) => {
    expect(voiceLocaleSchema.safeParse(locale).success).toBe(false);
  });

  it('requires an identifiable reference and an exact checksum', () => {
    expect(
      voiceReferenceSchema.safeParse({
        ...reference,
        id: 'invalid'
      }).success
    ).toBe(false);

    expect(
      voiceReferenceSchema.safeParse({
        ...reference,
        checksum: 'x'.repeat(64)
      }).success
    ).toBe(false);

    expect(
      voiceReferenceSchema.safeParse({
        ...reference,
        checksum: 'a'.repeat(63)
      }).success
    ).toBe(false);

    expect(
      voiceReferenceSchema.safeParse({
        ...reference,
        path: 'reference.wav'
      }).success
    ).toBe(false);
  });

  it('rejects blank names and reference transcripts', () => {
    expect(
      voiceProfileSchema.safeParse({
        ...profile,
        name: '   '
      }).success
    ).toBe(false);

    expect(
      voiceReferenceSchema.safeParse({
        ...reference,
        transcript: '   '
      }).success
    ).toBe(false);
  });

  it('requires explicit permission information', () => {
    expect(
      voiceProvenanceSchema.safeParse({
        ...provenance,
        commercialUseStatus: undefined
      }).success
    ).toBe(false);
  });

  it('distinguishes private evaluation from commercial permission', () => {
    expect(isVoiceUseAllowed(provenance, 'PRIVATE_EVALUATION')).toBe(true);
    expect(isVoiceUseAllowed(provenance, 'COMMERCIAL')).toBe(false);

    expect(
      isVoiceUseAllowed(
        { ...provenance, commercialUseStatus: 'AUTHORIZED' },
        'COMMERCIAL'
      )
    ).toBe(true);

    expect(
      isVoiceUseAllowed(
        { ...provenance, commercialUseStatus: 'PROHIBITED' },
        'COMMERCIAL'
      )
    ).toBe(false);

    expect(
      isVoiceUseAllowed(
        { ...provenance, privateEvaluationAllowed: false },
        'PRIVATE_EVALUATION'
      )
    ).toBe(false);
  });
});

describe('speech synthesis contracts', () => {
  it('preserves internal whitespace, punctuation and Spanish characters', () => {
    expect(
      speechSynthesisInputSchema.parse({
        ...input,
        text: ` ${input.text} `
      })
    ).toEqual(input);
  });

  it.each(['', '   ', 'a'.repeat(10001)])(
    'rejects invalid narration text',
    (text) => {
      expect(
        speechSynthesisInputSchema.safeParse({
          ...input,
          text
        }).success
      ).toBe(false);
    }
  );

  it('accepts text up to the configured initial limit', () => {
    expect(
      speechSynthesisInputSchema.safeParse({
        ...input,
        text: 'a'.repeat(10000)
      }).success
    ).toBe(true);
  });

  it('requires an explicit purpose and profile version', () => {
    expect(
      speechSynthesisInputSchema.safeParse({
        voiceProfile: identity,
        text: input.text
      }).success
    ).toBe(false);

    expect(
      speechSynthesisInputSchema.safeParse({
        ...input,
        voiceProfile: { id: identity.id }
      }).success
    ).toBe(false);
  });

  it('rejects engine overrides and client-provided authorization', () => {
    expect(
      speechSynthesisInputSchema.safeParse({
        ...input,
        engine
      }).success
    ).toBe(false);

    expect(
      speechSynthesisInputSchema.safeParse({
        ...input,
        provenance
      }).success
    ).toBe(false);
  });

  it('accepts a complete synthesis result with inspected audio metadata', () => {
    expect(speechSynthesisResultSchema.parse(result)).toEqual(result);
  });

  it('rejects a commercial result with pending permission', () => {
    const parsed = speechSynthesisResultSchema.safeParse({
      ...result,
      input: { ...input, purpose: 'COMMERCIAL' }
    });

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(parsed.error.issues).toContainEqual(
        expect.objectContaining({ path: ['input', 'purpose'] })
      );
    }
  });

  it('accepts an explicitly authorized commercial result', () => {
    expect(
      speechSynthesisResultSchema.safeParse({
        ...result,
        input: { ...input, purpose: 'COMMERCIAL' },
        provenance: {
          ...provenance,
          commercialUseStatus: 'AUTHORIZED'
        }
      }).success
    ).toBe(true);
  });

  it('rejects a private result without private evaluation permission', () => {
    expect(
      speechSynthesisResultSchema.safeParse({
        ...result,
        provenance: {
          ...provenance,
          privateEvaluationAllowed: false
        }
      }).success
    ).toBe(false);
  });

  it('requires the effective model revision and serializable parameters', () => {
    expect(
      speechSynthesisEngineSchema.safeParse({
        ...engine,
        modelRevision: ''
      }).success
    ).toBe(false);

    expect(
      speechSynthesisEngineSchema.safeParse({
        ...engine,
        parameters: { seed: {} }
      }).success
    ).toBe(false);
  });

  it.each([
    { durationMs: 0 },
    { sampleRate: 0 },
    { channels: 0 },
    { format: 'MP3' },
    { mediaType: 'VIDEO' },
    { audioCodec: '' }
  ])('rejects invalid audio metadata: %j', (metadata) => {
    expect(
      synthesizedAudioSchema.safeParse({
        ...audio,
        metadata: {
          ...audio.metadata,
          ...metadata
        }
      }).success
    ).toBe(false);
  });

  it('rejects an empty file and invalid checksum', () => {
    expect(
      synthesizedAudioSchema.safeParse({
        ...audio,
        sizeBytes: 0
      }).success
    ).toBe(false);

    expect(
      synthesizedAudioSchema.safeParse({
        ...audio,
        checksum: 'invalid'
      }).success
    ).toBe(false);
  });

  it('does not expose storage paths in synthesis results', () => {
    expect(
      speechSynthesisResultSchema.safeParse({
        ...result,
        outputPath: 'output.wav'
      }).success
    ).toBe(false);

    expect(
      synthesizedAudioSchema.safeParse({
        ...audio,
        path: 'output.wav'
      }).success
    ).toBe(false);
  });
});
