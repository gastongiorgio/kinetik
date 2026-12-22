# Integración de Whisper.cpp

## 1. Propósito

Este documento describe la instalación, configuración y utilización del módulo de transcripción y generación de subtítulos de Kinetik, implementado durante la POC-010 y ampliado durante la POC-013 con segmentación semántica automática.

La decisión tecnológica se encuentra documentada en [ADR-003](../decisions/003-subtitle-engine-selection.md).

## 2. Requisitos

- Windows x64.
- Procesador compatible con la distribución seleccionada.
- Node.js y pnpm.
- FFmpeg y FFprobe disponibles en PATH.
- Dependencias del workspace instaladas.
- Aproximadamente 500 MiB de almacenamiento para el modelo y el motor, más el espacio necesario para los archivos generados.

No requiere:

- Python.
- CUDA.
- GPU dedicada.
- CMake.
- Servicios externos de transcripción.
- Claves de API.

## 3. Versiones seleccionadas

| Componente | Versión |
| --- | --- |
| Whisper.cpp | 1.9.6 |
| Distribución | b5907 |
| Plataforma | Windows x64 |
| Modelo | Small multilingüe |
| Archivo del modelo | ggml-small.bin |
| Licencia del motor y modelo | MIT |

## 4. Instalación

Ejecutar los siguientes comandos desde la raíz del repositorio mediante PowerShell.

### 4.1. Crear los directorios

```powershell
New-Item -ItemType Directory -Force -Path ".\kinetik-data\tools\whisper",".\kinetik-data\models\whisper" | Out-Null
```

### 4.2. Descargar Whisper.cpp

```powershell
curl.exe -fL "https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip" -o ".\kinetik-data\tools\whisper\whisper-bin-x64.zip"
```

### 4.3. Verificar la integridad del archivo

```powershell
Get-FileHash ".\kinetik-data\tools\whisper\whisper-bin-x64.zip" -Algorithm SHA256
```

SHA256 esperado:

```text
ECCA07B277D943E9B9F4712856A144B857271A6B333104E511E1988E80DB582B
```

Continuar únicamente si la huella coincide.

### 4.4. Extraer los archivos

```powershell
Expand-Archive -LiteralPath ".\kinetik-data\tools\whisper\whisper-bin-x64.zip" -DestinationPath ".\kinetik-data\tools\whisper"
```

### 4.5. Descargar el modelo Small multilingüe

```powershell
curl.exe -fL "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin" -o ".\kinetik-data\models\whisper\ggml-small.bin"
```

### 4.6. Verificar la integridad del modelo

```powershell
Get-FileHash ".\kinetik-data\models\whisper\ggml-small.bin" -Algorithm SHA256
```

SHA256 esperado:

```text
1BE3A9B2063867B937E64E2EC7483364A79917E157FA98C5D94B5C1FFFEA987B
```

No utilizar el archivo si la huella no coincide.

### 4.7. Verificar la versión del motor

```powershell
& ".\kinetik-data\tools\whisper\Release\whisper-cli.exe" --version
```

Resultado esperado:

```text
whisper.cpp version: 1.9.6
```

## 5. Estructura de almacenamiento

```text
kinetik-data/
├── tools/
│   └── whisper/
│       └── Release/
│           ├── whisper-cli.exe
│           └── ...
└── models/
    └── whisper/
        └── ggml-small.bin
```

El directorio kinetik-data se encuentra excluido de Git.

Deben conservarse las bibliotecas DLL incluidas en la distribución original junto al ejecutable.

No es necesario modificar el PATH de Windows.

## 6. Arquitectura del módulo

```text
poc/src/
├── media/
│   ├── ffmpeg.ts
│   └── ffprobe.ts
├── process/
│   └── run-process.ts
├── schemas/
│   └── subtitles.schema.ts
└── subtitles/
    ├── transcribe-audio.ts
    ├── normalize-timestamps.ts
    ├── segment-subtitles.ts
    ├── export-subtitles.ts
    └── generate-subtitles.ts
```

