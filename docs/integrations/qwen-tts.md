# Integración de Qwen3-TTS

## Objetivo

Generar narraciones naturales en español mediante un motor local, reutilizable y sin costos recurrentes de API.

## Componentes

- Qwen3-TTS Base 0.6B.
- Python 3.13.
- PyTorch CPU.
- Hugging Face Hub.
- SoundFile.
- FFmpeg.
- psutil.

## Estructura

- `poc/src/tts/generate-speech.py`: script de síntesis.
- `poc/src/tts/requirements.txt`: dependencias.
- `poc/configs/voices/`: perfiles vocales JSON.
- `poc/fixtures/tts/`: textos de prueba.
- `poc/outputs/voice-references/`: referencias locales.
- `poc/outputs/`: narraciones generadas.

## Modelo

Repositorio: Qwen/Qwen3-TTS-12Hz-0.6B-Base

Revisión: 5d83992436eae1d760afd27aff78a71d676296fc

Licencia del modelo: Apache 2.0.

Repositorio oficial:
https://github.com/QwenLM/Qwen3-TTS

Modelo:
https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-Base

## Instalación

Crear un entorno virtual independiente utilizando Python 3.13.

    py -3.13 -m venv poc/.venv/qwen

Actualizar pip.

    & ".\poc\.venv\qwen\Scripts\python.exe" -m pip install --upgrade pip

Instalar las versiones de PyTorch para CPU.

    & ".\poc\.venv\qwen\Scripts\python.exe" -m pip install torch==2.15.0+cpu torchaudio==2.11.1+cpu --index-url https://download.pytorch.org/whl/cpu

Instalar las dependencias registradas.

    & ".\poc\.venv\qwen\Scripts\python.exe" -m pip install -r ".\poc\src\tts\requirements.txt" --extra-index-url https://download.pytorch.org/whl/cpu

Verificar las dependencias.

    & ".\poc\.venv\qwen\Scripts\python.exe" -m pip check

## Descarga inicial del modelo

La descarga inicial requiere conexión a Internet.

    & ".\poc\.venv\qwen\Scripts\python.exe" -c "from huggingface_hub import snapshot_download; print(snapshot_download('Qwen/Qwen3-TTS-12Hz-0.6B-Base', revision='5d83992436eae1d760afd27aff78a71d676296fc'))"

Las generaciones posteriores funcionan offline.

## Perfiles vocales

Cada perfil JSON contiene:

- Identificador y versión.
- Nombre.
- Género e idioma.
- Motor y prompt de diseño vocal.
- Ruta del audio de referencia.
- Transcripción de la referencia.
- Huella SHA256.
- Procedencia y permisos comerciales.
- Evaluación de calidad.

Los archivos de referencia deben estar disponibles localmente y coincidir con las huellas registradas.

Los prompts de diseño permiten crear voces similares, pero no garantizan regenerar exactamente la misma identidad.

## Perfiles disponibles

| Identificador | Nombre | Descripción |
|---|---|---|
| alejandro-v1 | Alejandro | Masculina, juvenil y carismática |
| valentina-v2 | Valentina | Femenina, cálida y motivacional |

Ambos perfiles están aprobados técnicamente.

Sus permisos de reutilización comercial permanecen pendientes de verificación.

## Generación de narraciones

Ejecutar los comandos desde la raíz del repositorio.

### Alejandro

    & ".\poc\.venv\qwen\Scripts\python.exe" ".\poc\src\tts\generate-speech.py" --profile ".\poc\configs\voices\alejandro-v1.json" --text-file ".\poc\fixtures\tts\narration-short-es.txt" --output ".\poc\outputs\alejandro-cli-test.wav"

### Valentina

    & ".\poc\.venv\qwen\Scripts\python.exe" ".\poc\src\tts\generate-speech.py" --profile ".\poc\configs\voices\valentina-v2.json" --text-file ".\poc\fixtures\tts\narration-es.txt" --output ".\poc\outputs\valentina-cli-test.wav"

El archivo de salida no debe existir previamente.

## Argumentos

| Argumento | Propósito |
|---|---|
| --profile | Ruta del perfil vocal JSON |
| --text-file | Archivo de texto de narración |
| --output | Ruta del WAV de salida |
| --no-normalize | Desactivar normalización de audio |

## Configuración validada

- Dispositivo: CPU.
- Precisión: Float32.
- Hilos: 8.
- Semilla: 42.
- Atención: SDPA.
- Frecuencia de muestreo: 24000 Hz.
- Canales: mono.
- Formato: WAV PCM de 16 bits.
- Normalización: -16 LUFS.
- True peak objetivo: -1.5 dBTP.
- Loudness range objetivo: 7 LU.

## Funcionamiento offline

El script configura HF_HUB_OFFLINE y TRANSFORMERS_OFFLINE.

