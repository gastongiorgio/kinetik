# @kinetik/contracts

Contratos TypeScript y esquemas Zod compartidos por las aplicaciones de Kinetik. El paquete centraliza las estructuras de datos y sus reglas de validación para evitar implementaciones incompatibles entre el frontend y el backend.

## Responsabilidades

- Definir contratos compartidos de Projects, Productions, ProductionDraft, Composition, Resources y narración.
- Validar estructuras, tipos y restricciones semánticas independientes de infraestructura.
- Exportar tipos TypeScript inferidos de los esquemas Zod.
- Mantener documentos serializables e independientes de los motores multimedia.
- Proporcionar errores con rutas de propiedades que permitan identificar los datos inválidos.

El paquete no accede a PostgreSQL, al sistema de archivos, a servicios externos ni a motores de renderizado.

## Stack

- TypeScript.
- Zod.
- Vitest.
- ESLint.
- Prettier.
- ESM y resolución NodeNext.

## Organización

```text
src/
├── projects/
│   └── project.schema.ts
├── productions/
│   ├── production.schema.ts
│   └── production-draft.schema.ts
├── compositions/
│   ├── composition-foundation.schema.ts
│   ├── composition-visual-elements.schema.ts
│   ├── composition-structure.schema.ts
│   ├── composition-time.schema.ts
│   ├── composition-temporal-elements.schema.ts
│   ├── composition-tracks.schema.ts
│   ├── composition-resources.schema.ts
│   ├── composition-safe-area.schema.ts
│   ├── composition-safe-area-geometry.ts
│   ├── composition-safe-area-policy.ts
│   ├── composition-safe-area-profiles.ts
│   └── composition-document.schema.ts
├── resources/
│   ├── media-asset.schema.ts
│   └── media-asset-http.schema.ts
├── narration/
│   ├── voice-profile.schema.ts
│   ├── speech-synthesis.schema.ts
│   ├── transcription.schema.ts
│   ├── subtitle-segmentation.schema.ts
│   └── narration-operation.schema.ts
└── index.ts

tests/
└── unit/
```

Las exportaciones públicas se centralizan en `src/index.ts`.

## Contratos de narración y subtítulos

| Archivo | Responsabilidad |
| --- | --- |
| `voice-profile.schema.ts` | Identidad vocal versionada, referencia, procedencia y permisos. |
| `speech-synthesis.schema.ts` | Entrada de síntesis, motor efectivo, integridad y metadatos del WAV. |
| `transcription.schema.ts` | Entrada, origen de audio, motor, palabras con tiempos y advertencias. |
| `subtitle-segmentation.schema.ts` | Bloques semánticos que conservan todas las palabras, su orden y sus intervalos. |
| `narration-operation.schema.ts` | Solicitudes, estados, etapas, errores y resultados independientes de la operación. |

Los tiempos de transcripción y segmentación se expresan en milisegundos
respecto del audio original. Su transformación a los tiempos globales de
composición y relativos a cada bloque corresponde a la integración posterior.

La síntesis admite inicialmente textos de hasta 10.000 caracteres.
La transcripción utiliza español y DTW por defecto y admite la selección
explícita del método convencional. Los bloques generados no contienen
propiedades visuales.

Las solicitudes no incluyen rutas físicas ni autorizaciones aportadas
por el cliente. La existencia, integridad y permisos de referencias y
recursos, la compatibilidad real de un resultado y el ciclo de ejecución
se comprueban en el backend. La clave de compatibilidad se representa
como SHA-256; su cálculo y la persistencia todavía deben implementarse.

## Contratos de borradores

El archivo `productions/production-draft.schema.ts` define los contratos compartidos de persistencia de composiciones.

| Esquema | Responsabilidad |
| --- | --- |
| `productionDraftRevisionSchema` | Entero entre 1 y 2147483647. |
| `createProductionDraftSchema` | Creación mediante `composition`. |
| `updateProductionDraftSchema` | Actualización mediante `composition` y `expectedRevision`. |
| `productionDraftSchema` | Representación persistida con identificador, documento, revisión y fechas. |

Los esquemas reutilizan `compositionDocumentSchema` y rechazan propiedades no admitidas. Los tipos TypeScript se infieren de los esquemas y se exportan desde `src/index.ts`.

La compatibilidad con la producción asociada, el estado del proyecto y la concurrencia requieren comprobaciones del backend.

La revisión del borrador es independiente de `schemaVersion`: la primera identifica cambios del documento editable y la segunda identifica la estructura admitida del contrato.

