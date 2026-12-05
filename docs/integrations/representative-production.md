# Producción representativa y rendimiento

## 1. Alcance

Validación experimental de POC-015 (rendimiento y estabilidad) y POC-016 (producción representativa integrada), realizada el 5 de diciembre de 2026.

El objetivo es comprobar la viabilidad del flujo multimedia local con los módulos y motores seleccionados. No equivale a una validación integral de la aplicación web ni a un benchmark de requisitos mínimos.

## 2. Componentes y configuración

- [Configuración representativa](../../poc/configs/media-test-representative.json).
- [Preparación de recursos](../../poc/experiments/poc-015-prepare.mjs).
- [Composición representativa](../../poc/experiments/poc-016-representative.mjs).
- [Instrumento de medición](../../poc/experiments/measure-stage.ps1).
- [Contrato multimedia](../../poc/src/schemas/media-test.schema.ts).

Se reutilizan los módulos de preparación de recursos, generación HTML, planificación Fade, segmentación semántica y posicionamiento de textos. HyperFrames 0.10.8, GSAP, Sharp, FFmpeg y FFprobe intervienen en el flujo. Los experimentos se ejecutan mediante Node.js y TSX; el instrumento de medición utiliza PowerShell y CIM en Windows.

| Parámetro | Valor |
| --- | --- |
| Lienzo | 1080 × 1920, 9:16 |
| FPS / fotogramas / duración | 30 / 900 / 30 s |
| Escenas | 5: tres imágenes y dos segmentos de video |
| Narración reutilizada | 29,04 s |
| Transcripción reutilizada | 78 palabras; método DTW, Whisper.cpp small, español |
| Títulos / subtítulos semánticos | 5 / 14 |
| Transiciones | Fade de 9 fotogramas por entrada o salida; 8 intervalos |
| Márgenes (izquierda / superior / derecha / inferior) | 120 / 270 / 300 / 680 px |
| Área útil | 660 × 970 px |
| Captura | Software, dos workers, CRF 16 |
| Ganancias de narración / música | 1,00 / 0,12 |
| Salida | MP4 H.264 / AAC |

Los recursos se preparan directamente en la resolución de destino. El contrato admite HD vertical (720 × 1280) y Full HD vertical (1080 × 1920), ambos a 30 FPS. Los límites de coordenadas manuales del contrato original permanecen pendientes de generalización.

La composición experimental reutiliza el generador HTML con transiciones habilitadas. Incorpora capas de texto mediante marcadores verificados, con los subtítulos por encima del fundido para preservar su continuidad. Esta técnica no constituye el contrato definitivo de composición del MVP.

## 3. Reproducción

Ejecutar los comandos desde la raíz del repositorio en Windows, con las dependencias instaladas y los ejecutables multimedia disponibles. Las rutas siguientes son relativas al repositorio.

El experimento utiliza los recursos locales previstos por la configuración representativa, una narración WAV y su transcripción normalizada. Los recursos privados no se distribuyen con el código. Para reproducir exactamente la validación se necesitan los mismos archivos de entrada; una producción con recursos distintos requiere adaptar la configuración y verificar su propio contrato temporal.

Entradas locales:

- `kinetik-data/fixtures/media/realistic/scene-01.png`
- `kinetik-data/fixtures/media/realistic/scene-03.jpg`
- `kinetik-data/fixtures/media/realistic/source.mp4`
- `kinetik-data/fixtures/audio/background.mp3`
- `poc/outputs/qwen-valentina-v2-long-test.wav`
- `poc/outputs/subtitles-semantic-valentina/subtitles.json`

Los nombres de voz identifican perfiles de prueba. Su selección técnica no acredita permisos de publicación ni distribución. Consultar las integraciones de [voz](qwen-tts.md) y [subtítulos](whisper-cpp.md) para los procedimientos previos.

### 3.1. Preparar y componer

```powershell
& ".\poc\experiments\measure-stage.ps1" -Stage "prepare" -Executable "node" -Arguments @("--import","tsx","experiments/poc-015-prepare.mjs") -Artifact "poc/outputs/composition-representative-prepared"
```

```powershell
& ".\poc\experiments\measure-stage.ps1" -Stage "compose" -Executable "node" -Arguments @("--import","tsx","experiments/poc-016-representative.mjs") -Artifact "poc/outputs/composition-representative"
```

Los experimentos requieren destinos inexistentes y preservan las producciones anteriores. Para repetir una ejecución, utilizar una copia de respaldo o un destino nuevo; no sobrescribir los resultados aprobados.

### 3.2. Validar y renderizar

```powershell
pnpm --filter @kinetik/poc exec hyperframes lint outputs/composition-representative
```

```powershell
pnpm --filter @kinetik/poc exec hyperframes check outputs/composition-representative
```

