# Kinetik — Catálogo de pruebas y validación técnica

## 1. Alcance

Documentación de las pruebas automatizadas y validaciones multimedia correspondientes a la prueba de concepto (POC) de Kinetik.

El catálogo identifica los módulos evaluados, los comportamientos verificados, los procedimientos de ejecución y los resultados obtenidos.

Su mantenimiento forma parte de los criterios de finalización de funcionalidades y correcciones del proyecto.

## 2. Estado actual

| Categoría | Archivos | Casos | Aprobados | Fallidos |
| --- | ---: | ---: | ---: | ---: |
| Unitarias | 10 | 112 | 112 | 0 |
| Integración | 9 | 76 | 76 | 0 |
| Navegador | 1 | 24 | 24 | 0 |
| **Total** | **20** | **212** | **212** | **0** |

Última validación automatizada: 5 de diciembre de 2026.

TypeScript: sin errores.

Los resultados corresponden a las últimas ejecuciones registradas. Las cantidades indican casos de prueba, no porcentajes de cobertura de código.

Las 188 pruebas de Node.js corresponden a la regresión final de POC-015/016. Las 24 pruebas de navegador corresponden a la última ejecución de POC-013: no se repitieron porque el motor de posicionamiento no cambió. La composición final se verificó adicionalmente mediante HyperFrames y revisión audiovisual.

Las validaciones multimedia de ejecución manual se registran independientemente.

## 3. Entorno y dependencias

| Tecnología | Aplicación |
| --- | --- |
| Node.js 24 | Entorno de ejecución. |
| node:test | Ejecución de pruebas automatizadas. |
| node:assert/strict | Comprobación de resultados. |
| TypeScript | Implementación y verificación estática. |
| TSX | Ejecución de archivos TypeScript. |
| pnpm | Gestión de dependencias y comandos del workspace. |
| Zod | Validación de contratos y configuraciones. |
| Sharp | Procesamiento de imágenes. |
| FFmpeg | Procesamiento y normalización multimedia. |
| FFprobe | Inspección de metadatos multimedia. |
| GSAP | Animaciones y transiciones. |
| HyperFrames 0.10.8 | Validación y renderizado de composiciones HTML. |
| Navegador web | Validación del motor de posicionamiento de textos. |

Las dependencias y sus versiones se administran mediante los manifiestos del workspace y el archivo pnpm-lock.yaml.

La estrategia tecnológica prevista para el MVP se encuentra en la [especificación de ingeniería de software](../../docs/software-engineering-specification.md).

## 4. Organización

    poc/
    ├── src/
    ├── tests/
    │   ├── unit/
    │   │   ├── composition/
    │   │   ├── hyperframes/
    │   │   ├── schemas/
    │   │   └── subtitles/
    │   ├── integration/
    │   │   ├── composition/
    │   │   ├── config/
    │   │   ├── hyperframes/
    │   │   ├── media/
    │   │   ├── process/
    │   │   └── subtitles/
    │   ├── browser/
    │   │   └── composition/
    │   └── README.md
    ├── package.json
    └── tsconfig.json

Las pruebas se mantienen separadas del código funcional y se organizan por alcance y módulo.

- unit/: planificadores, generadores, contratos y funciones independientes.
- integration/: interacción entre módulos, dependencias multimedia y sistema de archivos.
- browser/: comportamientos dependientes del DOM y del motor de representación visual.

Las suites que combinan diferentes niveles de comprobación se clasifican según el alcance general del archivo.

## 5. Ejecución

Todos los comandos se ejecutan desde la raíz del repositorio.

### 5.1. Comandos disponibles

| Comando | Responsabilidad |
| --- | --- |
| `pnpm test` | Ejecutar pruebas unitarias y de integración. |
| `pnpm test:unit` | Ejecutar pruebas unitarias. |
| `pnpm test:integration` | Ejecutar pruebas de integración. |
| `pnpm test:browser` | Abrir las pruebas HTML en el navegador. |
| `pnpm typecheck` | Verificar los tipos de TypeScript. |
| `pnpm doctor` | Diagnosticar el entorno de ejecución. |

Las suites generales de Node.js utilizan `--test-concurrency=1` para ejecutar los archivos secuencialmente y reducir la competencia por recursos multimedia.

El comando `pnpm test` no incluye las pruebas de navegador.

El comando `pnpm test:browser` abre el HTML en el navegador predeterminado de Windows. Los casos se ejecutan automáticamente, pero su resultado debe comprobarse visualmente.

### 5.2. Ejecución por archivo

    pnpm --filter @kinetik/poc exec tsx --test tests/unit/hyperframes/build-overlap-timeline.test.ts

Las rutas utilizadas con este comando son relativas al directorio poc.

### 5.3. Ejecución por nombre de prueba

    pnpm --filter @kinetik/poc exec tsx --test --test-name-pattern="overlap timeline calculates the reduced composition duration" tests/unit/hyperframes/build-overlap-timeline.test.ts

### 5.4. Requisitos

- Dependencias del workspace instaladas.
- Node.js y pnpm compatibles con las versiones del proyecto.
- FFmpeg y FFprobe disponibles en PATH.
- Navegador compatible con las pruebas del motor de textos.

Las pruebas existentes de normalización, segmentación y exportación de subtítulos no requieren ejecutar Whisper.cpp.

Las pruebas unitarias de generación de composiciones no requieren archivos multimedia reales ni renderizados mediante HyperFrames.

## 6. Catálogo de pruebas unitarias

### 6.1. Planificador temporal

**Módulo:** Composition.

**Pruebas:** [build-timeline.test.ts](unit/composition/build-timeline.test.ts)

**Código relacionado:**

- [build-timeline.ts](../src/composition/build-timeline.ts)
- [media-test.schema.ts](../src/schemas/media-test.schema.ts)

**Cantidad:** 16 pruebas.

**Objetivo:** verificar la planificación temporal de escenas y la validación de configuraciones multimedia.

Casos verificados:

1. Cálculo de la duración total.
2. Límites consecutivos de las escenas.
3. Conversión de fotogramas a segundos.
4. Asignación de transiciones Fade internas.
5. Compatibilidad con cortes directos.
6. Composiciones de una sola escena.
7. Precisión temporal con segundos fraccionarios.
8. Ajuste multimedia general y específico por escena.
9. Conservación del instante inicial del video original.
10. Rechazo de identificadores duplicados.
11. Rechazo de estilos visuales mezclados.
12. Compatibilidad con producciones homogéneas 2D y 3D.
13. Rechazo de escenas demasiado cortas para sus transiciones.
14. Rechazo de composiciones superiores a 60 segundos.
15. Rechazo de composiciones vacías.
16. Resultados deterministas sin modificar la configuración original.

