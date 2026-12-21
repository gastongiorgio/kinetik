# Integración de HyperFrames

## Objetivo

HyperFrames es el motor visual principal seleccionado para Kinetik mediante
la comparación experimental con Remotion. Consultar [ADR-001](../decisions/001-visual-engine-selection.md).

## Dependencias

- HyperFrames 0.10.8.
- GSAP 3.15.0.
- Node.js.
- FFmpeg y FFprobe.
- Navegador Chromium compatible.

## Estructura

- `poc/src/hyperframes/compositions/motion-test/`: composición de prueba.
- `poc/src/hyperframes/render-video.ts`: adaptador de renderizado.
- `poc/src/render-hyperframes-test.ts`: prueba de integración.
- `poc/src/hyperframes/build-media-project.ts`: generación de composiciones multimedia y títulos.
- `poc/src/hyperframes/build-fade-transition.ts`: planificación de fundidos al fondo.
- `poc/src/hyperframes/build-overlap-timeline.ts`: planificación de escenas superpuestas.
- `poc/src/hyperframes/build-dissolve-project.ts`: generador experimental Dissolve.
- `poc/src/hyperframes/build-slide-project.ts`: generador experimental Slide.
- `poc/src/composition/text-layout.js`: motor de medición y posicionamiento de textos.
- `poc/src/subtitles/segment-subtitles.ts`: agrupación semántica independiente del motor visual.
- `poc/experiments/poc-013-safe-area.mjs`: composición vertical experimental con subtítulos.

La composición utiliza HTML para la estructura, CSS para la apariencia
visual y GSAP para las animaciones.

## Flujo de ejecución inicial

1. Preparar los recursos locales de la composición.
2. Copiar GSAP desde las dependencias instaladas.
3. Crear el directorio de salida.
4. Ejecutar HyperFrames mediante Node.js y runProcess().
5. Renderizar la composición.
6. Obtener los metadatos multimedia mediante FFprobe.

Las composiciones multimedia posteriores reutilizan los recursos preparados
por Sharp y FFmpeg, los manifiestos temporales y los generadores correspondientes.

## Ejecución

Desde la raíz del repositorio:

    pnpm run render:hyperframes:test

Para previsualizar la composición, preparar previamente el recurso local
de GSAP y ejecutar:

    pnpm --filter "@kinetik/poc" exec hyperframes preview src/hyperframes/compositions/motion-test

## Configuración validada inicialmente

- Resolución: 720 x 1280 píxeles.
- Relación de aspecto: 9:16.
- Duración: 10 segundos.
- Frecuencia: 30 FPS.
- Cantidad de fotogramas: 300.
- Contenedor: MP4.
- Códec: H.264.
- Formato de píxeles: yuv420p.
- Espacio de color: BT.709.
- Trabajadores paralelos: 2.
- Calidad: CRF 16.
- Captura mediante software.
- Sin pistas de audio.

## Mediciones preliminares

| Prueba | Tiempo interno | Tiempo externo |
| --- | --- | --- |
| CLI en modo automático | 64,60 s | No medido |
| CLI en modo software | 20,40 s | 24,90 s |
| Integración TypeScript | 20,20 s | 24,33 s |
| Segunda integración TypeScript | 20,20 s | 24,46 s |

Tamaño del archivo generado mediante TypeScript: 124441 bytes.

Las mediciones son preliminares y no constituyen una evaluación
exhaustiva del rendimiento del motor.

## Observaciones técnicas de la prueba inicial

- La calibración automática detectó que la captura por software
  resultaba más eficiente para la composición evaluada.
- El argumento --no-browser-gpu permitió omitir dicha calibración.
- El motor reutilizó 213 de los 300 fotogramas mediante deduplicación.
- La CLI proporciona eventos de progreso estructurados en JSON.
- La biblioteca GSAP se prepara localmente durante la ejecución.
- La composición presenta una advertencia de lint relacionada con
  la organización de elementos anidados en subcomposiciones.

## POC-011 — Composiciones multimedia

Se validaron imágenes, videos preparados, títulos y cortes directos y Fade.
Dissolve y Slide se validaron mediante generadores experimentales separados,
sin títulos ni audio. Se comprobó Slide en cuatro direcciones y la
superposición de dos segmentos de un mismo video mediante Dissolve y Slide Left.

Las transiciones superpuestas reducen la duración de la composición.
La política definitiva de sincronización con la narración y su integración
con títulos permanece pendiente.

Consultar el [catálogo de pruebas](../../poc/tests/README.md) para los
casos automatizados y resultados multimedia.

## POC-012 — Integración audiovisual

FFmpeg incorpora narración y música después del renderizado visual, sin
recodificar el flujo de video compatible. Consultar la
[integración FFmpeg](ffmpeg.md) para el procedimiento y los resultados.

## POC-013 — Composición vertical y zonas seguras

**Fecha:** 5 de diciembre de 2026.

**Resultado:** validación técnica y audiovisual de Alejandro aprobadas.

