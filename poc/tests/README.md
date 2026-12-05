# Kinetik — Guía y catálogo de pruebas

## 1. Propósito

Este documento describe las pruebas de la POC de Kinetik, los módulos que verifican, los comportamientos esperados y los procedimientos para ejecutarlas.

Su objetivo es facilitar el desarrollo, la depuración, el mantenimiento y la prevención de regresiones.

El catálogo debe actualizarse cuando se incorporen, modifiquen o eliminen pruebas.

## 2. Tecnologías

- Node.js 24.
- Node.js Test Runner (node:test).
- Node.js Assert (node:assert/strict).
- TypeScript.
- TSX.
- pnpm.
- Zod.
- Sharp.
- FFmpeg y FFprobe.
- Navegador web para las pruebas del motor de textos.

Durante la POC se utiliza el ejecutor de pruebas nativo de Node.js.

Vitest, React Testing Library, Supertest y Playwright se evaluarán e incorporarán progresivamente durante el MVP.

## 3. Organización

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
    │   │   └── subtitles/
    │   ├── browser/
    │   │   └── composition/
    │   └── README.md
    ├── package.json
    └── tsconfig.json

El directorio src contiene el código funcional.

El directorio tests contiene las pruebas, clasificadas por tipo y módulo.

Los nombres de los módulos se conservan en ambas estructuras para facilitar la localización de sus pruebas.

## 4. Tipos de pruebas

### 4.1. Unitarias

Comprueban funciones, cálculos, validaciones y comportamientos aislados.

Ejemplo: verificar que tres escenas de 90, 120 y 90 fotogramas produzcan una duración total de 300 fotogramas.

Ubicación: tests/unit/

### 4.2. Integración

Comprueban la colaboración entre módulos, bibliotecas, herramientas externas y el sistema de archivos.

Ejemplo: procesar un video con FFmpeg y verificar su resolución, duración y formato.

Ubicación: tests/integration/

Algunas suites contienen comprobaciones unitarias y de integración. Se clasifican según el alcance general del archivo.

### 4.3. Navegador

Comprueban comportamientos que necesitan un navegador real, su DOM y su motor de representación visual.

Ejemplo: medir el espacio ocupado por un texto y comprobar que su tamaño se ajuste al área disponible.

Ubicación: tests/browser/

### 4.4. Regresión

Comprueban que un comportamiento previamente correcto continúe funcionando después de modificar el software.

También permiten reproducir las condiciones de un error previamente corregido.

Las pruebas de regresión pueden ser unitarias, de integración o de navegador.

### 4.5. E2E

Comprueban un flujo completo desde la perspectiva del usuario.

Ejemplo futuro: crear una publicación, incorporar recursos, configurar escenas y exportar un video desde la interfaz.

Todavía no existe una suite E2E automatizada de la aplicación completa.

## 5. Ejecución

Todos los comandos se ejecutan desde la raíz del repositorio.

| Comando | Responsabilidad |
| --- | --- |
| `pnpm test` | Ejecutar pruebas unitarias y de integración. |
| `pnpm test:unit` | Ejecutar únicamente pruebas unitarias. |
| `pnpm test:integration` | Ejecutar únicamente pruebas de integración. |
| `pnpm test:browser` | Abrir las pruebas HTML en el navegador. |
| `pnpm typecheck` | Comprobar los tipos de TypeScript. |
| `pnpm doctor` | Diagnosticar el entorno de ejecución. |

Las suites generales de Node.js utilizan `--test-concurrency=1` para ejecutar los archivos secuencialmente y reducir la competencia por recursos multimedia.

El comando `pnpm test` no incluye las pruebas de navegador.

El comando `pnpm test:browser` abre el HTML en el navegador predeterminado de Windows. Las pruebas se ejecutan automáticamente, pero sus resultados deben verificarse visualmente.

### 5.1. Ejecutar un archivo específico

    pnpm --filter @kinetik/poc exec tsx --test tests/unit/hyperframes/build-overlap-timeline.test.ts

Las rutas son relativas al directorio poc.

### 5.2. Ejecutar un caso específico

    pnpm --filter @kinetik/poc exec tsx --test --test-name-pattern="overlap timeline calculates the reduced composition duration" tests/unit/hyperframes/build-overlap-timeline.test.ts

El parámetro test-name-pattern permite seleccionar casos mediante su nombre.

### 5.3. Requisitos

- Dependencias del workspace instaladas.
- Node.js y pnpm compatibles con las versiones del proyecto.
- FFmpeg y FFprobe disponibles en PATH para las pruebas multimedia.
- Navegador compatible para las pruebas de textos.