### 6.2. Planificador Fade

**Módulo:** HyperFrames.

**Pruebas:** [build-fade-transition.test.ts](unit/hyperframes/build-fade-transition.test.ts)

**Código:** [build-fade-transition.ts](../src/hyperframes/build-fade-transition.ts)

**Cantidad:** 10 pruebas.

**Objetivo:** verificar la planificación de fundidos al fondo sin alterar la duración de la composición.

Casos verificados:

1. Conservación de la duración de la composición.
2. Generación de los intervalos internos esperados.
3. Conversión de fotogramas a segundos.
4. Dirección correcta de los cambios de opacidad.
5. Ausencia de intervalos de fundido superpuestos.
6. Conservación del primer y último fotograma sin fundido.
7. Ausencia de fundidos para cortes directos.
8. Compatibilidad con una sola escena.
9. Precisión con duraciones fraccionarias en segundos.
10. Resultados deterministas sin modificar los datos originales.

### 6.3. Planificador de superposiciones

**Módulo:** HyperFrames.

**Pruebas:** [build-overlap-timeline.test.ts](unit/hyperframes/build-overlap-timeline.test.ts)

**Código:** [build-overlap-timeline.ts](../src/hyperframes/build-overlap-timeline.ts)

**Cantidad:** 12 pruebas.

**Objetivo:** verificar la planificación temporal compartida por las transiciones Dissolve y Slide.

Casos verificados:

1. Cálculo de la duración reducida de la composición.
2. Límites temporales correctos de las escenas.
3. Conservación de las duraciones individuales.
4. Identificación de las escenas saliente y entrante.
5. Cálculo de los intervalos de transición.
6. Máximo de dos escenas activas simultáneamente.
7. Escenas consecutivas cuando no existe superposición.
8. Ausencia de superposición para una sola escena.
9. Rechazo de duraciones de superposición inválidas.
10. Rechazo de escenas demasiado cortas.
11. Rechazo de configuraciones temporales inválidas.
12. Resultados deterministas sin modificar los datos originales.

**Limitación:** el planificador experimental reduce la duración total de la composición. La política definitiva de sincronización con narraciones permanece pendiente.

### 6.4. Generador Dissolve

**Módulo:** HyperFrames.

**Pruebas:** [build-dissolve-project.test.ts](unit/hyperframes/build-dissolve-project.test.ts)

**Código:** [build-dissolve-project.ts](../src/hyperframes/build-dissolve-project.ts)

**Cantidad:** 11 pruebas.

**Objetivo:** verificar la generación de composiciones HTML con fundidos cruzados entre escenas.

Casos verificados:

1. Uso de la duración temporal reducida.
2. Superposición temporal y pistas independientes.
3. Opacidad inicial y orden de capas reproducibles.
4. Compatibilidad con imágenes y videos preparados.
5. Carga única de GSAP dentro de head antes del runtime.
6. Transferencia del plan de superposición al runtime.
7. Ausencia de títulos y audio en el generador experimental.
8. Rechazo de composiciones sin superposición.
9. Rechazo de escenas con orden inválido.
10. Rechazo de rutas multimedia y colores inválidos.
11. Generación determinista sin modificar la composición original.

**Validaciones multimedia complementarias:**

- Imagen a video.
- Video a imagen.
- Video a video mediante segmentos independientes de una misma fuente.

Estas pruebas unitarias verifican la estructura HTML y la configuración del runtime. No ejecutan GSAP ni comparan fotogramas renderizados.

La validación de videos superpuestos se registra en la sección 9.3.

La integración de títulos y audio permanece pendiente.

### 6.5. Personalización de títulos

**Módulo:** HyperFrames.

**Pruebas:** [custom-title-preferences.test.ts](unit/hyperframes/custom-title-preferences.test.ts)

**Código:** [build-media-project.ts](../src/hyperframes/build-media-project.ts)

**Cantidad:** 6 pruebas.

**Objetivo:** verificar la transferencia de preferencias de títulos a las composiciones HTML.

Casos verificados:

1. Transferencia de preferencias personalizadas a atributos HTML.
2. Conservación de valores iguales a cero.
3. Omisión de atributos opcionales no configurados.
4. Omisión de preferencias cuando los títulos están desactivados.
5. Rechazo de preferencias inválidas.
6. Conservación de la composición original.

### 6.6. Validación de preferencias de títulos

**Módulo:** Schemas.

**Pruebas:** [title-preferences.test.ts](unit/schemas/title-preferences.test.ts)

**Código:** [media-test.schema.ts](../src/schemas/media-test.schema.ts)

**Cantidad:** 15 pruebas.

**Objetivo:** validar los contratos de configuración de títulos antes de su utilización por el motor visual.

Casos verificados:

1. Conservación de valores predeterminados anteriores.
2. Compatibilidad con configuraciones preestablecidas anteriores.
3. Aceptación de configuraciones manuales completas.
4. Tamaño automático con posición manual.
5. Tamaño manual con posición automática.
6. Rechazo de tamaños manuales sin tamaño explícito.
7. Rechazo de posiciones manuales sin coordenadas.
8. Rechazo de valores manuales y automáticos incompatibles.
9. Aceptación de familias y pesos tipográficos admitidos.
10. Rechazo de valores tipográficos no admitidos.
11. Aceptación de límites válidos de coordenadas y ancho.
12. Rechazo de coordenadas y anchos inválidos.
13. Aceptación de fondos transparentes y opacos.
14. Rechazo de configuraciones de fondo inválidas.
15. Rechazo de propiedades desconocidas.

### 6.7. Normalización de subtítulos

**Módulo:** Subtitles.

**Pruebas:** [normalize-timestamps.test.ts](unit/subtitles/normalize-timestamps.test.ts)

**Código:** [normalize-timestamps.ts](../src/subtitles/normalize-timestamps.ts)

**Cantidad:** 8 pruebas.

**Objetivo:** verificar la normalización y reconstrucción de marcas temporales de subtítulos.

Casos verificados:

1. Conservación de marcas convencionales válidas.
2. Descarte de segmentos vacíos con advertencia.
3. Corrección de duraciones nulas o demasiado cortas sin perder palabras.
4. Corrección de superposiciones e intervalos fuera del audio.
5. Reconstrucción de palabras DTW fragmentadas en varios tokens.
6. Rechazo de marcas DTW ausentes.
7. Rechazo de reconstrucciones DTW incompletas.
8. Rechazo de audios demasiado cortos para todas las palabras.

