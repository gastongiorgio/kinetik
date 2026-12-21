# ADR-006 — Integración multimedia e inteligencia artificial por capacidades

## Estado

Aceptada como decisión de diseño. Integraciones incrementales pendientes.

## Fecha

2026-12-07.

## Contexto

Kinetik combina motores de render, procesamiento multimedia y modelos de IA. Las capacidades, parámetros, requisitos de ejecución, costos y licencias difieren entre herramientas. La aplicación debe poder utilizar recursos externos y producir contenido sin depender obligatoriamente de un proveedor generativo.

La POC seleccionó técnicamente HyperFrames, Qwen3-TTS y Whisper.cpp. Estas selecciones no demuestran portabilidad universal, compatibilidad con cloud ni autorización comercial de todos los recursos.

## Alternativas consideradas

- Acoplar cada funcionalidad directamente a un proveedor concreto.
- Imponer una interfaz genérica que limite todas las herramientas a los mismos parámetros.
- Definir contratos por capacidad y adaptadores con parámetros específicos y validación explícita.

## Decisión

Adoptar contratos por capacidad y adaptadores independientes de la lógica de negocio. Diferenciar composición y procesamiento multimedia de generación mediante IA, aunque puedan participar en el mismo flujo.

Mantener la IA opcional y transversal: texto, razonamiento, documentos, imágenes, video, voz, transcripción, audio, análisis audiovisual y propuestas de composición estructurada según disponibilidad. El MVP no exige implementar todas estas capacidades ni contratar servicios externos.

## Selección y ejecución

- Registrar capacidades, modelos, versiones, formatos, restricciones, parámetros admitidos y disponibilidad. No reducir las herramientas a un mínimo común que impida aprovechar sus capacidades particulares.
- Resolver preferencias globales, de proyecto y de operación. Mostrar el proveedor efectivo y validar compatibilidad antes de ejecutar. Una preferencia predeterminada puede resolverse sin una elección repetitiva; un proveedor incompatible o no disponible no se sustituye silenciosamente.
- Priorizar motores locales y alternativas gratuitas compatibles con calidad, rendimiento y permisos. Incorporar proveedores remotos o de pago solo cuando aporten valor y exista autorización.
- Usar los mismos servicios y adaptadores en herramientas independientes, editor y flujos completos. La ausencia de un motor no bloquea funciones independientes.
- Validar las salidas estructuradas mediante contratos y reglas de negocio; no ejecutar código arbitrario generado por un modelo. Permitir evaluación asistida opcional, sin cambios ni aceptación creativa automáticos.

## Contexto, procedencia y costos

Seleccionar contexto pertinente, permitir personalización y autorizar la transmisión de información privada a proveedores externos. Reutilizar perfiles creativos con referencias, instrucciones, identidad visual, voz, parámetros y estilo; compartir contexto editorial en campañas y series. Las referencias no garantizan identidad exacta ni resultados deterministas entre modelos.

Registrar proveedor, modelo, versión disponible, instrucciones, entradas, parámetros, referencias, procedencia, estado y reutilización sin secretos. Mantener las credenciales fuera de Git, de plantillas exportadas y del cliente web. Conservar resultados parciales válidos y permitir reintentos explícitos.

Estimar costos cuando sea posible y autorizar operaciones individuales o lotes con límites verificables; si no se puede estimar o limitar el consumo, exigir autorización específica. La autorización de ejecución de un motor habilita las descargas, instalaciones y actualizaciones gratuitas de sus componentes, modelos, fuentes, dependencias y recursos compatibles. No exigir una autorización individual para cada operación. Requerir autorización expresa para contratar servicios pagos o generar cargos, sustituir un motor por otro o transmitir datos del usuario, proyectos y composiciones a terceros. Una suscripción de usuario no implica acceso autorizado a una API. Verificar por separado términos de acceso, licencias de motores y modelos, derechos de recursos y condiciones de uso comercial del contenido.

