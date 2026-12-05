import { z } from "zod";

/**
 * Estilos visuales admitidos por Kinetik.
 *
 * La clasificación de los recursos es declarativa.
 * No implica reconocimiento automático mediante IA.
 */
export const visualStyleSchema = z.enum(["2d", "3d", "realistic"]);

export const mediaFitSchema = z.enum(["contain", "cover"]);

const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hexadecimal color.");

/**
 * Tipografías admitidas provisionalmente durante la PoC.
 * Su disponibilidad efectiva se comprobará al renderizar.
 */
export const fontFamilySchema = z.enum([
  "Arial",
  "Verdana",
  "Georgia",
  "Impact",
  "Trebuchet MS",
  "Courier New",
]);

/**
 * Pesos tipográficos admitidos.
 * La disponibilidad depende de cada familia tipográfica.
 */
export const fontWeightSchema = z.number().int().min(100).max(900).multipleOf(100);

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
  [imageResourceSchema, videoResourceSchema],
);

/**
 * Preferencias generales para los títulos.
 *
 * Las propiedades nuevas son opcionales para mantener
 * la compatibilidad con configuraciones anteriores.
 *
 * Los valores automáticos serán resueltos
 * por el motor de composición.
 */
export const titlePreferencesSchema = z.strictObject({
  position: z.enum(["auto", "top", "center", "bottom", "manual"]).default("auto"),
  size: z.enum(["auto", "small", "medium", "large", "manual"]).default("auto"),
  alignment: z.enum(["left", "center", "right"]).default("center"),
  color: colorSchema.default("#FFFFFF"),

  // Tipografía.
  fontFamily: fontFamilySchema.optional(),
  fontWeight: fontWeightSchema.optional(),
  fontSize: z.number().int().min(12).max(200).optional(),

  // Posicionamiento y dimensiones.
  x: z.number().int().min(0).max(719).optional(),
  y: z.number().int().min(0).max(1279).optional(),
  blockWidth: z.number().int().min(25).max(720).optional(),

  // Espaciado.
  lineHeight: z.number().finite().min(1).max(2.5).optional(),

  // Apariencia del fondo.
  backgroundColor: colorSchema.optional(),
  backgroundOpacity: z.number().finite().min(0).max(1).optional(),
  borderRadius: z.number().int().min(0).max(100).optional(),
}).superRefine((preferences, context) => {
  // El tamaño manual requiere un valor exacto.
  if (preferences.size === "manual" && preferences.fontSize === undefined) {
    context.addIssue({
      code: "custom",
      path: ["fontSize"],
      message: "Manual title size requires fontSize.",
    });
  }

  // Evita configuraciones ambiguas de tamaño.
  if (preferences.size !== "manual" && preferences.fontSize !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["fontSize"],
      message: "fontSize requires manual title size.",
    });
  }

  // La posición manual requiere ambas coordenadas.
  if (preferences.position === "manual") {
    if (preferences.x === undefined) {
      context.addIssue({
        code: "custom",
        path: ["x"],
        message: "Manual title position requires x.",
      });
    }

    if (preferences.y === undefined) {
      context.addIssue({
        code: "custom",
        path: ["y"],
        message: "Manual title position requires y.",
      });
    }
  } else {
    // Evita combinar coordenadas manuales con posiciones automáticas.
    if (preferences.x !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["x"],
        message: "x requires manual title position.",
      });
    }

    if (preferences.y !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["y"],
        message: "y requires manual title position.",
      });
    }
  }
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
      durationFrames: z.number().int().positive().max(30),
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
  id: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  durationFrames: z.number().int().positive().max(1800),
  title: z.string().trim().max(300).default(""),
  resource: mediaResourceSchema,
  fit: mediaFitSchema.optional(),
});

/**
 * Contrato de configuración multimedia de la POC.
 *
 * Admite composiciones verticales HD y Full HD a 30 FPS.
 */
export const mediaTestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  visualStyle: visualStyleSchema,

  canvas: z.union([
    z.strictObject({
      width: z.literal(720),
      height: z.literal(1280),
      fps: z.literal(30)
    }),
    z.strictObject({
      width: z.literal(1080),
      height: z.literal(1920),
      fps: z.literal(30)
    })
  ]),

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
        path: ["scenes", index, "resource", "visualStyle"],
        message: "Resource visual style does not match production.",
      });
    }

    // Reserva suficiente tiempo para las transiciones
    // sin consumir completamente la escena.
    const transition = config.preferences.transition;

    if (transition.type === "fade") {
      const transitionCount = Number(index > 0) + Number(index < config.scenes.length - 1);
      const requiredFrames = transition.durationFrames * transitionCount;

      if (scene.durationFrames <= requiredFrames) {
        context.addIssue({
          code: "custom",
          path: ["scenes", index, "durationFrames"],
          message: "Scene is too short for the selected transition.",
        });
      }
    }
  });

  // Límite preventivo de 60 segundos para esta PoC.
  if (totalFrames > 1800) {
    context.addIssue({
      code: "custom",
      path: ["scenes"],
      message: "Composition exceeds the maximum duration of 60 seconds.",
    });
  }
});

/**
 * Tipos derivados del contrato validado.
 */
export type VisualStyle = z.infer<typeof visualStyleSchema>;
export type MediaResource = z.infer<typeof mediaResourceSchema>;
export type FontFamily = z.infer<typeof fontFamilySchema>;
export type FontWeight = z.infer<typeof fontWeightSchema>;
export type TitlePreferences = z.infer<typeof titlePreferencesSchema>;
export type MediaScene = z.infer<typeof mediaSceneSchema>;
export type MediaTestConfig = z.infer<typeof mediaTestSchema>;