## Contratos de recursos multimedia

`media-asset.schema.ts` define los contratos de identidad lógica del recurso, archivo multimedia, ámbitos, metadatos técnicos, disponibilidad e importación.

| Contrato | Responsabilidad |
| --- | --- |
| `mediaAssetSchema` | Representación compartida de un recurso multimedia. |
| `mediaAssetListSchema` | Listado de recursos. |
| `mediaAssetQuerySchema` | Contexto de proyecto o producción, tipo multimedia y búsqueda. |
| `importMediaAssetSchema` | Metadatos de una importación. |
| `mediaAssetUploadMetadataSchema` | Metadatos multipart, incluido el nombre original del archivo. |
| `mediaImportCapabilitiesSchema` | Límite efectivo de tamaño comunicado por la API. |
| `mediaDraftReferenceSchema` | Referencia a un borrador afectado por una eliminación. |
| `mediaAssetDeletionImpactSchema` | Identificación del recurso, archivo, borradores afectados y token. |
| `mediaAssetDeletionConfirmationSchema` | Confirmación explícita de la eliminación. |

Los ámbitos discriminados son `GLOBAL`, `PROJECT` y `PRODUCTION`. Los metadatos técnicos se discriminan mediante `IMAGE`, `VIDEO` y `AUDIO`. El archivo conserva identidad, tamaño, SHA-256, nombre original, disponibilidad y fecha de creación.

Los estados de disponibilidad son `AVAILABLE`, `DELETION_PENDING` y `DELETED`.

Los contratos HTTP no exponen las rutas físicas ni las claves privadas de almacenamiento. La validación estructural de los metadatos no reemplaza la inspección real del contenido ni las comprobaciones de persistencia y disponibilidad del backend.

Las referencias de CompositionDocument utilizan la identidad del archivo (`assetFileId`), diferenciada de la identidad lógica del recurso y del identificador interno de la referencia en la composición.

### Selección multimedia por producción

El archivo `resources/production-resource.schema.ts` incorpora los contratos de selección del espacio de trabajo.

La incorporación recibe un objeto estricto `{ assetIds: UUID[] }` con al menos un UUID.

La respuesta contiene `{ assetIds: UUID[] }` y admite una selección vacía.

La compatibilidad de ámbitos, disponibilidad, restricciones de escritura e integridad se comprueban en el backend.

Esta selección no forma parte del documento de composición ni de su revisión.

## Modelo común de composición

`CompositionDocument` representa el contenido editable de una producción, independientemente de su persistencia, interfaz y motor de renderizado.

La versión inicial utiliza `schemaVersion: 1`.

### Modalidades admitidas

| Tipo de contenido | Modalidad | Salida inicial |
| --- | --- | --- |
| REEL | TEMPORAL | MP4 |
| STORY | TEMPORAL | MP4 |
| STORY | STATIC | PNG |
| CAROUSEL | STATIC | PNG |

El documento es una unión discriminada por `mode`. Los documentos estáticos contienen páginas; los temporales contienen escenas, pistas globales y FPS.

Los formatos de salida iniciales no constituyen una restricción permanente del producto.

### Componentes

| Contrato | Responsabilidad |
| --- | --- |
| Foundation | Versión, modalidad, lienzo, FPS y formato de salida. |
| Visual elements | Transformaciones, texto, imágenes y formas geométricas. |
| Structure | Páginas, escenas, capas y orden de contenido. |
| Time | Unidades temporales y rangos numéricos seguros. |
| Temporal elements | Elementos visuales temporales y video. |
| Tracks | Audio, subtítulos y superposiciones globales. |
| Resources | Referencias multimedia portables y metadatos. |
| Safe area | Márgenes proporcionales y políticas de posicionamiento. |
| Document | Integración y validación transversal. |

### Documento estático mínimo

```json
{
  "schemaVersion": 1,
  "contentType": "CAROUSEL",
  "mode": "STATIC",
  "canvas": {
    "width": 1080,
    "height": 1350,
    "backgroundColor": "#FFFFFF"
  },
  "safeArea": {
    "enabled": false,
    "margins": {
      "top": 0,
      "bottom": 0,
      "left": 0,
      "right": 0
    }
  },
  "resources": [],
  "pages": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "name": "Página 1",
      "layers": []
    }
  ],
  "output": {
    "format": "PNG"
  }
}
```

### Documento temporal mínimo