Estas pruebas no evalúan la precisión acústica del reconocimiento de voz.

### 6.8. Generador Slide

**Módulo:** HyperFrames.

**Pruebas:** [build-slide-project.test.ts](unit/hyperframes/build-slide-project.test.ts)

**Código relacionado:**

- [build-slide-project.ts](../src/hyperframes/build-slide-project.ts)
- [build-overlap-timeline.ts](../src/hyperframes/build-overlap-timeline.ts)

**Cantidad:** 17 pruebas.

**Objetivo:** verificar la generación de composiciones HTML con desplazamientos simultáneos entre escenas.

Casos verificados:

1. Desplazamiento correcto hacia la izquierda.
2. Desplazamiento correcto hacia la derecha.
3. Desplazamiento correcto hacia arriba.
4. Desplazamiento correcto hacia abajo.
5. Utilización de la izquierda como dirección predeterminada.
6. Conservación de dimensiones y duración planificada, con recorte del contenido fuera del lienzo.
7. Superposición temporal, pistas independientes y orden de capas.
8. Compatibilidad con imágenes y reproducción de videos preparados desde el instante cero.
9. Carga única de GSAP dentro de head antes de inicializar el runtime.
10. Configuración de animaciones simultáneas para las escenas saliente y entrante.
11. Ausencia de títulos y audio en el generador experimental.
12. Rechazo de composiciones sin superposición.
13. Rechazo de direcciones no admitidas.
14. Rechazo de escenas con orden inválido.
15. Rechazo de rutas de recursos multimedia inválidas.
16. Rechazo de colores de fondo inválidos.
17. Generación determinista sin modificar la composición original.

**Validaciones multimedia complementarias:**

- Slide Left con imágenes y video.
- Slide Right con imágenes y video.
- Slide Up con imágenes y video.
- Slide Down con imágenes y video.
- Slide Left con dos videos superpuestos.

Las pruebas unitarias verifican la estructura HTML, el plan temporal y las instrucciones de animación generadas. No ejecutan GSAP ni comparan fotogramas renderizados.

Los resultados multimedia se registran en las secciones 9.2 y 9.3.

La integración de títulos y audio permanece pendiente.

### 6.9. Segmentación semántica de subtítulos

**Módulo:** Subtitles.

**Pruebas:** [segment-subtitles.test.ts](unit/subtitles/segment-subtitles.test.ts)

**Código:** [segment-subtitles.ts](../src/subtitles/segment-subtitles.ts)

**Cantidad:** 13 pruebas.

**Objetivo:** verificar la agrupación automática de palabras por unidades de sentido, conservando la integridad y sincronización de la transcripción.

Casos verificados:

1. Agrupación de Alejandro en cinco bloques esperados.
2. Agrupación de Valentina en catorce bloques esperados.
3. Separación de oraciones independientes.
4. Conservación de cantidades decimales y porcentajes.
5. Conservación de separaciones temporales extensas.
6. Compatibilidad con una palabra individual.
7. Conservación de palabras que exceden el límite de caracteres.
8. Respeto del límite de caracteres en bloques ordinarios.
9. Rechazo de entrada vacía.
10. Rechazo de intervalos temporales inválidos.
11. Rechazo de intervalos superpuestos.
12. Rechazo de texto vacío.
13. Determinismo e inmutabilidad.

Las pruebas utilizan fixtures independientes de archivos de audio y no evalúan comprensión lingüística universal ni precisión acústica.

### 6.10. Resolución del lienzo

**Módulo:** Schemas.

**Pruebas:** [media-canvas.test.ts](unit/schemas/media-canvas.test.ts)

**Código relacionado:**

- [media-test.schema.ts](../src/schemas/media-test.schema.ts)
- [build-timeline.ts](../src/composition/build-timeline.ts)

**Cantidad:** 4 pruebas.

**Objetivo:** verificar el contrato de resolución vertical y su propagación al planificador temporal sin alterar la compatibilidad existente.

Casos verificados:

1. Compatibilidad con composiciones HD verticales de 720 × 1280.
2. Compatibilidad con composiciones Full HD verticales de 1080 × 1920.
3. Rechazo de combinaciones de dimensiones no admitidas.
4. Rechazo de frecuencias de fotogramas distintas de 30 FPS.

Las pruebas comprueban validación y planificación; la preparación real de los recursos Full HD se verifica en la sección 9.7. El posicionamiento manual conserva los límites del contrato original.

## 7. Catálogo de pruebas de integración

### 7.1. Preparación de composiciones

**Módulo:** Composition.

**Pruebas:** [prepare-composition.test.ts](integration/composition/prepare-composition.test.ts)

**Código:** [prepare-composition.ts](../src/composition/prepare-composition.ts)

**Cantidad:** 5 pruebas.

**Objetivo:** verificar la preparación conjunta de recursos multimedia y manifiestos.

Casos verificados:

1. Preparación de recursos y generación de un manifiesto portable.
2. Conservación de los recursos y configuraciones originales.
3. Protección de producciones existentes contra sobrescritura.
4. Limpieza de producciones incompletas después de errores.
5. Rechazo de configuraciones inválidas antes de crear resultados.

**Dependencias:** Sharp, FFmpeg, FFprobe y sistema de archivos.

### 7.2. Configuración multimedia

**Módulo:** Config.

**Pruebas:** [load-media-test-config.test.ts](integration/config/load-media-test-config.test.ts)

**Código:** [load-media-test-config.ts](../src/config/load-media-test-config.ts)

**Cantidad:** 9 pruebas.

**Objetivo:** verificar la lectura, resolución de recursos y validación de configuraciones multimedia.

Casos verificados:

1. Resolución de rutas relativas de recursos.
2. Conservación del JSON original.
3. Compatibilidad con archivos UTF-8 BOM.
4. Aplicación de valores predeterminados.
5. Rechazo de recursos inexistentes.
6. Rechazo de directorios utilizados como recursos.
7. Rechazo de configuraciones inválidas.
8. Rechazo de JSON malformado.
9. Rechazo de archivos de configuración inexistentes.

### 7.3. Configuración de animaciones

**Módulo:** Config.

**Pruebas:** [load-motion-test-config.test.ts](integration/config/load-motion-test-config.test.ts)

**Código:** [load-motion-test-config.ts](../src/config/load-motion-test-config.ts)

**Cantidad:** 3 pruebas.

