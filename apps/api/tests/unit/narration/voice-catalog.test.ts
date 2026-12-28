import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { VoiceProfile } from '@kinetik/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { VoiceCatalog } from '../../../src/narration/domain/voice-catalog.js';
import { builtinVoiceProfiles } from '../../../src/narration/infrastructure/builtin-voice-profiles.js';
import { LocalVoiceReferenceResolver } from '../../../src/narration/infrastructure/local-voice-reference-resolver.js';

const identity = { id: 'sample-voice', version: 1 };
const audio = Buffer.from('isolated voice reference');

const profile: VoiceProfile = {
  ...identity,
  name: 'Voz de prueba',
  gender: 'UNSPECIFIED',
  locale: 'es-419',
  reference: {
    id: '550e8400-e29b-41d4-a716-446655440000',
    checksum: createHash('sha256').update(audio).digest('hex'),
    transcript: 'Referencia vocal de prueba.'
  },
  provenance: {
    type: 'SYNTHETIC',
    provider: 'Test',
    source: 'Test fixture',
    privateEvaluationAllowed: true,
    commercialUseStatus: 'PENDING_VERIFICATION'
  }
};

describe('VoiceCatalog', () => {
  it('accepts the built-in profiles for private evaluation', () => {
    const catalog = new VoiceCatalog(builtinVoiceProfiles);

    expect(catalog.list('PRIVATE_EVALUATION')).toEqual([
      {
        id: 'alejandro',
        version: 1,
        name: 'Alejandro',
        gender: 'MALE',
        locale: 'es-419'
      },
      {
        id: 'valentina',
        version: 2,
        name: 'Valentina',
        gender: 'FEMALE',
        locale: 'es-419'
      }
    ]);
  });

  it('excludes experimental voices from commercial use', () => {
    const catalog = new VoiceCatalog(builtinVoiceProfiles);

    expect(catalog.list('COMMERCIAL')).toEqual([]);
  });

  it('rejects invalid profiles', () => {
    expect(() => new VoiceCatalog([{ ...profile, version: 0 }])).toThrow();
  });

  it('rejects duplicate profile identities', () => {
    expect(() => new VoiceCatalog([profile, profile])).toThrow(
      'DUPLICATE_VOICE_PROFILE'
    );
  });

  it('allows distinct versions of the same voice', () => {
    const catalog = new VoiceCatalog([profile, { ...profile, version: 2 }]);

    expect(
      catalog.resolve({ ...identity, version: 2 }, 'PRIVATE_EVALUATION').version
    ).toBe(2);
  });

  it('rejects unknown identities', () => {
    const catalog = new VoiceCatalog([profile]);

    expect(() =>
      catalog.resolve({ id: 'unknown', version: 1 }, 'PRIVATE_EVALUATION')
    ).toThrow('VOICE_PROFILE_NOT_FOUND');
  });

  it('does not substitute unavailable versions', () => {
    const catalog = new VoiceCatalog([profile]);

    expect(() =>
      catalog.resolve({ ...identity, version: 3 }, 'PRIVATE_EVALUATION')
    ).toThrow('VOICE_PROFILE_NOT_FOUND');
  });

  it('rejects unsafe identifiers', () => {
    const catalog = new VoiceCatalog([profile]);

    expect(() =>
      catalog.resolve({ id: '../outside', version: 1 }, 'PRIVATE_EVALUATION')
    ).toThrow();
  });

  it.each(['PENDING_VERIFICATION', 'PROHIBITED'] as const)(
    'rejects commercial use with status %s',
    (commercialUseStatus) => {
      const catalog = new VoiceCatalog([
        {
          ...profile,
          provenance: {
            ...profile.provenance,
            commercialUseStatus
          }
        }
      ]);

      expect(() => catalog.resolve(identity, 'COMMERCIAL')).toThrow(
        'VOICE_USE_NOT_ALLOWED'
      );
    }
  );

  it('allows expressly authorized commercial use', () => {
    const catalog = new VoiceCatalog([
      {
        ...profile,
        provenance: {
          ...profile.provenance,
          commercialUseStatus: 'AUTHORIZED'
        }
      }
    ]);

    expect(catalog.resolve(identity, 'COMMERCIAL').id).toBe(identity.id);
  });

  it('enforces private evaluation restrictions independently', () => {
    const catalog = new VoiceCatalog([
      {
        ...profile,
        provenance: {
          ...profile.provenance,
          privateEvaluationAllowed: false,
          commercialUseStatus: 'AUTHORIZED'
        }
      }
    ]);

    expect(() => catalog.resolve(identity, 'PRIVATE_EVALUATION')).toThrow(
      'VOICE_USE_NOT_ALLOWED'
    );
  });

  it('protects stored profiles from external mutations', () => {
    const catalog = new VoiceCatalog([profile]);
    const result = catalog.resolve(identity, 'PRIVATE_EVALUATION');

    result.provenance.commercialUseStatus = 'AUTHORIZED';

    expect(() => catalog.resolve(identity, 'COMMERCIAL')).toThrow(
      'VOICE_USE_NOT_ALLOWED'
    );
  });

  it('rejects unsupported purposes at runtime', () => {
    const catalog = new VoiceCatalog([profile]);

    expect(() => catalog.resolve(identity, 'UNKNOWN' as never)).toThrow();
  });
});