Las pruebas existentes de normalización y exportación de subtítulos no requieren ejecutar el modelo de Whisper.cpp.

## 6. Catálogo de pruebas unitarias

### 6.1. Planificador temporal — Composition

**Pruebas:** [build-timeline.test.ts](unit/composition/build-timeline.test.ts)

**Código relacionado:**

- [build-timeline.ts](../src/composition/build-timeline.ts)
- [media-test.schema.ts](../src/schemas/media-test.schema.ts)

**Cantidad:** 16 pruebas.

**Objetivo:** garantizar que las escenas tengan una planificación temporal precisa y una configuración válida.

Casos comprobados:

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

### 6.2. Planificador Fade — HyperFrames

**Pruebas:** [build-fade-transition.test.ts](unit/hyperframes/build-fade-transition.test.ts)

**Código:** [build-fade-transition.ts](../src/hyperframes/build-fade-transition.ts)

**Cantidad:** 10 pruebas.

**Objetivo:** garantizar que el fundido al fondo se planifique correctamente sin alterar la duración total.

Casos comprobados:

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

### 6.3. Planificador de superposiciones — HyperFrames

**Pruebas:** [build-overlap-timeline.test.ts](unit/hyperframes/build-overlap-timeline.test.ts)

**Código:** [build-overlap-timeline.ts](../src/hyperframes/build-overlap-timeline.ts)

**Cantidad:** 12 pruebas.

**Objetivo:** calcular la convivencia temporal de dos escenas para transiciones como Dissolve y futuras animaciones.

Casos comprobados:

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

Limitación: el planificador experimental reduce la duración total. La política definitiva de sincronización con narraciones todavía debe resolverse.

### 6.4. Generador Dissolve — HyperFrames

**Pruebas:** [build-dissolve-project.test.ts](unit/hyperframes/build-dissolve-project.test.ts)

**Código:** [build-dissolve-project.ts](../src/hyperframes/build-dissolve-project.ts)

**Cantidad:** 11 pruebas.

**Objetivo:** verificar la generación de composiciones HTML con fundidos cruzados entre escenas.

Casos comprobados:

1. Uso de la duración temporal reducida.
2. Superposición temporal y pistas independientes.
3. Opacidad inicial y orden de capas reproducibles.
4. Compatibilidad con imágenes y videos preparados.
5. Carga única de GSAP dentro de head antes del runtime.
6. Transferencia del plan de superposición al runtime.
7. Ausencia de títulos y audio en el experimento inicial.
8. Rechazo de composiciones sin superposición.
9. Rechazo de escenas con orden inválido.
10. Rechazo de rutas multimedia y colores inválidos.
11. Generación determinista sin modificar la composición original.

Estas pruebas comprueban la generación del HTML y la configuración del runtime. No renderizan ni comparan automáticamente los fotogramas del video.

### 6.5. Personalización de títulos — HyperFrames

**Pruebas:** [custom-title-preferences.test.ts](unit/hyperframes/custom-title-preferences.test.ts)

**Código:** [build-media-project.ts](../src/hyperframes/build-media-project.ts)

**Cantidad:** 6 pruebas.

**Objetivo:** verificar que las preferencias de títulos se transfieran correctamente a las composiciones HTML.

Casos comprobados:

1. Transferencia de preferencias personalizadas a atributos HTML.
2. Conservación de valores iguales a cero.
3. Omisión de atributos opcionales no configurados.
4. Omisión de preferencias cuando los títulos están desactivados.
5. Rechazo de preferencias inválidas.
6. Conservación de la composición original.

### 6.6. Validación de preferencias de títulos — Schemas

**Pruebas:** [title-preferences.test.ts](unit/schemas/title-preferences.test.ts)

**Código:** [media-test.schema.ts](../src/schemas/media-test.schema.ts)

**Cantidad:** 15 pruebas.

**Objetivo:** impedir que configuraciones de títulos inválidas lleguen al motor visual.

Casos comprobados:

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

### 6.7. Normalización de subtítulos — Subtitles

**Pruebas:** [normalize-timestamps.test.ts](unit/subtitles/normalize-timestamps.test.ts)

**Código:** [normalize-timestamps.ts](../src/subtitles/normalize-timestamps.ts)

**Cantidad:** 8 pruebas.

**Objetivo:** obtener marcas temporales válidas y utilizables por el futuro motor de subtítulos.

Casos comprobados:

