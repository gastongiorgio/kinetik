# Integración de FFmpeg y FFprobe

## 1. Propósito

Proporcionar capacidades de inspección, preparación, procesamiento,
codificación y composición multimedia mediante herramientas externas
ejecutadas desde Node.js.

FFmpeg y FFprobe forman parte del motor multimedia de Kinetik y
complementan las capacidades de renderizado de HyperFrames.

## 2. Implementación

La integración utiliza el módulo nativo `node:child_process`
y la función `spawn`, sin dependencias intermediarias.

### 2.1. Componentes

| Componente | Responsabilidad |
| --- | --- |
| run-process.ts | Ejecución de procesos externos. |
| ffmpeg.ts | Generación y procesamiento multimedia. |
| ffprobe.ts | Recuperación de metadatos. |
| doctor.ts | Diagnóstico de disponibilidad. |
| video.ts | Inspección, recorte y normalización de videos. |
| prepare-composition.ts | Preparación de recursos multimedia para composiciones. |

### 2.2. Capacidades

| Capacidad | Estado |
| --- | --- |
| Diagnóstico de disponibilidad | Implementada |
| Inspección de metadatos | Implementada |
| Codificación H.264 | Validada |
| Codificación AAC | Validada |
| Normalización de videos | Implementada |
| Ajuste contain y cover | Implementada |
| Extracción de segmentos temporales | Implementada |
| Preparación de recursos sin audio | Implementada |
| Mezcla de narración y música | Validada mediante CLI |
| Incorporación de audio sin recodificar video | Validada mediante CLI |
| Cancelación de procesos | Pendiente |
| Seguimiento estructurado del progreso | Pendiente |

Las capacidades validadas mediante CLI se integrarán en los módulos
correspondientes durante el desarrollo del MVP.

## 3. Instalación en Windows

```powershell
winget install --id Gyan.FFmpeg --exact --source winget
```

Los ejecutables deben estar disponibles en el PATH.

### 3.1. Versiones validadas

- FFmpeg: 9.1 Full Build.
- FFprobe: 9.1 Full Build.
- Distribución: Gyan.

### 3.2. Diagnóstico

```bash
pnpm run doctor
```

### 3.3. Prueba de concepto inicial

```bash
pnpm run poc
```

## 4. Perfil multimedia validado

| Propiedad | Valor |
| --- | --- |
| Contenedor | MP4 |
| Códec de video | H.264 |
| Codificador | libx264 |
| Códec de audio | AAC |
| Resolución | 720 × 1280 |
| Relación de aspecto | 9:16 |
| FPS | 30 |
| Duración inicial de referencia | 10 segundos |
| Formato de píxeles | yuv420p |
| Frecuencia de audio | 48000 Hz |

La validación de composiciones de 1080 × 1920 corresponde a las
siguientes etapas de la POC.

## 5. Preparación de recursos multimedia

La preparación de videos permite normalizar recursos importados
antes de incorporarlos al motor de composición visual.

Capacidades verificadas:

- Inspección de resolución, duración, códec y frecuencia de fotogramas.
- Selección del flujo de video correspondiente.
- Extracción de segmentos mediante tiempo de inicio y duración.
- Ajuste de proporciones mediante contain y cover.
- Normalización de resolución y FPS.
- Codificación H.264 con formato de píxeles yuv420p.
- Eliminación del audio original durante la preparación visual.
- Protección de los archivos originales.
- Protección de resultados existentes contra sobrescritura.

Los recursos preparados se incorporan a composiciones mediante
manifiestos que conservan sus metadatos y planificación temporal.

Las pruebas correspondientes se documentan en el
[catálogo de pruebas](../../poc/tests/README.md).

## 6. POC-012 — Mezcla de narración y música

### 6.1. Estado

- Fecha de validación: 5 de diciembre de 2026.
- Resultado: aprobado.
- Modalidad: integración multimedia mediante CLI.
- Motor: FFmpeg 9.1 Full Build.

### 6.2. Objetivo

Validar la incorporación de narración y música de fondo a una
composición de video existente, conservando la inteligibilidad
de la voz, la duración audiovisual y la calidad visual.

### 6.3. Recursos utilizados

