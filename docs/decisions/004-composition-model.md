# ADR-004 — Modelo común de composición y persistencia

## Estado

Aceptada. Contrato común de composición, persistencia de borradores, edición visual y edición temporal multipista implementados y validados localmente. Reproducción sincronizada, versiones históricas y fidelidad de render pendientes.

## Fecha

2026-12-07. Actualizaciones de estrategia incremental y seguimiento de implementación: 2026-12-08.

## Contexto

Kinetik debe permitir crear publicaciones individuales y por lotes desde un lienzo vacío, plantillas, producciones previas, datos importados o instrucciones de IA. Los modos manual, asistido y automatizado necesitan compartir un editor y un modelo de composición que no dependa de HyperFrames ni de otro motor concreto.

La POC validó contratos parametrizables y renderizado audiovisual, pero no un editor visual libre ni la equivalencia completa entre previsualización interactiva y render definitivo.

## Alternativas consideradas

- Mantener las plantillas programadas como única representación de una producción.
- Normalizar cada escena, capa, propiedad y animación en tablas relacionales desde el inicio.
- Utilizar un documento de composición versionado, independiente del motor, dentro de un modelo de persistencia híbrido.

## Decisión

Adoptar un documento común de composición. Las composiciones estáticas contienen páginas ordenadas con capas visuales y no requieren duración ni FPS.

En las composiciones temporales, las escenas determinan la estructura y la duración total. Los elementos visuales, audios y subtítulos se organizan mediante pistas globales con intervalos absolutos respecto del inicio de la composición.

Los elementos globales pueden atravesar límites de escenas. La modificación, duplicación, eliminación o reordenamiento de escenas no desplaza automáticamente sus intervalos. Las operaciones que reduzcan la duración total deben conservar la validez de todos los elementos.

Las pistas representan agrupaciones editables independientes. El editor evita superposiciones dentro de una misma pista visual o de audio y permite trasladar elementos entre pistas compatibles. Las pistas vacías se retiran cuando dejan de ser necesarias.

Utilizar PostgreSQL y TypeORM con entidades relacionales para identidades, relaciones, restricciones y consultas, y JSONB validado para composiciones, configuraciones, contexto y snapshots. Los binarios se almacenan fuera de la base de datos.

Versionar los contratos con Zod y proporcionar validación y migraciones explícitas de documentos editables. Mantener inmutables los snapshots históricos; informar incompatibilidades en lugar de reinterpretar silenciosamente versiones antiguas. Las migraciones TypeORM del esquema físico son independientes de las migraciones de documentos de composición.

## Implicaciones arquitectónicas

- Conservar identificadores estables de elementos y referencias a recursos gestionados; verificar integridad, pertenencia y compatibilidad en el backend.
- Compartir contratos e interpretación de propiedades entre editor, previsualización y adaptadores de render. No exigir que las plantillas programadas de distintos motores sean directamente intercambiables.
- Mantener un borrador editable por producción con revisión de concurrencia, guardado automático y manual, deshacer/rehacer e historial de versiones. No crear una versión final por cada cambio de edición.
- Permitir reutilización de composiciones, escenas, componentes, estilos, animaciones, presets y flujos mediante configuraciones versionadas, variables tipadas y vinculaciones validadas.
- Mantener producciones independientes de su plantilla de origen; ofrecer actualizaciones voluntarias compatibles y conservar los snapshots aunque se edite o elimine el origen.
- Resolver el contexto creativo por ámbito aplicable, preservar personalizaciones explícitas y registrar los valores efectivos; no mezclar proyectos sin autorización. La precedencia entre campaña y serie concurrentes se precisará al implementar sus contratos.
- Editar los elementos controlados por Kinetik según las capacidades disponibles. Los archivos externos aplanados se tratan como recursos; no se promete recuperar sus capas internas. La IA produce datos estructurados validados, no código ejecutable arbitrario.
- Mantener las zonas seguras, reglas y guías como ayudas de edición que no se incorporan al archivo final.

## Consecuencias y limitaciones

Un modelo común reduce el acoplamiento a motores y permite incorporar nuevos formatos. A cambio, se deben mantener contratos, validadores, migraciones, reglas de integridad y pruebas de correspondencia visual y temporal. JSONB no sustituye las restricciones relacionales ni las reglas de negocio.

El contrato inicial de composición define las modalidades, unidades temporales, elementos visuales básicos, video, pistas globales, recursos y zonas seguras. La persistencia física definitiva, la conversión a fotogramas, la interpolación, las transiciones y los tipos avanzados de elementos se concretarán por unidades funcionales sin crear tablas, paquetes ni infraestructura por anticipado.

La validez del contrato no garantiza que una composición esté lista para renderizarse. La disponibilidad física de recursos y fuentes, la autorización, los límites de procesamiento y la fidelidad de representación requieren validaciones operativas.

