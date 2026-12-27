import { createHash } from 'node:crypto';
import {
  narrationResultSchema,
  type NarrationResult
} from '@kinetik/contracts';
import type { MediaAssetsService } from '../../../resources/application/media-assets.service.js';
import type {
  NarrationResultQuery,
  NarrationResultRepository
} from '../../domain/narration-result.repository.js';
import {
  validateNarrationResult,
  NarrationResultIntegrityError
} from '../../domain/validate-narration-result.js';
import { synthesisCompatibilityKey } from './generate-narration.use-case.js';
import {
  subtitleCompatibilityKey,
  type ReadTranscriptionAudio
} from './generate-subtitles.use-case.js';
import type { RegisterNarrationResultUseCase } from './register-narration-result.use-case.js';

// La clave esperada debe calcularse en el servidor con la configuración vigente.
// Verificar un candidato no autoriza una voz ni inicia una nueva generación.
export class VerifyNarrationCandidateUseCase {
  constructor(
    private readonly register: Pick<
      RegisterNarrationResultUseCase,
      'requireActiveProduction'
    >,
    private readonly results: Pick<NarrationResultRepository, 'findById'>,
    private readonly resources: Pick<MediaAssetsService, 'getAsset'>,
    private readonly readAudio: ReadTranscriptionAudio
  ) {}
  async execute(
    query: NarrationResultQuery & { resultId: string },
    signal?: AbortSignal
  ): Promise<NarrationResult | null> {
    signal?.throwIfAborted();
    const production = await this.register.requireActiveProduction(
      query.productionId
    );
    signal?.throwIfAborted();
    const row = await this.results.findById(query.resultId);
    signal?.throwIfAborted();
    const parsed = narrationResultSchema.safeParse(row);
    if (!parsed.success) return null;
    const result = parsed.data;
    if (
      result.id.toLowerCase() !== query.resultId.toLowerCase() ||
      result.productionId.toLowerCase() !== production.id.toLowerCase() ||
      result.kind !== query.kind ||
      result.compatibilityKey !== query.compatibilityKey
    )
      return null;
    const synthesis = result.kind === 'SPEECH_SYNTHESIS';
    const key = synthesis
      ? synthesisCompatibilityKey(result.output)
      : subtitleCompatibilityKey(result.output);
    if (key !== query.compatibilityKey) return null;
    const asset = await this.resources.getAsset(
      synthesis
        ? result.audioAssetId
        : result.output.transcription.input.audioAssetId
    );
    signal?.throwIfAborted();
    const verified = validateNarrationResult(result, production, asset);
    const { file } = asset.toSnapshot();
    const bytes = await this.readAudio(file.storageKey, file.sizeBytes, signal);
    signal?.throwIfAborted();
    if (bytes.length !== file.sizeBytes)
      throw new NarrationResultIntegrityError('AUDIO_METADATA_MISMATCH');
    if (
      createHash('sha256').update(bytes).digest('hex') !==
      file.checksum.toLowerCase()
    )
      throw new NarrationResultIntegrityError('AUDIO_CHECKSUM_MISMATCH');
    return verified;
  }
}