**Objetivo:** verificar la carga de configuraciones de la plantilla experimental Motion Test.

Casos verificados:

1. Carga de la configuración predeterminada.
2. Carga de la configuración alternativa.
3. Rechazo de la configuración inválida.

**Recursos:** archivos motion-test de poc/configs/.

### 7.4. Generador multimedia

**Módulo:** HyperFrames.

**Pruebas:** [build-media-project.test.ts](integration/hyperframes/build-media-project.test.ts)

**Código:** [build-media-project.ts](../src/hyperframes/build-media-project.ts)

**Cantidad:** 17 pruebas.

**Objetivo:** verificar la generación de composiciones HTML y la preparación de sus archivos auxiliares.

Casos verificados:

1. Atributos válidos del contenedor principal.
2. Intervalos temporales y pistas correctas de los clips.
3. Reproducción de videos preparados desde el instante cero.
4. Compatibilidad con cantidades variables de escenas.
5. Rechazo de rutas multimedia inválidas.
6. Rechazo de colores de fondo inválidos.
7. Generación determinista sin modificar los datos originales.
8. Escritura del HTML conservando manifiestos y recursos.
9. Protección de archivos HTML existentes.
10. Títulos desactivados por defecto.
11. Títulos sincronizados con las escenas en una pista independiente.
12. Transferencia de preferencias de títulos.
13. Escape seguro del contenido textual insertado en HTML.
14. Omisión de clips para títulos vacíos.
15. Copia del motor original de posicionamiento de textos.
16. Protección de motores de textos existentes.
17. Limpieza del script copiado cuando falla la creación del HTML.

### 7.5. Integración de Fade

**Módulo:** HyperFrames.

**Pruebas:** [fade-transition-integration.test.ts](integration/hyperframes/fade-transition-integration.test.ts)

**Código relacionado:**

- [build-media-project.ts](../src/hyperframes/build-media-project.ts)
- [build-fade-transition.ts](../src/hyperframes/build-fade-transition.ts)

**Cantidad:** 10 pruebas.

**Objetivo:** verificar la integración entre el planificador Fade, la composición multimedia y GSAP.

Casos verificados:

1. Transiciones desactivadas por defecto.
2. Cortes directos sin necesidad de una línea temporal GSAP.
3. Carga única de GSAP dentro de head antes del runtime.
4. Capa de transición durante toda la composición.
5. Transferencia del plan original de transiciones.
6. Compatibilidad de Fade sin títulos.
7. Copia de ambos scripts locales conservando los recursos.
8. Ausencia de copia de GSAP para cortes directos.
9. Protección de GSAP existente y limpieza de scripts nuevos ante errores.
10. Limpieza de ambos scripts cuando el HTML ya existe.

La tercera prueba protege contra una regresión relacionada con el orden de carga de GSAP detectada durante la POC-011.

### 7.6. Procesamiento de imágenes

**Módulo:** Media.

**Pruebas:** [image.test.ts](integration/media/image.test.ts)

**Código:** [image.ts](../src/media/image.ts)

**Cantidad:** 8 pruebas.

**Objetivo:** verificar la inspección y preparación de imágenes mediante Sharp.

Casos verificados:

1. Obtención de metadatos PNG normalizados.
2. Compatibilidad con imágenes JPEG.
3. Ajuste contain con proporciones conservadas y relleno transparente.
4. Ajuste cover con recorte central.
5. Conservación de transparencia existente.
6. Rechazo de dimensiones de destino inválidas.
7. Rechazo de formatos no admitidos.
8. Protección de archivos existentes y recursos originales.

### 7.7. Procesamiento de videos

**Módulo:** Media.

**Pruebas:** [video.test.ts](integration/media/video.test.ts)

**Código:** [video.ts](../src/media/video.ts)

**Cantidad:** 11 pruebas.

**Objetivo:** verificar el procesamiento y la normalización de videos mediante FFmpeg y FFprobe.

Casos verificados:

1. Obtención de metadatos normalizados.
2. Ajuste contain y normalización del resultado.
3. Ajuste cover.
4. Aplicación de opciones predeterminadas.
5. Rechazo de dimensiones inválidas.
6. Rechazo de velocidades de fotogramas inválidas.
7. Rechazo de segmentos temporales inválidos.
8. Rechazo de duraciones no alineadas con fotogramas.
9. Rechazo de colores de fondo inválidos.
10. Rechazo de extensiones no admitidas.
11. Protección de originales y resultados existentes.

### 7.8. Exportación de subtítulos

**Módulo:** Subtitles.

**Pruebas:** [export-subtitles.test.ts](integration/subtitles/export-subtitles.test.ts)

**Código:** [export-subtitles.ts](../src/subtitles/export-subtitles.ts)

**Cantidad:** 8 pruebas.

**Objetivo:** verificar la exportación de JSON, SRT semántico y TXT en formatos reutilizables.

Casos verificados:

1. Formato correcto de marcas temporales SRT.
2. Rechazo de marcas temporales inválidas.
3. Generación de SRT mediante bloques semánticos.
4. Exportación de múltiples bloques conservando sus intervalos y datos originales.
5. Aplicación de la segmentación con DTW y convencional.
6. Rechazo de datos de subtítulos inválidos.
7. Exportación JSON, SRT y TXT conservando UTF-8.
8. Protección de archivos existentes contra sobrescritura.

### 7.9. Ejecución de procesos externos

**Módulo:** Process.

**Pruebas:** [run-process.test.ts](integration/process/run-process.test.ts)

**Código:** [run-process.ts](../src/process/run-process.ts)

**Cantidad:** 5 pruebas.

**Objetivo:** verificar el contrato del ejecutor común y la cancelación opcional de un proceso activo.

Casos verificados:

1. Captura de stdout, stderr y código de salida satisfactorio.
2. Rechazo de ejecuciones con código de salida distinto de cero.
3. Rechazo de ejecutables inexistentes.
4. Rechazo de una señal previamente cancelada sin iniciar el proceso.
5. Cancelación de un proceso activo en Windows.

La quinta prueba se omite en otras plataformas. La terminación de descendientes y la limpieza de archivos parciales se verifican mediante el experimento multimedia de la sección 9.6.

## 8. Catálogo de pruebas de navegador

### 8.1. Motor de posicionamiento de textos

**Módulo:** Composition.

**Pruebas:** [text-layout.test.html](browser/composition/text-layout.test.html)

**Código:** [text-layout.js](../src/composition/text-layout.js)

**Cantidad:** 24 pruebas.