```json
{
  "schemaVersion": 1,
  "contentType": "REEL",
  "mode": "TEMPORAL",
  "canvas": {
    "width": 1080,
    "height": 1920,
    "backgroundColor": "#FFFFFF"
  },
  "timing": {
    "fps": 30
  },
  "safeArea": {
    "enabled": true,
    "margins": {
      "top": 0.1,
      "bottom": 0.2,
      "left": 0.1,
      "right": 0.1
    }
  },
  "resources": [],
  "scenes": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440002",
      "name": "Escena 1",
      "durationMs": 5000,
      "layers": []
    }
  ],
  "tracks": [],
  "output": {
    "format": "MP4"
  }
}
```

Las dimensiones, duraciones y márgenes de estos ejemplos son ilustrativos. No constituyen valores predeterminados obligatorios.

### Geometría y representación visual

- El origen del lienzo se encuentra en la esquina superior izquierda.
- Las coordenadas y dimensiones de elementos se expresan en píxeles del lienzo real.
- Las coordenadas pueden ser negativas y las dimensiones admiten valores fraccionarios positivos.
- La rotación se expresa en grados. La convención prevista es rotación horaria respecto del centro del elemento.
- La opacidad se expresa mediante valores entre 0 y 1.
- Los colores iniciales se representan mediante RGB hexadecimal de seis dígitos.
- El orden de las capas se establece desde el fondo hacia el frente mediante su posición en el array.
- El ajuste de imágenes y videos admite CONTAIN, COVER y STRETCH. Se prevé ajuste centrado en la representación inicial.
- El texto conserva espacios y saltos de línea, y admite contenido vacío durante la edición.
- El tamaño de fuente y el espaciado entre letras se expresan en píxeles. El interlineado es un factor relativo al tamaño de fuente.
- El rectángulo admite esquinas redondeadas. El radio no puede superar la mitad de su dimensión menor.
- Las formas admiten ausencia de relleno y de borde.

Las convenciones de representación deberán comprobarse posteriormente mediante pruebas del editor y de los adaptadores de render.

### Tiempo y pistas

Los tiempos utilizan milisegundos enteros seguros. Los intervalos incluyen el instante de inicio y excluyen el de finalización.

| Componente | Referencia temporal |
| --- | --- |
| Capa de escena | Inicio de la escena. |
| Audio global | Inicio de la composición. |
| Bloque de subtítulos | Inicio de la composición. |
| Palabra de subtítulo | Inicio del bloque. |
| Superposición global | Inicio de la composición. |
| Recorte de audio o video | Inicio del archivo original. |

Las escenas se reproducen consecutivamente. La duración total se deriva de la suma de sus duraciones; no se almacena como propiedad redundante.

Los clips de audio y video representan recortes a velocidad normal. El modelo inicial no admite cambios de velocidad, reproducción inversa ni bucles.

Las pistas globales pueden atravesar límites de escenas y constituyen la representación habitual de los elementos de las composiciones temporales en el editor:

- AUDIO: narración, música y efectos sonoros.
- SUBTITLE: bloques semánticos con estilo compartido y tiempos por palabra cuando estén disponibles.
- OVERLAY: elementos visuales y video con tiempos globales.

El audio admite ganancia lineal entre 0 y 4. Un valor de 0 representa silencio y 1 conserva la amplitud original. No equivale a una medición de intensidad sonora ni garantiza ausencia de saturación.

Los bloques de subtítulos y sus palabras deben estar ordenados y no superponerse dentro de su colección. Los subtítulos manuales pueden tener una colección de palabras vacía. El texto completo del bloque se conserva independientemente de las marcas por palabra.

Las pistas desactivadas conservan sus datos y se someten a las mismas validaciones estructurales y semánticas. Su exclusión de la reproducción y el render deberá implementarse en los consumidores.

#### Compatibilidad con composiciones anteriores

La función `convertSceneLayersToGlobalTracks` transforma las capas visuales locales de escenas en pistas globales de superposición.

La conversión calcula posiciones absolutas a partir de las duraciones acumuladas de las escenas, conserva los identificadores de elementos y sus propiedades, y utiliza un generador de identificadores proporcionado por el consumidor para crear las pistas.

La operación valida el documento resultante, conserva los recursos y las pistas globales existentes y no modifica el documento de entrada.

El editor utiliza esta capacidad para normalizar borradores temporales anteriores sin escribir directamente sobre la persistencia. Las composiciones estáticas mantienen su organización mediante capas de páginas.