```powershell
& ".\poc\experiments\measure-stage.ps1" -Stage "render" -Executable "node" -Arguments @("node_modules/hyperframes/bin/hyperframes.mjs","render","outputs/composition-representative","--output","outputs/reel-representative-visual.mp4","--fps","30","--workers","2","--format","mp4","--strict","--no-best-effort","--no-browser-gpu","--refuse-outside-files") -Artifact "poc/outputs/reel-representative-visual.mp4"
```

### 3.3. Mezclar y exportar

```powershell
& ".\poc\experiments\measure-stage.ps1" -Stage "audio-export" -Executable "ffmpeg" -Arguments @("-hide_banner","-n","-i","outputs/reel-representative-visual.mp4","-i","outputs/qwen-valentina-v2-long-test.wav","-stream_loop","-1","-i","../kinetik-data/fixtures/audio/background.mp3","-filter_complex","[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.0,apad=whole_dur=30,atrim=duration=30[voice];[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.12,atrim=duration=30,afade=t=out:st=29.5:d=0.5[music];[voice][music]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=0:latency=1[audio]","-map","0:v:0","-map","[audio]","-c:v","copy","-c:a","aac","-b:a","192k","-t","30","-movflags","+faststart","outputs/reel-representative-final.mp4") -Artifact "poc/outputs/reel-representative-final.mp4"
```

La narración se completa con silencio hasta 30 s. La música se recorta a la duración del video y recibe un fundido de salida de 0,5 s. El video se copia sin recodificación.

### 3.4. Verificar la salida

```powershell
ffprobe -v error -show_format -show_streams -of json ".\poc\outputs\reel-representative-final.mp4"
```

```powershell
ffmpeg -v error -xerror -i ".\poc\outputs\reel-representative-final.mp4" -map 0:v:0 -map 0:a:0 -f null -
```

```powershell
ffmpeg -hide_banner -i ".\poc\outputs\reel-representative-final.mp4" -vn -af volumedetect -f null -
```

```powershell
ffmpeg -v error -i ".\poc\outputs\reel-representative-visual.mp4" -map 0:v:0 -c copy -f streamhash -hash sha256 -
```

```powershell
ffmpeg -v error -i ".\poc\outputs\reel-representative-final.mp4" -map 0:v:0 -c copy -f streamhash -hash sha256 -
```

Comparar las huellas del flujo de video y sus datos de configuración, verificar el código de salida de la decodificación y revisar el MP4 completo.

## 4. Resultados multimedia

### 4.1. Preparación y composición

| Indicador | Resultado |
| --- | --- |
| Recursos preparados | 5 a 1080 × 1920 |
| Segmentos de video | 135 y 219 fotogramas |
| Manifiesto | 900 fotogramas, rutas relativas |
| Lint | 0 errores, 21 advertencias |
| Runtime | 0 errores, 0 advertencias |
| Layout | 0 incidencias en 9 muestras |
| Motion | 0 errores, 0 advertencias |
| Contraste | 10/10 comprobaciones WCAG AA |
| Craft | 0 errores, 2 advertencias |
| Resultado de HyperFrames check | Aprobado |

Las advertencias de lint corresponden a extensión del HTML, densidad temporal y elementos anidados. Craft informó ausencia de sonido antes de la mezcla y duración breve del último subtítulo (1,17 s frente a 1,27 s indicados como mínimo por el comprobador). La revisión local no identificó problemas de lectura de ese bloque. Las imágenes mayores al límite de inline se mantienen como recursos locales externos. No se verificó un bundle HTML autónomo.

### 4.2. Renderizado y exportación

| Indicador | Resultado |
| --- | --- |
| Fotogramas de origen extraídos | 354 |
| Cobertura mínima / reintentos | 100 % / 0 |
| Fotogramas finales | 900 |
| Resolución / FPS | 1080 × 1920 / 30 |
| Video | H.264 High, yuv420p, BT.709 |
| Audio | AAC LC, 48 kHz, estéreo, 191940 bit/s observados |
| Duración de ambos flujos | 30 s |
| Tamaño de salida | 23413666 bytes |
| Decodificación completa | Código de salida 0 |
| Integridad del flujo de video y extradata | SHA-256 idéntico antes y después de mezclar |

El compilador informó intervalos extensos entre fotogramas clave (4,5 y 5,33 s) en los recursos de video; pueden afectar la búsqueda durante la previsualización. No se identificó un bloqueo de renderizado.

### 4.3. Evaluación audiovisual manual

Escala de 1 a 5; evaluación de una producción local.

| Criterio | Puntuación |
| --- | ---: |
| Naturalidad de narración | 5 |
| Sincronización de voz y subtítulos | 5 |
| Coherencia de bloques semánticos | 5 |
| Legibilidad | 5 |
| Posicionamiento de títulos | 5 |
| Calidad visual | 5 |
| Fluidez de transiciones | 5 |
| Equilibrio entre música y narración | 2 |
| Calidad audiovisual general | 5 |
| Media aritmética | 4,67 |

Resultado aprobado con observación sonora: volumen de la narración percibido como bajo. La mezcla completa presentó un nivel medio de -30,0 dBFS y un pico de muestra de -13,0 dBFS. No son medidas aisladas de voz, LUFS ni true peak.