| Recurso | Archivo | Duración |
| --- | --- | ---: |
| Video base | media-realistic-v7.mp4 | 10 s |
| Narración | alejandro-cli-test.wav | 7,92 s |
| Música de fondo | background.mp3 | 49,74 s aproximadamente |

El video base contiene tres escenas con imágenes, video,
títulos y transiciones Fade, renderizadas mediante HyperFrames.

Características de los recursos de audio:

| Propiedad | Narración | Música |
| --- | --- | --- |
| Formato | WAV | MP3 |
| Códec | PCM signed 16-bit LE | MP3 |
| Frecuencia | 24000 Hz | 44100 Hz |
| Canales | Mono | Estéreo |

La narración fue generada mediante Qwen3-TTS durante la POC-009.

Los recursos y resultados multimedia utilizados en esta validación
se mantienen fuera del control de versiones.

### 6.4. Configuración de mezcla

| Parámetro | Valor |
| --- | ---: |
| Ganancia de narración | 1,00 |
| Ganancia de música | 0,12 |
| Duración objetivo | 10 s |
| Frecuencia de salida | 48000 Hz |
| Canales de salida | 2 |
| Fundido final de música | 0,5 s |
| Inicio del fundido final | 9,5 s |
| Límite de amplitud | 0,95 |
| Bitrate AAC configurado | 192 kbps |

La narración tiene prioridad sobre la música de fondo.

La ganancia de la música debe poder ajustarse independientemente
de la narración. Los valores utilizados en esta prueba constituyen
una configuración experimental aprobada para los recursos evaluados,
no una configuración universal de sonoridad.

### 6.5. Procesamiento

1. Reutilizar el video previamente renderizado.
2. Adaptar ambas fuentes de audio a 48000 Hz y estéreo.
3. Aplicar ganancias independientes.
4. Completar con silencio el intervalo posterior a la narración.
5. Ajustar la duración de la música a la composición.
6. Aplicar un fundido de salida a la música.
7. Mezclar ambas fuentes sin normalización automática.
8. Limitar los picos de amplitud.
9. Codificar la pista resultante mediante AAC.
10. Incorporar el audio al contenedor MP4 sin recodificar el video.

### 6.6. Comando de referencia

Ejecutar desde la raíz del repositorio mediante PowerShell.

```powershell
ffmpeg -n -i ".\poc\outputs\media-realistic-v7.mp4" -i ".\poc\outputs\alejandro-cli-test.wav" -stream_loop -1 -i ".\kinetik-data\fixtures\audio\background.mp3" -filter_complex "[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.0,apad=whole_dur=10,atrim=duration=10[voice];[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.12,atrim=duration=10,afade=t=out:st=9.5:d=0.5[music];[voice][music]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=0:latency=1[audio]" -map 0:v:0 -map "[audio]" -c:v copy -c:a aac -b:a 192k -t 10 -movflags +faststart ".\poc\outputs\media-audio-v1.mp4"
```

El parámetro `-n` protege los resultados existentes.

La opción `-c:v copy` conserva el flujo de video sin realizar
una nueva codificación.

Los valores temporales corresponden específicamente a la composición
experimental de diez segundos.

### 6.7. Verificación técnica

#### Metadatos

```powershell
ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels,duration,nb_frames -of json ".\poc\outputs\media-audio-v1.mp4"
```

#### Decodificación

```powershell
ffmpeg -v error -xerror -i ".\poc\outputs\media-audio-v1.mp4" -f null -
```

#### Niveles de audio

```powershell
ffmpeg -hide_banner -i ".\poc\outputs\media-audio-v1.mp4" -vn -af volumedetect -f null -
```

#### Evaluación audiovisual

```powershell
Start-Process -FilePath (Resolve-Path ".\poc\outputs\media-audio-v1.mp4").Path
```

### 6.8. Resultados

