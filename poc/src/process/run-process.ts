import { execFile, spawn } from "node:child_process";
import { join } from "node:path";

const TERMINATION_TIMEOUT_MS = 10000;
const CANCELLATION_TIMEOUT_MS = 15000;

export interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface ProcessOptions {
  signal?: AbortSignal;
}

/**
 * Representa una ejecución cancelada.
 */
export class ProcessCancelledError extends Error {
  constructor(public readonly pid?: number) {
    super("Process execution cancelled.");
    this.name = "ProcessCancelledError";
  }
}

/**
 * Indica que no se pudo confirmar la cancelación.
 */
export class ProcessCancellationError extends Error {
  constructor(public readonly pid: number, cause: unknown) {
    super(`Unable to confirm cancellation of process ${pid}.`, { cause });
    this.name = "ProcessCancellationError";
  }
}

/**
 * Solicita la terminación del árbol de procesos en Windows.
 *
 * Utiliza exclusivamente el PID del proceso iniciado.
 */
function terminateWindowsTree(pid: number): Promise<void> {
  const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
  const executable = join(systemRoot, "System32", "taskkill.exe");

  return new Promise((resolve, reject) => {
    execFile(executable, ["/PID", String(pid), "/T", "/F"], {
      windowsHide: true,
      timeout: TERMINATION_TIMEOUT_MS
    }, error => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Ejecuta un proceso externo sin utilizar una shell.
 *
 * La cancelación es opcional y utiliza la terminación
 * del árbol de procesos en Windows.
 */
export function runProcess(command: string, args: string[], options: ProcessOptions = {}): Promise<ProcessResult> {
  const signal = options.signal;

  if (signal?.aborted) {
    return Promise.reject(new ProcessCancelledError());
  }

  if (signal && process.platform !== "win32") {
    return Promise.reject(
      new Error("Process tree cancellation is only supported on Windows.")
    );
  }

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    let settled = false;
    let exited = false;
    let closed = false;

    let cancellationRequested = false;
    let terminationConfirmed = false;

    let cancellationTimer: ReturnType<typeof setTimeout> | undefined;

    function cleanup(): void {
      signal?.removeEventListener("abort", onAbort);

      if (cancellationTimer !== undefined) {
        clearTimeout(cancellationTimer);
      }
    }

    function fail(error: unknown): void {
      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      reject(error);
    }

    function complete(result: ProcessResult): void {
      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      resolve(result);
    }

    function confirmCancellation(): void {
      if (cancellationRequested && terminationConfirmed && closed) {
        fail(new ProcessCancelledError(child.pid));
      }
    }

    function onAbort(): void {
      const pid = child.pid;

      // No solicita la terminación de un proceso ya finalizado.
      if (settled || exited || cancellationRequested || pid === undefined) {
        return;
      }

      cancellationRequested = true;

      cancellationTimer = setTimeout(() => {
        fail(new ProcessCancellationError(
          pid,
          new Error("Cancellation confirmation timed out.")
        ));
      }, CANCELLATION_TIMEOUT_MS);

      void terminateWindowsTree(pid).then(
        () => {
          terminationConfirmed = true;
          confirmCancellation();
        },
        error => {
          fail(new ProcessCancellationError(pid, error));
        }
      );
    }

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");

    child.stdout.on("data", (data: string) => {
      stdout += data;
    });

    child.stderr.on("data", (data: string) => {
      stderr += data;
    });

    child.once("error", error => {
      fail(error);
    });

    child.once("exit", () => {
      exited = true;
    });

    child.once("close", (code, exitSignal) => {
      exited = true;
      closed = true;

      if (cancellationRequested) {
        confirmCancellation();
        return;
      }

      if (code === 0) {
        complete({
          stdout,
          stderr,
          exitCode: code
        });
      } else {
        fail(
          new Error(`${command} failed (code: ${code}, signal: ${exitSignal})\n${stderr}`)
        );
      }
    });

    signal?.addEventListener("abort", onAbort, { once: true });

    if (signal?.aborted) {
      onAbort();
    }
  });
}