# Integración de HyperFrames

## Objetivo

Evaluar HyperFrames como motor de composición visual para Kinetik y
comparar su funcionamiento con Remotion mediante una composición equivalente.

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

La composición utiliza HTML para la estructura, CSS para la apariencia
visual y GSAP para las animaciones.

## Flujo de ejecución

1. Preparar los recursos locales de la composición.
2. Copiar GSAP desde las dependencias instaladas.
3. Crear el directorio de salida.
4. Ejecutar HyperFrames mediante Node.js y runProcess().
5. Renderizar la composición.
6. Obtener los metadatos multimedia mediante FFprobe.

## Ejecución

Desde la raíz del repositorio:

    pnpm run render:hyperframes:test

Para previsualizar la composición, preparar previamente el recurso local
de GSAP y ejecutar:

    pnpm --filter "@kinetik/poc" exec hyperframes preview src/hyperframes/compositions/motion-test

## Configuración validada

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

## Observaciones técnicas

- La calibración automática detectó que la captura por software
  resultaba más eficiente para la composición evaluada.
- El argumento --no-browser-gpu permitió omitir dicha calibración.
- El motor reutilizó 213 de los 300 fotogramas mediante deduplicación.
- La CLI proporciona eventos de progreso estructurados en JSON.
- La biblioteca GSAP se prepara localmente durante la ejecución.
- La composición presenta una advertencia de lint relacionada con
  la organización de elementos anidados en subcomposiciones.

## Limitaciones

- Composición y parámetros de renderizado fijos.
- Sin cancelación ni progreso en tiempo real.
- Sin protección explícita contra sobrescritura en el adaptador.
- Consumo máximo de CPU y RAM pendiente de medir.
- Funcionamiento completamente offline pendiente de verificar.
- Integración de audio y recursos multimedia reales pendiente.
- Licencias de dependencias pendientes de revisión para distribución.
- Comparación controlada con Remotion pendiente.

## Referencias

- https://github.com/heygen-com/hyperframes
- https://hyperframes.heygen.com/
- https://gsap.com/docs/v3/