## Autonomía y mantenimiento de los motores

Fecha de decisión: 20/12/2026.

La autonomía de los motores autorizados favorece la calidad,
la disponibilidad de capacidades y la reducción de intervenciones
manuales durante la producción multimedia.

Permitir que los motores:

- Descarguen modelos, fuentes y dependencias requeridas.
- Obtengan recursos multimedia compatibles con el uso previsto.
- Instalen componentes necesarios para su funcionamiento.
- Consulten y apliquen actualizaciones gratuitas de sus versiones.
- Reutilicen recursos y archivos descargados anteriormente.
- Incorporen mejoras compatibles de calidad y rendimiento.

No exigir una aprobación individual para cada operación gratuita
comprendida en la ejecución de un motor autorizado.

La autonomía no habilita:

1. Contratar servicios pagos ni generar cargos no autorizados.
2. Sustituir automáticamente el motor seleccionado por otro.
3. Transmitir datos del usuario, proyectos, composiciones,
   archivos privados o credenciales a terceros sin autorización.

Las solicitudes de conexión necesarias para obtener recursos
no constituyen por sí mismas una autorización para compartir
datos del proyecto ni habilitar telemetría con información privada.

Las actualizaciones deberán aplicarse fuera de los trabajos
activos, comprobar la compatibilidad y conservar el registro
de las versiones utilizadas para cada resultado.

Si una actualización presenta incompatibilidades, informar
el problema y conservar los resultados válidos. No sustituir
el motor silenciosamente.

Respetar la procedencia, integridad y licencias de los recursos.

Esta decisión establece una política arquitectónica.
No obliga a implementar ahora un gestor general de actualizaciones.

## Compatibilidad con las decisiones de la POC

- HyperFrames continúa como motor visual principal y Remotion como alternativa técnica, sin duplicar implementaciones completas. La elección automática descrita en ADR-001 se limita a resolver preferencias compatibles antes de autorizar una ejecución; no habilita fallback silencioso.
- Qwen3-TTS continúa como motor TTS inicial. Los perfiles vocales son independientes del motor, pero su compatibilidad y permisos se verifican. Las referencias diseñadas mediante la demo de VoxCPM2 siguen limitadas a evaluación privada mientras no se resuelvan los permisos de reutilización comercial.
- Whisper.cpp Small multilingüe conserva DTW como método predeterminado y convencional como alternativa. La segmentación automática común de longitud variable, definida al cierre de la POC, preserva texto, orden y marcas por palabra y se aplica tanto a SRT como a composición. Los grupos fijos de dos o tres palabras fueron una evaluación experimental anterior, no la regla automática vigente.

## Consecuencias y validación

La separación por capacidades facilita sustituir herramientas e incorporar otras sin reescribir el editor, pero requiere validar cada adaptador y sus restricciones. No garantiza portabilidad de plantillas ni equivalencia de resultados entre proveedores. Se incorporarán motores según necesidades reales, sin instalar todos los candidatos por anticipado.

Verificar contratos, parámetros inválidos, faltantes, errores, trazabilidad, regeneración selectiva, privacidad, límites de consumo y ausencia de sustituciones silenciosas. No publicar recursos sin derechos de uso verificados.

## Referencias

- [Especificación de ingeniería v1.6](../software-engineering-specification.md): RF-10/23–27/34/36/37/40; RN-19–23/38–40/44; RNF-08/09/11/12/15; EP-13/22; decisiones consolidadas ADR-09/10/11/19.
- [ADR-001 — Selección del motor visual](001-visual-engine-selection.md).
- [ADR-002 — Selección del motor de síntesis de voz](002-tts-engine-selection.md).
- [ADR-003 — Selección del motor de transcripción y subtítulos](003-subtitle-engine-selection.md).

La numeración de los archivos ADR es independiente de los identificadores del registro consolidado de decisiones de la especificación.
