import { z } from 'zod';

const portSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(65535));

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: portSchema.default(3000),
  DB_HOST: z.string().trim().min(1).default('127.0.0.1'),
  DB_PORT: portSchema.default(5432),
  DB_NAME: z.string().trim().min(1),
  DB_USER: z.string().trim().min(1),
  DB_PASSWORD: z.string().min(1)
});

export type EnvironmentVariables = z.infer<typeof envSchema>;

export function validateEnv(
  config: Record<string, unknown>
): EnvironmentVariables {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const invalidVariables = [
      ...new Set(result.error.issues.map((issue) => issue.path.join('.')))
    ];

    throw new Error(
      `Variables de entorno invalidas: ${invalidVariables.join(', ')}`
    );
  }

  return result.data;
}
