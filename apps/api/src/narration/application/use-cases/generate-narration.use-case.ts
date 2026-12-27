import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  narrationOperationRequestSchema,
  speechSynthesisResultSchema,
  type NarrationOperationRequestInput,
  type NarrationResult,
  type NarrationOperationStage,
  type SpeechSynthesisResult
} from '@kinetik/contracts';
import {
  SpeechSynthesisError,
  type SpeechSynthesizer
} from '../ports/speech-synthesizer.js';
import type { RegisterNarrationResultUseCase } from './register-narration-result.use-case.js';
import type { StoreNarrationAudioUseCase } from './store-narration-audio.use-case.js';

type Request = Extract<
  NarrationOperationRequestInput,
  { kind: 'SPEECH_SYNTHESIS' }
>;
type Result = Extract<NarrationResult, { kind: 'SPEECH_SYNTHESIS' }>;

export function synthesisCompatibilityKey({
  input,
  reference,
  engine
}: Pick<SpeechSynthesisResult, 'input' | 'reference' | 'engine'>): string {
  const parameters = Object.keys(engine.parameters)
    .sort()
    .map((key) => [key, engine.parameters[key]]);
  return createHash('sha256')
    .update(
      JSON.stringify([
        'speech-v1',
        input.text,
        input.purpose,
        input.voiceProfile.id,
        input.voiceProfile.version,
        reference.id,
        reference.checksum.toLowerCase(),
        engine.id,
        engine.version,
        engine.model,
        engine.modelRevision,
        parameters
      ])
    )
    .digest('hex');
}

export class NarrationRegistrationError extends Error {
  constructor(
    public readonly result: Result,
    cause: unknown
  ) {
    super('NARRATION_REGISTRATION_FAILED', { cause });
    this.name = 'NarrationRegistrationError';
  }
}

export class GenerateNarrationUseCase {
  constructor(
    private readonly synthesizer: SpeechSynthesizer,
    private readonly storage: Pick<StoreNarrationAudioUseCase, 'execute'>,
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
      parsed.kind !== 'SPEECH_SYNTHESIS' ||
      parsed.reuseResultId !== undefined
    ) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }
    const production = await this.register.requireActiveProduction(
      parsed.productionId
    );
    const { id: productionId, projectId } = production.toSnapshot();
    signal?.throwIfAborted();
    report?.('SYNTHESIZING');
    const speech = await this.synthesizer.synthesize(
      structuredClone(parsed.input),
      signal
    );
    signal?.throwIfAborted();
    const checked = speechSynthesisResultSchema.safeParse(speech.output);
    if (
      !checked.success ||
      !isDeepStrictEqual(checked.data.input, parsed.input)
    ) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }
    const output = checked.data;
    const compatibilityKey = synthesisCompatibilityKey(output);
    report?.('FINALIZING');
    const asset = await this.storage.execute(
      {
        name: 'Narración',
        scope: { type: 'PRODUCTION', projectId, productionId },
        speech: { output, audio: speech.audio }
      },
      signal
    );
    // Once storage succeeds, finish registration even if cancellation arrives.
    const { id: audioAssetId, file } = asset.toSnapshot();
    const result: Result = {
      id: randomUUID(),
      kind: 'SPEECH_SYNTHESIS',
      productionId,
      createdAt: new Date().toISOString(),
      audioAssetId,
      assetFileId: file.id,
      output,
      compatibilityKey
    };
    try {
      await this.register.execute(result);
    } catch (error) {
      throw new NarrationRegistrationError(result, error);
    }
    return result;
  }
}
