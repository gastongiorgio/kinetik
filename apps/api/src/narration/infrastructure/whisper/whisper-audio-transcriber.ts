import { createHash } from 'node:crypto';

import {
  transcriptionEngineSchema,
  transcriptionInputSchema,
  transcriptionResultSchema,
  transcriptionSourceSchema,
  type TranscriptionInput,
  type TranscriptionResult
} from '@kinetik/contracts';

import { z } from 'zod';

import {
  TranscriptionError,
  type AudioTranscriber,
  type TranscriptionAudio
} from '../../application/ports/audio-transcriber.js';

import { parseWhisperOutput } from './parse-whisper-output.js';

import {
  WHISPER_MODEL,
  WHISPER_MODEL_CHECKSUM,
  type WhisperRuntime,
  type WhisperRuntimeResult
} from './whisper-runtime.js';

const whisperMetadataSchema = z.object({
  model: z.object({
    type: z.literal(WHISPER_MODEL),
    multilingual: z.literal(true)
  }),
  params: z.object({
    language: z.string(),
    translate: z.literal(false)
  }),
  result: z.object({
    language: z.string()
  })
});

function describeEngine(
  options: TranscriptionInput,
  result: Pick<WhisperRuntimeResult, 'version' | 'modelChecksum' | 'threads'>
) {
  return {
    id: 'whisper.cpp',
    version: result.version,
    model: WHISPER_MODEL,
    modelChecksum: result.modelChecksum.toLowerCase(),
    parameters: {
      threads: result.threads,
      gpu: false,
      dtw: options.method === 'DTW',
      language: options.language,
      translate: false,
      sampleRate: 16000
    }
  };
}
export class WhisperAudioTranscriber implements AudioTranscriber {
  constructor(private readonly runtime: WhisperRuntime) {}

  async describe(input: TranscriptionInput, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const options = transcriptionInputSchema.parse(input);
    if (!this.runtime.describe)
      throw new TranscriptionError('ENGINE_UNAVAILABLE');
    const engine = await this.runtime.describe(signal);
    signal?.throwIfAborted();
    if (
      engine.modelChecksum.toLowerCase() !== WHISPER_MODEL_CHECKSUM ||
      !Number.isSafeInteger(engine.threads) ||
      engine.threads < 1
    )
      throw new TranscriptionError('RESULT_INCOMPATIBLE');
    const parsed = transcriptionEngineSchema.safeParse(
      describeEngine(options, engine)
    );
    if (!parsed.success) throw new TranscriptionError('RESULT_INCOMPATIBLE');
    return parsed.data;
  }
  async transcribe(
    input: TranscriptionInput,
    audio: TranscriptionAudio,
    signal?: AbortSignal
  ): Promise<TranscriptionResult> {
    signal?.throwIfAborted();

    const options = transcriptionInputSchema.parse(input);

    const source = transcriptionSourceSchema.parse(audio.source);

    if (
      audio.audioAssetId !== options.audioAssetId ||
      !Buffer.isBuffer(audio.audio) ||
      audio.audio.length === 0
    ) {
      throw new TranscriptionError('SOURCE_UNAVAILABLE');
    }

    const checksum = createHash('sha256').update(audio.audio).digest('hex');

    if (checksum !== source.checksum.toLowerCase()) {
      throw new TranscriptionError('SOURCE_UNAVAILABLE');
    }

    signal?.throwIfAborted();

    let result: WhisperRuntimeResult;

    try {
      result = await this.runtime.execute(
        {
          audio: audio.audio,
          language: options.language,
          method: options.method
        },
        signal
      );
    } catch (error) {
      if (error instanceof TranscriptionError) {
        throw error;
      }

      signal?.throwIfAborted();

      throw new TranscriptionError('ENGINE_FAILED', {
        cause: error
      });
    }

    signal?.throwIfAborted();

    const metadata = whisperMetadataSchema.safeParse(result.rawOutput);

    if (
      !metadata.success ||
      metadata.data.params.language !== options.language ||
      metadata.data.result.language !== options.language ||
      result.dtwEnabled !== (options.method === 'DTW') ||
      typeof result.modelChecksum !== 'string' ||
      result.modelChecksum.toLowerCase() !== WHISPER_MODEL_CHECKSUM ||
      !Number.isSafeInteger(result.threads) ||
      result.threads < 1
    ) {
      throw new TranscriptionError('RESULT_INCOMPATIBLE');
    }

    let transcription: ReturnType<typeof parseWhisperOutput>;

    try {
      transcription = parseWhisperOutput(
        result.rawOutput,
        options.method,
        source.durationMs
      );
    } catch (error) {
      if (error instanceof Error && error.message === 'NO_SPEECH') {
        throw new TranscriptionError('NO_SPEECH', {
          cause: error
        });
      }

      throw new TranscriptionError('RESULT_INCOMPATIBLE', {
        cause: error
      });
    }

    const output = transcriptionResultSchema.safeParse({
      input: options,
      source,
      engine: describeEngine(options, result),
      ...transcription
    });

    if (!output.success) {
      throw new TranscriptionError('RESULT_INCOMPATIBLE', {
        cause: output.error
      });
    }

    signal?.throwIfAborted();

    return output.data;
  }
}