No se introduce una migración física de PostgreSQL ni un cambio de versión del esquema por esta operación.

Las restricciones de edición, reorganización y limpieza de pistas vacías se gestionan mediante las operaciones del editor. La validación estructural del contrato y las políticas de interacción son responsabilidades diferenciadas.

### Recursos multimedia

Cada referencia contiene un UUID local a la composición, nombre, tipo multimedia, identificador de archivo gestionado y hash SHA-256 de los bytes correspondientes.

Los elementos y clips apuntan al catálogo mediante `resourceId`.

- IMAGE: imágenes estáticas.
- VIDEO: archivos de video.
- AUDIO: archivos de audio.

Los recursos temporales conservan una duración conocida o `null` cuando se desconoce.

Se permite reutilizar una referencia en varios elementos, mantener recursos sin utilizar y registrar referencias diferentes al mismo archivo.

Un `assetFileId` nulo es válido para referencias sin archivo asociado. La existencia de un UUID no garantiza que el archivo siga disponible.

Los identificadores y hashes se conservan sin normalización; las comparaciones de UUID son insensibles a mayúsculas y minúsculas.

La resolución física, pertenencia al proyecto, verificación real de hashes y acceso al almacenamiento corresponden al backend.

La eliminación posterior de un archivo no debe modificar los snapshots históricos: la disponibilidad se resuelve externamente.

### Zonas seguras

Los márgenes se almacenan como proporciones entre 0 y 1 respecto de las dimensiones reales del lienzo.

La suma de márgenes opuestos debe ser menor que 1. La configuración se conserva cuando la zona segura está desactivada.

Las políticas admitidas son:

- ENFORCE: exigir el cumplimiento de los márgenes.
- WARN: advertir si el elemento excede los límites.
- FREE: permitir posicionamiento libre.

El esquema admite una política general opcional mediante `defaultPolicy`. Los elementos pueden declarar una excepción individual mediante `safeAreaPolicy`.

La resolución utiliza, en orden de prioridad:

1. Política explícita del elemento.
2. Política general de la composición.
3. Política por tipo: WARN para textos y subtítulos; FREE para imágenes, videos y formas.

La ausencia de una política explícita conserva la compatibilidad con documentos anteriores.

Las utilidades geométricas compartidas calculan el área útil, convierten unidades y evalúan los límites de elementos rotados.

La evaluación distingue INACTIVE, FREE, WITHIN, WARNING, ADJUSTABLE y CONFLICT. Las operaciones de corrección permiten sugerir desplazamientos y ajustes proporcionales sujetos a validación.

Los perfiles predefinidos proporcionan referencias orientativas para reels, historias y carruseles, además de una referencia publicitaria vertical conservadora y un margen editorial del cinco por ciento.

La selección de un perfil establece sus márgenes sin introducir una dependencia del renderizador ni almacenar una identidad de perfil obligatoria.

Las ayudas visuales del editor no forman parte del contrato de composición. Las guías, reglas, sombreado, zoom, selección y controles permanecen fuera del documento.

La reutilización de las operaciones compartidas durante la generación automática y el renderizado definitivo deberá integrarse y validarse en las unidades correspondientes.

## Validaciones

### Estructurales

- Esquemas estrictos y propiedades compatibles con cada tipo.
- Versión de esquema admitida.
- Dimensiones, tiempos, UUID y valores numéricos válidos.
- Separación entre modalidades estáticas y temporales.
- Al menos una página o escena.
- Colecciones de capas y pistas que pueden estar vacías.

### Semánticas internas

- Identificadores únicos de páginas, escenas, elementos, pistas y clips dentro de su espacio de identidad.
- Identificadores de recursos únicos dentro de su catálogo independiente.
- Referencias multimedia existentes y compatibles.
- Recortes ajustados a la duración conocida del recurso.
- Capas contenidas en los límites temporales de su escena.
- Pistas globales contenidas en la duración de la composición.
- Subtítulos ordenados y sin superposición dentro de su colección.
- Rangos temporales dentro de la precisión segura de enteros.
- Márgenes con área útil positiva.

### Operativas pendientes

- Disponibilidad, pertenencia y metadatos reales de archivos multimedia.
- Disponibilidad de fuentes tipográficas.
- Evaluación geométrica de zonas seguras.
- Límites de procesamiento y compatibilidad de motores.
- Conversión consistente de milisegundos a fotogramas.
- Correspondencia entre editor, previsualización y render definitivo.

