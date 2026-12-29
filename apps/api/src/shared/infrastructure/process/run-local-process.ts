import { execFile, spawn } from 'node:child_process';
import { isAbsolute, join } from 'node:path';
import { promisify } from 'node:util';

import { confirmProcessTermination } from './process-termination-error.js';

const execFileAsync = promisify(execFile);

export interface LocalProcessOptions {
  executable: string;
  args: readonly string[];
  directory: string;
  timeoutMs: number;
  maxOutputBytes: number;
  input?: Buffer;
  signal?: AbortSignal;
  captureStderr?: boolean;
  env?: NodeJS.ProcessEnv;
}

export interface LocalProcessResult {
  stdout: Buffer;
  stderr: Buffer;
}

export type LocalProcessErrorCode =
  'ENGINE_UNAVAILABLE' | 'ENGINE_FAILED' | 'TIMEOUT' | 'OUTPUT_LIMIT';

export class LocalProcessError extends Error {
  constructor(
    public readonly code: LocalProcessErrorCode,
    options?: ErrorOptions
  ) {
    super(code, options);
    this.name = 'LocalProcessError';
  }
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

export function runLocalProcess(
  options: LocalProcessOptions
): Promise<LocalProcessResult> {
  const {
    executable,
    args,
    directory,
    timeoutMs,
    maxOutputBytes,
    signal,
    captureStderr = false,
    env,
    input: payload = Buffer.alloc(0)
  } = options;

  signal?.throwIfAborted();

  if (
    !isAbsolute(executable) ||
    !isAbsolute(directory) ||
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 2_147_483_647 ||
    !Number.isSafeInteger(maxOutputBytes) ||
    maxOutputBytes < 1
  ) {
    throw new Error('INVALID_LOCAL_PROCESS_CONFIGURATION');
  }

  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd: directory,
      env: env ? { ...process.env, ...env } : undefined,
      shell: false,
      windowsHide: true,
      detached: process.platform !== 'win32',
      stdio: ['pipe', 'pipe', 'pipe']
    });

    const chunks: Buffer[] = [];
    const errorChunks: Buffer[] = [];

    let bytes = 0;
    let failure: Error | undefined;
    let termination: Promise<void> | undefined;
    let closed = false;

    let confirmClose!: () => void;

    const processClosed = new Promise<void>((resolveClose) => {
      confirmClose = resolveClose;
    });

    const stop = (reason: Error) => {
      if (closed || termination) {
        return;
      }

      failure = reason;

      if (child.pid === undefined) {
        return;
      }

      const pid = child.pid;

      termination = confirmProcessTermination(
        pid,
        () => terminateProcessTree(pid),
        processClosed
      ).catch((error: unknown) => {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);

        if (child.exitCode === null && child.signalCode === null) {
          try {
            child.kill('SIGKILL');
          } catch {
            // La terminación del árbol sigue sin confirmarse.
          }
        }

        failure =
          error instanceof Error
            ? error
            : new Error('PROCESS_TERMINATION_UNCONFIRMED');

        reject(failure);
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
      stop(new LocalProcessError('TIMEOUT'));
    }, timeoutMs);

    child.once('error', (error) => {
      failure ??= new LocalProcessError('ENGINE_UNAVAILABLE', {
        cause: error
      });
    });

    child.stdin.on('error', (error) => {
      if ('code' in error && error.code === 'EPIPE') {
        return;
      }

      if (!failure) {
        stop(
          new LocalProcessError('ENGINE_FAILED', {
            cause: error
          })
        );
      }
    });

    child.stdout.on('error', (error) => {
      if (!failure) {
        stop(
          new LocalProcessError('ENGINE_FAILED', {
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

      if (bytes > maxOutputBytes) {
        stop(new LocalProcessError('OUTPUT_LIMIT'));
        return;
      }

      chunks.push(chunk);
    });

    child.stderr.on('error', (error) => {
      if (!failure) {
        stop(
          new LocalProcessError('ENGINE_FAILED', {
            cause: error
          })
        );
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (failure || !captureStderr) {
        return;
      }

      bytes += chunk.length;

      if (bytes > maxOutputBytes) {
        stop(new LocalProcessError('OUTPUT_LIMIT'));
        return;
      }

      errorChunks.push(chunk);
    });

    child.once('close', (code) => {
      closed = true;
      confirmClose();

      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);

      const finish = async () => {
        await termination;

        if (failure) {
          throw failure;
        }

        signal?.throwIfAborted();

        if (code !== 0) {
          throw new LocalProcessError('ENGINE_FAILED');
        }

        return {
          stdout: Buffer.concat(chunks),
          stderr: Buffer.concat(errorChunks)
        };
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
