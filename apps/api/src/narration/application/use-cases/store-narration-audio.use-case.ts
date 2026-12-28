import { Readable } from 'node:stream';
import { isDeepStrictEqual } from 'node:util';

import {
  speechSynthesisResultSchema,
  type MediaAssetScope,
  type VoiceProfile
} from '@kinetik/contracts';

import type { MediaAssetsService } from '../../../resources/application/media-assets.service.js';

import type { MediaAsset } from '../../../resources/domain/media-asset.js';

import type { VoiceCatalog } from '../../domain/voice-catalog.js';

import {
  SpeechSynthesisError,
  type SynthesizedSpeech
} from '../ports/speech-synthesizer.js';

export interface StoreNarrationAudioInput {
  name: string;
  scope: MediaAssetScope;
  speech: SynthesizedSpeech;
}

export class StoreNarrationAudioUseCase {
  constructor(
    private readonly catalog: VoiceCatalog,
    private readonly resources: Pick<MediaAssetsService, 'storeGeneratedAudio'>
  ) {}

  async execute(
    input: StoreNarrationAudioInput,
    signal?: AbortSignal
  ): Promise<MediaAsset> {
    signal?.throwIfAborted();

    const parsed = speechSynthesisResultSchema.safeParse(input.speech.output);

    if (!parsed.success) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE', {
        cause: parsed.error
      });
    }

    const output = parsed.data;
    const audio = input.speech.audio;

    if (
      !Buffer.isBuffer(audio) ||
      audio.length === 0 ||
      audio.length !== output.audio.sizeBytes
    ) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }

    let profile: VoiceProfile;

    try {
      profile = this.catalog.resolve(
        output.input.voiceProfile,
        output.input.purpose
      );
    } catch (error) {
      if (error instanceof Error && error.message === 'VOICE_USE_NOT_ALLOWED') {
        throw new SpeechSynthesisError('VOICE_NOT_AUTHORIZED', {
          cause: error
        });
      }

      throw new SpeechSynthesisError('SOURCE_UNAVAILABLE', {
        cause: error
      });
    }

    if (
      profile.reference.id !== output.reference.id ||
      profile.reference.checksum.toLowerCase() !==
        output.reference.checksum.toLowerCase() ||
      !isDeepStrictEqual(profile.provenance, output.provenance)
    ) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }

    const licenseInfo = [
      `Voz: ${profile.name} v${profile.version}`,
      `Proveedor: ${profile.provenance.provider ?? 'Sin especificar'}`,
      `Fuente: ${profile.provenance.source}`,
      `Finalidad: ${output.input.purpose}`,
      `Uso comercial: ${profile.provenance.commercialUseStatus}`
    ].join('\n');

    signal?.throwIfAborted();

    return this.resources.storeGeneratedAudio(
      {
        name: input.name,
        scope: input.scope,
        licenseInfo
      },
      'narration.wav',
      Readable.from([audio]),
      output.audio
    );
  }
}
