# Integración de Remotion

## Propósito

Validar la generación programática de contenido audiovisual mediante componentes React y animaciones basadas en fotogramas.

## Dependencias

- React.
- React DOM.
- Remotion.
- @remotion/cli.
- @remotion/bundler.
- @remotion/renderer.

Versión de Remotion validada: 4.0.548.

## Componentes

| Archivo | Responsabilidad |
|---|---|
| motion-test.tsx | Contenido visual y animaciones. |
| root.tsx | Registro y configuración de composiciones. |
| remotion/index.ts | Inicialización de Remotion. |
| render-video.ts | Adaptador de renderizado programático. |
| render-test.ts | Orquestación y validación de la prueba. |

## Previsualización

```bash
pnpm --filter "@kinetik/poc" exec remotion studio src/remotion/index.ts
```

## Renderizado programático

```bash
pnpm run render:test
```

## Flujo de procesamiento

1. Empaquetar el código fuente mediante bundle().
2. Seleccionar la composición mediante selectComposition().
3. Renderizar el video mediante renderMedia().
4. Liberar los recursos temporales del empaquetado.
5. Analizar el archivo generado mediante FFprobe.

## Formato validado

| Propiedad | Valor |
|---|---|
| Contenedor | MP4 |
| Códec | H.264 |
| Resolución | 720 × 1280 |
| Relación de aspecto | 9:16 |
| FPS | 30 |
| Duración | 10 segundos |
| Fotogramas | 300 |
| Concurrencia | 2 |
| Audio | Sin pista de audio |

## Mediciones preliminares

- Empaquetado inicial mediante CLI: 28 segundos.
- Renderizado de fotogramas mediante CLI: 17,093 segundos.
- Procesamiento mediante la API: 38,08 segundos.
- Tamaño del archivo generado: 126910 bytes.
- Segunda ejecución mediante la API: 30,44 segundos.
- Decodificación completa mediante FFmpeg: exitosa.
- Reproducción del video generado mediante CLI: exitosa.

Estas mediciones corresponden a una composición sintética.
No constituyen una prueba de rendimiento representativa de producciones audiovisuales complejas.

## Limitaciones actuales

- Composición con parámetros fijos.
- Sin incorporación de recursos multimedia externos.
- Sin narración ni música.
- Sin cancelación del renderizado.
- Sin seguimiento estructurado del progreso.
- Sin reutilización persistente del bundle generado.
- Normalización del formato de píxeles y color pendiente.
- Consumo de CPU y memoria pendiente de medición.

## Licencias

Las condiciones de licencia de Remotion deberán revisarse antes de una eventual comercialización o distribución.

## Referencias

- https://www.remotion.dev/docs/
- https://www.remotion.dev/docs/bundle
- https://www.remotion.dev/docs/select-composition
- https://www.remotion.dev/docs/render-media