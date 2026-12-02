import { runProcess } from "../process/run-process.js";

/**
 * Define los datos necesarios para comprobar una herramienta externa.
 */
interface ToolDefinition {
  name: string;
  command: string;
  args: string[];
}

/**
 * Representa el resultado del diagnóstico de una herramienta.
 */
interface ToolStatus {
  name: string;
  available: boolean;
  version?: string;
  error?: string;
}

/**
 * Catálogo de herramientas requeridas por Kinetik.
 */
const tools: ToolDefinition[] = [
  {
    name: "FFmpeg",
    command: "ffmpeg",
    args: ["-version"],
  },
  {
    name: "FFprobe",
    command: "ffprobe",
    args: ["-version"],
  },
];

/**
 * Comprueba la disponibilidad de una herramienta externa
 * mediante la ejecución de su comando de diagnóstico.
 *
 * @param tool - Definición de la herramienta que se desea comprobar.
 * @returns Estado de disponibilidad, versión o información del error.
 */
async function checkTool(
  tool: ToolDefinition,
): Promise<ToolStatus> {
  try {
    const result = await runProcess(tool.command, tool.args,);

    // Recupera la primera línea de la salida, donde se informa la versión.
    const version = (result.stdout || result.stderr)
      .trim()
      .split(/\r?\n/)[0];

    return {
      name: tool.name,
      available: true,
      version: version ?? "Unknown version",
    };
  } catch (error: unknown) {
    return {
      name: tool.name,
      available: false,
      error: error instanceof Error
        ? error.message
        : String(error),
    };
  }
}

/**
 * Ejecuta el diagnóstico del entorno y de las herramientas requeridas.
 * Informa los resultados y establece un código de salida distinto de cero
 * si alguna herramienta no está disponible.
 */
async function main(): Promise<void> {
  console.log("Kinetik Doctor");
  console.log("------------------------------");
  console.log(`Node.js: ${process.version}`);
  console.log(`Platform: ${process.platform}`);
  console.log(`Architecture: ${process.arch}`);
  console.log("------------------------------");

  const results: ToolStatus[] = [];

  for (const tool of tools) {
    const status = await checkTool(tool);

    results.push(status);

    if (status.available) {
      console.log(`[OK] ${status.name}`);
      console.log(`     ${status.version}`);
    } else {
      console.error(`[ERROR] ${status.name}`);
      console.error(`        ${status.error}`);
    }
  }

  console.log("------------------------------");

  const available = results.filter((tool) => tool.available).length;

  console.log(`Available tools: ${available}/${tools.length}`);

  if (available === tools.length) {
    console.log("All required tools are available.");
  } else {
    console.error("Some required tools are unavailable.");
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});