**Objetivo:** verificar el comportamiento del motor de medición, posicionamiento y personalización de textos en un navegador real.

Casos verificados:

1. Uso del tamaño automático máximo para textos cortos.
2. Reducción del tamaño y ajuste de línea en textos largos.
3. Selección del mayor tamaño automático que cabe en el área.
4. Conservación de tamaños preestablecidos.
5. Advertencia por desbordamiento horizontal de texto indivisible.
6. Advertencia por desbordamiento vertical.
7. Conservación del tamaño manual aunque exista desbordamiento.
8. Cálculo correcto de posiciones superior, central e inferior.
9. Respeto de preferencias de alineación.
10. Ocultación y restauración de textos vacíos.
11. Rechazo de áreas de posicionamiento inválidas.
12. Resultados idénticos al repetir el posicionamiento.
13. Aplicación de preferencias tipográficas personalizadas.
14. Conservación de tamaños manuales exactos.
15. Ausencia de reducción automática de tamaños manuales exactos.
16. Conservación de coordenadas manuales y ancho de bloque.
17. Conservación de posiciones manuales fuera del área segura.
18. Ajuste automático al espacio restante en posiciones manuales.
19. Tamaño manual con posicionamiento automático.
20. Centrado automático de bloques con ancho personalizado.
21. Conservación y advertencia de anchos excesivos.
22. Aplicación de colores de fondo, opacidad y radio de bordes.
23. Rechazo de preferencias manuales y visuales inválidas.
24. Restauración de valores automáticos después de personalizaciones.

**Ejecución:**

    pnpm test:browser

La ejecución requiere un navegador real debido a la dependencia del motor de representación visual y las mediciones del DOM.

## 9. Historial de validaciones

### 9.1. Reorganización de las pruebas

**Fecha:** 5 de diciembre de 2026.

**Commit de referencia:** 8933a0b.

**Alcance:** separación de código funcional y pruebas, clasificación por módulo, actualización de rutas, configuración de TypeScript y comandos de ejecución.

| Categoría | Archivos | Aprobadas | Fallidas |
| --- | ---: | ---: | ---: |
| Unitarias | 7 | 78 | 0 |
| Integración | 8 | 69 | 0 |
| Navegador | 1 | 24 | 0 |
| **Total** | **16** | **171** | **0** |

TypeScript: sin errores.

La reorganización conservó la totalidad de los casos existentes sin incorporar dependencias adicionales.

### 9.2. Incorporación de Slide

**Fecha:** 5 de diciembre de 2026.

**Alcance:** generación experimental de transiciones Slide en cuatro direcciones y pruebas de regresión.

#### Resultados automatizados

| Categoría | Archivos | Aprobadas | Fallidas |
| --- | ---: | ---: | ---: |
| Unitarias | 8 | 95 | 0 |
| Integración | 8 | 69 | 0 |
| Navegador | 1 | 24 | 0 |
| **Total** | **17** | **188** | **0** |

| Ejecución | Resultado | Duración |
| --- | --- | ---: |
| Pruebas específicas de Slide | 17/17 | 394,92 ms |
| Pruebas unitarias completas | 95/95 | 2,60 s |
| Suite completa de Node.js | 164/164 | 12,18 s |
| Pruebas de navegador | 24/24 | 239,10 ms |
| TypeScript | Sin errores | — |

No se registraron fallos, cancelaciones ni omisiones en las pruebas de Node.js.

#### Validación multimedia

**Configuración:**

- Tres escenas: imagen, video e imagen.
- Resolución: 720 x 1280.
- FPS: 30.
- Duración original: 300 fotogramas.
- Superposición: 9 fotogramas por transición.
- Duración resultante: 282 fotogramas.
- Motor: HyperFrames 0.10.8.
- Renderizado por software con dos workers.
- Sin títulos ni audio.

| Dirección | Evaluación visual | Tiempo de renderizado |
| --- | --- | ---: |
| Left | Aprobada | 21,7 s |
| Right | Aprobada | 22,1 s |
| Up | Aprobada | 22,4 s |
| Down | Aprobada | 21,7 s |

Los cuatro resultados conservaron:

- Resolución vertical de 720 x 1280.
- Frecuencia de 30 FPS.
- Duración de 9,4 segundos.
- Códec H.264.
- Formato de píxel yuv420p.

Las cuatro direcciones superaron las comprobaciones de lint y runtime.

Durante la primera comprobación de Slide Down se registró una advertencia de inicialización por superar el tiempo límite de 45 segundos. La validación se repitió con un límite de 90 segundos y finalizó correctamente. La causa exacta de la advertencia inicial no fue determinada.

Los tiempos corresponden a ejecuciones individuales del entorno de desarrollo y no constituyen un benchmark formal.

### 9.3. Transiciones entre videos superpuestos

**Fecha:** 5 de diciembre de 2026.

**Tipo:** validación de integración multimedia de ejecución manual.

**Configuración:** [media-test-video-overlap.json](../configs/media-test-video-overlap.json)

**Objetivo:** verificar el procesamiento simultáneo de dos recursos de video durante las transiciones Dissolve y Slide Left.

#### Recursos y configuración

Se utilizaron dos segmentos independientes del mismo video original.

| Parámetro | Video 1 | Video 2 |
| --- | ---: | ---: |
| Inicio en la fuente original | 0 s | 3 s |
| Duración | 3 s | 4 s |
| Fotogramas preparados | 90 | 120 |
| Resolución | 720 x 1280 | 720 x 1280 |
| FPS | 30 | 30 |
| Códec | H.264 | H.264 |
| Formato de píxel | yuv420p | yuv420p |
| Audio | No | No |

Configuración del renderizado:

- HyperFrames 0.10.8.
- Dos workers.
- Renderizado por software.
- Superposición de nueve fotogramas.
- Sin títulos ni audio.

#### Planificación temporal

| Escena | Inicio | Fin exclusivo | Duración |
| --- | ---: | ---: | ---: |
| Video 1 | 0 | 90 | 90 fotogramas |
| Video 2 | 81 | 201 | 120 fotogramas |

La superposición comprende los fotogramas 81 a 89, ambos inclusive.

| Parámetro | Valor |
| --- | ---: |
| Duración original | 210 fotogramas |
| Duración original en segundos | 7 s |
| Superposición | 9 fotogramas |
| Duración de la transición | 0,3 s |
| Duración resultante | 201 fotogramas |
| Duración resultante en segundos | 6,7 s |

#### Módulos involucrados