1. Conservación de marcas convencionales válidas.
2. Descarte de segmentos vacíos con advertencia.
3. Corrección de duraciones nulas o demasiado cortas sin perder palabras.
4. Corrección de superposiciones e intervalos fuera del audio.
5. Reconstrucción de palabras DTW fragmentadas en varios tokens.
6. Rechazo de marcas DTW ausentes.
7. Rechazo de reconstrucciones DTW incompletas.
8. Rechazo de audios demasiado cortos para todas las palabras.

Estas pruebas no comprueban la precisión acústica del reconocimiento de voz.

### 6.8. Generador Slide — HyperFrames

**Pruebas:** [build-slide-project.test.ts](unit/hyperframes/build-slide-project.test.ts)

**Código relacionado:**

- [build-slide-project.ts](../src/hyperframes/build-slide-project.ts)
- [build-overlap-timeline.ts](../src/hyperframes/build-overlap-timeline.ts)

**Cantidad:** 17 pruebas.

**Objetivo:** verificar la generación de composiciones HTML con desplazamientos simultáneos entre escenas, conservando la planificación temporal experimental.

Casos comprobados:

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

**Técnicas de testing aplicadas:**

- Pruebas parametrizadas mediante una tabla de direcciones y desplazamientos esperados.
- Fixture de composición sintética independiente de archivos multimedia reales.
- Patrón Arrange, Act, Assert.
- Pruebas negativas mediante assert.throws.
- Comprobación de determinismo e inmutabilidad de los datos de entrada.

**Ejecución individual:**

    pnpm --filter @kinetik/poc exec tsx --test tests/unit/hyperframes/build-slide-project.test.ts

**Validación multimedia complementaria:**

Las cuatro direcciones se validaron mediante renderizados reales de una composición de tres escenas: imagen, video e imagen.

Se utilizó una superposición de nueve fotogramas por transición, con una duración total resultante de 282 fotogramas a 30 FPS.

Las pruebas unitarias comprueban el HTML y las instrucciones de animación generadas. No ejecutan GSAP ni renderizan fotogramas.

La integración de títulos, audio y transiciones entre dos videos simultáneos permanece pendiente de validación.

## 7. Catálogo de pruebas de integración

### 7.1. Preparación de composiciones — Composition

**Pruebas:** [prepare-composition.test.ts](integration/composition/prepare-composition.test.ts)

**Código:** [prepare-composition.ts](../src/composition/prepare-composition.ts)

**Cantidad:** 5 pruebas.

**Objetivo:** verificar la preparación conjunta de recursos multimedia y manifiestos.

Casos comprobados:

1. Preparación de recursos y generación de un manifiesto portable.
2. Conservación de los recursos y configuraciones originales.
3. Protección de producciones existentes contra sobrescritura.
4. Limpieza de producciones incompletas después de errores.
5. Rechazo de configuraciones inválidas antes de crear resultados.

**Dependencias:** Sharp, FFmpeg, FFprobe y sistema de archivos.

### 7.2. Configuración multimedia — Config

**Pruebas:** [load-media-test-config.test.ts](integration/config/load-media-test-config.test.ts)

**Código:** [load-media-test-config.ts](../src/config/load-media-test-config.ts)

**Cantidad:** 9 pruebas.

**Objetivo:** comprobar la lectura y validación de configuraciones multimedia reales.

Casos comprobados:

1. Resolución de rutas relativas de recursos.
2. Conservación del JSON original.
3. Compatibilidad con archivos UTF-8 BOM.
4. Aplicación de valores predeterminados.
5. Rechazo de recursos inexistentes.
6. Rechazo de directorios utilizados como recursos.
7. Rechazo de configuraciones inválidas.
8. Rechazo de JSON malformado.
9. Rechazo de archivos de configuración inexistentes.

### 7.3. Configuración de animaciones — Config

**Pruebas:** [load-motion-test-config.test.ts](integration/config/load-motion-test-config.test.ts)

**Código:** [load-motion-test-config.ts](../src/config/load-motion-test-config.ts)

**Cantidad:** 3 pruebas.

**Objetivo:** verificar la carga de configuraciones para la plantilla experimental Motion Test.

Casos comprobados:

1. Carga de la configuración predeterminada.
2. Carga de la configuración alternativa.
3. Rechazo de la configuración inválida.

**Recursos:** archivos motion-test de poc/configs/.

### 7.4. Generador multimedia — HyperFrames

**Pruebas:** [build-media-project.test.ts](integration/hyperframes/build-media-project.test.ts)

**Código:** [build-media-project.ts](../src/hyperframes/build-media-project.ts)

