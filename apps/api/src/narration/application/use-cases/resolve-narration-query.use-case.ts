import {
  narrationOperationRequestSchema,
  type NarrationOperationRequestInput
} from '@kinetik/contracts';
import type { MediaAssetsService } from '../../../resources/application/media-assets.service.js';
import type { NarrationResultQuery } from '../../domain/narration-result.repository.js';
import { SUBTITLE_SEGMENTATION_VERSION } from '../../domain/segment-transcription.js';
import { requireNarrationAudio } from '../../domain/validate-narration-result.js';
import {
  SpeechSynthesisError,
  type SpeechSynthesizer
} from '../ports/speech-synthesizer.js';
import {
  TranscriptionError,
  type AudioTranscriber
} from '../ports/audio-transcriber.js';
import { synthesisCompatibilityKey } from './generate-narration.use-case.js';
import { subtitleCompatibilityKey } from './generate-subtitles.use-case.js';
import type { RegisterNarrationResultUseCase } from './register-narration-result.use-case.js';

export class ResolveNarrationQueryUseCase {
  constructor(
    private readonly register: Pick<
      RegisterNarrationResultUseCase,
      'requireActiveProduction'
    >,
    private readonly resources: Pick<MediaAssetsService, 'getAsset'>,
    private readonly speech: Pick<SpeechSynthesizer, 'describe'>,
    private readonly subtitles: Pick<AudioTranscriber, 'describe'>
  ) {}
  async execute(
    request: NarrationOperationRequestInput,
    signal?: AbortSignal
  ): Promise<NarrationResultQuery> {
    signal?.throwIfAborted();
    const parsed = narrationOperationRequestSchema.parse(request);
    const production = await this.register.requireActiveProduction(
      parsed.productionId
    );
    signal?.throwIfAborted();
    const productionId = production.id;
    const { kind, input } = parsed;
    if (kind === 'SPEECH_SYNTHESIS') {
      if (!this.speech.describe)
        throw new SpeechSynthesisError('ENGINE_UNAVAILABLE');
      const { reference, engine } = await this.speech.describe(input, signal);
      signal?.throwIfAborted();
      return {
        productionId,
        kind,
        compatibilityKey: synthesisCompatibilityKey({
          input,
          reference,
          engine
        })
      };
    }
    const asset = await this.resources.getAsset(input.audioAssetId);
    signal?.throwIfAborted();
    const { resource, file, durationMs } = requireNarrationAudio(
      production,
      asset
    );
    if (resource.id.toLowerCase() !== input.audioAssetId.toLowerCase())
      throw new TranscriptionError('SOURCE_UNAVAILABLE');
    if (!this.subtitles.describe)
      throw new TranscriptionError('ENGINE_UNAVAILABLE');
    const engine = await this.subtitles.describe(input, signal);
    signal?.throwIfAborted();
    const source = {
      assetFileId: file.id,
      checksum: file.checksum,
      durationMs
    };
    return {
      productionId,
      kind,
      compatibilityKey: subtitleCompatibilityKey({
        transcription: { input, source, engine },
        algorithmVersion: SUBTITLE_SEGMENTATION_VERSION
      })
    };
  }
}