La modificación de mezcla sin recodificar video compatible queda demostrada por la igualdad de las huellas. El control independiente de ganancias, normalización de intensidad y previsualización sonora se integrarán durante el MVP. No se generó una segunda versión con el volumen corregido.

## 5. Rendimiento experimental

### 5.1. Metodología

El instrumento inicia el ejecutable mediante `System.Diagnostics.Process`, sin shell, captura ambas salidas y consulta periódicamente los contadores CIM de procesos activos. Identifica descendientes mediante relaciones de PID y calcula CPU normalizada y suma de memoria física privada del árbol observado. El intervalo de espera entre consultas es de 500 ms; el intervalo efectivo incluye el costo de la consulta.

La duración externa se obtiene de los tiempos de inicio y finalización del proceso principal. El almacenamiento corresponde al tamaño lógico del artefacto resultante, no al espacio temporal máximo ocupado. Los informes y muestras se generan en `poc/outputs/performance-*/`, excluidos de Git.

El primer intento de medición de preparación se invalidó por métricas de finalización inconsistentes. Se conservó la producción y se corrigió el instrumento, verificándolo mediante un proceso de duración limitada antes de repetir la preparación. La tabla registra únicamente tiempos de las ejecuciones satisfactorias.

### 5.2. Resultados

| Etapa | Tiempo externo | Tamaño del artefacto |
| --- | ---: | ---: |
| Preparación | 10,60 s | 20209604 bytes |
| Composición | 0,44 s | 20312596 bytes |
| Renderizado | 73,89 s | 22670604 bytes |
| Mezcla y exportación | 0,60 s | 23413666 bytes |
| Total acumulado | 85,54 s | — |

Los tamaños corresponden a artefactos separados, algunos con recursos duplicados; no constituyen una suma de almacenamiento necesario. El total utiliza los tiempos sin redondear. Incluye únicamente estas cuatro etapas con voz y transcripción reutilizadas. No incluye generación de voz, STT, validaciones ni esfuerzo manual.

| Etapa | Muestras | Memoria física privada pico observada | CPU pico normalizada observada |
| --- | ---: | ---: | ---: |
| Preparación | 9 | 1135,65 MiB | 98,25 % |
| Composición | 0 | No disponible | No disponible |
| Renderizado | 74 | 1210,20 MiB | No concluyente |
| Mezcla y exportación | 0 | No disponible | No disponible |

No hubo errores de consulta informados en estas ejecuciones. Una muestra de CPU del renderizado superó el rango normalizado esperado (678,88 %). Se conservó el informe original sin recortar valores. El subconjunto de 73 muestras dentro del rango tiene un pico de 99,06 % y media aritmética de 25,15 %, únicamente como diagnóstico; no se consideran métricas representativas ni se ha determinado la causa exacta de la anomalía.

El tiempo interno de HyperFrames fue 68,7 s, de los cuales 63,8 s corresponden a la fase de captura, que incluye trabajo de codificación durante su ejecución. La captura concentra la mayor parte del tiempo interno. El renderizado externo representa aproximadamente el 86,4 % del tiempo acumulado de las cuatro etapas.

### 5.3. Limitaciones de medición

- Las muestras son instantáneas y pueden omitir procesos breves o desacoplados y picos de consumo.
- Las consultas CIM, la identificación de descendientes y la anomalía de CPU limitan la precisión de las métricas.
- No se midió el espacio temporal máximo ni el consumo total de energía.
- No se ejecutó un benchmark repetido en condiciones controladas ni una prueba prolongada de estabilidad.
- La síntesis de voz y STT tienen mediciones experimentales anteriores, no forman parte de una medición integral de esta ejecución.
- No se establecen requisitos mínimos de hardware ni garantías universales de rendimiento.
- No se midió la reducción del esfuerzo humano de producción.

## 6. Regresión y decisión

La ampliación del contrato de resolución incorporó cuatro pruebas unitarias. La suite Node.js aprobó 188 casos (112 unitarios y 76 de integración) sin fallos ni omisiones; TypeScript no presentó errores. Las 24 pruebas de navegador conservan su última ejecución aprobada de POC-013. Inventario total: 212 casos en 20 archivos.

Consultar el [catálogo de pruebas](../../poc/tests/README.md).

POC-015 queda cerrada dentro de su alcance experimental, con medición de CPU no concluyente y limitaciones explícitas. POC-016 queda aprobada técnicamente y en revisión audiovisual local con observación sobre volumen.

La validación de plataformas sociales, la verificación de permisos de voz y recursos, la composición general parametrizable, las transiciones superpuestas con audio, la automatización de reutilización y cancelación, y la medición fiable de rendimiento forman parte de las condiciones y tareas pendientes del MVP. No se autoriza publicación de los recursos experimentales sin verificar sus permisos.

El siguiente hito es la primera aplicación web utilizable para reels (`v0.2.0`), con entregas incrementales y sin ampliar innecesariamente la infraestructura de la POC.