- [prepare-composition.ts](../src/composition/prepare-composition.ts)
- [video.ts](../src/media/video.ts)
- [build-overlap-timeline.ts](../src/hyperframes/build-overlap-timeline.ts)
- [build-dissolve-project.ts](../src/hyperframes/build-dissolve-project.ts)
- [build-slide-project.ts](../src/hyperframes/build-slide-project.ts)

#### Procedimiento de validación

1. Cargar la configuración multimedia.
2. Preparar los dos segmentos mediante FFmpeg.
3. Verificar los recursos preparados mediante FFprobe.
4. Generar las composiciones Dissolve y Slide Left.
5. Ejecutar HyperFrames lint.
6. Ejecutar HyperFrames check.
7. Renderizar ambas composiciones.
8. Verificar las métricas de extracción y captura.
9. Inspeccionar los resultados mediante FFprobe.
10. Evaluar visualmente los videos exportados.

La configuración JSON utiliza Fade para mantener la compatibilidad con el contrato multimedia existente. Las transiciones Dissolve y Slide se seleccionan mediante sus generadores experimentales.

#### Resultados

| Indicador | Dissolve | Slide Left |
| --- | ---: | ---: |
| Videos identificados | 2 | 2 |
| Videos procesados | 2 | 2 |
| Fotogramas extraídos | 210 | 210 |
| Cobertura mínima de extracción | 100% | 100% |
| Reintentos de extracción | 0 | 0 |
| Fotogramas finales | 201 | 201 |
| Duración | 6,7 s | 6,7 s |
| Resolución | 720 x 1280 | 720 x 1280 |
| FPS | 30 | 30 |
| Códec | H.264 | H.264 |
| Formato de píxel | yuv420p | yuv420p |
| Tiempo de extracción | 0,884 s | 0,865 s |
| Tiempo de captura | 17,798 s | 17,879 s |
| Tiempo de renderizado | 20,3 s | 20,4 s |
| Errores de lint | 0 | 0 |
| Advertencias de lint | 0 | 0 |
| Errores de runtime | 0 | 0 |
| Advertencias de runtime | 0 | 0 |
| Incidencias de layout | 0 | 0 |
| Errores de motion | 0 | 0 |
| Evaluación visual | Aprobada | Aprobada |

Ambos generadores completaron la validación sin modificaciones adicionales.

Los resultados coincidieron con la planificación temporal y las características multimedia esperadas.

#### Archivos generados

    poc/outputs/
    ├── composition-video-overlap-prepared/
    ├── composition-video-overlap-dissolve/
    ├── composition-video-overlap-slide/
    ├── video-overlap-dissolve.mp4
    └── video-overlap-slide.mp4

Los recursos originales, archivos preparados y resultados multimedia se mantienen localmente y no forman parte del repositorio.

#### Observaciones y limitaciones

- Dissolve resultó poco perceptible debido a la similitud visual de los segmentos utilizados.
- Slide Left presentó un desplazamiento correcto entre los dos videos.
- No se detectaron defectos visuales durante la revisión manual.
- El compilador informó intervalos extensos entre fotogramas clave, de aproximadamente tres y cuatro segundos.
- No se realizaron mediciones de consumo máximo de RAM.
- No se realizaron múltiples repeticiones para evaluar el rendimiento.
- No se validaron videos provenientes de fuentes originales diferentes.
- No se validaron Slide Right, Up y Down con dos videos superpuestos.
- No se realizó una comparación automática de fotogramas renderizados.
- La integración de títulos y audio permanece pendiente.

**Resultado:** aprobado dentro de las condiciones experimentales evaluadas.

Esta validación no incorporó nuevos casos a la suite automatizada. El inventario en ese momento era de 188 pruebas.

### 9.4. POC-012 — Mezcla audiovisual

**Fecha:** 5 de diciembre de 2026.

La composición V7 (720 x 1280, 30 FPS, 10 s, imágenes, video, títulos y Fade) se combinó con narración de Alejandro y música de fondo mediante FFmpeg. Se utilizaron ganancias de 1,00 y 0,12, respectivamente.

| Indicador | Resultado |
| --- | --- |
| Duración de audio y video | 10 s |
| Códecs | H.264 / AAC LC |
| Tiempo de mezcla | 0,29 s |
| Nivel medio / pico de muestra | -20,2 / -3,9 dBFS |
| Decodificación y revisión audiovisual | Aprobadas |

No se agregaron pruebas automatizadas. Consultar [integración FFmpeg](../../docs/integrations/ffmpeg.md) para el comando y las limitaciones.

### 9.5. POC-013 — Composición vertical y subtítulos semánticos

**Fecha:** 5 de diciembre de 2026.

**Experimento:** [poc-013-safe-area.mjs](../experiments/poc-013-safe-area.mjs).

Se validaron dos configuraciones de márgenes y se corrigió el desbordamiento de títulos del perfil conservador mediante el modo automático del motor de textos. La V3 sustituyó la agrupación fija de tres palabras por segmentación semántica.

| Indicador | V2 | V3 |
| --- | ---: | ---: |
| Resolución | 1080 x 1920 | 1080 x 1920 |
| Fotogramas / FPS | 300 / 30 | 300 / 30 |
| Duración | 10 s | 10 s |
| Bloques de subtítulos | 6 | 5 |
| Tiempo de renderizado | 29,3 s | 28,3 s |
| Procesamiento de audio | 0,26 s | 0,02 s (reutilización) |
| Tamaño MP4 final (bytes) | 7017982 | 6999494 |
| Errores de runtime | 0 | 0 |
| Advertencias de zona segura | 0 | 0 |
| Contraste WCAG AA (muestras) | 8/8 | 8/8 |
| Revisión audiovisual | Aprobada con observación semántica | Aprobada |

En V3, FFmpeg copió los flujos de video y audio sin recodificarlos. El video y el audio duran 10 s; la decodificación completa no mostró errores. Se conservaron las 17 palabras de Alejandro.

La V3 registró 9 advertencias estructurales, 2 de tiempo de lectura y una observación de cobertura de rostro. Los recursos visuales preparados a 720 x 1280 se escalaron al lienzo de 1080 x 1920. Los márgenes son experimentales, no oficiales.

#### Regresión automatizada

| Categoría | Archivos | Aprobadas | Fallidas |
| --- | ---: | ---: | ---: |
| Unitarias | 9 | 108 | 0 |
| Integración | 8 | 71 | 0 |
| Navegador | 1 | 24 | 0 |
| **Total** | **18** | **203** | **0** |