La eliminación posterior de archivos no debe modificar snapshots históricos. Sus referencias y metadatos se conservan; la disponibilidad efectiva se comprueba externamente.

## Implementación y validación

- v0.2: gestión común de reels, historias y carruseles; contrato inicial de composición, borradores, escenas o páginas y capas básicas. Priorizar capacidades compartidas, validar tempranamente la fidelidad entre previsualización y render, y completar el primer reel utilizable. Adelantar historias estáticas y carruseles básicos cuando resulte viable sin retrasar el flujo audiovisual.
- v0.3–0.4: contexto, plantillas y configuraciones reutilizables, variables y primeros lotes.
- v0.5–0.7: consolidación de las capacidades pendientes de historias y carruseles, adaptación entre formatos, lotes y controles temporales ampliados; estabilización antes de v1.0.
- Verificar recuperación, conflictos de revisión, migración de esquemas, invariantes de versiones y fidelidad entre vista previa y salida real. Los controles avanzados se incorporarán según el roadmap.

## Evidencia de implementación

La issue #9 implementó `CompositionDocument`, sus componentes y la validación transversal mediante Zod en `packages/contracts`.

El contrato utiliza `schemaVersion: 1`, distingue modalidades estáticas y temporales y no incorpora dependencias de motores multimedia ni infraestructura de persistencia.

La validación integral de `4402a17`, del 8 de diciembre de 2026, aprobó 522 pruebas propias de Composition, 587 pruebas de contratos compartidos y 1112 pruebas automatizadas del monorepositorio.

No se modificaron las aplicaciones ni se introdujeron tablas, migraciones o dependencias para implementar este contrato.

La issue #11 implementa la persistencia de borradores mediante una entidad ProductionDraft asociada a Production, almacenamiento JSONB y revisión de concurrencia. La creación es explícita y la actualización reemplaza el documento completo. PostgreSQL garantiza la inserción única y la actualización condicionada por revisión.

La revisión de concurrencia no representa una versión histórica. Los snapshots inmutables, el guardado automático y deshacer/rehacer se incorporarán posteriormente.

La issue #14 incorpora la biblioteca multimedia. La issue #15 integra los borradores en el frontend, establece la estructura inicial del editor compartido y permite recuperar conflictos de revisión mediante estrategias explícitas.

La issue #16 completa las operaciones de edición de escenas, páginas, capas y elementos visuales.

La selección multimedia del espacio de trabajo se persiste por separado y no altera las referencias ni revisiones del documento.

La tipografía utiliza las propiedades existentes del contrato. El editor incorpora un catálogo local y carga las fuentes antes de medir textos.

Se conserva la independencia del modelo respecto del renderizador.

La issue #17 implementa la edición temporal multipista, los intervalos globales, la administración de pistas, el desplazamiento horizontal y vertical y los recortes no destructivos.

Los borradores temporales anteriores se normalizan al ingresar a una sesión de edición mediante una operación compartida y validada. Se conservan los identificadores de elementos, referencias multimedia, intervalos absolutos y orden de superposición. La normalización no modifica directamente el borrador persistido.

La validación integral local concluyó el 16 de diciembre de 2026 sobre `f58bcb2`, con 1140 pruebas web aprobadas y la integridad de la POC verificada.

La reproducción sincronizada y la interpretación de los intervalos durante el render se implementarán en las entregas correspondientes. La issue #17 fue integrada mediante el PR #31.

La issue #18 amplía la configuración de zonas seguras con una política general opcional y excepciones individuales.

La evaluación y la corrección geométrica se implementan mediante operaciones compartidas independientes del frontend, la persistencia y los motores multimedia.

La resolución de políticas conserva la compatibilidad de los documentos anteriores. Los perfiles predefinidos se expresan mediante los márgenes proporcionales existentes.

Las reglas, guías y sombreado se mantienen como preferencias y ayudas de representación del editor. No se incorporan como elementos multimedia de la composición.

El modelo proporciona una base para la futura validación y corrección automática de composiciones. Su incorporación al flujo de renderizado permanece pendiente.

Evidencia: commits `1b90cfb`, `44857ca`, `4f29896` y `4f98b06`.

Consultar [el estado de continuidad](../development-status.md) para conocer la unidad activa y la evidencia de implementación vigente.

El detalle de propiedades, unidades, reglas y limitaciones se encuentra en [@kinetik/contracts](../../packages/contracts/README.md).

## Referencias

- [Especificación de ingeniería vigente](../software-engineering-specification.md): RF-05–08/20/29/30/33–35/42; RN-03/28–30/36–38/42; RNF-05/06/13/14/16; EP-19/20/23; decisiones consolidadas ADR-16/19/20.
- [ADR-001 — Selección del motor visual](001-visual-engine-selection.md).
- [ADR-005 — Flujo de producción](005-production-workflow.md).

La numeración de los archivos ADR es independiente de los identificadores del registro consolidado de decisiones de la especificación.
