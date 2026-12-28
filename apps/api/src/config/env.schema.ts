import { isAbsolute, parse, resolve } from 'node:path';

import { z } from 'zod';

const MAX_MEDIA_IMPORT_BYTES = 536_870_912;

const portSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(65535));

const storageRootSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) =>
      isAbsolute(value) && resolve(value) !== parse(resolve(value)).root,
    {
      message: 'Invalid media storage root.'
    }
  );

const narrationPathSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) =>
      !value.includes('\0') &&
      isAbsolute(value) &&
      resolve(value) !== parse(resolve(value)).root,
    {
      message: 'Invalid narration path.'
    }
  );

const mediaImportLimitSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(MAX_MEDIA_IMPORT_BYTES));

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: portSchema.default(3000),
  DB_HOST: z.string().trim().min(1).default('127.0.0.1'),
  DB_PORT: portSchema.default(5432),
  DB_NAME: z.string().trim().min(1),
  DB_USER: z.string().trim().min(1),
  DB_PASSWORD: z.string().min(1),
  MEDIA_STORAGE_ROOT: storageRootSchema.optional(),
  QWEN_PYTHON_PATH: narrationPathSchema.optional(),
  VOICE_REFERENCES_ROOT: narrationPathSchema.optional(),
  WHISPER_CLI_PATH: narrationPathSchema.optional(),
  WHISPER_MODEL_PATH: narrationPathSchema.optional(),
  FFMPEG_PATH: narrationPathSchema.optional(),
  FFPROBE_PATH: narrationPathSchema.optional(),
  RENDER_HYPERFRAMES_CLI: narrationPathSchema.optional(),
  RENDER_FONT_ROOT: narrationPathSchema.optional(),
  MEDIA_MAX_IMPORT_BYTES: mediaImportLimitSchema.default(MAX_MEDIA_IMPORT_BYTES)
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

  if (config.VITEST === 'true' && result.data.NODE_ENV !== 'test') {
    throw new Error('Automated tests require NODE_ENV=test');
  }

  if (
    result.data.NODE_ENV === 'test' &&
    (result.data.DB_NAME !== 'kinetik_test' ||
      result.data.DB_USER !== 'kinetik_test' ||
      result.data.DB_HOST !== '127.0.0.1' ||
      result.data.DB_PORT !== 5432)
  ) {
    throw new Error('Invalid test database configuration');
  }

  return result.data;
}
