# ADR-001 — Selección del motor visual

## Estado

Aceptada, sujeta a validación durante la PoC.

## Contexto

Kinetik requiere un motor de composición visual que permita generar
contenido multimedia de calidad mediante plantillas reutilizables,
procesamiento local y automatización de producciones.

## Alternativas evaluadas

- Remotion 4.0.548.
- HyperFrames 0.10.8.

Ambos motores fueron integrados programáticamente con TypeScript
y evaluados mediante composiciones visualmente equivalentes.

## Resultados experimentales

Condiciones de prueba:

- Resolución: 720 x 1280.
- Duración: 10 segundos.
- Frecuencia: 30 FPS.
- Fotogramas: 300.
- Procesamiento paralelo: 2.
- Formato: MP4 con H.264.
- Sin audio.

| Ejecución | Remotion | HyperFrames |
| --- | --- | --- |
| 1 | 22,56 s | 17,67 s |
| 2 | 21,63 s | 17,14 s |
| 3 | 21,60 s | 17,37 s |
| Promedio | 21,93 s | 17,39 s |

La primera medición de Remotion fue reemplazada debido a la pérdida
del registro original.

HyperFrames presentó una reducción aproximada del 20,7 %
en el tiempo promedio de procesamiento.

La evaluación visual mostró resultados equivalentes en los
fotogramas correspondientes a los segundos 0,5, 2 y 3.

## Decisión

Seleccionar HyperFrames como motor visual principal durante
las siguientes etapas de desarrollo de Kinetik.

Conservar Remotion como motor alternativo y referencia técnica,
sin mantener dos implementaciones completas en paralelo.

## Justificación

- Rendimiento favorable en las pruebas realizadas.
- Compatibilidad con plantillas parametrizables.
- Integración de imágenes, videos, audio y animaciones.
- Soporte para variables externas mediante JSON.
- Capacidad de renderizado por lotes.
- Eventos de progreso estructurados.
- Licencia Apache 2.0 del motor principal.
- Integración programática mediante procesos externos.

## Implicaciones arquitectónicas

- Utilizar adaptadores para desacoplar los motores visuales
  de la lógica de negocio.
- Mantener contratos de datos independientes del motor.
- Compartir los recursos multimedia entre producciones.
- Seleccionar automáticamente un motor compatible con la plantilla.
- Registrar el motor y su versión en cada producción.
- Evitar duplicar plantillas innecesariamente.

## Evolución futura

Se contempla permitir la selección manual del motor desde
la configuración avanzada de Kinetik, siempre que exista
compatibilidad con la plantilla seleccionada.

También se contempla generar variantes de una misma publicación
con diferentes motores, reutilizando los recursos multimedia
existentes para facilitar su comparación.

Estas funcionalidades no forman parte obligatoria del MVP.

## Limitaciones

- Benchmark realizado con una composición sencilla.
- Configuraciones de codificación diferentes entre motores.
- El color de fondo de Remotion fue corregido después del benchmark.
- Consumo de CPU y RAM pendiente de medir.
- Funcionamiento completamente offline pendiente de validar.
- Composiciones multimedia complejas pendientes de evaluar.
- Licencias de dependencias pendientes de revisión comercial.
- Las plantillas no son directamente intercambiables entre motores.

## Revisión de la decisión

La selección podrá reconsiderarse si las siguientes pruebas
detectan problemas relevantes de calidad, rendimiento,
estabilidad, integración multimedia o mantenimiento.

## Referencias

- https://github.com/heygen-com/hyperframes
- https://hyperframes.heygen.com/
- https://www.remotion.dev/docs/
- https://www.remotion.dev/license
- https://gsap.com/docs/v3/

## Aclaración de vigencia — 2026-12-07

La selección técnica de HyperFrames como motor principal se conserva tras el cierre de la POC v0.1.0; Remotion permanece como alternativa técnica. Los resultados y limitaciones anteriores corresponden al benchmark original. Las validaciones posteriores se documentan en la [producción representativa](../integrations/representative-production.md) y en la [especificación de ingeniería](../software-engineering-specification.md); no demuestran por sí solas fidelidad de un editor interactivo ni viabilidad cloud.

La selección automática descrita en las implicaciones arquitectónicas se limita a resolver una preferencia compatible y mostrar el motor efectivo antes de autorizar la ejecución. Si el motor seleccionado no está disponible o es incompatible, informar y requerir una elección explícita; no sustituirlo silenciosamente. Las composiciones utilizarán un contrato común independiente del motor. Consultar [ADR-004](004-composition-model.md) y [ADR-006](006-provider-integration.md).
