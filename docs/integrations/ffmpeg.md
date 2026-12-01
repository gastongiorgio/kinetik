# Integración de FFmpeg y FFprobe

## Propósito

Proporcionar capacidades de procesamiento, codificación
y análisis de archivos multimedia mediante herramientas
externas ejecutadas desde Node.js.

## Implementación

La integración utiliza el módulo nativo `node:child_process`
y la función `spawn`, sin dependencias intermediarias.

### Componentes

| Componente | Responsabilidad |
|---|---|
| run-process.ts | Ejecución de procesos externos. |
| ffmpeg.ts | Generación y procesamiento multimedia. |
| ffprobe.ts | Recuperación de metadatos. |
| doctor.ts | Diagnóstico de disponibilidad. |

## Instalación en Windows

```powershell
winget install --id Gyan.FFmpeg --exact --source winget
```

Los ejecutables deben estar disponibles en el PATH.

## Versión validada

- FFmpeg: 9.1 Full Build.
- FFprobe: 9.1 Full Build.

## Diagnóstico

```bash
pnpm run doctor
```

## Prueba de concepto

```bash
pnpm run poc
```

### Formato multimedia validado

| Propiedad | Valor |
|---|---|
| Contenedor | MP4 |
| Códec de video | H.264 |
| Codificador | libx264 |
| Códec de audio | AAC |
| Resolución | 720 × 1280 |
| Relación de aspecto | 9:16 |
| FPS | 30 |
| Duración | 10 segundos |
| Formato de píxeles | yuv420p |
| Frecuencia de audio | 48000 Hz |

## Seguridad

- Ejecución sin intermediación de una shell.
- Argumentos enviados individualmente al proceso.
- Comprobación del código de salida.
- Protección contra sobrescritura de archivos.
- Identificadores únicos para archivos generados.

## Limitaciones actuales

- Parámetros de generación definidos en el código.
- Metadatos pendientes de validación mediante esquemas.
- Sin cancelación de procesos.
- Sin límites de tiempo ni de salida acumulada.
- Sin seguimiento estructurado del progreso.
- Aceleración por hardware pendiente de evaluación.

## Licencias

La compilación evaluada incluye componentes GPL.

Antes de distribuir Kinetik junto con ejecutables de FFmpeg,
deberán revisarse las obligaciones de licencia aplicables
y las condiciones de distribución de los códecs utilizados.