El módulo reutiliza las utilidades existentes de ejecución de procesos externos y análisis multimedia.

No incorpora nuevas dependencias de Node.js.

## 7. Flujo de procesamiento

1. Validación de los parámetros de entrada.
2. Verificación de la disponibilidad y versión de Whisper.cpp.
3. Reserva de un directorio exclusivo de salida.
4. Conversión del audio mediante FFmpeg.
5. Obtención de la duración mediante FFprobe.
6. Transcripción mediante Whisper.cpp.
7. Reconstrucción y normalización de las marcas temporales.
8. Validación del resultado mediante Zod.
9. Segmentación semántica de las palabras normalizadas para SRT.
10. Exportación de JSON, SRT y TXT.

El audio original no se modifica.

La conversión prepara un archivo WAV PCM de 16 bits, monofónico y con una frecuencia de muestreo de 16 kHz.

## 8. Métodos de sincronización

### 8.1. DTW

Método predeterminado.

Parámetros específicos de Whisper.cpp:

```text
-ng -nfa -dtw small
```

Se utilizan las marcas temporales experimentales de los tokens.

El inicio de visualización de cada palabra se deriva del valor t_dtw de su primer token, multiplicado por 10 para convertir las unidades temporales en milisegundos.

El final se obtiene a partir del inicio de la siguiente palabra. La última palabra finaliza en la duración del audio.

El módulo verifica que DTW se encuentre activado correctamente.

### 8.2. Convencional

Método alternativo.

Parámetros específicos:

```text
-ng -ml 1 -sow
```

Utiliza los segmentos y offsets generados por Whisper.cpp.

Ambos métodos comparten el mismo ejecutable y modelo.

## 9. Uso de la CLI

Los comandos siguientes se ejecutan desde la raíz del repositorio.

Las rutas relativas de entrada y salida se interpretan desde el directorio del paquete poc.

### 9.1. Mostrar ayuda

```powershell
pnpm --filter @kinetik/poc subtitles:generate --help
```

### 9.2. Generar subtítulos mediante DTW

```powershell
pnpm --filter @kinetik/poc subtitles:generate --input outputs/alejandro-cli-test.wav --output outputs/subtitles-example-dtw
```

### 9.3. Generar subtítulos mediante el método convencional

```powershell
pnpm --filter @kinetik/poc subtitles:generate --input outputs/alejandro-cli-test.wav --output outputs/subtitles-example-conventional --method conventional
```

### 9.4. Configuración explícita

```powershell
pnpm --filter @kinetik/poc subtitles:generate --input outputs/alejandro-cli-test.wav --output outputs/subtitles-example-custom --method dtw --language es --threads 8
```

Cada comando requiere un directorio de salida que todavía no exista.

Los archivos de audio utilizados en estos ejemplos corresponden a resultados locales de la POC-009 y no se incluyen en Git. Pueden sustituirse por otros archivos de audio disponibles.

### 9.5. Parámetros

| Parámetro | Obligatorio | Predeterminado |
| --- | --- | --- |
| --input | Sí | Ninguno |
| --output | Sí | Ninguno |
| --method | No | dtw |
| --language | No | es |
| --threads | No | 8 |
| --help | No | false |

El módulo está configurado para utilizar CPU.

La evaluación realizada durante esta POC se limita al idioma español.

## 10. Archivos generados

```text
output-directory/
├── subtitles.json
├── subtitles.srt
├── subtitles.txt
└── raw/
    ├── input.wav
    ├── whisper.json
    ├── whisper.srt
    ├── whisper.txt
    ├── stdout.log
    └── stderr.log
```

Los archivos normalizados constituyen el resultado principal del módulo.

- JSON: transcripción, palabras y marcas temporales individuales; conserva el contrato de versión 1.
- SRT: bloques semánticos de longitud variable, con intervalos derivados de las palabras originales.
- TXT: transcripción completa sin marcas temporales.

