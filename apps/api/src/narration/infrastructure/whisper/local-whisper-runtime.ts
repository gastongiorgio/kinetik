import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';

import {
  LocalProcessError,
  runLocalProcess
} from '../../../shared/infrastructure/process/run-local-process.js';

import { ProcessTerminationError } from '../../../shared/infrastructure/process/process-termination-error.js';

import { TranscriptionError } from '../../application/ports/audio-transcriber.js';

import { buildWhisperArguments } from './build-whisper-arguments.js';
import { prepareWhisperAudio } from './prepare-whisper-audio.js';
import { readWhisperResult } from './read-whisper-result.js';
import { verifyWhisperEngine } from './verify-whisper-engine.js';

import type {
  WhisperRuntime,
  WhisperRuntimeRequest,
  WhisperRuntimeResult
} from './whisper-runtime.js';

export interface LocalWhisperRuntimeOptions {
  executable: string;
  modelPath: string;
  ffmpeg: string;
  temporaryRoot?: string;
  threads?: number;
  timeoutMs?: number;
}

export class LocalWhisperRuntime implements WhisperRuntime {
  private readonly executable: string;
  private readonly modelPath: string;
  private readonly ffmpeg: string;
  private readonly temporaryRoot: string;
  private readonly threads: number;
  private readonly timeoutMs: number;

  constructor(options: LocalWhisperRuntimeOptions) {
    this.executable = options.executable;
    this.modelPath = options.modelPath;
    this.ffmpeg = options.ffmpeg;
    this.temporaryRoot = options.temporaryRoot ?? tmpdir();
    this.threads = options.threads ?? 8;
    this.timeoutMs = options.timeoutMs ?? 600000;

    if (
      !isAbsolute(this.executable) ||
      !isAbsolute(this.modelPath) ||
      !isAbsolute(this.ffmpeg) ||
      !isAbsolute(this.temporaryRoot) ||
      !Number.isSafeInteger(this.threads) ||
      this.threads < 1 ||
      this.threads > 64 ||
      !Number.isSafeInteger(this.timeoutMs) ||
      this.timeoutMs < 1 ||
      this.timeoutMs > 2147483647
    ) {
      throw new Error('INVALID_WHISPER_RUNTIME_CONFIGURATION');
    }
  }

  async describe(signal?: AbortSignal) {
    signal?.throwIfAborted();
    try {
      const engine = await verifyWhisperEngine(
        this.executable,
        this.modelPath,
        this.temporaryRoot,
        signal
      );
      return { ...engine, threads: this.threads };
    } catch (error) {
      signal?.throwIfAborted();
      throw this.mapFailure(error, signal);
    }
  }
  async execute(
    request: WhisperRuntimeRequest,
    signal?: AbortSignal
  ): Promise<WhisperRuntimeResult> {
    signal?.throwIfAborted();

    const directory = await this.createWorkspace();

    let result: WhisperRuntimeResult;

    try {
      result = await this.transcribe(request, directory, signal);
    } catch (error) {
      if (error instanceof ProcessTerminationError) {
        // No eliminar archivos que todavía podrían estar en uso.
        throw new TranscriptionError('ENGINE_FAILED', {
          cause: error
        });
      }

      const failure = this.mapFailure(error, signal);

      try {
        await this.cleanupWorkspace(directory);
      } catch (cleanupError) {
        const combined = new AggregateError(
          [failure, cleanupError],
          'Transcription failed and cleanup was incomplete',
          { cause: failure }
        );

        const code =
          failure instanceof TranscriptionError
            ? failure.code
            : 'STORAGE_FAILED';

        throw new TranscriptionError(code, {
          cause: combined
        });
      }

      throw failure;
    }

    await this.cleanupWorkspace(directory);

    signal?.throwIfAborted();

    return result;
  }

  private async transcribe(
    request: WhisperRuntimeRequest,
    directory: string,
    signal?: AbortSignal
  ): Promise<WhisperRuntimeResult> {
    const engine = await verifyWhisperEngine(
      this.executable,
      this.modelPath,
      directory,
      signal
    );

    const audioPath = await prepareWhisperAudio(
      this.ffmpeg,
      request.audio,
      directory,
      signal
    );

    const outputPrefix = join(directory, 'transcription');

    const args = buildWhisperArguments({
      modelPath: this.modelPath,
      audioPath,
      outputPrefix,
      language: request.language,
      method: request.method,
      threads: this.threads
    });

    const processResult = await runLocalProcess({
      executable: this.executable,
      args,
      directory,
      signal,
      timeoutMs: this.timeoutMs,
      maxOutputBytes: 4 * 1024 * 1024,
      captureStderr: true
    });

    const output = await readWhisperResult(
      `${outputPrefix}.json`,
      processResult.stderr,
      request.method,
      signal
    );

    return {
      ...output,
      version: engine.version,
      modelChecksum: engine.modelChecksum,
      threads: this.threads
    };
  }

  private async createWorkspace(): Promise<string> {
    try {
      return await mkdtemp(join(this.temporaryRoot, 'kinetik-whisper-'));
    } catch (error) {
      throw new TranscriptionError('STORAGE_FAILED', {
        cause: error
      });
    }
  }

  private async cleanupWorkspace(directory: string): Promise<void> {
    try {
      await rm(directory, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 100
      });
    } catch (error) {
      throw new TranscriptionError('STORAGE_FAILED', {
        cause: error
      });
    }
  }

  private mapFailure(error: unknown, signal?: AbortSignal): Error {
    if (error instanceof TranscriptionError) {
      return error;
    }

    if (error instanceof LocalProcessError) {
      const code =
        error.code === 'OUTPUT_LIMIT' ? 'RESULT_INCOMPATIBLE' : error.code;

      return new TranscriptionError(code, {
        cause: error
      });
    }

    if (signal?.aborted && signal.reason instanceof Error) {
      return signal.reason;
    }

    return new TranscriptionError('ENGINE_FAILED', {
      cause: error
    });
  }
}