El modelo se carga mediante la ruta física de su snapshot local.

Esta estrategia evita una consulta remota realizada durante la inicialización del tokenizador en la configuración evaluada de Transformers 4.57.3.

## Resultados del módulo reutilizable

| Métrica | Alejandro | Valentina |
|---|---:|---:|
| Carga del modelo | 2.90 s | 2.27 s |
| Generación | 60.38 s | 143.98 s |
| Duración | 7.92 s | 21.92 s |
| RTF | 7.62 | 6.57 |
| Pico de memoria residente | 5.56 GiB | 6.05 GiB |

La calidad de ambas narraciones fue aprobada.

También se validaron narraciones de aproximadamente 30 segundos mediante los scripts experimentales.

## Advertencias conocidas

La ausencia de FlashAttention y SoX produce advertencias durante la inicialización.

Estas advertencias no impidieron las generaciones validadas mediante CPU.

No se requieren instalaciones adicionales para la configuración probada.

## Licencias y privacidad

Los pesos del modelo, los entornos virtuales, las grabaciones personales y los audios generados no deben incluirse en Git.

Las referencias diseñadas mediante VoxCPM2 se conservan localmente para evaluación privada hasta completar la verificación de sus permisos comerciales.

## Integración futura

El backend NestJS podrá invocar el script mediante un adaptador de síntesis de voz.

La generación deberá ejecutarse como un trabajo asíncrono, permitiendo consultar su estado y evitando bloquear la interfaz.

Inicialmente se recomienda limitar la concurrencia de síntesis para controlar el consumo de RAM.

La biblioteca de voces podrá ampliarse sin instalar un modelo TTS independiente por cada perfil.

## Decisión relacionada

[ADR-002: Selección del motor de síntesis de voz](../decisions/002-tts-engine-selection.md)

## Integración en la API — Unidad 12.3

Validación del 21/12/2026 sobre `e73e4b7`.

### Componentes

| Componente | Responsabilidad |
| --- | --- |
| VoiceCatalog | Identidad, versiones y permisos |
| LocalVoiceReferenceResolver | Integridad de referencias |
| SpeechSynthesizer | Puerto de síntesis |
| QwenSpeechSynthesizer | Adaptación de contratos |
| LocalQwenRuntime | Ejecución y cancelación |
| NarrationModule | Inyección de dependencias |
| synthesize.py | Síntesis y normalización |

### Configuración

- QWEN_PYTHON_PATH: ruta absoluta del intérprete.
- VOICE_REFERENCES_ROOT: directorio de referencias.

Ambas variables son opcionales para iniciar la API.
Se requieren ambas para habilitar la síntesis real.

El modelo se carga bajo demanda.
El entorno virtual compatible puede reutilizarse.

### Parámetros validados

| Parámetro | Valor |
| --- | --- |
| Motor | qwen-tts 0.1.1 |
| Modelo | Qwen/Qwen3-TTS-12Hz-0.6B-Base |
| Revisión | 5d83992436eae1d760afd27aff78a71d676296fc |
| Python | 3.13.0 |
| PyTorch | 2.15.0+cpu |
| Transformers | 4.57.3 |
| Precisión | float32 |
| Atención | SDPA |
| Hilos | 8 |
| Semilla | 42 |
| Idioma | Spanish |
| Salida | WAV PCM 16 bits, mono, 24 kHz |
| Normalización | loudnorm=I=-16:TP=-1.5:LRA=7 |

### Límites iniciales

| Recurso | Límite |
| --- | ---: |
| Texto | 10000 caracteres |
| Solicitud JSON | 16 MiB |
| Referencia vocal | 10 MiB |
| Duración de referencia | 60 segundos |
| Respuesta JSON | 64 KiB |
| Audio aceptado | 64 MiB |
| Ejecución del runtime | 600 segundos |
| Normalización FFmpeg | 120 segundos |

Estos límites no establecen cuotas estrictas de RAM o disco.

### Validación real

Valentina V2, evaluación privada, 116 caracteres.

- Procesamiento: 68,18 s.
- Duración: 7,28 s.
- RTF: 9,37.
- Tamaño: 341,3 KiB.
- Sonoridad integrada: -15,8 LUFS.
- Pico real: -1,5 dBTP.
- Rango de sonoridad: 3,9 LU.
- Contrato, SHA-256 y FFprobe aprobados.
- Evaluación auditiva satisfactoria.

Alejandro V1 y Valentina V2 permanecen restringidos
a evaluación privada.

### Pruebas independientes

Desde la raíz del monorepositorio:

    & '.\poc\.venv\qwen\Scripts\python.exe' -I -B 'apps/api/tests/runtime/qwen/test_synthesize.py'

Las 17 pruebas Python utilizan audio sintético.
La generación real se valida por separado.