Los resultados anteriores a la POC-013 pueden contener SRT por palabra. Su regeneración no exige una nueva narración; el exportador puede consumir el JSON normalizado existente.

El directorio raw conserva los resultados originales de Whisper.cpp para depuración y trazabilidad.

Si el directorio de salida ya existe, la generación se rechaza sin modificar los archivos anteriores.

Si falla una generación después de reservar su directorio, el coordinador intenta eliminar los resultados parciales.

## 11. Contrato JSON

El siguiente ejemplo representa una narración ilustrativa.

```json
{
  "schemaVersion": 1,
  "engine": "whisper.cpp",
  "engineVersion": "1.9.6",
  "model": "small",
  "method": "dtw",
  "language": "es",
  "durationMs": 2000,
  "text": "Hola mundo.",
  "words": [
    {
      "text": "Hola",
      "startMs": 200,
      "endMs": 700
    },
    {
      "text": "mundo.",
      "startMs": 700,
      "endMs": 2000
    }
  ],
  "warnings": []
}
```

El contrato es independiente del método de sincronización y del motor de renderizado.

Todas las marcas temporales se expresan en milisegundos.

## 12. Normalización temporal

El módulo aplica las siguientes reglas:

- Ignorar segmentos vacíos registrando una advertencia.
- Excluir los tokens internos de control de Whisper.
- Reconstruir palabras fragmentadas en tokens DTW.
- Preservar el contenido de la transcripción.
- Corregir duraciones iguales a cero.
- Corregir superposiciones e intervalos fuera del audio.
- Garantizar una duración mínima de visualización de 34 ms.
- Advertir sobre duraciones originales inferiores a 100 ms.
- Rechazar reconstrucciones incompletas.

Los ajustes temporales se registran en el resultado JSON.

La duración mínima de 34 ms es una decisión de implementación orientada a videos de 30 FPS, no una medida de precisión acústica.

## 13. Advertencias y errores

El esquema contempla los siguientes códigos de advertencia:

| Código | Significado |
| --- | --- |
| EMPTY_SEGMENT | Segmento vacío descartado |
| INVALID_TIMESTAMP | Intervalo temporal inválido |
| SHORT_DURATION | Duración original inferior a 100 ms |
| OVERLAPPING_TIMESTAMPS | Superposición temporal |
| TIMESTAMP_ADJUSTED | Marca temporal modificada |
| MISSING_TOKEN_TIMESTAMP | Marca temporal de token ausente |

En la implementación actual, la ausencia de una marca DTW necesaria para reconstruir una palabra produce un error en lugar de una advertencia recuperable.

## 14. Pruebas automatizadas

Las pruebas se organizan por tipo y módulo fuera del código fuente. Consultar la [guía y catálogo de pruebas](../../poc/tests/README.md) para conocer los casos comprobados y los comandos disponibles.

Verificar TypeScript:

```powershell
pnpm --filter @kinetik/poc typecheck
```

Ejecutar las pruebas de subtítulos:

```powershell
pnpm --filter @kinetik/poc exec tsx --test tests/unit/subtitles/normalize-timestamps.test.ts tests/unit/subtitles/segment-subtitles.test.ts tests/integration/subtitles/export-subtitles.test.ts
```

Ejecutar las pruebas de regresión:

```powershell
pnpm --filter @kinetik/poc exec tsx --test tests/integration/config/load-motion-test-config.test.ts tests/unit/subtitles/normalize-timestamps.test.ts tests/unit/subtitles/segment-subtitles.test.ts tests/integration/subtitles/export-subtitles.test.ts
```

Resultados históricos de la POC-010: 8 pruebas de normalización, 6 de exportación y 3 de configuración; 17 aprobadas.

Tras la POC-013: 8 pruebas de normalización, 13 de segmentación y 8 de exportación; 29 casos de subtítulos. La regresión completa registró 179 casos de Node.js y 24 de navegador aprobados, sin fallos. TypeScript sin errores.

