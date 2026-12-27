import { lstat, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';

import {
  LocalProcessError,
  runLocalProcess
} from '../../../shared/infrastructure/process/run-local-process.js';

import { ProcessTerminationError } from '../../../shared/infrastructure/process/process-termination-error.js';

import { SpeechSynthesisError } from '../../application/ports/speech-synthesizer.js';

import type {
  QwenRuntime,
  QwenRuntimeRequest,
  QwenRuntimeResult
} from './qwen-runtime.js';

const MAX_REQUEST_BYTES = 16 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 64 * 1024;
const MAX_AUDIO_BYTES = 64 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 600_000;

export interface LocalQwenRuntimeOptions {
  executable: string;
  args: readonly string[];
  temporaryRoot?: string;
  timeoutMs?: number;
}

export class LocalQwenRuntime implements QwenRuntime {
  private readonly timeoutMs: number;
  private readonly temporaryRoot: string;
  private readonly executable: string;
  private readonly args: string[];

  constructor(options: LocalQwenRuntimeOptions) {
    this.executable = options.executable;
    this.args = [...options.args];
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.temporaryRoot = options.temporaryRoot ?? tmpdir();

    if (
      !isAbsolute(this.executable) ||
      !isAbsolute(this.temporaryRoot) ||
      !Number.isSafeInteger(this.timeoutMs) ||
      this.timeoutMs < 1 ||
      this.timeoutMs > 2_147_483_647
    ) {
      throw new Error('INVALID_QWEN_RUNTIME_CONFIGURATION');
    }
  }

  async describe(signal?: AbortSignal) {
    signal?.throwIfAborted();
    return this.runProcess(Buffer.alloc(0), this.temporaryRoot, signal, true);
  }
  async execute(
    request: QwenRuntimeRequest,
    signal?: AbortSignal
  ): Promise<QwenRuntimeResult> {
    signal?.throwIfAborted();

    const payload = Buffer.from(JSON.stringify(request), 'utf8');

    if (payload.length > MAX_REQUEST_BYTES) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }

    const directory = await this.createWorkspace();

    let result: QwenRuntimeResult;

    try {
      signal?.throwIfAborted();

      const response = await this.runProcess(payload, directory, signal);

      signal?.throwIfAborted();

      const audio = await this.readAudio(directory);

      signal?.throwIfAborted();

      result = { response, audio };
    } catch (error) {
      if (error instanceof ProcessTerminationError) {
        // Conservar los temporales mientras puedan seguir en uso.
        throw new SpeechSynthesisError('ENGINE_FAILED', {
          cause: error
        });
      }

      try {
        await this.cleanupWorkspace(directory);
      } catch (cleanupError) {
        const combined = new AggregateError(
          [error, cleanupError],
          'Speech synthesis failed and cleanup was incomplete',
          { cause: error }
        );

        if (error instanceof SpeechSynthesisError) {
          throw new SpeechSynthesisError(error.code, {
            cause: combined
          });
        }

        throw combined;
      }

      throw error;
    }

    await this.cleanupWorkspace(directory);

    signal?.throwIfAborted();

    return result;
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
      throw new SpeechSynthesisError('STORAGE_FAILED', {
        cause: error
      });
    }
  }

  private async createWorkspace(): Promise<string> {
    try {
      return await mkdtemp(join(this.temporaryRoot, 'kinetik-qwen-'));
    } catch (error) {
      throw new SpeechSynthesisError('STORAGE_FAILED', {
        cause: error
      });
    }
  }

  private async readAudio(directory: string): Promise<Buffer> {
    const path = join(directory, 'narration.wav');

    try {
      const information = await lstat(path);

      if (
        !information.isFile() ||
        information.isSymbolicLink() ||
        information.size < 1 ||
        information.size > MAX_AUDIO_BYTES
      ) {
        throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
      }

      const audio = await readFile(path);

      if (audio.length !== information.size) {
        throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
      }

      return audio;
    } catch (error) {
      if (error instanceof SpeechSynthesisError) {
        throw error;
      }

      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE', {
        cause: error
      });
    }
  }

  private async runProcess(
    payload: Buffer,
    directory: string,
    signal?: AbortSignal,
    describe = false
  ): Promise<unknown> {
    let stdout: Buffer;

    try {
      const result = await runLocalProcess({
        executable: this.executable,
        args: describe ? [...this.args, '--describe'] : this.args,
        directory,
        timeoutMs: describe ? Math.min(10000, this.timeoutMs) : this.timeoutMs,
        maxOutputBytes: MAX_RESPONSE_BYTES,
        input: payload,
        signal
      });

      stdout = result.stdout;
    } catch (error) {
      if (error instanceof LocalProcessError) {
        const code =
          error.code === 'OUTPUT_LIMIT' ? 'RESULT_INCOMPATIBLE' : error.code;

        throw new SpeechSynthesisError(code, {
          cause: error
        });
      }

      throw error;
    }

    let response: unknown;

    try {
      response = JSON.parse(stdout.toString('utf8'));
    } catch (error) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE', {
        cause: error
      });
    }

    if (
      !response ||
      typeof response !== 'object' ||
      !('ok' in response) ||
      response.ok !== true
    ) {
      throw new SpeechSynthesisError('RESULT_INCOMPATIBLE');
    }

    return response;
  }
}
