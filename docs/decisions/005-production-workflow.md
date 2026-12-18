# ADR-005 — Flujo de producción, previsualización y automatización

## Estado

Aceptada como decisión de diseño. Implementación incremental pendiente.

## Fecha

2026-12-07. Actualización de la estrategia incremental: 2026-12-08.

## Contexto

La producción multimedia consume tiempo y recursos de procesamiento. Kinetik debe permitir modificar una composición antes de generar su archivo definitivo y reutilizar etapas compatibles para evitar trabajo repetitivo. La producción por lotes debe aportar ahorro real sin perder coherencia creativa ni personalización individual.

La POC validó experimentalmente reutilización, cancelación y un flujo audiovisual representativo. No validó todavía el editor interactivo, la cola persistente ni el procesamiento completo de lotes desde la web.

## Alternativas consideradas

- Renderizar directamente cada publicación y corregir después el resultado.
- Exigir un circuito formal de aprobación previa separado de la edición.
- Preparar composiciones previsualizables y editables, con generación definitiva explícita y revisión posterior del archivo.

## Decisión

Adoptar el tercer flujo. La interacción con el editor y su vista previa constituye la revisión humana previa; no exigir un estado formal de aprobación adicional ni comprobar que el usuario reprodujo toda la vista previa. El clic explícito de generar autoriza la revisión concreta del borrador y sus entradas efectivas.

La preparación de recursos intermedios, como imágenes, narración y subtítulos, es independiente del render definitivo y puede realizarse antes bajo la autorización correspondiente. La vista previa debe representar fielmente la composición; las aproximaciones y limitaciones se informan y no alteran silenciosamente la salida.

Tras el procesamiento, el usuario visualiza el resultado exacto y puede volver al editor o confirmarlo para exportar. La confirmación puede integrarse en la acción de exportación. El éxito técnico de un trabajo no implica aceptación creativa.

## Producción individual y por lotes

Cada lote pertenece a un proyecto y contiene publicaciones distintas de un mismo formato. Comparte buyer persona cuando corresponda, estrategia comercial y criterios visuales y narrativos; permite variaciones de composición y personalizaciones individuales. Una campaña puede agrupar lotes de diferentes formatos.

Preparar los borradores, permitir su revisión y edición individual, y renderizar solo las piezas seleccionadas mediante acción explícita. Los cambios colectivos se limitan a la selección, conservan personalizaciones compatibles y muestran conflictos e impacto antes de aplicarse. Cada producción conserva su historial y sus resultados propios.

Comenzar con flujos predefinidos configurables, etapas opcionales y puntos de intervención. La automatización no puede omitir la vista previa ni la acción explícita de render final. Un constructor visual de operaciones conectables queda para después del MVP.

## Ejecución y recuperación

- NestJS coordina procesos externos locales y adaptadores fuera del hilo de atención HTTP; respuesta 202 y consulta de estado. No crear inicialmente un servicio worker autónomo.
- Una operación pesada simultánea en la primera entrega. Al incorporar lotes, persistir trabajos pendientes autorizados, ejecutarlos secuencialmente y gestionar prioridades. Ampliar concurrencia solo tras validar recursos.
- Registrar snapshots, revisiones, estados, progreso medible y errores. Mantener PENDING, RUNNING, COMPLETED, FAILED, CANCELLED e INTERRUPTED; un reintento crea otro trabajo.
- Conservar resultados válidos ante fallos, continuar piezas independientes o detener el lote según política y gravedad. Pausar en puntos seguros y no ejecutar dependencias fallidas como válidas.
- Verificar terminación efectiva de procesos activos y descendientes pertinentes antes de liberar reservas; informar límites de cancelación de proveedores externos. Cancelar pendientes sin iniciar procesos.
- Reconciliar tras interrupción y permitir continuar explícitamente; no reiniciar silenciosamente operaciones interrumpidas, pagas o que transmitan datos privados.

## Regeneración selectiva y recursos

Registrar dependencias por etapa, hash de entradas normalizadas, parámetros relevantes, identidad e integridad de archivos y versión del motor. Reutilizar solo resultados existentes y compatibles; permitir forzar regeneración explícita. Un ajuste puramente visual no debe repetir síntesis o transcripción compatible. Un cambio de voz o guion puede afectar tiempos, subtítulos, mezcla y composición. Un cambio de mezcla no obliga a recodificar video compatible.