## 15. Rendimiento observado

Entorno:

- Windows x64.
- 8 hilos de CPU.

### Generación completa

| Audio | Método | Duración | Procesamiento | Advertencias |
| --- | --- | ---: | ---: | ---: |
| Alejandro | DTW | 7,92 s | 4,44 s | 0 |
| Valentina | DTW | 29,04 s | 7,02 s | 0 |
| Valentina | Convencional | 29,04 s | 5,92 s | 18 |
| Valentina (POC-013, SRT semántico) | DTW | 29,04 s | 9,096 s | 0 |

La última ejecución registró 8,689 s de transcripción, 78 palabras y 14 bloques semánticos. La diferencia de 407 ms incluye las demás etapas de la CLI, no solo la segmentación.

### Pico de memoria física observado

| Método | Memoria |
| --- | ---: |
| DTW | 954,47 MiB |
| Convencional | 779,59 MiB |

Estos valores corresponden a las pruebas realizadas y no constituyen garantías de rendimiento para otros equipos.

## 16. Segmentación semántica e integración visual

Desde la POC-013, `segment-subtitles.ts` constituye la lógica común de agrupación utilizada por el exportador SRT y la composición experimental de HyperFrames.

La segmentación por unidades de sentido es el comportamiento predeterminado obligatorio para los subtítulos automáticos en español. La cantidad de palabras de cada bloque es variable y no depende de un estilo visual.

El agrupador utiliza programación dinámica y reglas de puntuación, conectores, continuidad gramatical, cantidades, longitud, duración y separaciones temporales disponibles. No modifica la transcripción ni los tiempos originales y devuelve índices de las palabras que integran cada bloque.

| Parámetro experimental | Valor |
| --- | --- |
| Longitud objetivo | 24 caracteres |
| Longitud máxima | 48 caracteres, salvo palabra individual más extensa |
| Duración mínima preferida | 1000 ms |
| Duración máxima preferida | 3500 ms |
| Separación temporal preferida | 250 ms |
| Separación temporal obligatoria | 600 ms |

Las duraciones son preferencias, no recortes. Los intervalos DTW normalizados suelen ser consecutivos; no permiten identificar por sí solos pausas acústicas reales.

### 16.1. Validación

| Narración | Palabras | Bloques | Resultado |
| --- | ---: | ---: | --- |
| Alejandro | 17 | 5 | Pruebas unitarias y evaluación audiovisual aprobadas |
| Valentina | 78 | 14 | Pruebas unitarias y generación SRT aprobadas; revisión audiovisual pendiente de POC-016 |

La generación de Valentina se reprodujo mediante la CLI general, sin configuración específica de agrupación:

```powershell
pnpm --filter @kinetik/poc subtitles:generate --input outputs/qwen-valentina-v2-long-test.wav --output outputs/subtitles-semantic-valentina
```

### 16.2. Integración prevista en el MVP

Los renderizadores utilizarán los mismos bloques semánticos para subtítulos tradicionales, animados y karaoke. Los índices de palabras permiten recuperar las marcas individuales para el resaltado.

Se prevé edición manual de bloques, configuración visual y reutilización de resultados compatibles. Cambiar el estilo no requiere repetir la transcripción. La caché persistente y la integración general con todos los generadores todavía no están implementadas.

## 17. Limitaciones conocidas

- Las marcas temporales no representan necesariamente los límites acústicos exactos de las palabras.
- Los intervalos DTW pueden extenderse durante los silencios.
- El reconocimiento puede modificar la puntuación y la representación de cifras.
- No se realiza alineación forzada con el guion original.
- No se garantiza la precisión con todos los acentos, grabaciones ruidosas o idiomas.
- El módulo puede rechazar salidas que no consiga reconstruir sin pérdida de contenido.
- No se conservan necesariamente los registros de generaciones fallidas.
- No se ha repetido la instalación completa en otro equipo.
- La segmentación es heurística y puede producir cortes lingüísticos imperfectos; la calidad fuera del español no está validada.
- No existe detección acústica independiente de pausas ni medición efectiva del ajuste de texto dentro del agrupador.
- La revisión audiovisual de la narración extensa de Valentina queda pendiente de la POC-016.

