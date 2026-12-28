import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

import type { VoiceProfileIdentity, VoiceUsePurpose } from '@kinetik/contracts';

import { VoiceCatalog } from '../domain/voice-catalog.js';

export class LocalVoiceReferenceResolver {
  constructor(
    private readonly catalog: VoiceCatalog,
    private readonly directory: string
  ) {
    if (!isAbsolute(directory)) {
      throw new Error('INVALID_VOICE_REFERENCE_DIRECTORY');
    }
  }

  async resolve(identity: VoiceProfileIdentity, purpose: VoiceUsePurpose) {
    const profile = this.catalog.resolve(identity, purpose);

    const filename = `${profile.id}-v${profile.version}.mp3`;
    const filePath = join(this.directory, filename);

    let audio: Buffer;

    try {
      const information = await lstat(filePath);

      if (!information.isFile() || information.isSymbolicLink()) {
        throw new Error('INVALID_VOICE_REFERENCE');
      }

      audio = await readFile(filePath);
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new Error('VOICE_REFERENCE_NOT_FOUND', { cause: error });
      }

      throw new Error('VOICE_REFERENCE_UNREADABLE', { cause: error });
    }

    const checksum = createHash('sha256').update(audio).digest('hex');

    if (
      audio.length === 0 ||
      checksum !== profile.reference.checksum.toLowerCase()
    ) {
      throw new Error('VOICE_REFERENCE_INTEGRITY_FAILED');
    }

    return {
      profile,
      audio
    };
  }
}
