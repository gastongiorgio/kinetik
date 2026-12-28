# ADR-002: Selección del motor de síntesis de voz

## Estado

Aceptada técnicamente.

## Contexto

Kinetik necesita generar narraciones naturales en español latinoamericano para reels, historias y otros contenidos audiovisuales.

El motor debe funcionar localmente, sin GPU dedicada, sin costos recurrentes de API y con posibilidades de integración mediante el backend de la aplicación.

Se prioriza la calidad de la narración sobre la velocidad de generación.

## Alternativas evaluadas

| Motor | Evaluación |
|---|---|
| Kokoro | Funcional, pero con ritmo y entonación artificiales. |
| Piper | Calidad de las demostraciones insuficiente. |
| Chatterbox | Demostraciones prometedoras, pero naturalidad insuficiente. |
| NeuTTS Nano | Buen rendimiento local, pero menor expresividad y naturalidad. |
| Qwen3-TTS Base | Excelente naturalidad, fidelidad vocal y expresividad. |
| VoxCPM2 | Excelente calidad de diseño vocal. Ejecución local no evaluada. |
| Fish Audio | Excelente calidad en demostraciones. Servicio comercial diferido. |
| ElevenLabs | Referencia de calidad sonora. No seleccionado como dependencia. |

## Decisión

Utilizar Qwen3-TTS-12Hz-0.6B-Base como motor principal de síntesis de voz.

Utilizar VoxCPM2 como herramienta externa de diseño de referencias vocales durante la prueba de concepto.

Mantener los perfiles vocales independientes del motor, permitiendo incorporar otros proveedores en el futuro.

## Configuración validada

- Python: 3.13
- Dispositivo: CPU
- Precisión: Float32
- Hilos de procesamiento: 8
- Semilla: 42
- Atención: SDPA
- Funcionamiento: offline
- Formato: WAV PCM de 16 bits, mono, 24 kHz
- Normalización: FFmpeg loudnorm
- Sonoridad objetivo: -16 LUFS
- True peak objetivo: -1.5 dBTP
- Loudness range objetivo: 7 LU

### Modelo

Qwen/Qwen3-TTS-12Hz-0.6B-Base

### Revisión validada

5d83992436eae1d760afd27aff78a71d676296fc

## Entorno de evaluación

- Sistema operativo: Windows
- Generación mediante CPU

## Resultados de narraciones completas

| Métrica | Alejandro V1 | Valentina V2 |
|---|---:|---:|
| Duración del audio | 31.36 s | 29.04 s |
| Tiempo de generación | 202.33 s | 187.98 s |
| RTF | 6.45 | 6.47 |
| RAM posterior a la generación | 5.05 GiB | 5.00 GiB |

Pico de memoria residente del proceso durante la prueba completa: 6.07 GiB.

Tiempo de carga offline del modelo: 2.62 segundos.

## Evaluación cualitativa

Ambos perfiles obtuvieron una puntuación subjetiva de 4.89 sobre 5 en las pruebas cortas.

Se aprobó la calidad de las narraciones completas.

La voz masculina presenta una sibilancia leve.

Su corrección mediante de-essing queda como mejora opcional.

La diferencia de volumen entre los perfiles fue corregida mediante normalización automática con FFmpeg.

## Validación del módulo reutilizable

Se implementó un script Python parametrizable que permite:

- Seleccionar perfiles vocales mediante JSON.
- Leer textos desde archivos externos.
- Validar referencias mediante SHA256.
- Cargar una revisión específica del modelo offline.
- Generar narraciones localmente.
- Normalizar automáticamente el audio.
- Registrar métricas de rendimiento y memoria.
- Evitar sobrescrituras accidentales.

Se validaron ambos perfiles utilizando el mismo script, incluyendo narraciones con cantidades y porcentajes.

## Licencias y procedencia

Las referencias vocales fueron diseñadas mediante la demo alojada de VoxCPM2.

La aprobación de calidad es independiente de la autorización de uso comercial.

La reutilización comercial de estas referencias en otro motor permanece pendiente de verificación expresa.

Hasta resolver esta condición, las referencias y sus resultados se limitan a evaluación privada.

Los archivos de referencia y los pesos de los modelos no se incluyen en el repositorio público.

## Consecuencias

### Positivas

- Generación local sin cargos por API.
- Excelente calidad percibida de las narraciones.
- Reutilización de identidades vocales.
- Independencia entre perfiles vocales y motor TTS.
- Posibilidad de integrar otros motores en el futuro.

### Limitaciones

- Tiempo de síntesis superior a la duración del audio.
- Consumo considerable de memoria durante la generación.
- Diseño de voces todavía dependiente de una herramienta externa.
- Permisos comerciales de las referencias pendientes.
- Integración con NestJS y ejecución concurrente no evaluadas.

## Decisiones futuras

- Integrar la síntesis mediante un adaptador en el backend.
- Evaluar la reutilización de referencias vocales codificadas.
- Evitar optimizaciones que degraden la calidad.
- Evaluar el diseño local de voces después de validar
  su viabilidad técnica.
- Incorporar una biblioteca de perfiles vocales versionados.

## Ampliación futura de la biblioteca vocal

- Incorporar inicialmente entre cuatro y cinco identidades vocales masculinas y entre cuatro y cinco femeninas.
- Diferenciar timbres, edades vocales y estilos narrativos.
- Reutilizar el mismo motor TTS sin duplicar modelos.
- Permitir diseñar, importar, previsualizar y versionar nuevas voces desde Kinetik.
- Registrar procedencia, permisos comerciales y parámetros de cada perfil.
- Implementar esta ampliación después de validar el MVP, sin extender el alcance de la POC-009.

## Ratificación de la selección — 2026-12-21

La evaluación incremental de la unidad 12.1.2 confirmó
la selección de Qwen3-TTS como motor principal.

Pocket TTS, ejecutable nativo 3.3.0, demostró una ventaja
considerable de rendimiento en las pruebas realizadas,
pero menor consistencia en pronunciación y naturalidad
al utilizar las mismas referencias sintéticas.

Se conserva como alternativa pendiente de evaluación
conforme a PB-018.

No se modifica la selección técnica original ni se
autoriza el uso comercial de referencias cuyas condiciones
de reutilización permanecen pendientes de verificación.

Consultar development-status.md y development-journal.md
para los resultados y las limitaciones de las mediciones.
