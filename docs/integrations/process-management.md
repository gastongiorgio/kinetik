# Ejecución, reutilización y cancelación de procesos

## 1. Propósito

Documentar la validación técnica de la reutilización de recursos multimedia
y la cancelación de procesos externos correspondiente a la POC-014.

## 2. Componentes

- `poc/src/process/run-process.ts`
- `poc/tests/integration/process/run-process.test.ts`
- `poc/experiments/poc-014-cancellation.mjs`

El ejecutor común conserva la compatibilidad con las llamadas existentes
e incorpora cancelación opcional mediante AbortSignal.

## 3. Reutilización de recursos

Durante la POC-013 se reutilizaron la narración, la transcripción y la pista
de audio mezclada para generar una nueva versión con subtítulos semánticos.

FFmpeg permitió incorporar la pista de audio existente mediante copia
directa de flujos, sin recodificar el video ni el audio.

| Indicador | Resultado |
| --- | --- |
| Duración audiovisual | 10 s |
| Resolución | 1080 x 1920 |
| Frecuencia | 30 FPS |
| Tiempo de incorporación del audio | 0,02 s |
| Recodificación | No |
| Evaluación audiovisual | Aprobada |

La reutilización fue explícita. No se implementó una caché persistente
ni la comprobación automática de compatibilidad entre producciones.

## 4. Ejecución y cancelación

El módulo run-process.ts utiliza spawn sin shell y captura stdout,
stderr y el código de finalización.

La cancelación es opcional mediante AbortSignal.

En Windows se solicita la terminación del árbol de procesos mediante
taskkill.exe, utilizando exclusivamente el PID del proceso iniciado
y los argumentos /T y /F.

El ejecutor distingue entre:

- ProcessResult: ejecución satisfactoria.
- ProcessCancelledError: terminación solicitada y confirmada por el mecanismo utilizado.
- ProcessCancellationError: cancelación cuya terminación no pudo confirmarse.

La confirmación requiere el resultado satisfactorio de taskkill
y el cierre de los streams del proceso principal.

| Parámetro | Valor |
| --- | ---: |
| Tiempo límite de taskkill | 10000 ms |
| Tiempo límite de confirmación | 15000 ms |

No se realizan terminaciones globales por nombre de ejecutable.

## 5. Validación experimental

Fecha: 5 de diciembre de 2026.

Entorno:

- Windows x64.
- AMD Ryzen 7 7730U.
- 16 GB de RAM.
- Node.js 24.
- FFmpeg 9.1.

El experimento inicia un proceso Node.js que ejecuta una transcodificación
mediante FFmpeg, utilizando una producción previamente aprobada.

La cancelación se solicita después de comprobar que ambos procesos están
activos y que existe un archivo parcial con contenido.

### 5.1. Ejecución

Desde la raíz del repositorio:

    pnpm --filter @kinetik/poc exec tsx experiments/poc-014-cancellation.mjs

Requiere el archivo local generado durante la POC-013:

    poc/outputs/media-safe-area-audio-v3.mp4

El experimento reserva un directorio exclusivo para cada ejecución.

### 5.2. Resultados

| Indicador | Resultado |
| --- | --- |
| PID del proceso principal | 20148 |
| PID de FFmpeg | 19764 |
| Tamaño parcial observado | 117124 bytes |
| Tiempo de confirmación de cancelación | 390 ms |
| Proceso principal activo después de cancelar | No |
| FFmpeg activo después de cancelar | No |
| Archivo parcial eliminado | Sí |
| Integridad del recurso original | Verificada |
| Resultado | Aprobado |

SHA-256 original y final:

    1b5ccb945107653da7521cfe41dc2b4622e8941d97f9810c8c33fa6197b4c373

La existencia de ambos procesos se comprobó independientemente
mediante process.kill(pid, 0).

El archivo parcial se eliminó únicamente después de confirmar
la terminación de ambos procesos.

Informe local:

    poc/outputs/cancellation-test-7Wm7kE/report.json

Los resultados generados permanecen fuera del repositorio.

## 6. Pruebas automatizadas

| Categoría | Casos | Aprobados |
| --- | ---: | ---: |
| Unitarias | 108 | 108 |
| Integración | 76 | 76 |
| Navegador | 24 | 24 |
| Total | 208 | 208 |

Se incorporaron cinco pruebas de integración:

1. Captura de stdout, stderr y código de salida.
2. Rechazo de ejecuciones fallidas.
3. Rechazo de ejecutables inexistentes.
4. Rechazo de señales previamente canceladas.
5. Cancelación de un proceso activo en Windows.

Las cinco pruebas finalizaron correctamente.

La suite de Node.js aprobó 184 casos en 13,55 segundos.
TypeScript no presentó errores.

Las pruebas de navegador corresponden a la validación anterior
de la POC-013, dado que no se modificaron componentes visuales.

## 7. Limitaciones

- La cancelación de árboles de procesos está implementada para Windows.
- No se garantiza el control de procesos desacoplados del árbol original.
- No se han evaluado todos los escenarios de concurrencia y reutilización de PID.
- No se utiliza aislamiento mediante Windows Job Objects.
- No se ha validado la cancelación directa de HyperFrames, Chromium o Qwen3-TTS.
- La propagación de AbortSignal a todos los coordinadores permanece pendiente.
- La limpieza de resultados parciales fue validada en el experimento,
  no implementada como política general del ejecutor.
- No existe gestión persistente de trabajos ni caché automática.
- Los tiempos registrados corresponden a ejecuciones individuales.

## 8. Decisión

La reutilización explícita de recursos compatibles y la cancelación
de un árbol controlado de procesos multimedia se consideran
técnicamente viables dentro del alcance de la POC-014.

La implementación completa del ciclo de vida de trabajos, cancelación,
reintentos, recuperación y reutilización automática se desarrollará
durante el MVP.