| Indicador | Resultado |
| --- | --- |
| Contenedor | MP4 |
| Códec de video | H.264 High |
| Resolución | 720 × 1280 |
| FPS | 30 |
| Fotogramas de video | 300 |
| Duración de video | 10 s |
| Códec de audio | AAC LC |
| Frecuencia de audio | 48000 Hz |
| Canales | Estéreo |
| Duración de audio | 10 s |
| Duración del contenedor | 10 s |
| Nivel medio de audio | -20,2 dBFS |
| Pico máximo de muestra | -3,9 dBFS |
| Tamaño del resultado | 4130 KiB |
| Tiempo de procesamiento | 0,29 s |
| Velocidad de procesamiento | 34,1x |
| Recodificación de video | No |
| Errores de decodificación observados | Ninguno |
| Evaluación audiovisual | Aprobada |

Los tiempos corresponden a una ejecución individual en el entorno
de desarrollo y no constituyen un benchmark formal.

### 6.9. Criterios de aceptación

| Criterio | Resultado |
| --- | --- |
| Integración de narración y música | Aprobado |
| Inteligibilidad de la narración | Aprobado |
| Música de fondo sin interferencia perceptible | Aprobado |
| Coincidencia de duración de audio y video | Aprobado |
| Conservación del flujo visual | Aprobado |
| Exportación MP4 con H.264 y AAC | Aprobado |
| Decodificación sin errores observados | Aprobado |
| Evaluación audiovisual manual | Aprobado |

La POC-012 demuestra la viabilidad técnica de la mezcla audiovisual
mediante FFmpeg sin requerir una nueva ejecución del motor visual.

### 6.10. Observaciones y limitaciones

- La música utilizada supera la duración de la composición.
- La repetición efectiva de pistas más cortas no fue validada.
- No se realizaron mediciones de sonoridad integrada LUFS.
- No se realizaron mediciones de true peak.
- No se realizó una comparación mediante hash de los flujos de video.
- La evaluación de inteligibilidad y equilibrio sonoro fue manual.
- La correspondencia narrativa entre el guion y las escenas no
  formó parte de esta validación.
- La duración del MP3 de entrada fue estimada mediante su bitrate.
- Los permisos comerciales de la música y las referencias de voz
  requieren verificación antes de publicar contenido.
- La mezcla todavía no dispone de un módulo TypeScript específico.

No se incorporaron nuevas pruebas automatizadas durante esta
validación. El catálogo de la POC conserva sus 188 casos existentes.

## 7. Integración prevista en el MVP

La composición audiovisual se incorporará al flujo de producción
mediante el adaptador de FFmpeg.

Capacidades previstas:

- Configuración independiente de narración y música.
- Control de volumen por fuente.
- Ajuste temporal de las pistas.
- Incorporación opcional de música de fondo.
- Reutilización de video renderizado cuando sea compatible.
- Validación de las características del archivo final.
- Conservación de recursos originales y resultados anteriores.
- Gestión de errores, progreso y cancelación.

Las funcionalidades avanzadas de procesamiento de audio se
incorporarán según las necesidades del producto.

## 8. Seguridad

- Ejecución sin intermediación de una shell desde los módulos Node.js.
- Argumentos enviados individualmente al proceso.
- Comprobación del código de salida.
- Protección contra sobrescritura de archivos.
- Identificadores únicos para archivos generados.
- Conservación de recursos originales.
- Limpieza de resultados temporales según el módulo correspondiente.

## 9. Limitaciones actuales

- Algunos parámetros experimentales se encuentran definidos
  directamente en comandos o código.
- Cancelación segura de procesos y descendientes pendiente.
- Límites de tiempo y salida acumulada pendientes.
- Seguimiento estructurado del progreso pendiente.
- Aceleración por hardware pendiente de evaluación.
- Mediciones de CPU, RAM y almacenamiento pendientes.
- Integración definitiva del adaptador de audio pendiente.

## 10. Licencias

La compilación evaluada incluye componentes GPL.

Antes de distribuir Kinetik junto con ejecutables de FFmpeg,
deberán revisarse las obligaciones de licencia aplicables
y las condiciones de distribución de los códecs utilizados.

La licencia del motor no sustituye los permisos de utilización
de los recursos multimedia procesados.

## 11. Documentación relacionada

- [Especificación de ingeniería de software](../software-engineering-specification.md)
- [Integración de HyperFrames](hyperframes.md)
- [Integración de Qwen3-TTS](qwen-tts.md)
- [Integración de Whisper.cpp](whisper-cpp.md)
- [Catálogo de pruebas](../../poc/tests/README.md)