Importar medios desde el editor, biblioteca o herramientas independientes; validar y ofrecer adaptación autorizada cuando sea posible. Conservar originales externos y permitir uso exclusivo en producción o reutilización. Las salidas finales son autónomas respecto de la biblioteca; eliminar archivos históricos no destruye versiones finales. Coordinar reservas y reconciliación entre persistencia y almacenamiento.

## Consecuencias y validación

La previsualización, el versionado y las dependencias aumentan el trabajo de implementación, pero permiten corregir antes de renderizar y evitan repetir operaciones válidas. No garantizar ahorro ni rendimiento sin medir publicaciones representativas.

Implementar desde v0.2 las capacidades compartidas de producción individual de reels, historias y carruseles. Mantener como objetivo el primer flujo completo de reels y adelantar historias estáticas y carruseles básicos cuando sea viable. Incorporar lotes de reels en v0.4 y consolidar las capacidades pendientes de historias y carruseles, incluidos sus lotes, en v0.5–0.6. No bloquear un formato por dificultades específicas de otro ni ampliar innecesariamente el alcance de cada entrega. Medir trabajo humano activo, tiempo total, correcciones, reutilización, costos y calidad contra un flujo manual equivalente. Mantener entregas verticales funcionales y documentar cambios de prioridad. La ejecución remota queda sujeta a ADR-007 y no bloquea el MVP local.

## Seguimiento de implementación

El contrato común `CompositionDocument` está implementado y validado en `packages/contracts` mediante la issue #9. Proporciona una representación compartida de reels, historias estáticas y animadas, y carruseles.

La issue #11 incorpora la persistencia y recuperación de borradores mediante la API, con control optimista de revisión. La issue #15 integra estas operaciones en el frontend mediante un editor inicial compartido, guardado manual, protección de cambios y recuperación de conflictos.

La issue #16 implementa edición directa de elementos, operaciones de escenas y capas, importación contextual y selección multimedia persistente.

Importar no crea automáticamente elementos en la composición. Retirar del panel no elimina archivos.

El catálogo tipográfico local amplía los estilos disponibles para la edición visual.

Las issues #17 y #18 incorporan los controles temporales, las zonas seguras, las políticas de posicionamiento y las operaciones compartidas de corrección. Todavía no existe un flujo audiovisual completo: la previsualización sincronizada, la generación, la revisión, la exportación y la automatización permanecen pendientes.

La preparación automatizada y por lotes conservará la posibilidad de edición manual individual. El usuario deberá poder intervenir en la composición sin reconstruir el flujo de producción completo.

La POC conserva sus capacidades experimentales como evidencia técnica independiente. La integración con los motores y herramientas multimedia se validará posteriormente.

## Aplicación futura de reglas en generación automática

Los procesos automatizados individuales y por lotes deberán aplicar las reglas de la composición y evaluar los resultados antes de autorizar su renderizado definitivo.

Los desajustes corregibles deberán resolverse automáticamente cuando sea posible preservar el contenido, las proporciones, la legibilidad y las restricciones creativas establecidas.

Los conflictos que no admitan una solución válida deberán quedar identificados para revisión manual. Una producción con errores bloqueantes no deberá exportarse como válida.

El fallo de una producción no deberá impedir el procesamiento independiente de las restantes producciones del lote.

Las advertencias informativas y las excepciones expresamente autorizadas deberán distinguirse de los errores bloqueantes.

La edición manual debe actuar como mecanismo de intervención y control creativo, evitando convertirla en una etapa repetitiva obligatoria de todos los lotes.

Estas reglas establecen el comportamiento esperado de la generación futura. La orquestación de correcciones, validación de lotes y aislamiento de trabajos todavía no está implementada.

## Referencias

- [Especificación de ingeniería vigente](../software-engineering-specification.md): RF-07–15/18–21/31/32/38/39/41; RN-03–06/10–26/31–35/41/43; RNF-01/02/07/13; EP-08/21; decisiones consolidadas ADR-05/06/07/17/18/21/22.
- [ADR-004 — Modelo común de composición](004-composition-model.md).
- [ADR-007 — Estrategia de despliegue](007-deployment-strategy.md).
- [Gestión de procesos](../integrations/process-management.md).
- [Producción representativa](../integrations/representative-production.md).

La numeración de los archivos ADR es independiente de los identificadores del registro consolidado de decisiones de la especificación.