| Ejecución | Resultado | Duración |
| --- | --- | ---: |
| Segmentación | 13/13 | 422,02 ms |
| Exportación | 8/8 | 534,95 ms |
| Suite Node.js | 179/179 | 12,89 s |
| Navegador | 24/24 | 252,10 ms |
| TypeScript | Sin errores | — |

La CLI general generó los 14 bloques esperados de Valentina (78 palabras, 29,04 s, 0 advertencias, 9,096 s de procesamiento total). La revisión audiovisual se completó posteriormente en POC-016 (sección 9.7).

**Resultado:** validación técnica aprobada; revisión de plataforma pendiente. La narración extensa se revisó posteriormente en POC-016. Consultar [HyperFrames](../../docs/integrations/hyperframes.md) y [Whisper.cpp](../../docs/integrations/whisper-cpp.md).

### 9.6. POC-014 — Reutilización y cancelación

**Fecha:** 5 de diciembre de 2026.

**Experimento:** [poc-014-cancellation.mjs](../experiments/poc-014-cancellation.mjs).

La reutilización explícita de narración, transcripción y audio mezclado se demostró durante la POC-013. La incorporación del audio existente a la V3 se realizó sin recodificación en 0,02 s.

Para validar la cancelación se inició un proceso Node.js que ejecutó FFmpeg sobre el MP4 aprobado de la POC-013. Se solicitó la cancelación mediante AbortSignal después de comprobar que los dos procesos estaban activos y que el archivo parcial contenía datos.

| Indicador | Resultado |
| --- | --- |
| Tamaño parcial observado | 117124 bytes |
| Tiempo de confirmación | 390 ms |
| Procesos registrados activos después de cancelar | 0 de 2 |
| Eliminación del resultado parcial | Aprobada |
| Integridad del MP4 original (SHA-256) | Verificada |
| Informe local | `poc/outputs/cancellation-test-*/report.json` |

La existencia de los PID registrados se comprobó independientemente mediante `process.kill(pid, 0)`. La eliminación del archivo parcial se realizó después de verificar la terminación.

#### Regresión automatizada

| Categoría | Archivos | Aprobadas | Fallidas |
| --- | ---: | ---: | ---: |
| Unitarias | 9 | 108 | 0 |
| Integración | 9 | 76 | 0 |
| Navegador (POC-013) | 1 | 24 | 0 |
| **Total** | **19** | **208** | **0** |

| Ejecución | Resultado | Duración |
| --- | ---: | ---: |
| Pruebas del ejecutor | 5/5 | 1375,04 ms |
| Suite Node.js | 184/184 | 13,55 s |
| TypeScript | Sin errores | — |

No se registraron fallos, cancelaciones ni omisiones en la suite Node.js. La prueba de cancelación es específica de Windows. Las pruebas de navegador no se repitieron.

**Resultado:** aprobado para el árbol de procesos controlado evaluado. La cancelación directa de HyperFrames, Chromium y Qwen3-TTS, los procesos desacoplados y la propagación de señales a todos los coordinadores permanecen pendientes del MVP. No se ha validado una política general de limpieza ni una caché automática.

Consultar [ejecución, reutilización y cancelación de procesos](../../docs/integrations/process-management.md).

### 9.7. POC-015/016 — Rendimiento y producción representativa

**Fecha:** 5 de diciembre de 2026.

**Configuración:** [media-test-representative.json](../configs/media-test-representative.json).

**Experimentos:** [preparación](../experiments/poc-015-prepare.mjs), [composición](../experiments/poc-016-representative.mjs) e [instrumento de medición](../experiments/measure-stage.ps1).

#### Regresión automatizada

| Categoría | Archivos | Aprobadas | Fallidas |
| --- | ---: | ---: | ---: |
| Unitarias | 10 | 112 | 0 |
| Integración | 9 | 76 | 0 |
| Navegador (POC-013) | 1 | 24 | 0 |
| **Total** | **20** | **212** | **0** |

| Ejecución | Resultado | Duración |
| --- | ---: | ---: |
| Contrato de resolución | 4/4 | 569,34 ms |
| Suite Node.js | 188/188 | 14,75 s |
| TypeScript | Sin errores | — |

No se registraron fallos, cancelaciones ni omisiones en la suite Node.js. Las pruebas de navegador conservan el resultado previo; no se cuentan los experimentos de renderizado como nuevos casos automatizados.

#### Validación multimedia

| Indicador | Resultado |
| --- | --- |
| Resolución de los cinco recursos preparados y salida | 1080 × 1920 |
| Fotogramas / FPS / duración | 900 / 30 / 30 s |
| Videos preparados / fotogramas extraídos | 2 / 354 |
| Cobertura de extracción / reintentos | 100 % / 0 |
| Títulos / bloques semánticos | 5 / 14 |
| Intervalos de Fade | 8 (cuatro de entrada y cuatro de salida) |
| Área segura experimental | 660 × 970 px |
| Lint | 0 errores, 21 advertencias estructurales |
| Runtime y motion | 0 errores, 0 advertencias |
| Layout | 0 incidencias en 9 muestras |
| Contraste | 10/10 comprobaciones WCAG AA |
| Craft | 0 errores, 2 advertencias (ausencia de audio previo a mezcla y tiempo de lectura del último bloque) |
| Códecs | H.264 High / AAC LC |
| Tamaño final | 23413666 bytes |
| Decodificación de ambos flujos | Aprobada |
| SHA-256 del flujo de video y extradata antes/después de mezcla | Idénticos |
| Revisión audiovisual manual | 4,67/5; equilibrio sonoro 2/5 |

La narración de 29,04 s y sus 78 palabras se reutilizaron junto con la transcripción. Los 14 bloques se generaron con el mismo segmentador de la exportación SRT. El último subtítulo no presentó una dificultad de lectura en la revisión local pese a la advertencia automatizada.

El volumen de narración fue percibido como bajo. La mezcla completa presentó un nivel medio de -30,0 dBFS y pico de muestra de -13,0 dBFS; estas métricas no corresponden exclusivamente a la voz. Se acepta la observación para el alcance de la POC y se deriva el ajuste de mezcla al MVP.

#### Rendimiento experimental

| Etapa | Tiempo externo | Resultado generado |
| --- | ---: | ---: |
| Preparación | 10,60 s | 20209604 bytes |
| Composición | 0,44 s | 20312596 bytes |
| Renderizado | 73,89 s | 22670604 bytes |
| Mezcla y exportación | 0,60 s | 23413666 bytes |
| Total acumulado | 85,54 s | — |

