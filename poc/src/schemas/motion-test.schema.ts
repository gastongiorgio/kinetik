import { z } from "zod";

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/);

/**
 * Define y valida los parámetros personalizables
 * de la plantilla Motion Test.
 */
export const motionTestSchema = z.strictObject({
  title: z.string().trim().min(1).max(30),
  subtitle: z.string().trim().min(1).max(50),
  backgroundColor: hexColorSchema,
  accentColor: hexColorSchema,
  barHeights: z
    .array(
      z.number().int().min(0).max(240)
    )
    .length(4),
});

/** Configuración validada de la plantilla Motion Test. */
export type MotionTestConfig = z.infer<typeof motionTestSchema>;