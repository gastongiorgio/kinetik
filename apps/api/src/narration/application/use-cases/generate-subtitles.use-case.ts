import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  narrationOperationRequestSchema,
  transcriptionResultSchema,
  type NarrationOperationRequestInput,
  type NarrationResult,
  type NarrationOperationStage,
  type SubtitleSegmentationResult
} from '@kinetik/contracts';
import type { MediaAssetsService } from '../../../resources/application/media-assets.service.js';
import { requireNarrationAudio } from '../../domain/validate-narration-result.js';
import { segmentTranscription } from '../../domain/segment-transcription.js';
import {
  TranscriptionError,
  type AudioTranscriber
} from '../ports/audio-transcriber.js';
import type { RegisterNarrationResultUseCase } from './register-narration-result.use-case.js';

type Request = Extract<
  NarrationOperationRequestInput,
  { kind: 'SUBTITLE_GENERATION' }
>;
type Result = Extract<NarrationResult, { kind: 'SUBTITLE_GENERATION' }>;
export type ReadTranscriptionAudio = (
  storageKey: string,
  sizeBytes: number,
  signal?: AbortSignal
) => Promise<Buffer>;

export function subtitleCompatibilityKey({
  transcription,
  algorithmVersion
}: {
  algorithmVersion: string;
  transcription: Pick<
    SubtitleSegmentationResult['transcription'],
    'input' | 'source' | 'engine'
  >;
}) {
  const { input, source, engine } = transcription;
  const parameters = Object.keys(engine.parameters)
    .sort()
    .map((key) => [key, engine.parameters[key]]);
  return createHash('sha256')
    .update(
      JSON.stringify([
        'subtitles-v1',
        input.audioAssetId.toLowerCase(),
        source.assetFileId.toLowerCase(),
        source.checksum.toLowerCase(),
        source.durationMs,
        input.language,
        input.method,
        engine.id,
        engine.version,
        engine.model,
        engine.modelChecksum.toLowerCase(),
        parameters,
        algorithmVersion
      ])
    )
    .digest('hex');
}

export class GenerateSubtitlesUseCase {
  constructor(
    private readonly resources: Pick<MediaAssetsService, 'getAsset'>,
    private readonly readAudio: ReadTranscriptionAudio,
    private readonly transcriber: AudioTranscriber,
    private readonly register: Pick<
      RegisterNarrationResultUseCase,
      'execute' | 'requireActiveProduction'
    >
  ) {}
  async execute(
    request: Request,
    signal?: AbortSignal,
    report?: (stage: NarrationOperationStage) => void
  ): Promise<Result> {
    signal?.throwIfAborted();
    const parsed = narrationOperationRequestSchema.parse(request);
    if (
      parsed.kind !== 'SUBTITLE_GENERATION' ||
      parsed.reuseResultId !== undefined
    )
      throw new TranscriptionError('RESULT_INCOMPATIBLE');
    const production = await this.register.requireActiveProduction(
      parsed.productionId
    );
    signal?.throwIfAborted();
    const asset = await this.resources.getAsset(parsed.input.audioAssetId);
    const { resource, file, durationMs } = requireNarrationAudio(
      production,
      asset
    );
    if (resource.id.toLowerCase() !== parsed.input.audioAssetId.toLowerCase())
      throw new TranscriptionError('SOURCE_UNAVAILABLE');
    const input = { ...parsed.input, audioAssetId: resource.id };
    const source = {
      assetFileId: file.id,
      checksum: file.checksum,
      durationMs
    };
    signal?.throwIfAborted();
    const audio = await this.readAudio(file.storageKey, file.sizeBytes, signal);
    signal?.throwIfAborted();
    report?.('TRANSCRIBING');
    const raw = await this.transcriber.transcribe(
      { ...input },
      { audioAssetId: resource.id, source: { ...source }, audio },
      signal
    );
    signal?.throwIfAborted();
    const checked = transcriptionResultSchema.safeParse(raw);
    if (
      !checked.success ||
      !isDeepStrictEqual(input, checked.data.input) ||
      !isDeepStrictEqual(source, checked.data.source)
    )
      throw new TranscriptionError('RESULT_INCOMPATIBLE');
    report?.('SEGMENTING');
    const output = segmentTranscription(checked.data);
    const result: Result = {
      id: randomUUID(),
      productionId: production.id,
      kind: parsed.kind,
      createdAt: new Date().toISOString(),
      compatibilityKey: subtitleCompatibilityKey(output),
      output
    };
    report?.('FINALIZING');
    await this.register.execute(result);
    return result;
  }
}
