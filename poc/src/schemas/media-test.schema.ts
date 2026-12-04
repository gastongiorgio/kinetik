import { z } from "zod";

/**
 * Estilos visuales admitidos por Kinetik.
 *
 * La clasificación de los recursos es declarativa.
 * No implica reconocimiento automático mediante IA.
 */
export const visualStyleSchema = z.enum([
  "2d",
  "3d",
  "realistic",
]);

export const mediaFitSchema = z.enum([
  "contain",
  "cover",
]);

const colorSchema = z.string().regex(
  /^#[0-9a-fA-F]{6}$/,
  "Invalid hexadecimal color.",
);

/**
 * Recurso multimedia de tipo imagen.
 */
const imageResourceSchema = z.strictObject({
  type: z.literal("image"),
  path: z.string().trim().min(1),
  visualStyle: visualStyleSchema,
});

/**
 * Recurso multimedia de tipo video.
 */
const videoResourceSchema = z.strictObject({
  type: z.literal("video"),
  path: z.string().trim().min(1),
  visualStyle: visualStyleSchema,
  startSeconds: z.number().finite().nonnegative().default(0),
});

/**
 * Recursos admitidos dentro de una escena.
 */
export const mediaResourceSchema = z.discriminatedUnion(
  "type",
  [
    imageResourceSchema,
    videoResourceSchema,
  ],
);

/**
 * Preferencias generales para los títulos.
 *
 * Los valores automáticos serán resueltos
 * por el motor de composición.
 */
export const titlePreferencesSchema = z.strictObject({
  position: z.enum([
    "auto",
    "top",
    "center",
    "bottom",
  ]).default("auto"),

  size: z.enum([
    "auto",
    "small",
    "medium",
    "large",
  ]).default("auto"),

  alignment: z.enum([
    "left",
    "center",
    "right",
  ]).default("center"),

  color: colorSchema.default("#FFFFFF"),
});

/**
 * Transiciones disponibles en la primera versión
 * de la composición multimedia.
 */
export const transitionSchema = z.discriminatedUnion(
  "type",
  [
    z.strictObject({
      type: z.literal("cut"),
    }),

    z.strictObject({
      type: z.literal("fade"),

      durationFrames: z.number()
        .int()
        .positive()
        .max(30),
    }),
  ],
);

/**
 * Define el contenido de una escena.
 *
 * El modo de ajuste particular es opcional.
 * Si no se proporciona, se utiliza el general.
 */
export const mediaSceneSchema = z.strictObject({
  id: z.string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),

  durationFrames: z.number()
    .int()
    .positive()
    .max(1800),

  title: z.string().trim().max(300).default(""),

  resource: mediaResourceSchema,

  fit: mediaFitSchema.optional(),
});

/**
 * Contrato de configuración multimedia de la PoC.
 *
 * Mantiene la resolución y los FPS utilizados
 * durante las pruebas anteriores de HyperFrames.
 */
export const mediaTestSchema = z.strictObject({
  schemaVersion: z.literal(1),

  visualStyle: visualStyleSchema,

  canvas: z.strictObject({
    width: z.literal(720),
    height: z.literal(1280),
    fps: z.literal(30),
  }),

  preferences: z.strictObject({
    backgroundColor: colorSchema.default("#101319"),

    fit: mediaFitSchema.default("cover"),

    title: titlePreferencesSchema,

    transition: transitionSchema,
  }),

  scenes: z.array(mediaSceneSchema).min(1),
}).superRefine((config, context) => {
  const sceneIds = new Set<string>();

  let totalFrames = 0;

  config.scenes.forEach((scene, index) => {
    totalFrames += scene.durationFrames;

    // Evita identificadores repetidos.
    if (sceneIds.has(scene.id)) {
      context.addIssue({
        code: "custom",
        path: ["scenes", index, "id"],
        message: `Duplicate scene identifier: ${scene.id}`,
      });
    }

    sceneIds.add(scene.id);

    // Todos los recursos deben compartir el estilo
    // visual general de la producción.
    if (scene.resource.visualStyle !== config.visualStyle) {
      context.addIssue({
        code: "custom",
        path: [
          "scenes",
          index,
          "resource",
          "visualStyle",
        ],
        message:
          "Resource visual style does not match production.",
      });
    }

    // Reserva suficiente tiempo para las transiciones
    // sin consumir completamente la escena.
    const transition = config.preferences.transition;

    if (transition.type === "fade") {
      const transitionCount =
        Number(index > 0) +
        Number(index < config.scenes.length - 1);

      const requiredFrames =
        transition.durationFrames * transitionCount;

      if (scene.durationFrames <= requiredFrames) {
        context.addIssue({
          code: "custom",
          path: ["scenes", index, "durationFrames"],
          message:
            "Scene is too short for the selected transition.",
        });
      }
    }
  });

  // Límite preventivo de 60 segundos para esta PoC.
  if (totalFrames > 1800) {
    context.addIssue({
      code: "custom",
      path: ["scenes"],
      message:
        "Composition exceeds the maximum duration of 60 seconds.",
    });
  }
});

/**
 * Tipos derivados del contrato validado.
 */
export type VisualStyle = z.infer<
  typeof visualStyleSchema
>;

export type MediaResource = z.infer<
  typeof mediaResourceSchema
>;

export type TitlePreferences = z.infer<
  typeof titlePreferencesSchema
>;

export type MediaScene = z.infer<
  typeof mediaSceneSchema
>;

export type MediaTestConfig = z.infer<
  typeof mediaTestSchema
>;
