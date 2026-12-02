import { spawn } from "node:child_process";

/**
 * Representa el resultado de un proceso externo finalizado correctamente.
 */
export interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/**
 * Ejecuta un proceso externo de forma asíncrona sin utilizar una shell.
 *
 * @param command - Nombre o ruta del ejecutable.
 * @param args - Argumentos que se enviarán al proceso.
 * @returns Resultado de la ejecución con sus salidas y código de finalización.
 * @throws Error si el proceso no puede iniciarse o finaliza incorrectamente.
 */
export function runProcess(
  command: string,
  args: string[],
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    // Ejecuta el programa directamente y habilita la captura de sus salidas.
    const child = spawn(command, args, {
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");

    // Acumula los fragmentos de información recibidos durante la ejecución.
    child.stdout.on("data", (data: string) => {
      stdout += data;
    });

    child.stderr.on("data", (data: string) => {
      stderr += data;
    });

    // Gestiona errores del proceso, como un ejecutable no encontrado.
    child.on("error", (error) => {
      reject(error);
    });

    // Evalúa el resultado una vez finalizado el proceso y cerrados sus streams.
    child.on("close", (code, signal) => {
      if (code === 0) {
        resolve({
          stdout,
          stderr,
          exitCode: code,
        });
      } else {
        reject(
          new Error(`${command} failed (code: ${code}, signal: ${signal})\n${stderr}`)
        );
      }
    });
  });
}