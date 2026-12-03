import { readFile } from "node:fs/promises";
import {
  motionTestSchema,
  type MotionTestConfig,
} from "../schemas/motion-test.schema.js";

/**
 * Carga y valida una configuración JSON de la plantilla Motion Test.
 *
 * @param filePath Ruta del archivo de configuración.
 * @returns Configuración validada y tipada.
 * @throws Error si falla la lectura, el análisis JSON o la validación.
 */
export async function loadMotionTestConfig(
  filePath: string,
): Promise<MotionTestConfig> {
  const content = await readFile(filePath, "utf8");

  let data: unknown;

  try {
    data = JSON.parse(content);
  } catch (error: unknown) {
    throw new Error(
      `Invalid JSON in "${filePath}"`,
      { cause: error },
    );
  }

  const result = motionTestSchema.safeParse(data);

  if (!result.success) {
    const errors = result.error.issues.map((issue) => {
      const field = issue.path.join(".") || "(root)";

      return `${field}: ${issue.message}`;
    });

    throw new Error(`Invalid configuration in "${filePath}":\n${errors.join("\n")}`);
  }

  return result.data;
}