describe('LocalVoiceReferenceResolver', () => {
  let directory: string;
  let resolver: LocalVoiceReferenceResolver;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'kinetik-voice-'));

    resolver = new LocalVoiceReferenceResolver(
      new VoiceCatalog([profile]),
      directory
    );
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('rejects relative storage directories', () => {
    expect(
      () =>
        new LocalVoiceReferenceResolver(
          new VoiceCatalog([profile]),
          'relative-directory'
        )
    ).toThrow('INVALID_VOICE_REFERENCE_DIRECTORY');
  });

  it('returns verified audio without exposing physical paths', async () => {
    await writeFile(join(directory, 'sample-voice-v1.mp3'), audio);

    const result = await resolver.resolve(identity, 'PRIVATE_EVALUATION');

    expect(result.audio).toEqual(audio);
    expect(result.profile).toEqual(profile);
    expect(Object.keys(result).sort()).toEqual(['audio', 'profile']);
  });

  it('rejects missing references', async () => {
    await expect(
      resolver.resolve(identity, 'PRIVATE_EVALUATION')
    ).rejects.toThrow('VOICE_REFERENCE_NOT_FOUND');
  });

  it('rejects altered references', async () => {
    await writeFile(join(directory, 'sample-voice-v1.mp3'), 'altered');

    await expect(
      resolver.resolve(identity, 'PRIVATE_EVALUATION')
    ).rejects.toThrow('VOICE_REFERENCE_INTEGRITY_FAILED');
  });

  it('rejects empty references', async () => {
    await writeFile(join(directory, 'sample-voice-v1.mp3'), Buffer.alloc(0));

    await expect(
      resolver.resolve(identity, 'PRIVATE_EVALUATION')
    ).rejects.toThrow('VOICE_REFERENCE_INTEGRITY_FAILED');
  });

  it('rejects directories used as references', async () => {
    await mkdir(join(directory, 'sample-voice-v1.mp3'));

    await expect(
      resolver.resolve(identity, 'PRIVATE_EVALUATION')
    ).rejects.toThrow('VOICE_REFERENCE_UNREADABLE');
  });

  it('checks permissions before accessing storage', async () => {
    await expect(resolver.resolve(identity, 'COMMERCIAL')).rejects.toThrow(
      'VOICE_USE_NOT_ALLOWED'
    );
  });

  it('supports uppercase SHA-256 checksums', async () => {
    const uppercaseResolver = new LocalVoiceReferenceResolver(
      new VoiceCatalog([
        {
          ...profile,
          reference: {
            ...profile.reference,
            checksum: profile.reference.checksum.toUpperCase()
          }
        }
      ]),
      directory
    );

    await writeFile(join(directory, 'sample-voice-v1.mp3'), audio);

    const result = await uppercaseResolver.resolve(
      identity,
      'PRIVATE_EVALUATION'
    );

    expect(result.audio).toEqual(audio);
  });
});