### Configuración experimental

El experimento utiliza una composición de 1080 x 1920, 30 FPS y 300
fotogramas, con tres escenas, títulos superiores y subtítulos inferiores
en pistas independientes. Se reutilizan recursos preparados a 720 x 1280,
escalados al lienzo Full HD; no aumenta su resolución original.

| Perfil | Izquierda | Superior | Derecha | Inferior | Área útil |
| --- | ---: | ---: | ---: | ---: | --- |
| Referencia inicial | 80 | 220 | 220 | 360 | 780 x 1340 |
| Conservador | 120 | 270 | 300 | 680 | 660 x 970 |

Los márgenes se expresan en píxeles y se reciben como argumentos.
Son referencias experimentales y no especificaciones oficiales de plataformas.
Las guías y controles no se incorporan al video exportado.

La primera composición superó HyperFrames Check con siete advertencias de
zona segura. El perfil conservador con tamaños manuales registró un error
de ajuste de título que interrumpió el posicionamiento. El modo automático
del motor de textos resolvió el problema sin modificar dicho motor.

### Segmentación de subtítulos

La V3 utiliza `segmentSubtitles()` sobre las palabras normalizadas de
Whisper.cpp. Los bloques de longitud variable conservan el texto y los
intervalos originales, que se convierten a fotogramas para el renderizado.

La segmentación semántica es independiente de la tipografía, los efectos
y el motor visual. La composición experimental utiliza cortes directos
y un estilo fijo; no modifica el esquema multimedia general.

### Reproducción del experimento

Desde la raíz del repositorio, con el manifiesto y los recursos locales
de `poc/outputs/composition-realistic-v7` y el JSON normalizado de
`poc/outputs/subtitles-test-alejandro` disponibles:

```powershell
pnpm --filter @kinetik/poc exec tsx experiments/poc-013-safe-area.mjs 120 270 300 680
```

```powershell
pnpm --filter @kinetik/poc exec hyperframes check outputs/composition-safe-area-120-270-300-680-v3 --no-cache --no-browser-gpu --timeout 90s
```

```powershell
pnpm --filter @kinetik/poc exec hyperframes render outputs/composition-safe-area-120-270-300-680-v3 --output outputs/media-safe-area-v3.mp4 --fps 30 --workers 2 --format mp4 --strict --no-best-effort --no-browser-gpu --refuse-outside-files
```

Los directorios y archivos de salida deben ser nuevos. Para la V3 se
reutilizó el audio de la V2 ya mezclado y validado:

```powershell
ffmpeg -n -i ".\poc\outputs\media-safe-area-v3.mp4" -i ".\poc\outputs\media-safe-area-audio-v2.mp4" -map 0:v:0 -map 1:a:0 -c copy -movflags +faststart ".\poc\outputs\media-safe-area-audio-v3.mp4"
```

### Resultados

| Indicador | V2 | V3 |
| --- | ---: | ---: |
| Resolución | 1080 x 1920 | 1080 x 1920 |
| Fotogramas | 300 | 300 |
| Duración audiovisual | 10 s | 10 s |
| Bloques de subtítulos | 6 | 5 |
| Renderizado | 29,3 s | 28,3 s |
| Captura | 26,5 s | 25,7 s |
| Procesamiento de audio | 0,26 s | 0,02 s (copia de flujos) |
| Tamaño del MP4 audiovisual (bytes) | 7017982 | 6999494 |
| Errores de runtime y layout | 0 | 0 |
| Advertencias de zona segura | 0 | 0 |
| Contraste WCAG AA (muestras) | 8/8 | 8/8 |

El resultado V3 contiene video H.264 High y audio AAC LC estéreo a 48 kHz.
La decodificación completa no mostró errores. La evaluación manual
confirmó la mejora de la agrupación de las 17 palabras de Alejandro.

Se registraron nueve advertencias estructurales, dos recomendaciones de
tiempo de lectura y una observación de cobertura del 7 % de un rostro.
El compilador informó un intervalo máximo de cuatro segundos entre
fotogramas clave. No se ocultaron estas incidencias mediante excepciones.

La validación de contraste corresponde a las muestras analizadas por el
motor, no a una certificación de accesibilidad del video completo.

Los tiempos corresponden a ejecuciones individuales con HyperFrames 0.10.8,
dos workers y captura por software. La evaluación formal de rendimiento
corresponde a POC-015.

### Limitaciones de la composición experimental

- El esquema multimedia general aún no admite el nuevo perfil Full HD.
- El experimento depende de recursos locales preparados y una narración concreta.
- La integración con todos los generadores, estilos de subtítulos y perfiles
  reutilizables se realizará en el MVP.
- La revisión audiovisual de Valentina y el reel representativo se realizará
  en POC-016.
- No se realizó una comprobación real en Instagram o TikTok.
- Los permisos de publicación de los recursos y voces deben verificarse.

## Limitaciones generales