**Cantidad:** 17 pruebas.

**Objetivo:** comprobar la generación de composiciones HTML y la preparación de sus archivos auxiliares.

Casos comprobados:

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

### 7.5. Integración de Fade — HyperFrames

**Pruebas:** [fade-transition-integration.test.ts](integration/hyperframes/fade-transition-integration.test.ts)

**Código relacionado:**

- [build-media-project.ts](../src/hyperframes/build-media-project.ts)
- [build-fade-transition.ts](../src/hyperframes/build-fade-transition.ts)

**Cantidad:** 10 pruebas.

**Objetivo:** verificar la integración entre el planificador Fade, la composición multimedia y GSAP.

Casos comprobados:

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

### 7.6. Procesamiento de imágenes — Media

**Pruebas:** [image.test.ts](integration/media/image.test.ts)

**Código:** [image.ts](../src/media/image.ts)

**Cantidad:** 8 pruebas.

**Objetivo:** garantizar la inspección y preparación correcta de imágenes mediante Sharp.

Casos comprobados:

1. Obtención de metadatos PNG normalizados.
2. Compatibilidad con imágenes JPEG.
3. Ajuste contain con proporciones conservadas y relleno transparente.
4. Ajuste cover con recorte central.
5. Conservación de transparencia existente.
6. Rechazo de dimensiones de destino inválidas.
7. Rechazo de formatos no admitidos.
8. Protección de archivos existentes y recursos originales.

### 7.7. Procesamiento de videos — Media

**Pruebas:** [video.test.ts](integration/media/video.test.ts)

**Código:** [video.ts](../src/media/video.ts)

**Cantidad:** 11 pruebas.

**Objetivo:** comprobar el procesamiento y la normalización de videos mediante FFmpeg y FFprobe.

Casos comprobados:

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

### 7.8. Exportación de subtítulos — Subtitles

**Pruebas:** [export-subtitles.test.ts](integration/subtitles/export-subtitles.test.ts)

**Código:** [export-subtitles.ts](../src/subtitles/export-subtitles.ts)

**Cantidad:** 6 pruebas.

**Objetivo:** verificar la creación y exportación de subtítulos en formatos reutilizables.

Casos comprobados:

1. Formato correcto de marcas temporales SRT.
2. Rechazo de marcas temporales inválidas.
3. Generación de documentos SRT por palabra.
4. Rechazo de datos de subtítulos inválidos.
5. Exportación JSON, SRT y TXT conservando UTF-8.
6. Protección de archivos existentes contra sobrescritura.

## 8. Catálogo de pruebas de navegador

### 8.1. Motor de posicionamiento de textos — Composition

**Pruebas:** [text-layout.test.html](browser/composition/text-layout.test.html)

**Código:** [text-layout.js](../src/composition/text-layout.js)

**Cantidad:** 24 pruebas.

**Objetivo:** verificar el comportamiento real del motor de medición, posicionamiento y personalización de textos.

Casos comprobados:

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

Estas pruebas se ejecutan en un navegador real porque las dimensiones del texto dependen de su motor de representación.

## 9. ¿Qué pruebas ejecutar según el cambio?

| Cambio realizado | Pruebas relacionadas |
| --- | --- |
| Duración o límites de escenas | build-timeline y build-overlap-timeline |
| Fundido al fondo | build-fade-transition y fade-transition-integration |
| Fundido cruzado | build-dissolve-project y build-overlap-timeline |
| Desplazamiento entre escenas | build-slide-project y build-overlap-timeline |
| Generación de HTML | build-media-project |
| Tipografía y posicionamiento | title-preferences, custom-title-preferences y text-layout |
| Lectura de configuraciones | load-media-test-config y load-motion-test-config |
| Procesamiento de imágenes | image y prepare-composition |
| Procesamiento de videos | video y prepare-composition |
| Marcas temporales de subtítulos | normalize-timestamps |
| Exportación de subtítulos | export-subtitles |

Antes de registrar cambios importantes se recomienda ejecutar la suite completa y comprobar TypeScript.

Si el cambio afecta la representación visual de textos, ejecutar también las pruebas de navegador.

## 10. Cómo funciona una prueba

Una prueba suele organizarse mediante el patrón Arrange, Act, Assert (AAA):

1. Arrange: preparar los datos.
2. Act: ejecutar la función o comportamiento.
3. Assert: comparar el resultado real con el resultado esperado.

