import { createHash } from 'node:crypto';

import {
  speechSynthesisEngineSchema,
  speechSynthesisInputSchema,
  speechSynthesisResultSchema,
  synthesizedAudioSchema,
  type SpeechSynthesisInput
} from '@kinetik/contracts';

import { z } from 'zod';

import {
  SpeechSynthesisError,
  type SpeechSynthesizer,
  type SynthesizedSpeech
} from '../../application/ports/speech-synthesizer.js';

import type { LocalVoiceReferenceResolver } from '../local-voice-reference-resolver.js';
import type { QwenRuntime } from './qwen-runtime.js';

const MODEL = 'Qwen/Qwen3-TTS-12Hz-0.6B-Base';
const REVISION = '5d83992436eae1d760afd27aff78a71d676296fc';

const responseSchema = z.strictObject({
  ok: z.literal(true),
  engine: speechSynthesisEngineSchema,
  audio: synthesizedAudioSchema
});

function matchesModel(engine: z.infer<typeof speechSynthesisEngineSchema>) {
  return (
    engine.id === 'qwen3-tts' &&
    engine.model === MODEL &&
    engine.modelRevision === REVISION
  );
}
type VoiceResolver = Pick<LocalVoiceReferenceResolver, 'resolve'>;

export class QwenSpeechSynthesizer implements SpeechSynthesizer {
  constructor(
    private readonly resolver: VoiceResolver,
    private readonly runtime: QwenRuntime
  ) {}

  async describe(input: SpeechSynthesisInput, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const { profile } = await this.resolveReference(
      speechSynthesisInputSchema.parse(input)
    );
    signal?.throwIfAborted();
    if (!this.runtime.describe)
      throw new SpeechSynthesisError('ENGINE_UNAVAILABLE');
    const result = responseSchema
      .pick({ ok: true, engine: true })
      .safeParse(await this.runtime.describe(signal));
    signal?.throwIfAborted();
    if (!result.success || !matchesModel(result.data.engine))
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    const { id, checksum } = profile.reference;
    return { reference: { id, checksum }, engine: result.data.engine };
  }
  async synthesize(
    input: SpeechSynthesisInput,
    signal?: AbortSignal
  ): Promise<SynthesizedSpeech> {
    signal?.throwIfAborted();

    const validated = speechSynthesisInputSchema.parse(input);

    const { profile, audio: reference } =
      await this.resolveReference(validated);

    signal?.throwIfAborted();

    const result = await this.executeRuntime(
      {
        text: validated.text,
        transcript: profile.reference.transcript,
        referenceBase64: reference.toString('base64'),
        checksum: profile.reference.checksum
      },
      signal
    );

    signal?.throwIfAborted();

    const parsed = responseSchema.safeParse(result.response);

    if (!parsed.success) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE', {
        cause: parsed.error
      });
    }

    const { engine, audio } = parsed.data;

    if (
      !matchesModel(engine) ||
      audio.metadata.sampleRate !== 24000 ||
      audio.metadata.channels !== 1 ||
      audio.metadata.audioCodec !== 'pcm_s16le'
    ) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }

    if (
      !Buffer.isBuffer(result.audio) ||
      result.audio.length === 0 ||
      result.audio.length !== audio.sizeBytes
    ) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }

    const checksum = createHash('sha256').update(result.audio).digest('hex');

    if (checksum !== audio.checksum.toLowerCase()) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }

    const output = speechSynthesisResultSchema.safeParse({
      input: validated,
      reference: {
        id: profile.reference.id,
        checksum: profile.reference.checksum
      },
      provenance: profile.provenance,
      engine,
      audio
    });

    if (!output.success) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE', {
        cause: output.error
      });
    }

    return {
      output: output.data,
      audio: result.audio
    };
  }

  private async resolveReference(input: SpeechSynthesisInput) {
    try {
      return await this.resolver.resolve(input.voiceProfile, input.purpose);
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
  }

  private async executeRuntime(
    request: Parameters<QwenRuntime['execute']>[0],
    signal?: AbortSignal
  ) {
    try {
      return await this.runtime.execute(request, signal);
    } catch (error) {
      if (error instanceof SpeechSynthesisError) {
        throw error;
      }

      signal?.throwIfAborted();

      throw new SpeechSynthesisError('ENGINE_FAILED', {
        cause: error
      });
    }
  }
}