Un documento estructural y semánticamente válido no necesariamente está listo para renderizarse.

## Uso

```typescript
import {
  compositionDocumentSchema,
  type CompositionDocument
} from '@kinetik/contracts';

function parseComposition(input: unknown): CompositionDocument {
  return compositionDocumentSchema.parse(input);
}
```

Utilizar `safeParse` cuando resulte necesario manejar errores de validación sin lanzar excepciones.

El documento no contiene la identidad de Production, Project ni la revisión del borrador. Estas responsabilidades pertenecen al dominio y a la persistencia.

## Versionado

La versión de esquema es independiente de la versión del paquete y de la aplicación.

Actualmente se admite únicamente `schemaVersion: 1`. Las futuras incompatibilidades se resolverán mediante migraciones explícitas de documentos editables. No reinterpretar silenciosamente esquemas desconocidos ni modificar snapshots históricos.

## Estado de implementación

La issue #9 incorpora el contrato compartido de composición con 522 pruebas automatizadas.

La issue #11 integra el modelo de composición con la persistencia de borradores en el backend e incorpora 64 pruebas adicionales de contratos. La issue #15 integra el editor inicial; la issue #16 completa operaciones de edición visual, amplía validaciones e incorpora contratos de selección multimedia.

La issue #18 incorpora geometría de zonas seguras, evaluación y herencia de políticas, corrección proporcional y perfiles predefinidos. Permanecen pendientes la administración completa de perfiles personalizados, la edición avanzada, transiciones, keyframes, interpolación, mezcla real de audio, estilos avanzados de subtítulos, previsualización y renderizado.

## Validación

Desde la raíz del monorepositorio:

```powershell
pnpm validate:contracts
```

Este comando ejecuta las comprobaciones de formato, análisis estático, tipado, compilación y pruebas del paquete.

Validación integral:

```powershell
pnpm check
pnpm git:check:poc
```

### Evidencia al 9 de diciembre de 2026

| Suite | Pruebas aprobadas |
| --- | ---: |
| Projects | 17 |
| Productions | 48 |
| Composition — Foundation | 42 |
| Composition — Visual elements | 83 |
| Composition — Structure | 77 |
| Composition — Tracks | 117 |
| Composition — Resources | 57 |
| Composition — Safe area | 59 |
| Composition — Document | 87 |
| ProductionDraft | 64 |
| Resources: contratos multimedia | 171 |
| Resources: contratos HTTP | 31 |
| Resources: capacidades de importación | 11 |
| Total | 864 |

La validación local del commit `a767cb5` aprobó las 651 pruebas de contratos compartidos. Como referencia histórica, la validación integral del commit `4402a17` aprobó 1112 pruebas del monorepositorio.

La validación local de la issue #14, registrada en el commit `e28939d`, aprobó 864 pruebas de contratos compartidos, con 213 casos adicionales correspondientes a Resources.

### Validación de la issue #16

El procedimiento `validate:contracts` finalizó correctamente el 15/12/2026 sobre `53bb688`.

El inventario acumulado es de 890 pruebas, incluidas 18 nuevas de selección multimedia.

El extracto final disponible no contiene el resumen individual de Contracts.

La cantidad de pruebas no representa una medición porcentual de cobertura.

### Validación de la issue #18

La última validación específica de Contracts registró 1016 pruebas aprobadas en 18 archivos sobre la implementación de perfiles de reels, historias y carruseles.

El procedimiento integral del 18/12/2026, sobre `4f98b06`, aprobó nuevamente formato, análisis estático, tipado, compilación y pruebas.

No se modificaron los contratos entre la última validación específica y el cierre funcional de la rama.

La cantidad de pruebas no representa un porcentaje de cobertura.

### Validación de la unidad 12.2 (issue #20)

Validación específica del 21/12/2026 sobre `cd5f3a3`:
1296 pruebas aprobadas en 24 archivos, 169 nuevas respecto
del inventario de Contracts de la issue #19.

Formato, análisis estático, tipado y compilación aprobados.
No se repitieron las suites de API, Web y POC en esta unidad.

## Referencias

- [Especificación de ingeniería](../../docs/software-engineering-specification.md).
- [ADR-004 — Modelo común de composición y persistencia](../../docs/decisions/004-composition-model.md).
- [ADR-005 — Flujo de producción](../../docs/decisions/005-production-workflow.md).
- [Modelo conceptual de producción](../../docs/diagrams/production-class-model.md).