No incluye síntesis de voz, transcripción, comprobaciones ni trabajo manual. El renderizado interno fue de 68,7 s. Se obtuvieron muestras de memoria durante preparación y renderizado; las etapas breves no produjeron muestras. Una de 74 muestras de CPU de render quedó fuera del rango normalizado; la medición de CPU se considera no concluyente. No se repitió el renderizado para corregir el monitor. Las mediciones no constituyen garantías de rendimiento.

**Resultado:** POC-015 cerrada con limitación de medición; POC-016 aprobada técnicamente y en revisión audiovisual local con observación sonora. No se realizó publicación ni revisión dentro de plataformas. Los permisos de recursos deben verificarse antes de publicar.

Consultar [producción representativa y rendimiento](../../docs/integrations/representative-production.md) para metodología, reproducción y limitaciones.

## 10. Matriz de regresión

| Cambio realizado | Suites y validaciones relacionadas |
| --- | --- |
| Duración o límites de escenas | build-timeline y build-overlap-timeline |
| Fundido al fondo | build-fade-transition y fade-transition-integration |
| Fundido cruzado | build-dissolve-project y build-overlap-timeline |
| Desplazamiento entre escenas | build-slide-project y build-overlap-timeline |
| Generación de HTML | build-media-project y generadores afectados |
| Tipografía y posicionamiento | title-preferences, custom-title-preferences y text-layout |
| Lectura de configuraciones | load-media-test-config y load-motion-test-config |
| Resolución de lienzo | media-canvas, build-timeline, prepare-composition y validación multimedia de la sección 9.7 |
| Procesamiento de imágenes | image y prepare-composition |
| Procesamiento de videos | video y prepare-composition |
| Superposición de videos | build-overlap-timeline, build-dissolve-project, build-slide-project y validación multimedia de la sección 9.3 |
| Marcas temporales de subtítulos | normalize-timestamps |
| Segmentación semántica | segment-subtitles, export-subtitles y revisión audiovisual |
| Exportación de subtítulos | export-subtitles y segment-subtitles |
| Ejecución y cancelación de procesos | run-process, suite Node.js y experimento de la sección 9.6 |
| Producción audiovisual integrada | Validación de la sección 9.7: HyperFrames, FFprobe, decodificación, hash del flujo y revisión manual |

Las modificaciones que afecten la representación visual de textos requieren ejecutar las pruebas de navegador.

Los cambios en motores de animación, transiciones o composición multimedia requieren complementar las pruebas estructurales con renderizados reales.

## 11. Criterios de mantenimiento y aceptación

- Mantener las pruebas separadas del código funcional.
- Conservar la organización por módulo y alcance.
- Utilizar el sufijo .test.ts para pruebas TypeScript.
- Utilizar el sufijo .test.html para las pruebas HTML existentes.
- Mantener nombres descriptivos en inglés.
- Mantener comentarios y documentación en español.
- Incorporar pruebas acordes con el alcance y riesgo de cada modificación.
- Evitar dependencias entre casos de prueba.
- Proteger recursos originales y resultados existentes.
- Utilizar directorios temporales aislados cuando corresponda.
- Limpiar los recursos temporales al finalizar.
- Evitar dependencias innecesarias de servicios externos.
- Incorporar pruebas de regresión al corregir errores reproducibles.
- Actualizar este catálogo cuando cambien las pruebas.
- Registrar los resultados y limitaciones de las validaciones multimedia.
- Excluir del repositorio los recursos privados, resultados generados, datos personales y detalles particulares del entorno de ejecución.

Antes de registrar cambios funcionales:

1. Ejecutar las pruebas específicas de los módulos afectados.
2. Ejecutar la suite completa de Node.js.
3. Comprobar TypeScript.
4. Ejecutar las pruebas de navegador cuando corresponda.
5. Validar los resultados multimedia cuando corresponda.
6. Actualizar la documentación afectada.
7. Revisar los cambios preparados para el commit.

Las pruebas fallidas deben analizarse y resolverse antes de integrar cambios relacionados.

Durante el MVP, cada aplicación o paquete del monorepositorio conservará sus propias pruebas en un directorio tests/.

Las pruebas transversales de la aplicación completa podrán organizarse en el directorio tests/ de la raíz del repositorio.

Consultar la [especificación de ingeniería de software](../../docs/software-engineering-specification.md) para conocer los criterios generales de aceptación y Definition of Done.

## 12. Estado y limitaciones

### 12.1. Estado de las transiciones

| Transición | Imágenes y video | Dos videos | Títulos | Audio integrado |
| --- | --- | --- | --- | --- |
| Cut | Validado | Pendiente de validación específica | Validado | Validado (POC-013) |
| Fade | Validado | Pendiente de validación específica | Validado | Validado (POC-012 y POC-016) |
| Dissolve | Validado | Validado experimentalmente | Pendiente | Pendiente |
| Slide | Cuatro direcciones validadas | Left validado experimentalmente | Pendiente | Pendiente |

La validación experimental de dos videos corresponde a segmentos independientes de una misma fuente original.

### 12.2. Limitaciones de la infraestructura de pruebas

- No existe una medición formal de cobertura de código.
- Las pruebas de navegador requieren comprobación visual de su informe.
- No existe una suite E2E automatizada del MVP.
- Las pruebas estructurales de transiciones no comparan automáticamente los fotogramas renderizados.
- La evaluación estética y sonora requiere revisión humana.
- Las mediciones de rendimiento son experimentales; el muestreo de CPU de renderizado fue no concluyente, no se midió el máximo de espacio temporal y faltan repeticiones controladas.

### 12.3. Validaciones funcionales pendientes

- Integración de títulos durante Dissolve y Slide.
- Integración de narración, música y subtítulos semánticos en los generadores generales del MVP y en transiciones superpuestas; la composición representativa ya los integra experimentalmente con Fade.
- Validación del reel en plataformas objetivo con recursos autorizados.
- Control independiente del volumen de narración y música, normalización de intensidad y previsualización sonora.
- Integración general de márgenes configurables y coordenadas manuales dependientes del lienzo.
- Política definitiva de duración de escenas superpuestas.
- Integración de las transiciones experimentales en un contrato JSON común.
- Validación de videos superpuestos provenientes de fuentes originales diferentes.
- Propagación de cancelación a los coordinadores y validación de árboles de procesos de los motores reales.
- Gestión automática de reutilización, resultados parciales y recuperación de trabajos.
- Validación integral de los flujos de creación y exportación desde la futura interfaz.

Las pruebas y validaciones se ampliarán conforme avance la implementación de Kinetik.
