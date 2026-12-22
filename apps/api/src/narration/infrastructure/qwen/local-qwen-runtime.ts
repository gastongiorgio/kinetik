import { execFile, spawn } from 'node:child_process';
import { lstat, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { promisify } from 'node:util';

import { SpeechSynthesisError } from '../../application/ports/speech-synthesizer.js';

import type {
  QwenRuntime,
  QwenRuntimeRequest,
  QwenRuntimeResult
} from './qwen-runtime.js';

const execFileAsync = promisify(execFile);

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

async function terminateProcessTree(pid: number): Promise<void> {
  if (process.platform === 'win32') {
    const systemRoot = process.env.SystemRoot;

    if (!systemRoot || !isAbsolute(systemRoot)) {
      throw new Error('WINDOWS_SYSTEM_ROOT_UNAVAILABLE');
    }

    await execFileAsync(
      join(systemRoot, 'System32', 'taskkill.exe'),
      ['/PID', String(pid), '/T', '/F'],
      {
        windowsHide: true,
        timeout: 10_000,
        maxBuffer: 64 * 1024
      }
    );

    return;
  }

  try {
    process.kill(-pid, 'SIGKILL');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ESRCH') {
      return;
    }

    throw error;
  }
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

  private runProcess(
    payload: Buffer,
    directory: string,
    signal?: AbortSignal
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const child = spawn(this.executable, this.args, {
        cwd: directory,
        shell: false,
        windowsHide: true,
        detached: process.platform !== 'win32',
        stdio: ['pipe', 'pipe', 'ignore']
      });

      const chunks: Buffer[] = [];

      let bytes = 0;
      let failure: Error | undefined;
      let termination: Promise<void> | undefined;
      let closed = false;

      const stop = (reason: Error) => {
        if (closed || termination) {
          return;
        }

        failure = reason;

        if (child.pid === undefined) {
          return;
        }

        const pid = child.pid;

        termination = terminateProcessTree(pid).catch((error) => {
          if (child.exitCode === null && child.signalCode === null) {
            failure = new SpeechSynthesisError('ENGINE_FAILED', {
              cause: error
            });

            child.kill('SIGKILL');
          }
        });
      };

      const abort = () => {
        stop(
          signal?.reason instanceof Error
            ? signal.reason
            : new DOMException('Operation aborted', 'AbortError')
        );
      };

      const timeout = setTimeout(() => {
        stop(new SpeechSynthesisError('TIMEOUT'));
      }, this.timeoutMs);

      child.once('error', (error) => {
        failure ??= new SpeechSynthesisError('ENGINE_UNAVAILABLE', {
          cause: error
        });
      });

      child.stdin.on('error', (error) => {
        if ('code' in error && error.code === 'EPIPE') {
          return;
        }

        if (!failure) {
          stop(
            new SpeechSynthesisError('ENGINE_FAILED', {
              cause: error
            })
          );
        }
      });

      child.stdout.on('error', (error) => {
        if (!failure) {
          stop(
            new SpeechSynthesisError('ENGINE_FAILED', {
              cause: error
            })
          );
        }
      });

      child.stdout.on('data', (chunk: Buffer) => {
        if (failure) {
          return;
        }

        bytes += chunk.length;

        if (bytes > MAX_RESPONSE_BYTES) {
          stop(new SpeechSynthesisError('RESULT_INCOMPATIBLE'));
          return;
        }

        chunks.push(chunk);
      });

      child.once('close', (code) => {
        closed = true;

        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);

        const finish = async () => {
          await termination;

          if (failure) {
            throw failure;
          }

          signal?.throwIfAborted();

          if (code !== 0) {
            throw new SpeechSynthesisError('ENGINE_FAILED');
          }

          let response: unknown;

          try {
            response = JSON.parse(Buffer.concat(chunks).toString('utf8'));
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
        };

        void finish().then(resolve, reject);
      });

      signal?.addEventListener('abort', abort, { once: true });

      if (signal?.aborted) {
        abort();
        return;
      }

      child.stdin.end(payload);
    });
  }
}
