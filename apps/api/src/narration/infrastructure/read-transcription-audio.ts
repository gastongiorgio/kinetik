import { open } from 'node:fs/promises';
import type { LocalMediaFileStorage } from '../../resources/infrastructure/storage/local-media-file-storage.js';
import { TranscriptionError } from '../application/ports/audio-transcriber.js';
import type { ReadTranscriptionAudio } from '../application/use-cases/generate-subtitles.use-case.js';

export function createTranscriptionAudioReader(
  storage: Pick<LocalMediaFileStorage, 'getManagedPath'>
): ReadTranscriptionAudio {
  return async (storageKey, sizeBytes, signal) => {
    signal?.throwIfAborted();
    if (
      !Number.isSafeInteger(sizeBytes) ||
      sizeBytes <= 0 ||
      sizeBytes > 512 * 1024 * 1024
    )
      throw new TranscriptionError('SOURCE_UNAVAILABLE');
    try {
      const path = await storage.getManagedPath(storageKey);
      signal?.throwIfAborted();
      const handle = await open(path, 'r');
      try {
        const stat = await handle.stat();
        if (!stat.isFile() || stat.size !== sizeBytes)
          throw new Error('Unexpected audio file size');
        const audio = await handle.readFile({ signal });
        if (audio.length !== sizeBytes)
          throw new Error('Audio changed during read');
        return audio;
      } finally {
        await handle.close();
      }
    } catch (cause) {
      signal?.throwIfAborted();
      throw new TranscriptionError('SOURCE_UNAVAILABLE', { cause });
    }
  };
}