Ejemplo ilustrativo:

    import assert from "node:assert/strict";
    import { test } from "node:test";

    test("calculates the total duration", () => {
      const durations = [90, 120, 90];
      const total = durations.reduce((sum, frames) => sum + frames, 0);

      assert.equal(total, 300);
    });

El ejemplo comprueba que el resultado obtenido coincide con el esperado.

No forma parte de las pruebas existentes de Kinetik.

## 11. Interpretación de resultados

| Indicador | Significado |
| --- | --- |
| pass | Pruebas aprobadas. |
| fail | Pruebas fallidas. |
| cancelled | Pruebas canceladas. |
| skipped | Pruebas omitidas. |
| todo | Pruebas marcadas como pendientes. |
| duration_ms | Tiempo de ejecución en milisegundos. |

El indicador suites puede ser cero aunque existan pruebas ejecutadas, porque actualmente se utilizan casos test sin agrupar necesariamente mediante describe.

Una prueba fallida no debe ignorarse ni modificarse solamente para obtener un resultado exitoso.

Procedimiento recomendado:

1. Identificar el caso que falló.
2. Leer su resultado esperado y resultado real.
3. Localizar el archivo de prueba correspondiente.
4. Ejecutarlo de manera aislada.
5. Identificar la causa del error.
6. Corregir el código o actualizar justificadamente la expectativa.
7. Ejecutar nuevamente las pruebas afectadas.
8. Ejecutar la suite completa para detectar regresiones.

## 12. Convenciones de desarrollo

- Mantener las pruebas separadas del código fuente.
- Conservar los nombres de los módulos en los directorios de pruebas.
- Utilizar el sufijo .test.ts para pruebas TypeScript.
- Utilizar el sufijo .test.html para las pruebas HTML actuales.
- Escribir nombres de pruebas descriptivos en inglés.
- Mantener comentarios y documentación en español.
- Probar comportamientos válidos, errores y casos límite.
- Evitar dependencias entre casos de prueba.
- No modificar recursos originales.
- Utilizar directorios temporales aislados para operaciones sobre archivos.
- Limpiar recursos temporales al finalizar.
- Evitar dependencias innecesarias de servicios externos.
- Incorporar pruebas de regresión al corregir errores reproducibles.
- Actualizar este catálogo cuando cambien las pruebas.

Durante el MVP, cada aplicación o paquete del monorepositorio conservará sus propias pruebas en un directorio tests/.

Las pruebas transversales de la aplicación completa podrán organizarse en el directorio tests/ de la raíz del repositorio.

## 13. Línea base de validación

Fecha: 5 de diciembre de 2026.

| Categoría | Archivos | Aprobadas | Fallidas |
| --- | ---: | ---: | ---: |
| Unitarias | 7 | 78 | 0 |
| Integración | 8 | 69 | 0 |
| Navegador | 1 | 24 | 0 |
| Total | 16 | 171 | 0 |

TypeScript: sin errores.

Esta línea base corresponde a la reorganización de pruebas durante la POC-011.

Las cantidades representan casos ejecutados, no porcentajes de cobertura.

### 13.1. Incorporación de Slide

Fecha: 5 de diciembre de 2026.

| Categoría | Archivos | Casos existentes |
| --- | ---: | ---: |
| Unitarias | 8 | 95 |
| Integración | 8 | 69 |
| Navegador | 1 | 24 |
| Total | 17 | 188 |

Resultados de la validación de Slide:

- 17 pruebas nuevas aprobadas.
- 164 pruebas Node.js aprobadas.
- 0 fallos, cancelaciones u omisiones.
- TypeScript sin errores.
- Cuatro direcciones validadas mediante renderizado real.

La suite completa de Node.js tardó aproximadamente 12,18 segundos en el entorno de desarrollo.

Las 24 pruebas de navegador corresponden a la validación independiente del motor de textos.

## 14. Limitaciones actuales

- No existe una medición formal de cobertura de código.
- Las pruebas de navegador requieren comprobar visualmente su informe.
- No existe una suite E2E automatizada del MVP.
- La calidad estética de videos renderizados todavía requiere evaluación visual.
- Las pruebas HTML de transiciones no comparan automáticamente fotogramas renderizados.
- La calidad y naturalidad de las voces requieren evaluación auditiva.
- La precisión acústica de los subtítulos requiere validaciones adicionales.
- La sincronización completa entre escenas, narración, música y subtítulos todavía debe validarse.
- No se garantiza la ausencia de errores únicamente por aprobar las pruebas existentes.

Las nuevas pruebas se incorporarán progresivamente según las funcionalidades y riesgos de cada etapa.