- La composición inicial de prueba mantiene parámetros fijos.
- Sin cancelación segura de procesos y descendientes ni progreso en tiempo real en el adaptador.
- Sin protección explícita contra sobrescritura en el adaptador inicial.
- Consumo máximo de CPU y RAM pendiente de medir.
- Funcionamiento completamente offline pendiente de verificar.
- Licencias de dependencias pendientes de revisión para distribución.
- Integración general de audio, subtítulos y transiciones superpuestas pendiente.

## Validación de fidelidad de la issue #19

Fecha: 20/12/2026.

Referencia funcional: commit `eb432bd`.

Se realizó una comparación experimental entre una composición
real del editor de Kinetik y su renderizado mediante
HyperFrames 0.10.8.

La prueba reutilizó una revisión identificada del documento
de composición y sus recursos multimedia originales.

El renderizado experimental no constituye todavía la integración
del flujo definitivo de producción, autorización y exportación.

### Configuración de la prueba

- Formato vertical 9:16.
- Resolución de 1080 x 1920.
- Duración de 36 segundos.
- Frecuencia de 30 FPS.
- 1080 fotogramas.
- Seis escenas.
- Cuatro videos y dos imágenes utilizados visualmente.
- Textos y bloques de subtítulos superpuestos.
- Dos pistas musicales y audio original de video.

### Resultados comprobados

| Comprobación | Resultado |
| --- | --- |
| Integridad SHA-256 del documento y recursos | Aprobada |
| Clips experimentales | 21 |
| Correspondencia de estados temporales | 47/47 |
| Fotogramas comparados | 18/18 |
| SSIM mínimo | 0,986141 |
| SSIM promedio | 0,991181 |
| Revisión audiovisual manual | Aprobada |

El responsable del producto confirmó visual y auditivamente
la correspondencia entre la composición editada y el video
generado.

También se comparó la mezcla sonora con una referencia
independiente construida mediante FFmpeg.

La correlación observada por canal y escena se situó
aproximadamente entre 0,99898 y 0,99996, con diferencias
de nivel RMS inferiores a 0,034 dB.

No se detectó desplazamiento temporal en las ventanas
de audio analizadas.

### Criterios y tolerancias

Mantener como requisitos:

- Identidad de los recursos y revisión de composición.
- Orden y participación de los elementos.
- Correspondencia exacta de intervalos del modelo temporal.
- Resolución, duración y frecuencia del perfil seleccionado.
- Conservación del contenido de textos y subtítulos.
- Conservación de recortes y ganancias de audio.
- Ausencia de diferencias visuales o sonoras perceptibles
  que alteren el resultado creativo previsto.

Para esta composición representativa se establece un umbral
provisional SSIM de 0,95 en las regiones visuales comparadas.

Los valores observados de correlación audiovisual, ganancia
y similitud visual constituyen evidencia experimental, no
tolerancias universales aplicables a cualquier composición.

La reproducción interactiva utiliza tolerancias de corrección
de deriva de 100 ms durante la reproducción y 2 ms cuando
corresponde ajustar una sesión detenida.

Estos valores son umbrales del controlador multimedia,
no garantías de precisión física del navegador o del render.

### Limitaciones

- La medición SSIM comprende 18 fotogramas representativos
  y regiones libres de textos y subtítulos.
- No se realizó una comparación integral píxel a píxel
  de los 1080 fotogramas.
- La fidelidad tipográfica y de los subtítulos se comprobó
  mediante revisión visual y correspondencia temporal.
- Se admiten diferencias propias del escalado, antialiasing,
  submuestreo cromático y compresión audiovisual.
- No se establece equivalencia universal entre motores,
  formatos, navegadores, equipos o composiciones.
- No se acredita rendimiento general para recursos 4K.
- Las advertencias de zonas seguras y codificación no
  constituyen por sí mismas errores de fidelidad.
- La prueba no sustituye la validación futura de trabajos
  persistentes de renderizado, revisión y exportación.

### Conectividad de los motores

El motor experimental descargó una fuente tipográfica
auxiliar durante sus comprobaciones.

El funcionamiento completamente sin conexión no constituye
un requisito del MVP local.

Los motores autorizados pueden obtener de Internet los recursos
necesarios, instalar dependencias y aplicar actualizaciones
gratuitas compatibles sin requerir autorización individual.

Las actualizaciones se realizan fuera de trabajos activos.

No se habilita la contratación de servicios pagos, la sustitución
automática del motor ni la transmisión de datos del usuario
o del proyecto a terceros sin autorización expresa.

Consultar la política de autonomía y mantenimiento del ADR-006.

Se recomienda reutilizar las descargas cuando resulte viable,
sin imponer restricciones que reduzcan innecesariamente
la calidad del contenido.

No se introduce una obligación de implementar un modo offline
ni se modifica la selección técnica de HyperFrames.

## Referencias

- https://github.com/heygen-com/hyperframes
- https://hyperframes.heygen.com/
- https://gsap.com/docs/v3/