## 18. Licencias y referencias

Whisper.cpp y los pesos originales de Whisper utilizan la licencia MIT.

Deben respetarse las condiciones de licencia correspondientes, especialmente ante una futura redistribución del motor y modelo.

Referencias:

- https://github.com/ggml-org/whisper.cpp
- https://github.com/ggml-org/whisper.cpp/releases/tag/b5907
- https://github.com/openai/whisper
- https://github.com/openai/whisper/blob/main/LICENSE
- https://huggingface.co/ggerganov/whisper.cpp

## 19. Integración en la API de Kinetik

Implementación correspondiente a la unidad 12.4 de la issue #20.

### Componentes

| Componente | Responsabilidad |
| --- | --- |
| AudioTranscriber | Puerto de aplicación |
| WhisperAudioTranscriber | Validación de entrada y resultado |
| LocalWhisperRuntime | Coordinación de la ejecución local |
| verifyWhisperEngine | Versión e integridad del modelo |
| prepareWhisperAudio | Conversión mediante FFmpeg |
| buildWhisperArguments | Argumentos de ejecución |
| readWhisperResult | Lectura controlada del JSON |
| parseWhisperOutput | Interpretación de resultados |
| extractDtwWords | Reconstrucción de palabras |
| normalizeWordTimings | Normalización temporal |
| runLocalProcess | Ejecución compartida de procesos |

### Configuración

| Variable | Recurso |
| --- | --- |
| WHISPER_CLI_PATH | Ejecutable whisper-cli |
| WHISPER_MODEL_PATH | Modelo ggml-small.bin |
| FFMPEG_PATH | Ejecutable FFmpeg |

Las tres rutas deben ser absolutas.

La ausencia de configuración completa mantiene disponible la API.
El proveedor devuelve ENGINE_UNAVAILABLE al solicitar transcripción.

### Entorno validado

- Whisper.cpp 1.9.6, compilación b5907.
- Modelo Small multilingüe.
- SHA-256 `1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b`.
- Ejecución CPU con ocho hilos por defecto.
- Español y DTW como valores predeterminados.
- Método convencional disponible explícitamente.

### Límites de ejecución

| Operación | Límite |
| --- | ---: |
| Verificación de versión | 10 segundos |
| Conversión FFmpeg | 120 segundos |
| Transcripción predeterminada | 600 segundos |
| Audio de entrada | 512 MiB |
| Audio preparado | Inferior a 512 MiB |
| Resultado JSON | 32 MiB |
| Salida del proceso de transcripción | 4 MiB |

Los límites temporales corresponden a etapas individuales.

### Seguridad y cancelación

La conversión utiliza PCM16 mono a 16000 Hz.
FFmpeg restringe los protocolos y formatos de entrada.

Cada operación utiliza un directorio temporal independiente.
El runtime verifica la versión y el checksum del modelo.

Si no puede confirmarse la terminación del proceso, se conservan
los temporales para evitar eliminaciones mientras siguen en uso.

### Validación real del 22/12/2026

Se reutilizó una narración de Valentina V2 generada con Qwen3-TTS.

| Método | Audio | Procesamiento | Palabras |
| --- | ---: | ---: | ---: |
| DTW | 7,28 s | 4,97 s | 17 |
| Convencional | 7,28 s | 4,16 s | 17 |
| DTW desde NestJS | 7,28 s | 4,80 s | 17 |

Se verificaron contratos, integridad del audio original,
coincidencia textual y limpieza de temporales.

Estas mediciones corresponden a una muestra breve en el equipo
local. La calidad audiovisual de la sincronización y el rendimiento
con narraciones extensas requieren validaciones adicionales.
