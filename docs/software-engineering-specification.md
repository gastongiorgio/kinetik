# Kinetik — Especificación de ingeniería de software

Aplicación web generalista, de ejecución inicialmente local y preparada para despliegue cloud autónomo, orientada a la edición visual, producción multimedia y automatización de contenido digital. Permite crear publicaciones individuales o por lotes, combinar recursos propios y externos, reutilizar composiciones y configuraciones, y previsualizar el resultado editable antes de su renderizado definitivo.

| Versión del documento | Estado | Fecha |
| --- | --- | --- |
| 1.21 — requisitos de producto | Prioridad de creación automática y experiencia guiada | 1 de enero de 2027 |

### Propósito

Consolidar los requisitos, las decisiones de ingeniería, el diseño visual, la estrategia de pruebas y el backlog de Kinetik, manteniendo la trazabilidad de la planificación y de las validaciones técnicas.

### Alcance de esta línea base

Instalación inicial en Windows, uso cotidiano sin comandos y desarrollo incremental de reels, historias y carruseles, con producción individual y por lotes de un mismo formato. Editor visual híbrido de escenas, capas y pistas temporales, independiente del motor de renderizado. Identidad propia Graphite Blue, independiente de las marcas y proyectos gestionados. Una única aplicación web adaptable a escritorio, celular y tablet; despliegue cloud autónomo posterior, sin dependencia del equipo personal.

Documento de planificación y seguimiento técnico, no versión 1.0 del software. La prueba de concepto v0.1.0 completó sus 16 validaciones técnicas con limitaciones registradas. La base de la aplicación web está integrada en main (PR #2, commit 79f2119). El módulo inicial de Projects está integrado mediante PR #5 (commit 18e14f9), con creación, listado, consulta y selección de proyectos, persistencia PostgreSQL y contratos compartidos. La gestión básica de Productions, la integración entre ambos módulos, el sistema visual actualizado y la navegación contextual están implementados. El modelo común de composición y su persistencia como borrador editable están implementados. La biblioteca multimedia básica está implementada. La estructura inicial del editor compartido, la integración de borradores, el guardado manual, la recuperación de conflictos y el rediseño de los workspaces están integrados en main mediante el PR #29, commit `8b2c498`, del 11 de diciembre de 2026. La issue #16 incorpora la edición de escenas, páginas y capas, la manipulación directa de elementos visuales, la integración multimedia persistente y las tipografías locales. La issue #16 está integrada en main. La issue #17 incorpora la edición temporal multipista con intervalos globales independientes de las escenas, desplazamiento, recortes y administración de pistas multimedia. La issue #17 está integrada mediante el PR #31. La issue #18 incorpora las herramientas de zonas seguras, alineación espacial y políticas compartidas de posicionamiento, validadas localmente sobre `4f98b06`. La issue #19 incorpora la previsualización audiovisual sincronizada, los subtítulos existentes, la robustez multimedia y la comparación experimental de fidelidad. Su código fue validado localmente sobre `eb432bd` e integrado mediante PR #34, commit de merge `2d0fff4`. La generación de narración y subtítulos, el render definitivo, la exportación y la aceptación integral del MVP permanecen pendientes. Las cifras de productividad son hipótesis hasta contar con mediciones comparables de publicaciones reales.

## Índice y control de cambios

Edición 1.1 | 01/12/2026 | Revisión editorial: enfoque exclusivo en el producto, ejemplos genéricos y métricas independientes del contexto de uso.

Edición 1.2 | 04/12/2026 | Ampliación de requisitos: zonas seguras configurables, guías visuales, perfiles reutilizables y composición automática. Afecta RF-29, RN-28–30, HU-25, CP-023–028, POC-013, POC-016 y EP-19.

Edición 1.3 | 05/12/2026 | Separación del código fuente y las pruebas, clasificación por tipo y módulo, comandos de ejecución y catálogo de pruebas. Afecta RNF-05, organización del repositorio, estrategia de pruebas y Definition of Done.

Edición 1.4 | 05/12/2026 | Cierre técnico de POC-011, actualización del estado de los motores, criterios de cierre y delimitación de POC-012–016. Se conserva el alcance funcional del MVP y el roadmap de versiones.

Edición 1.5 | 05/12/2026 | Cierre técnico de POC-012–016, ampliación del contrato vertical HD/Full HD, segmentación semántica obligatoria, observaciones de mezcla y medición de rendimiento, actualización del catálogo y política de privacidad documental. Afecta RF-10, RN-20, RNF-11, HU-07, CP-008/009, CP-026 y EP-08/19. Se conservan los requisitos y el roadmap del MVP.

Edición 1.6 | 07/12/2026 | Consolidación de la visión generalista, editor visual híbrido, previsualización editable obligatoria antes del render final, contexto creativo por proyecto, lotes homogéneos, plantillas visuales, IA opcional multiproveedor, flujos reutilizables, persistencia versionada y roadmap incremental. Se conservan los identificadores previos y la evidencia de la POC; se amplían RF, RN, RNF, HU, CP y EP. Se actualiza el estado de la base web. Se incorpora portabilidad local/cloud, diseño responsive y táctil, procesamiento desacoplado, almacenamiento intercambiable, seguridad remota y equivalencia funcional y de calidad como objetivos verificables (RF-43–46, RNF-17–19, RN-45–50, HU-24/38–40, CP-045–051, EP-24/25 y ADR-23–25). Se incorporan fuentes editables de los diagramas técnicos en `docs/diagrams/`; los PNG de v1.5 se conservan como referencias históricas.

Edición 1.7 | 08/12/2026 | Reorganización incremental de las entregas para adelantar las capacidades compartidas de reels, historias y carruseles sin ampliar el alcance del MVP. Actualización del estado de Projects, contratos compartidos y validaciones. Se conservan los requisitos, reglas de negocio, arquitectura, decisiones técnicas y evidencia de la POC.

Edición 1.8 | 08/12/2026 | Seguimiento técnico de Productions, contratos compartidos, persistencia, integración entre módulos, navegación contextual, sistema visual y validación integral. Se conserva el alcance funcional y las decisiones aprobadas en v1.7.

Edición 1.9 | 08/12/2026 | Implementación del contrato común de composición multimedia, modalidades estáticas y temporales, elementos visuales, escenas, páginas, pistas globales, referencias multimedia, zonas seguras y validación transversal. Se incorporan 522 pruebas de contratos y se registra la validación integral de 1112 pruebas. La persistencia de borradores y las capacidades operativas del editor permanecen pendientes.

Edición 1.10 | 08/12/2026 | Seguimiento de implementación de ProductionDraft, persistencia JSONB, control optimista de revisión, restricciones de escritura y endpoints REST. Se incorporan 216 pruebas automatizadas y se registra la validación local de Contracts y API. Se incorpora el seguimiento de integración continua. Se conservan los requisitos, decisiones y roadmap de v1.9.

Edición 1.11 | 09/12/2026 | Implementación de Resources mediante contratos compartidos, dominio, persistencia PostgreSQL, almacenamiento gestionado, inspección multimedia, casos de uso, endpoints REST y biblioteca web. Se incorporan 586 casos automatizados y se registra la validación local y funcional de la issue #14. Se precisan las restricciones actuales de importación, eliminación y recuperación. Se conservan los requisitos y el roadmap aprobados.

Edición 1.12 | 09/12/2026 | Ampliación de la visión de Inicio como centro de operaciones de contenido digital. Dashboard modular y personalizable, continuidad de trabajo, calendario editorial, distribución multiplataforma, métricas internas y externas, análisis comercial, alertas y asistencia estratégica opcional. Incorporación progresiva de RF-47–55, RN-51–59, RNF-20–21, HU-41–47, CP-052–060, EP-26–29 y ADR-26–28. Se conserva la prioridad del editor visual y del primer flujo completo de producción. Resources queda integrado mediante PR #26, commit 28d5cc9, con CI aprobado en main.

Edición 1.13 | 10/12/2026 | Seguimiento de la issue #15: editor visual compartido inicial, integración de borradores, guardado manual, recuperación de conflictos, rediseño de workspaces, navegación plegable y 420 pruebas web aprobadas. Se incorpora documentación de continuidad y se precisa la evolución de la línea de tiempo multipista. Se conservan los requisitos, identificadores, decisiones de arquitectura y roadmap aprobados.

Edición 1.14 | 15/12/2026 | Seguimiento de la issue #16: operaciones sobre escenas y páginas, incorporación de elementos visuales, propiedades y estilos, manipulación directa, gestión avanzada de capas, persistencia, biblioteca contextual, selección multimedia independiente y catálogo tipográfico local. Se registra la validación integral de aplicación, el inventario acumulado de 2282 pruebas y las limitaciones pendientes. Se preservan los requisitos, identificadores y roadmap aprobados.

Edición 1.15 | 16/12/2026 | Seguimiento de la issue #17: edición temporal multipista, normalización de borradores anteriores, intervalos globales, desplazamiento horizontal y vertical, recortes no destructivos, administración de pistas y volumen de audio. Se registra la validación integral local y se actualizan los diagramas afectados. Se conservan los requisitos, identificadores, decisiones generales y roadmap aprobados.

Edición 1.16 | 18/12/2026 | Seguimiento de la issue #18: geometría de zonas seguras, reglas espaciales, alineación magnética, políticas generales e individuales, corrección proporcional, perfiles por formato y sombreado orientativo. Se registra la corrección del reordenamiento de capas globales y la validación integral local. Se conserva el roadmap, los identificadores de requisitos y la independencia de los motores multimedia.

Edición 1.17 | 20/12/2026 | Seguimiento de la issue #19: evaluación audiovisual compartida, reproducción sincronizada, mezcla de audio, subtítulos existentes, pantalla completa, robustez y fidelidad representativa frente a HyperFrames. Se registra la validación integral local y se precisa la política de autonomía, descargas y actualización de motores autorizados en RNF-09, RN-22 y RN-27. Se conservan el roadmap y los identificadores existentes.

Edición 1.18 | 21/12/2026 | Cierre de la issue #19 mediante PR #34, integración continua aprobada y preparación de la issue #20. Se conservan el alcance de los requisitos y el roadmap vigente.

Edición 1.19 | 23/12/2026 | Se precisan los estilos narrativos, las pausas y la revisión de lotes en PB-024. Se mantiene el roadmap vigente.

Edición 1.20 | 24/12/2026 | Se precisan RNF-03 y RF-47 a RF-53. Ver PB-026 a PB-028.

Edición 1.21 | 01/01/2027 | Se reafirma la creación automática como recorrido principal, se precisa RNF-03 y el criterio de aceptación de PB-027. Ver [Experiencia de creación](creation-experience.md).

- [01 — Visión](#sec-01)
- [02 — Alcance](#sec-02)
- [03 — Requisitos Funcionales](#sec-03)
- [04 — Calidad](#sec-04)
- [05 — Reglas De Negocio](#sec-05)
- [06 — Historias](#sec-06)
- [07–08 — Dominio Y Uml](#sec-07)
- [09 — Comportamiento](#sec-08)
- [10 — Datos](#sec-09)
- [11 — Arquitectura](#sec-10)
- [12 — Stack](#sec-11)
- [13 — Interfaz](#sec-12)
- [14 — Pruebas](#sec-13)
- [15 — Backlog](#sec-14)
- [16 — Decisiones](#sec-15)

Cambios futuros: registrar fecha, versión, decisión y requisitos afectados; conservar versiones previas.

> Documento maestro en Markdown. Los [diagramas de ingeniería](diagrams/README.md) contienen las fuentes Mermaid versionables de esta edición; la descripción normativa y los ADR vigentes prevalecen sobre las representaciones conceptuales. Los PNG técnicos de v1.5 se conservan como referencias históricas. Los documentos de integración y el catálogo de pruebas mantienen la evidencia técnica de la POC.

<a id="sec-01"></a>

## 01 — Visión

### Producto, usuarios y objetivos

#### Problema y oportunidad

Kinetik surge de la necesidad de reducir el esfuerzo repetitivo en la producción de contenido digital. La elaboración de guiones, selección de medios, composición audiovisual, correcciones y exportación dificulta mantener un flujo consistente. El producto debe orquestar estas operaciones automáticamente desde una configuración mínima y ofrecer un editor visual complementario para corregir excepciones o personalizar. Debe conservar la identidad creativa y permitir cambiar de estrategia sin depender de un nicho, marca, motor ni proveedor determinado. No pretende replicar íntegramente otras herramientas de edición o IA: integra las capacidades necesarias para un flujo propio de producción.

| Objetivo | Resultado esperado |
| --- | --- |
| Productividad | Reducir el trabajo humano activo y el tiempo total frente a un flujo manual equivalente, incluyendo preparación, correcciones, revisión y exportación. |
| Calidad técnica | Ofrecer una aplicación modular, mantenible, documentada y verificable, con salidas multimedia válidas. |
| Usabilidad | Permitir que el operador creativo complete el flujo cotidiano sin comandos ni conocimientos técnicos de los motores. |
| Costo operativo | Priorizar procesamiento local en el MVP y alternativas gratuitas compatibles en cloud, evitando servicios pagos obligatorios y gastos no autorizados. |
| Libertad creativa | Crear desde cero o a partir de referencias, plantillas, producciones previas y datos importados; modificar los elementos editables sin reconstruir toda la pieza. |
| Coherencia | Producir publicaciones relacionadas con identidad, estilo narrativo y estrategia compartidos, sin imponer composiciones idénticas. |

#### Resultado esperado de la creación automática

Desde el objetivo, formato, guion/copy o contenido inicial y preferencias opcionales de escenas, voz y estilo, la aplicación debe preparar un borrador visual y temporal completo. Planificar escenas y elegir o generar medios autorizados (imágenes o videos 2D/3D según las capacidades validadas); sintetizar voz cuando corresponda, sincronizar subtítulos con el audio efectivo, disponer textos, formas, transiciones y música autorizada según el contexto. El usuario podrá corregir, regenerar selectivamente y aprobar la composición antes de renderizar; revisar el archivo final y exportar individualmente o en ZIP por lote. Debe ser posible reutilizar la configuración y los recursos compatibles, sin buscar archivos ni ordenar pistas manualmente en cada publicación. La salida se evalúa por calidad comparable y ahorro de intervención humana, además de validez técnica. Los motores, modelos, licencias y la viabilidad local se validan antes de prometer capacidades concretas. No se presupone publicación automática en redes.

La aceptación del flujo manual de #24 es un requisito de base, no la aceptación del flujo automático. Tras ese hito, priorizar una entrega vertical individual de PB-027 antes de mejoras avanzadas de edición o gestión. La definición detallada del recorrido, las entregas incrementales y las mediciones de aceptación se mantienen en [Experiencia de creación](creation-experience.md).

#### Centro de operaciones de contenido digital

Kinetik evoluciona hacia un centro de operaciones que conecta planificación, producción, distribución, medición de resultados y revisión de estrategia. Su propósito es reducir el costo de producir y experimentar con contenido, conservar aprendizajes y facilitar decisiones sobre las siguientes publicaciones sin depender de un nicho, producto, marca o proveedor determinado.

Inicio proporciona una visión personalizable del trabajo y los resultados disponibles. Permite retomar producciones, identificar pendientes, organizar próximas publicaciones y evaluar el rendimiento creativo y comercial mediante información propia o integraciones autorizadas.

El producto no garantiza audiencia, viralidad, ventas ni rentabilidad. Las métricas y recomendaciones constituyen evidencia para orientar decisiones y experimentos, no demostraciones automáticas de causalidad. No se pretende sustituir íntegramente las herramientas externas de publicación, automatización comercial o analítica.

#### Usuarios y contexto

Operador creativo: crea, importa, edita, previsualiza, prepara lotes, renderiza y exporta. Operador técnico: configura motores, versiones, rutas y proveedores, diagnostica problemas y desarrolla integraciones. En el uso local ambos pueden ser la misma persona; no se presupone control de acceso por roles en la primera entrega local. Cloud exige identidad y autorización, aunque el uso inicial sea privado.

#### Indicadores de éxito

Trabajo activo por publicación y lote, tiempo total hasta exportación, cantidad de correcciones, calidad visual y sonora, fidelidad de previsualización, reutilización de recursos, costos directos, estabilidad y volumen de producción. Establecer metas cuantitativas tras obtener una línea base comparable; no confundir tiempo de renderizado con productividad.

Los indicadores de impacto editorial y comercial incluyen alcance, visualizaciones, interacciones, clics, contactos, conversiones, ventas, ingresos, comisiones y rentabilidad cuando existan datos suficientes. Comparar períodos equivalentes, distinguir métricas acumuladas de incrementales y conservar la procedencia. La disponibilidad de estas métricas depende de los permisos, integraciones y mecanismos de atribución.

#### Evolución del producto

El alcance inicial es una aplicación local independiente del nicho o finalidad de las publicaciones. La evolución aprobada es una única aplicación web multidispositivo que pueda desplegarse íntegramente en la nube y utilizarse desde el navegador de una computadora, celular o tablet sin depender de una PC personal encendida. No se desarrollarán aplicaciones móviles nativas. La paridad funcional y de calidad de exportación es un objetivo; el rendimiento, los costos y la disponibilidad se verificarán por entorno. Los formatos iniciales son reels, historias y carruseles; el modelo de composición admitirá nuevos formatos y resoluciones. La IA es una capacidad opcional y transversal, no un requisito para editar o producir. Se priorizan herramientas locales y gratuitas; proveedores remotos o de pago pueden incorporarse bajo autorización y condiciones verificadas. Una eventual distribución comercial del software se evaluará después de validar el uso cotidiano; no es un compromiso del MVP. Las licencias para uso comercial del contenido se verificarán desde el inicio cuando corresponda.

<a id="sec-02"></a>

## 02 — Alcance

### PoC, MVP y exclusiones

| Etapa | Incluido |
| --- | --- |
| PoC v0.1.0 | CLI, configuración JSON, validación Zod, composición representativa con imágenes, videos, títulos, narración local, subtítulos, mezcla y MP4. Validar motores, reutilización, importación real, errores, cancelación y rendimiento. Sin GUI, BD, auth ni Docker. |
| v0.1.x utilizable | Aprovechar la CLI y las plantillas iniciales si permiten producir contenido con calidad suficiente. No ampliar la CLI como producto independiente ni convertir su perfeccionamiento en un requisito previo a v0.2. |
| MVP v1.0.0 | Web inicialmente local: proyectos y contexto creativo, publicaciones manuales/importadas, editor visual de reels, historias estáticas/animadas y carruseles, previsualización editable, producción individual y por lotes de un mismo formato, plantillas y configuraciones reutilizables, biblioteca, herramientas independientes, versiones, revisión del resultado, zonas seguras configurables, exportación y launcher local. IA integrada según viabilidad; importación externa siempre disponible. Diseño responsive y táctil incremental, contratos portables y preparación para cloud; no exigir el despliegue cloud íntegro para cerrar el MVP local. |
| Futuro | Despliegue cloud autónomo con acceso web multidispositivo y paridad funcional y de calidad, sujeto a viabilidad técnica, económica y de seguridad; editor avanzado con keyframes complejos, nuevos formatos, constructor visual de flujos personalizados, ampliación multiproveedor de IA, 3D complejo, clonación vocal autorizada, concurrencia avanzada, publicación automática, analítica, eventual SaaS, instalación integral y multiplataforma. Las capacidades futuras no bloquean la primera entrega web ni el MVP local. |

El MVP local incorpora un dashboard operativo personalizable y planificación editorial progresiva. Las métricas internas se incorporan conforme se instrumentan los flujos. Las integraciones de analítica social y comercial se evaluarán hacia v0.7.0; su disponibilidad no constituye una condición de cierre del MVP cuando no exista una alternativa autorizada, económicamente viable y técnicamente compatible. La asistencia estratégica mediante IA y la publicación automatizada permanecen como evolución opcional posterior.

#### Supuestos de operación

Entorno local inicial Windows, acceso exclusivo mediante localhost en el equipo anfitrión. El despliegue cloud será independiente, con acceso autenticado mediante HTTPS; no utilizar una PC personal como servidor remoto. Los requisitos mínimos y recomendados de hardware se determinarán mediante pruebas. Una operación pesada simultánea inicialmente; los lotes podrán procesarse secuencialmente. Los recursos importados se gestionan como copias locales, reutilizables o limitadas a una producción; los originales externos no se modifican.

#### Modalidades y límites del editor

Un mismo editor y contrato de composición sirven para los modos manual, asistido, automatizado y por lotes. La creación puede comenzar con un lienzo vacío, una plantilla programada o visual, una producción existente, contenido importado o instrucciones para IA. Se permite ejecutar herramientas por separado o combinar operaciones en un flujo preautorizado dentro de los límites definidos. No se requieren sistemas de edición distintos para cada modalidad.

La composición se basa en escenas secuenciales, capas de elementos y pistas temporales, incluidas pistas globales que pueden atravesar escenas (narración, música, subtítulos y superposiciones). El mismo modelo se adapta a piezas estáticas, animadas y multipágina. Los elementos controlados por Kinetik serán editables dentro de las capacidades implementadas. Un archivo externo aplanado, como una imagen rasterizada o un video, se edita como recurso; no se promete recuperar automáticamente sus capas internas. Una plantilla programada expone capacidades declaradas y no implica convertir código arbitrario a componentes visuales.

La producción individual prepara una pieza; la producción por lotes prepara varias publicaciones distintas de un mismo formato y proyecto, con buyer persona cuando corresponda, estrategia, estilo visual y narrativo compartidos y personalización individual. Una campaña puede agrupar lotes de diferentes formatos. La cantidad es configurable; 10, 20 o 30 piezas son ejemplos, no límites ni garantías de rendimiento.

Antes de producir el archivo final, cada composición debe estar disponible como borrador editable con vista previa visual y temporal representativa. La interacción normal con el editor sirve para revisar; no se exige un estado de aprobación previo separado. La acción explícita de generar/renderizar, individual o conjunta para las piezas seleccionadas, autoriza el procesamiento definitivo de sus revisiones concretas. La preparación de imágenes, voz, subtítulos u otros recursos intermedios y las vistas previas técnicas son operaciones distintas, sujetas a autorización según sus costos y efectos. La revisión del resultado final permite corregir o confirmar la versión para exportación, sin duplicar pasos de aprobación innecesarios.

No se exige edición fotograma a fotograma, equivalencia entre todos los motores ni generación automática a partir de cualquier instrucción. El editor avanzado se desarrollará progresivamente, preservando un modelo común independiente del renderizador.

#### Modalidades de despliegue

| Modalidad | Ejecución y acceso |
| --- | --- |
| Local | Frontend, API, PostgreSQL, almacenamiento y coordinación de motores en el equipo anfitrión; navegador local. Puede utilizar Internet para obtener recursos, instalar dependencias y actualizar los motores autorizados. El funcionamiento completamente sin conexión no constituye un requisito obligatorio del MVP. |
| Cloud | Frontend web, API, PostgreSQL, almacenamiento gestionado y capacidad de procesamiento remota desplegados independientemente de equipos personales. Acceso desde cualquier dispositivo y navegador compatible autorizado, mediante Internet y HTTPS. El navegador puede realizar operaciones ligeras cuando sus capacidades lo permitan; las operaciones pesadas se ejecutan en infraestructura remota adecuada. |

Ambas modalidades comparten código, contratos y reglas de negocio. No se contempla una modalidad híbrida que requiera mantener una computadora personal encendida para utilizar Kinetik desde otro dispositivo. Consumir proveedores externos autorizados desde la instalación local no constituye esa modalidad híbrida. No se exige sincronización automática entre instalaciones local y cloud, ni funcionamiento offline de cloud; una eventual transferencia de datos deberá diseñarse y validarse explícitamente. No se promete igualdad de tiempos de procesamiento, gratuidad permanente ni disponibilidad universal de motores.

Autenticación y roles: el acceso local permanece limitado a localhost mientras no exista un diseño de seguridad para acceso remoto. En cloud son obligatorias autenticación, autorización del lado servidor, aislamiento de datos y recursos, HTTPS y gestión segura de sesiones y credenciales. El mecanismo concreto y las políticas de acceso se definirán antes de desplegar; no abrir LAN ni Internet exponiendo la instalación local.

<a id="sec-03"></a>

## 03 — Requisitos Funcionales

### Proyectos, contenido y producción

| ID | Requisito consolidado |
| --- | --- |
| RF-01 | Crear, editar y archivar proyectos; mantener identidad de marca opcional y contexto creativo persistente, con estrategia, preferencias y referencias reutilizables por proyecto. |
| RF-02 | Gestionar buyer personas; asignación opcional a una publicación del mismo proyecto. |
| RF-03 | Crear y editar publicaciones: tema, objetivo, hook, guion, copy, CTA, hashtags y contexto; organizar campañas y series opcionales, relacionadas por identidad, estrategia comercial y continuidad editorial. |
| RF-04 | Importar Excel/CSV, JSON estructurado y texto; validar, mapear campos, revisar y corregir antes de confirmar. Utilizar datos importados como entrada para publicaciones individuales o lotes. |
| RF-05 | Crear producciones de reel, historia o carrusel con o sin publicación base; partir de lienzo vacío, plantilla, producción previa, datos importados o instrucciones de IA; utilizar el mismo editor en todos los modos, sin obligar a generar todos los formatos. |
| RF-06 | Seleccionar plantillas programadas, visuales o generadas mediante IA y sus versiones, incorporadas progresivamente; mostrar parámetros admitidos, prellenar valores y validar. Permitir editar los elementos compatibles de la composición resultante. |
| RF-07 | Mantener un borrador editable por producción con guardado automático y manual, control de revisiones, deshacer/rehacer y recuperación; descartar o retomar desde una versión previa sin alterarla. |
| RF-08 | Previsualizar y editar la composición antes del renderizado definitivo, incluida la reproducción de escenas, animaciones, transiciones, subtítulos y audio aplicables. Mostrar limitaciones, recursos faltantes o diferencias conocidas; optimizar la vista previa sin cambiar el diseño, la secuencia ni los tiempos. No iniciar operaciones costosas no autorizadas. |
| RF-09 | Iniciar el renderizado definitivo mediante acción explícita individual o conjunta sobre las composiciones previsualizables seleccionadas y sus revisiones concretas; crear trabajo, mostrar estado, progreso medible y errores. No requerir una aprobación formal previa adicional. |
| RF-10 | Preparar, importar o generar narración, subtítulos y recursos de composición; integrarlos en escenas, capas y pistas temporales editables y reutilizar resultados compatibles. Permitir generación independiente de recursos antes del render definitivo. Todos los subtítulos generados automáticamente utilizarán por defecto una segmentación semántica común, de longitud variable, que preserve texto, orden y marcas temporales por palabra; no agrupar por cantidades fijas de palabras. Aplicar los bloques tanto a la exportación SRT como a la composición, incluidos los futuros estilos de resaltado por palabra. Validar la calidad para cada idioma admitido. |
| RF-11 | Cancelar un trabajo activo y reintentar creando un trabajo nuevo; conservar resultados válidos. |
| RF-12 | Generar reels verticales e historias animadas; generar historias estáticas y carruseles con cantidad variable de diapositivas según las capacidades del editor. Admitir perfiles configurables de resolución, duración y formato, y extensibilidad para nuevos formatos. |
| RF-13 | Visualizar el resultado exacto, confirmar o rechazar su calidad creativa con notas opcionales; consultar versiones, volver al editor y regenerar sin sobrescribir las anteriores. Integrar la confirmación final con la acción de exportar cuando resulte suficiente, sin aprobaciones redundantes. |
| RF-14 | Exportar una o varias versiones exactas revisadas y confirmadas explícitamente; comprobar formato, orden y compatibilidad, sin regenerar si el resultado existente sirve. Permitir confirmación y exportación en una misma acción. |

Numeración nueva de esta línea base: agrupa requisitos históricos por responsabilidad. No es una transcripción literal de los 162 requisitos preliminares.

### Biblioteca, configuraciones y herramientas

| ID | Requisito consolidado |
| --- | --- |
| RF-15 | Importar recursos directamente desde el editor, la biblioteca o herramientas compatibles mediante copia gestionada; detectar tipo, formato, integridad, dimensiones, duración, códec y demás características pertinentes; registrar tamaño, hash, procedencia y licencia cuando se conozca. Permitir adaptación autorizada sin modificar el original, informar incompatibilidades y elegir uso exclusivo en producción o guardado reutilizable. |
| RF-16 | Listar, buscar, filtrar, previsualizar y seleccionar recursos globales o del proyecto. |
| RF-17 | Editar metadatos y sustituir archivos por una nueva identidad de contenido; conservar histórico técnico sin obligar a conservar bytes antiguos. |
| RF-18 | Eliminar recursos/archivos históricos tras confirmación; advertir impactos en borradores y regeneración; impedir solo el acceso conflictivo mientras una operación activa los necesita. |
| RF-19 | Conservar el resultado final autónomo; copiar separadamente cuando se incorpora a la biblioteca para reutilización. |
| RF-20 | Guardar configuraciones con nombre, etiquetas, contexto opcional y parámetros antes o después de generar, independientemente del archivo; editar, duplicar, versionar y eliminar. Reutilizar producciones, escenas, componentes, estilos, animaciones, presets y flujos; guardar cualquier composición o elemento compatible como plantilla desde el editor. |
| RF-21 | Consultar snapshots históricos, origen, parámetros y relaciones de uso; regenerar o sustituir recursos con advertencia de diferencias. |
| RF-22 | Evaluar configuraciones mediante un resultado real; marcar experimental/no probada, aprobada o rechazada con notas opcionales. |
| RF-23 | Listar y ejecutar herramientas integradas de forma independiente o desde el editor: TTS, STT, procesamiento de imagen/video/audio, texto y otras capacidades disponibles. Reutilizar los mismos servicios y adaptadores en flujos completos. |
| RF-24 | Registrar ejecución, entradas/salidas, proveedor, versión, parámetros, estado y reutilización; permitir guardar recursos o exportarlos. |
| RF-25 | Detectar dependencias, versiones, modelos y capacidades; indicar faltantes y alternativas sin selección silenciosa. |
| RF-26 | Configurar proveedores y modelos por capacidad, con preferencias globales, personalización por proyecto y elección por operación. Mostrar capacidades, restricciones, parámetros y disponibilidad reales, sin reducirlos a un mínimo común ni cambiar de proveedor silenciosamente. |
| RF-27 | Exportar audio, subtítulos y texto individualmente; exportar recursos en formatos admitidos sin modificar originales. |
| RF-28 | Gestionar preferencia de tema; abrir y cerrar aplicación desde escritorio sin comandos, diagnóstico comprensible. |
| RF-29 | Configurar, visualizar, editar y reutilizar zonas seguras por plataforma y formato; permitir márgenes personalizados, guías arrastrables, reglas, alineación magnética, simulación de controles y advertencias de composición. Aplicar los límites a la generación automática sin incorporarlos al resultado exportado. |

### Editor, automatización y continuidad creativa

| ID | Requisito consolidado |
| --- | --- |
| RF-30 | Proporcionar editor híbrido de escenas, capas y timeline con lienzo, selección, inserción, eliminación, duplicación, reordenamiento, posición, tamaño, apariencia, tipografía, duración, animaciones y audio según capacidades. Evolucionar hacia pistas múltiples, grupos, máscaras y controles avanzados; distinguir elementos editables de archivos aplanados. |
| RF-31 | Preparar lotes de publicaciones distintas de un mismo formato y proyecto, con configuración compartida de buyer persona cuando corresponda, estrategia y estilos visual y narrativo. Permitir entradas manuales, importadas o asistidas por IA, previsualización y personalización individual, y renderizado explícito de piezas seleccionadas. |
| RF-32 | Aplicar modificaciones generales a las producciones seleccionadas del lote, preservar personalizaciones individuales cuando sean compatibles y previsualizar el impacto antes de aplicar los cambios; informar conflictos. |
| RF-33 | Definir variables tipadas, valores predeterminados, restricciones y vinculación de datos; sustituir contenido de manera validada y permitir personalización individual. |
| RF-34 | Resolver contexto y configuraciones globales, de proyecto, campaña/serie, publicación, producción y elementos según ámbito aplicable; permitir overrides explícitos y conservar snapshots de los valores efectivos. |
| RF-35 | Importar y exportar plantillas y configuraciones con versión, dependencias y recursos autorizados opcionales; validar compatibilidad y faltantes. Mantener producciones independientes por defecto, conservar origen y ofrecer actualización voluntaria compatible. |
| RF-36 | Integrar IA opcional y transversal para texto, razonamiento, análisis de documentos, imágenes, video, voz, transcripción, audio, análisis audiovisual y composición estructurada según capacidades disponibles. Usar adaptadores extensibles, validar salidas, permitir importar alternativas externas y controlar contexto, privacidad, autorización, licencias y costos. |
| RF-37 | Gestionar perfiles creativos reutilizables con referencias, instrucciones, personajes, estilos, voz y parámetros de modelos compatibles; compartir contexto editorial y creativo en campañas y series, permitiendo generación individual o conjunta sin garantizar identidad exacta entre modelos. |
| RF-38 | Ejecutar flujos predefinidos configurables y reutilizables, con etapas opcionales, dependencias y puntos de revisión configurables; preparar recursos, detenerse en la vista previa editable antes del render final y evolucionar hacia operaciones conectables y un constructor visual posterior al MVP. |
| RF-39 | Administrar lotes y trabajos persistentes cuando se incorpore la ejecución por lotes: estados, prioridades, progreso, pausa en puntos seguros, cancelación, reintento, errores aislados o detención según configuración y recuperación explícita. Concurrencia pesada inicial de una operación. |
| RF-40 | Ofrecer evaluación y sugerencias creativas o técnicas mediante IA de manera opcional; conservar la decisión humana sobre el contenido y no modificar ni aprobar automáticamente publicaciones. |
| RF-41 | Registrar métricas de trabajo activo, tiempo total, procesamiento, correcciones, reutilización, costos y calidad para comparar flujos manuales e individuales o por lotes equivalentes. |
| RF-42 | Adaptar composiciones a otros formatos y resoluciones según capacidades, conservando los elementos compatibles y permitiendo revisar y corregir reencuadre, tiempos y disposición antes de generar. |
| RF-43 | Ofrecer una única interfaz web responsive con controles táctiles, adaptada a escritorio, celular y tablet; permitir crear, editar, importar, previsualizar, generar individualmente o por lotes, revisar y exportar las mismas capacidades implementadas para cada modalidad compatible, sin exigir aplicaciones nativas. |
| RF-44 | En el despliegue cloud, permitir acceso autenticado a proyectos, borradores, biblioteca, trabajos y resultados autorizados desde distintos dispositivos; guardar y retomar cambios persistidos, detectar revisiones concurrentes y resolver conflictos sin sobrescritura silenciosa. |
| RF-45 | Gestionar importación, almacenamiento, previsualización y descarga de archivos mediante adaptadores compatibles con local y cloud; validar archivos, integridad, permisos y cuotas; informar fallos de transferencia y permitir reintentos seguros. |
| RF-46 | En cloud, permitir iniciar y consultar trabajos de procesamiento persistentes independientes de la sesión del navegador y de equipos personales; recuperar estado al volver a conectarse, cancelar/reintentar según capacidades y conservar resultados válidos. |

### Ritmo narrativo y revisión de piezas generadas

Esta sección concreta RF-30, RF-31, RF-37, RF-38 y RF-41. El objetivo es reducir el tiempo de montaje por publicación y reservar el trabajo humano para la estrategia comercial, la revisión y las correcciones necesarias. El flujo debe permitir revisar y seleccionar piezas para renderizar sin abrir el editor de cada una.

Al preparar un reel o una historia temporal, el usuario podrá elegir un perfil narrativo reutilizable para una pieza o un lote. Kinetik coordinará la voz, los subtítulos y la presentación de los recursos visuales según el guion y la intención elegida. El perfil guiará el ritmo y las pausas sin imponer una cadencia fija a todos los textos.

- Distinguir las pausas naturales de la locución de los silencios expresivos del montaje. Usar el significado, la entonación y el ritmo existente para decidir si conviene añadir una pausa breve. La división de clips conserva el tiempo original y no introduce silencios. Evitar pausas duplicadas o de duración fija por tipo de frase. Admitir fracciones de segundo y silencios iniciales, interiores y finales.
- Vincular temporalmente cada fragmento de narración solo con sus subtítulos. Permitir que la voz empiece después de una imagen, atraviese escenas o termine antes del cierre. Los límites de escena no obligan a iniciar ni interrumpir la voz.
- Mantener independientes las imágenes, los videos, los textos, las formas y la música. Una decisión de montaje durante la generación no crea una vinculación permanente. Al editar un recurso visual, conservar los tiempos elegidos para la voz y sus subtítulos.
- Ofrecer división, ajuste de pausas y resincronización por fragmento. Conservar el original, las correcciones compatibles y los tiempos fijados manualmente. Si el contenido no cabe, identificar el conflicto antes de truncar palabras o alterar la duración elegida.
- Permitir revisar el resultado y regenerar solo la parte afectada. Una pausa entre fragmentos compatibles debe poder resolverse en la línea de tiempo sin volver a sintetizar ni transcribir la voz.

PB-024 detalla los escenarios de aceptación y las etapas propuestas.

### Centro de operaciones, planificación y análisis

| ID | Requisito funcional |
| --- | --- |
| RF-47 | Proporcionar un dashboard de Inicio con accesos rápidos, proyectos activos, producciones recientes, borradores recuperables, estado de trabajos, resultados y actividad relevante según las capacidades implementadas. Permitir abrir directamente el elemento relacionado. |
| RF-48 | Permitir personalizar Inicio mediante módulos independientes: mostrar, ocultar y reordenar secciones, persistir preferencias entre sesiones, restaurar valores predeterminados y configurar indicadores y filtros cuando corresponda. Evaluar tamaños configurables y múltiples distribuciones en evoluciones posteriores. |
| RF-49 | Proporcionar un calendario editorial con vistas semanal y mensual, registro de contenido planificado, pendiente y publicado, fechas previstas y efectivas, plataformas, cuentas, enlaces y estados de distribución. Permitir filtros y acceso a publicaciones y producciones relacionadas. Admitir registro manual sin exigir publicación automática. |
| RF-50 | Mostrar indicadores de volumen de producción, estados, tiempos, costos, reutilización y productividad basados en los registros de RF-41. Permitir comparaciones por proyecto, período, formato, campaña y otras dimensiones disponibles. |
| RF-51 | Importar o sincronizar métricas sociales y comerciales mediante mecanismos manuales o adaptadores externos autorizados según viabilidad. Registrar procedencia, alcance, unidad, período y actualización; admitir visualizaciones, alcance, interacciones, contactos, clics, ventas, ingresos y comisiones cuando estén disponibles. |
| RF-52 | Consultar tendencias, comparativas, publicaciones destacadas, resultados por plataforma y características de contenido, indicadores de conversión y rentabilidad cuando existan datos suficientes. Diferenciar correlación, atribución demostrable e hipótesis; permitir análisis sin obligar a utilizar IA. |
| RF-53 | Mostrar avisos operativos y editoriales, advertencias de planificación, trabajos fallidos, recursos faltantes, problemas de integración y cambios relevantes de rendimiento o resultados comerciales según capacidades disponibles. Permitir configurar umbrales, descartar y posponer alertas cuando corresponda. |
| RF-54 | Ofrecer asistencia estratégica opcional mediante IA para interpretar resultados, resumir períodos y proponer próximos contenidos, cambios o experimentos fundamentados en datos disponibles. No modificar estrategia, contenido ni planificación automáticamente. |
| RF-55 | Evaluar publicación y programación automatizadas mediante proveedores autorizados, con identificación explícita de cuenta, contenido, fecha y autorización. Registrar estados, confirmaciones externas, fallos y resultados; mantener siempre disponible la planificación y distribución manual. Capacidad opcional posterior al MVP. |

RF-18 y RF-20 continúan siendo condiciones expresas del MVP. RF-08 y RF-31 son capacidades centrales, no mejoras opcionales. La importación externa y la producción sin IA generativa integrada deben seguir disponibles. RF-43 se aborda incrementalmente desde v0.2; RF-44–46 requieren infraestructura cloud y se validarán antes de habilitarla, preparando sus contratos desde el desarrollo local. El roadmap delimita la implementación progresiva; las capacidades avanzadas de RF-30/36/38/40 no requieren incorporar todos los modelos, efectos o un constructor visual antes del MVP.

<a id="sec-04"></a>

## 04 — Calidad

### Requerimientos no funcionales

| ID | Área | Criterio |
| --- | --- | --- |
| RNF-01 | Rendimiento | Una operación pesada a la vez inicialmente; medir CPU, RAM, duración y espacio, liberar modelos y procesos innecesarios. Mantener el editor y la API utilizables durante la ejecución; ampliar concurrencia solo tras validación. |
| RNF-02 | Productividad | Comparar trabajo humano activo, tiempo total, correcciones, reutilización, costos y calidad con un flujo manual equivalente, individual y por lotes. Establecer metas cuantitativas tras medir publicaciones representativas. |
| RNF-03 | Usabilidad | Creación automática como recorrido principal con entradas mínimas y valores reutilizables; guía opcional que delega tareas en el mismo flujo, sin exigir conocimientos de edición ni montaje manual. Edición visual complementaria fluida, errores accionables, opciones avanzadas plegables, acceso directo de escritorio. Evitar aprobaciones y acciones repetitivas innecesarias, conservar la revisión humana previa y posterior al render. |
| RNF-04 | Accesibilidad | Contraste, teclado, foco, etiquetas y texto comprensible; validar ambos temas. |
| RNF-05 | Mantenibilidad | Monolito modular, contratos Zod versionados, adaptadores, modelo de composición independiente del renderizador, responsabilidades separadas, código en inglés y pruebas progresivas; implementar por unidades funcionales. |
| RNF-06 | Integridad | Validar formato, tamaño, ruta y hash; salidas finales independientes; migraciones y transacciones donde correspondan. |
| RNF-07 | Recuperación | Conservar borradores y resultados válidos, detectar trabajos interrumpidos, recuperar lotes mediante acción explícita, documentar respaldo/restauración coherente de BD y archivos. |
| RNF-08 | Seguridad | Localhost en modalidad local; en cloud, HTTPS, autenticación, autorización del lado servidor y aislamiento de usuarios/proyectos/recursos, sesiones y credenciales seguras, límites de solicitudes y recursos. Credenciales fuera de Git, cliente y exportaciones; rutas contenidas, argumentos sin shell, no código generado arbitrario; enviar solo datos pertinentes y autorizados a proveedores externos. |
| RNF-09 | Costo | Sin compras ni sustituciones automáticas no autorizadas. Permitir descargas, instalaciones y actualizaciones gratuitas de motores autorizados sin aprobación individual. Estimar y limitar costos cuando sea posible, exigir autorización individual o por lote con límites verificables y autorización específica cuando no sea posible estimar o limitar el consumo. |
| RNF-10 | Portabilidad | Windows primero en local; lógica de dominio independiente del sistema operativo y del alojamiento, rutas configurables, adaptadores de almacenamiento y ejecución, PostgreSQL local o gestionado; Docker/WSL opcionales según entorno. No acoplar contratos ni datos a un proveedor cloud. |
| RNF-11 | Trazabilidad | Registrar versiones, configuración histórica, errores y procedencia; logs sin datos privados innecesarios. Excluir de Git nombres personales, rutas absolutas personales, identificadores concretos de equipos y procesos, detalles del hardware particular y recursos privados. Documentar resultados técnicos y metodología; conservar informes detallados del entorno fuera del repositorio. |
| RNF-12 | Licencias | Revisar licencia de motor, modelos, fuentes, recursos y condiciones de redistribución antes del uso correspondiente. |
| RNF-13 | Fidelidad audiovisual | Correspondencia verificable entre la composición previsualizada y la salida definitiva respecto de geometría, tipografía, contenido, tiempos, transiciones y audio. Las aproximaciones y limitaciones deben informarse; tolerancias se fijarán por formato y motor mediante pruebas. |
| RNF-14 | Evolución y compatibilidad | Versionar contratos de composición y plantillas; disponer de validación, migraciones explícitas y manejo de versiones incompatibles, sin modificar snapshots históricos. |
| RNF-15 | Privacidad y aislamiento | Mantener separados contextos y recursos de proyectos; autorizar información privada enviada a proveedores externos, proteger credenciales y evitar exposiciones en logs, repositorio o exportaciones de configuraciones. |
| RNF-16 | Interactividad | Priorizar fluidez de edición, previsualización y guardado; utilizar proxies, caché u optimizaciones compatibles, con medición en el entorno objetivo y sin degradar el resultado final. |
| RNF-17 | Experiencia multidispositivo | Diseño responsive y táctil desde el inicio; controles accesibles sin depender exclusivamente de hover, teclado o ratón; validar navegadores y dispositivos representativos. Mantener equivalencia funcional como objetivo de la modalidad cloud completa, adaptando la distribución de controles, no reduciendo deliberadamente capacidades por tamaño de pantalla. |
| RNF-18 | Calidad y rendimiento por entorno | Mantener resolución, formato, contenido y calidad de exportación equivalentes para la misma composición y perfil con motores compatibles; medir por dispositivo y despliegue fluidez, latencia, transferencias, tiempos de procesamiento, recursos y costos. No garantizar tiempos idénticos ni identidad binaria entre motores; informar limitaciones. |
| RNF-19 | Operación cloud | Antes de habilitar cloud, verificar persistencia durable, disponibilidad, límites de ejecución, almacenamiento, transferencia, cómputo y costos; priorizar planes gratuitos compatibles con uso previsto, sin comprometer calidad ni seguridad. Proteger datos en tránsito y almacenamiento según riesgo, respaldar/restaurar BD y archivos, mantener trabajos remotos independientes del navegador. No asumir gratuidad permanente ni introducir gastos no autorizados. |

### Calidad del centro de operaciones

| ID | Categoría | Requisito |
| --- | --- | --- |
| RNF-20 | Modularidad y experiencia | Inicio debe admitir módulos independientes, distribución responsive, ambos temas, controles accesibles, preferencias persistentes y estados vacíos comprensibles. Evitar consultas propias innecesarias de módulos ocultos, sobrecarga visual y procesamiento que perjudique el editor. |
| RNF-21 | Calidad de datos e integraciones | Mantener procedencia, fecha de actualización, período, unidad y disponibilidad de métricas; distinguir errores y datos desactualizados, respetar cuotas y condiciones de proveedores, proteger credenciales y admitir funcionamiento local cuando una integración no esté disponible. |

#### Metas de salida

Pruebas iniciales 720 × 1280 / 10 s; reel representativo 1080 × 1920 / 30 s / 30 FPS, MP4 H.264/AAC, validado técnicamente y revisado localmente. Historias estáticas 1080 × 1920; carrusel 1080 × 1350 por diapositiva. La validación de plataformas y de los restantes formatos permanece pendiente del MVP.

<a id="sec-05"></a>

## 05 — Reglas De Negocio

### Identidad, estados y ciclo de vida

| ID | Regla consolidada |
| --- | --- |
| RN-01 | Una identidad creativa opcional por proyecto; una publicación puede tener un buyer persona opcional del mismo proyecto. Campañas, series y lotes respetan el aislamiento del proyecto. |
| RN-02 | Una publicación puede originar varias producciones; una producción tiene un único tipo de contenido y cero o una publicación base. |
| RN-03 | Una producción posee como máximo un borrador editable, con revisión de concurrencia. Las versiones conservan snapshots inmutables y numeración única, con padre opcional. El guardado automático y el historial de edición no crean una versión final por cada cambio. |
| RN-04 | La vista previa editable precede al render definitivo. La acción explícita de generar autoriza la revisión concreta y sus entradas efectivas, sin exigir una etapa de aprobación previa separada. Preparar recursos y previsualizar no equivale a renderizar el resultado definitivo. La confirmación creativa posterior se refiere al archivo generado. |
| RN-05 | Resultado técnico completado no equivale a aceptación creativa. El usuario visualiza y confirma el conjunto exacto de salidas de una versión, pudiendo hacerlo al exportar; no sustituir los archivos tras su confirmación. |
| RN-06 | Una revisión no reabre ni altera versiones anteriores; una nueva generación crea una nueva versión cuando cambia el resultado. |
| RN-07 | Las configuraciones nombradas pueden existir sin recurso. Editar o eliminar una no modifica snapshots históricos. |
| RN-08 | Una configuración solo se considera aprobada tras evaluar un resultado real. Un cambio produce una variante que debe reevaluarse. |
| RN-09 | La biblioteca admite recursos globales o de proyecto; no mezclar marcas ni reutilizar en otro contexto sin selección/autorización explícita. |
| RN-10 | Archivo e identidad lógica de recurso son distintos. Sustituir el archivo crea una nueva identidad y hash; no sobrescribir un archivo histórico en sitio. |
| RN-11 | El uso histórico no impide eliminar o editar un archivo. Advertir qué borradores o regeneraciones quedarían afectados. |
| RN-12 | Bloquear eliminación únicamente mientras una operación activa necesita el recurso; la espera de revisión creativa no es bloqueo. |
| RN-13 | Los archivos finales tienen almacenamiento independiente de la biblioteca. Eliminar un recurso no borra la salida final aprobada. |
| RN-14 | Referencias históricas a archivos pueden quedar nulas; conservar nombre, hash, metadatos, contexto y configuración del uso. |

El histórico conserva la evidencia de configuración, no garantiza que todos los binarios originales sigan existiendo. La eliminación no debe convertirse en retención obligatoria.

### Ejecución, reutilización y exportación

| ID | Regla consolidada |
| --- | --- |
| RN-15 | Una operación pesada activa inicialmente. En la primera entrega individual, rechazar nuevas operaciones pesadas si está ocupado. Al incorporar lotes, persistir operaciones pendientes autorizadas, ejecutarlas secuencialmente y gestionar prioridades; no ampliar concurrencia sin validación. |
| RN-16 | Estados de trabajo: PENDING, RUNNING, COMPLETED, FAILED, CANCELLED, INTERRUPTED. Reintentar crea otro trabajo. |
| RN-17 | Cancelar exige detener el proceso y sus descendientes pertinentes antes de liberar el bloqueo; si falla, registrar error y mantener protección. |
| RN-18 | Ante reinicio, detectar trabajos no terminales y marcarlos interrumpidos tras verificar que ya no están activos; no reanudarlos silenciosamente. |
| RN-19 | Reutilizar si hash de entradas/configuración relevante, versión de motor y archivos existentes/integridad coinciden. Forzar regeneración es una elección explícita. |
| RN-20 | Dependencias por etapa: cambios de voz o texto pueden invalidar subtítulos y tiempos; cambios exclusivamente visuales de subtítulos no invalidan transcripción ni segmentación compatible; cambios de volumen o música no invalidan la voz original, transcripción ni video si se conservan sus tiempos y demás entradas relevantes; cambios de copy no renderizado no afectan video. Verificar compatibilidad conforme a RN-19. |
| RN-21 | Reutilizar entre producciones de forma explícita al inicio; no deduplicación global obligatoria ni equivalencia automática entre motores. |
| RN-22 | Permitir descargas, instalaciones y actualizaciones gratuitas para la ejecución de motores autorizados, respetando procedencia y licencias. Requerir autorización expresa para contratar servicios pagos o generar cargos, sustituir motores o transmitir datos del usuario, proyectos y composiciones a terceros. Permitir autorización de pago individual o por lote con límites verificables; si no se puede estimar o limitar, exigir autorización específica. Informar incompatibilidad y requerir elección. |
| RN-23 | La ejecución independiente usa los mismos servicios/adaptadores, requiere autorización de generación, pero no aprobación de una producción completa para exportar. |
| RN-24 | Exportar sin recodificar si compatible; convertir a archivo nuevo cuando corresponda. No sobrescribir una salida aprobada. |
| RN-25 | La configuración histórica facilita regenerar, pero faltantes de archivos, modelos o versiones pueden exigir sustitución y nueva revisión. |
| RN-26 | Las operaciones de almacenamiento (sistema de archivos u objetos) y BD no forman una transacción atómica: registrar intención, coordinar bloqueo y reconciliar fallos. |
| RN-27 | Permitir la instalación y actualización automática gratuita de componentes y modelos de motores autorizados. Aplicar actualizaciones fuera de trabajos activos, comprobar compatibilidad, registrar versiones y diagnosticar faltantes sin impedir otras operaciones. |
| RN-28 | Una zona segura define cuatro márgenes independientes, relativos a las dimensiones del lienzo. Los márgenes deben ser no negativos y conservar un área útil válida. Los perfiles pueden seleccionarse, personalizarse, guardarse, duplicarse y desactivarse. |
| RN-29 | Los elementos podrán respetar obligatoriamente la zona segura, generar una advertencia al excederla o posicionarse libremente. Los fondos y elementos decorativos podrán ocupar todo el lienzo. Las guías y controles simulados nunca se incluirán en la exportación. Si un elemento restringido no puede ajustarse sin comprometer su contenido, informar el conflicto y solicitar corrección antes de generar. |
| RN-30 | Modificar la zona segura invalida únicamente las etapas de composición afectadas. No obliga a regenerar narración, transcripción ni recursos visuales compatibles. Las versiones anteriores conservan el snapshot de su configuración original. |

### Editor, lotes, plantillas e IA

| ID | Regla consolidada |
| --- | --- |
| RN-31 | Cada lote pertenece a un proyecto y contiene producciones de un único formato. Comparte contexto y criterios creativos, no necesariamente plantilla, animaciones ni narrativa idénticas. Cada producción conserva borrador, revisión, versión y resultado propios. |
| RN-32 | La vista previa usa la composición y entradas efectivas del borrador, no una simulación engañosa de un resultado desconocido. Si cambia una entrada relevante, actualizar la vista previa; las autorizaciones de render se vinculan a revisiones concretas y no se trasladan automáticamente a otras. No se exige registrar una aprobación separada ni verificar que el usuario reprodujo toda la vista previa. |
| RN-33 | El render de un lote se limita a las producciones seleccionadas y sus revisiones concretas. Los cambios posteriores no alteran el snapshot autorizado; para renderizar la nueva composición se requiere otra acción explícita. |
| RN-34 | Las modificaciones colectivas se aplican a las selecciones explícitas y preservan los overrides individuales compatibles. Informar conflictos y permitir revisar el impacto antes de aplicar. |
| RN-35 | Los errores de una publicación no destruyen los resultados válidos de otras; continuar con operaciones independientes o detener el lote según configuración y gravedad. Las dependencias fallidas no se ejecutan como si fueran válidas. |
| RN-36 | Las plantillas, perfiles y configuraciones son independientes de las producciones que originaron. Las actualizaciones de origen son voluntarias y compatibles; editar o eliminar el origen no modifica snapshots ni salidas históricas. |
| RN-37 | Variables y vinculaciones de datos se validan por tipo y restricciones antes de crear composiciones; permitir valores individuales. No evaluar código arbitrario como sustitución de datos. |
| RN-38 | Resolver el contexto por ámbito aplicable y conservar los valores efectivos en snapshots; los overrides explícitos prevalecen sobre defaults. No mezclar contextos entre proyectos sin selección explícita. Precisar la precedencia entre campaña y serie concurrentes al implementar el contrato; no resolver conflictos silenciosamente. |
| RN-39 | Seleccionar modelos por capacidad, con preferencias globales, de proyecto y de operación. Utilizar únicamente contexto pertinente y autorizado. Registrar proveedor, modelo, versión disponible, instrucciones, referencias, parámetros y procedencia, sin incluir secretos. |
| RN-40 | La IA propone contenido y estructuras validadas, no ejecuta código arbitrario ni confirma la calidad creativa final. Las referencias y parámetros mejoran continuidad pero no garantizan reproducibilidad exacta ni identidad visual perfecta. |
| RN-41 | Un recurso externo debe superar validación técnica o una adaptación autorizada antes de incorporarse. Mantener original intacto; conservar procedencia y distinguir copia de uso en producción y recurso reutilizable. La validez técnica no implica autorización de uso ni calidad creativa. |
| RN-42 | Esquemas de composición y plantillas tienen versión explícita. Migrar borradores mediante mecanismos validados; preservar snapshots históricos y comunicar incompatibilidades, faltantes o cambios de representación. |
| RN-43 | Los flujos automáticos pueden preparar contenido y recursos dentro de su autorización, pero no iniciar el render final sin la acción explícita prevista en RN-04. Pausar el avance en puntos seguros; cancelar trabajos activos conforme a RN-17 y recuperar mediante acción explícita. |
| RN-44 | Los permisos de un proveedor, el acceso a su API y los derechos de uso de sus resultados se verifican por separado. Una suscripción a su interfaz no implica acceso autorizado a una API. |
| RN-45 | Una única aplicación web admite despliegues local y cloud autónomos. El acceso cloud no requiere PC personal encendida ni agentes locales; no implica sincronización automática entre instalaciones. |
| RN-46 | El tamaño de pantalla y la resolución de previsualización no cambian por sí solos el documento de composición ni el perfil de exportación. Las operaciones se adaptan a las capacidades de entrada y procesamiento disponibles; informar incompatibilidades, sin reducir calidad final silenciosamente. |
| RN-47 | Antes de acceder a datos, recursos, trabajos o resultados cloud, verificar identidad, autorización y pertenencia al ámbito permitido en servidor. No confiar en identificadores o filtros del cliente; credenciales y accesos a objetos deben estar limitados al propósito autorizado. |
| RN-48 | La persistencia de borradores valida la revisión esperada también entre sesiones y dispositivos. Ante conflicto, conservar trabajo recuperable e informar opciones de resolución; no sobrescribir silenciosamente. El render conserva el snapshot exacto autorizado. |
| RN-49 | Un trabajo cloud autorizado continúa bajo control del servidor al cerrar o desconectar el navegador; al regresar, consultar su estado persistido. Una desconexión no autoriza trabajos nuevos ni reintentos automáticos de operaciones interrumpidas o pagas. |
| RN-50 | Las decisiones de alojamiento y ejecución se basan en capacidades, licencias, límites, calidad, privacidad, rendimiento y costo verificados. Si no hay capacidad compatible o cuota suficiente, informar y solicitar una decisión; no sustituir motores, degradar salidas ni generar cargos sin autorización. |

### Planificación, distribución y medición

| ID | Regla |
| --- | --- |
| RN-51 | La visibilidad y disposición de módulos son preferencias de presentación. Ocultar, reordenar o restablecer el dashboard no elimina ni modifica proyectos, producciones, publicaciones, métricas o trabajos. |
| RN-52 | Publication conserva su significado de contenido editorial. Una producción o versión puede originar múltiples distribuciones en plataformas, cuentas y fechas diferentes; cada distribución mantiene su identidad, estado, procedencia y resultados dentro del proyecto correspondiente. |
| RN-53 | Planificar, renderizar, revisar o exportar una producción no equivale a publicarla. Una distribución se considera publicada mediante registro explícito o confirmación verificable del proveedor. Mantener separadas las fechas previstas y efectivas. |
| RN-54 | Las métricas conservan fuente, identidad de distribución o ámbito agregado, unidad, período, fecha de observación y estado de disponibilidad. Evitar duplicaciones durante la importación o sincronización. |
| RN-55 | Los datos ausentes, no autorizados o desactualizados no se representan como cero confirmado. No sumar métricas incompatibles ni inferir usuarios únicos a partir de la suma de alcances de plataformas distintas. Comparar períodos y definiciones compatibles. |
| RN-56 | Atribuir conversiones, ingresos, ventas o comisiones a distribuciones, producciones o campañas únicamente cuando exista evidencia suficiente. Conservar métricas no atribuibles como agregados independientes e informar incertidumbre, moneda y tratamiento de devoluciones cuando corresponda. |
| RN-57 | Las alertas responden a condiciones verificables, umbrales o reglas configuradas. Distinguir gravedad y procedencia; evitar avisos duplicados, considerar datos insuficientes y permitir descartar o posponer cuando corresponda. |
| RN-58 | El acceso a métricas externas y la publicación automatizada requieren permisos, cuentas y autorizaciones pertinentes. No exponer credenciales, enviar datos privados innecesarios ni generar cargos o publicaciones no autorizadas. |
| RN-59 | Las recomendaciones estratégicas deben diferenciar datos observados, hipótesis y sugerencias. La decisión de modificar la estrategia, planificación o producción corresponde al operador. |

La estrategia de caché multimedia pertenece a Kinetik. La caché de compilación de pnpm/Turborepo no la reemplaza.

<a id="sec-06"></a>

## 06 — Historias

### Historias de usuario y aceptación I

| ID | Necesidad | Aceptación mínima | RF |
| --- | --- | --- | --- |
| HU-01 | Como operador, quiero crear proyecto y marca. | Dado un proyecto válido, al guardar se conserva su identidad y puede seleccionarse. | RF-01/02 |
| HU-02 | Importar el calendario de contenido. | Archivo válido: previsualizar y confirmar; inválido: mostrar errores por fila sin importación silenciosa. | RF-03/04 |
| HU-03 | Crear un reel con o sin publicación. | Crear desde cero o plantilla, editar escenas y recursos, previsualizar, generar explícitamente y obtener MP4 reproducible. | RF-05/06/08/09/12/30 |
| HU-04 | Guardar y retomar un borrador. | Guardar manual o automáticamente, reabrir con datos conservados, deshacer/rehacer cambios compatibles y recuperar una versión sin alterarla. | RF-07/13 |
| HU-05 | Previsualizar antes de renderizar. | Visualizar/reproducir y corregir la composición antes de generar el archivo final; no exigir aprobación previa separada ni generar recursos no autorizados. Comparar con el resultado definitivo. | RF-08/09; RNF-13 |
| HU-06 | Revisar una versión generada. | Visualizar el resultado exacto, confirmar o volver a editar; confirmación al exportar permitida, notas opcionales y rechazo sin eliminación automática. | RF-13/14 |
| HU-07 | Regenerar solo lo necesario. | Cambiar estilo de subtítulos reutiliza audio, tiempos y bloques semánticos compatibles; ajustar únicamente la mezcla reutiliza el video y demás etapas compatibles. | RF-10/21 |
| HU-08 | Combinar animación y video real. | Plantilla admitida incorpora ambos y audio con tiempos compatibles. | RF-10/12 |
| HU-09 | Exportar una publicación revisada. | Obtener los archivos exactos confirmados y en el orden previsto, sin regenerar un resultado compatible. | RF-14/27 |
| HU-10 | Importar y reutilizar medios. | Incorporar desde el editor o biblioteca, validar, adaptar con autorización si es posible, conservar original, registrar metadatos y elegir uso exclusivo o reutilizable. | RF-15/16 |
| HU-11 | Editar o eliminar un recurso histórico. | Confirmar y advertir impacto; final aprobado permanece reproducible; no bloquear por uso pasado. | RF-17/18/19 |
| HU-12 | Guardar configuración sin generar. | Se puede nombrar, recuperar, editar y borrar sin depender de un archivo generado. | RF-20/22 |

Historias consolidadas para entrega incremental. Los escenarios detallados se completarán en las Issues de cada versión.

### Historias de usuario y aceptación II

| ID | Necesidad | Aceptación mínima | RF/RNF |
| --- | --- | --- | --- |
| HU-13 | Ejecutar una herramienta independiente. | Generar narración u otro recurso compatible sin crear producción; guardar/exportar. | RF-23/24/27 |
| HU-14 | Consultar historial de ejecución. | Ver proveedor, estado, versión, parámetros y entradas/salidas disponibles o faltantes. | RF-21/24 |
| HU-15 | Gestionar disponibilidad de motores. | Si falta motor/modelo, indicar motivo y mantener utilizables funciones no dependientes. | RF-25/26 |
| HU-16 | Generar historia estática o animada. | Seleccionar formato y obtener PNG o MP4 conforme a perfil. | RF-12 |
| HU-17 | Generar carrusel. | Crear y reorganizar cantidad variable de diapositivas dentro de las capacidades admitidas, previsualizar y obtener imágenes ordenadas. | RF-08/12/14/30 |
| HU-18 | Cancelar y reintentar. | Trabajo termina efectivamente; nuevo intento no sobrescribe resultado anterior. | RF-11 |
| HU-19 | Recuperar tras una interrupción. | Detectar trabajo interrumpido, conservar etapas válidas y permitir nuevo intento. | RF-11/24 |
| HU-20 | Cambiar tema y abrir desde escritorio. | Preferencia persiste; inicio/cierre sin consola, errores comprensibles. | RF-28 |
| HU-21 | Administrar opciones avanzadas. | Parámetros de proveedor solo cuando disponibles; configuración validada antes de ejecutar. | RF-06/26 |
| HU-22 | Usar contenido de IA externo. | Importar JSON/texto, editar y revisar antes de autorizar generación audiovisual. | RF-03/04 |
| HU-23 | Proteger trabajo local. | Respaldar y restaurar BD y archivos mediante procedimiento documentado. | RNF-07 |
| HU-24 | Usar Kinetik desde otro dispositivo. | En cloud, acceder desde navegador autorizado sin depender de una PC personal; abrir proyectos y retomar borradores persistidos, sin exponer la instalación local. Diferida hasta validar el despliegue y su seguridad. | RF-43/44; RNF-08/17/19 |
| HU-25 | Como operador, quiero configurar y visualizar zonas seguras para evitar que los elementos importantes de una publicación sean ocultados por los controles de las plataformas sociales. | Seleccionar o personalizar márgenes, previsualizar guías, detectar elementos fuera del área segura y generar contenido sin incorporar las guías al archivo final. | RF-08/10/12/20/29 |

#### HU-25 — Configuración de zonas seguras

Prioridad: Must para el MVP.

##### Criterios de aceptación

- CA-01: Permitir activar o desactivar la zona segura de una producción.
- CA-02: Permitir seleccionar perfiles predefinidos según plataforma y formato de publicación.
- CA-03: Permitir editar de forma independiente los márgenes superior, inferior, izquierdo y derecho.
- CA-04: Admitir edición numérica en píxeles y porcentajes, manteniendo equivalencia entre ambas unidades.
- CA-05: Permitir modificar los márgenes arrastrando las guías directamente sobre la previsualización.
- CA-06: Mostrar y ocultar reglas horizontales y verticales.
- CA-07: Permitir activar o desactivar la alineación magnética de elementos respecto a las guías.
- CA-08: Mostrar opcionalmente una representación de los controles de la plataforma seleccionada.
- CA-09: Advertir cuando un elemento sujeto a validación exceda total o parcialmente la zona segura.
- CA-10: Permitir tres comportamientos por elemento: respetar límites, advertir o posicionamiento libre. Si no es posible ajustar un elemento restringido, informar el conflicto antes de generar.
- CA-11: Permitir que fondos, texturas y recursos decorativos ocupen toda la superficie del lienzo.
- CA-12: Guardar, editar, duplicar, eliminar y reutilizar perfiles personalizados.
- CA-13: Restablecer los valores originales de un perfil.
- CA-14: Rechazar márgenes negativos o combinaciones que no dejen un área útil válida.
- CA-15: Adaptar proporcionalmente la configuración a diferentes resoluciones del mismo formato.
- CA-16: Aplicar la zona segura durante la composición automática de los elementos correspondientes, incluida la revisión de posiciones durante las animaciones.
- CA-17: Permitir reajustar la composición sin regenerar recursos compatibles de voz, STT, imagen o video.
- CA-18: Excluir reglas, guías, advertencias y controles simulados del archivo exportado.
- CA-19: Conservar la configuración utilizada en el snapshot de cada versión generada.
- CA-20: Permitir configurar zonas seguras para reels, historias y formatos de carrusel que lo requieran.
- CA-21: Permitir actualizar los perfiles de plataformas sin modificar las versiones históricas de publicaciones.
- CA-22: Informar que las zonas seguras son referencias configurables y no garantizan visibilidad universal debido a variaciones de dispositivos, interfaces y descripciones.

### Historias de usuario y aceptación III

| ID | Necesidad | Aceptación mínima | RF/RNF |
| --- | --- | --- | --- |
| HU-26 | Editar libremente una composición compatible. | Crear desde lienzo vacío o plantilla; agregar, mover, dimensionar, duplicar, ordenar y eliminar elementos y escenas; ajustar tiempos y reproducir. | RF-05/06/30 |
| HU-27 | Producir un lote de publicaciones coherentes. | Preparar múltiples piezas distintas de un mismo formato, con contexto y configuración compartidos; abrir y editar cada borrador, seleccionar cuáles renderizar y revisar sus resultados. | RF-31/39 |
| HU-28 | Personalizar un lote. | Cambiar un estilo compartido en una selección; previsualizar impacto, conservar overrides compatibles y resolver conflictos sin afectar piezas excluidas. | RF-32/34 |
| HU-29 | Reutilizar plantillas visuales y datos. | Guardar una escena, componente o composición compatible; vincular variables validadas, duplicar, versionar e importar/exportar sin alterar producciones anteriores. | RF-20/33/35 |
| HU-30 | Conservar contexto creativo. | Reutilizar identidad, buyer persona, campaña o serie y perfil creativo; aplicar overrides y conservar snapshot efectivo; aislar otros proyectos. | RF-01/03/34/37 |
| HU-31 | Elegir modelos y proteger datos. | Seleccionar proveedor compatible por capacidad; mostrar parámetros, faltantes, alcance del contexto y costo cuando esté disponible; no transmitir datos privados ni ejecutar gastos sin autorización. | RF-26/36; RNF-09/15 |
| HU-32 | Configurar automatización. | Ejecutar un flujo predefinido configurable, reutilizar etapas, pausar en puntos admitidos y detenerse antes del render definitivo hasta acción explícita. | RF-38/39 |
| HU-33 | Recuperar un lote. | Ante error o interrupción, conservar resultados válidos, identificar piezas afectadas y continuar explícitamente las pendientes o reintentar según configuración. | RF-11/39 |
| HU-34 | Evaluar y mejorar contenido. | Si la capacidad está integrada, obtener sugerencias opcionales sin cambios ni aprobación automáticos; el usuario decide cuáles aplicar. | RF-40 |
| HU-35 | Adaptar un diseño a otro formato. | Duplicar/adaptar una composición compatible, conservar elementos válidos y revisar ajustes de lienzo, tiempos y disposición antes de renderizar. | RF-42 |
| HU-36 | Medir productividad. | Registrar trabajo activo, tiempos, correcciones, reutilización y costos de un flujo representativo; comparar con el equivalente manual y evaluar calidad. | RF-41; RNF-02 |
| HU-37 | Conservar compatibilidad de composiciones. | Abrir esquemas admitidos; migrar borradores mediante validación, preservar versiones históricas e informar incompatibilidades. | RF-07; RNF-14 |
| HU-38 | Editar desde una pantalla táctil. | Crear, seleccionar y modificar elementos, reproducir, importar y exportar mediante controles adaptados a un navegador móvil compatible, conservando la composición y la calidad objetivo. | RF-43/45; RNF-17/18 |
| HU-39 | Continuar trabajo desde distintos dispositivos. | En cloud, recuperar borradores guardados y detectar cambios concurrentes; informar conflictos y conservar trabajo recuperable. | RF-44; RN-48 |
| HU-40 | Continuar procesamiento al cerrar el navegador. | Iniciar un trabajo autorizado en cloud, desconectar el navegador y recuperar su estado y resultados al regresar; sin depender de la PC personal. | RF-46; RN-49 |

### Historias de usuario del centro de operaciones

| ID | Historia | Aceptación | Trazabilidad |
| --- | --- | --- | --- |
| HU-41 | Consultar el trabajo pendiente y retomar producciones. | Inicio muestra datos reales del proyecto o ámbito seleccionado y permite abrir una producción, borrador, trabajo o resultado disponible. | RF-47 |
| HU-42 | Personalizar Inicio para evitar sobrecarga visual. | Mostrar, ocultar y reordenar módulos; conservar preferencias al reabrir y restaurar la distribución predeterminada sin modificar los datos. | RF-48; RN-51; RNF-20 |
| HU-43 | Organizar el calendario editorial. | Registrar contenido pasado y futuro, distinguir planificación de publicación efectiva, filtrar por contexto y abrir producciones relacionadas. Admitir varias distribuciones de una misma producción. | RF-49; RN-52/53 |
| HU-44 | Evaluar productividad y rendimiento de contenido. | Consultar indicadores internos y externos disponibles con períodos comparables, filtros, procedencia y acceso a los registros relacionados. | RF-50–52; RN-54/55 |
| HU-45 | Evaluar resultados comerciales. | Consultar contactos, clics, conversiones, ventas, comisiones y costos cuando existan datos; distinguir resultados atribuibles de agregados sin atribución demostrable. | RF-51/52; RN-56 |
| HU-46 | Recibir avisos relevantes. | Mostrar condiciones verificables de planificación, producción, integración o rendimiento, distinguir gravedad y permitir gestionar los avisos. | RF-53; RN-57 |
| HU-47 | Obtener asistencia estratégica y distribuir contenido opcionalmente. | Cuando las capacidades estén disponibles, consultar recomendaciones fundamentadas y autorizar expresamente operaciones externas; conservar control humano y alternativas manuales. | RF-54/55; RN-58/59 |

Estas historias completan la visión objetivo; las tareas de cada entrega especificarán criterios detallados por capacidad y formato, sin imponer la implementación íntegra de funciones avanzadas en v0.2.

#### Escenarios transversales

Eliminación activa: dado un recurso bloqueado por un trabajo, al solicitar eliminar se rechaza temporalmente; al terminar el proceso se puede volver a intentar. Gasto: dado un proveedor pago, no se ejecuta sin autorización explícita. Fallo: una generación fallida no invalida la versión anterior aprobada. Vista previa: dado un borrador con recursos compatibles, al cambiar un elemento se actualiza la representación editable sin renderizar la publicación definitiva. Lote: dado un conjunto de piezas de un formato, solo se renderizan las seleccionadas cuando el usuario inicia la operación. Si una pieza falla, se aplica la política del lote sin destruir resultados válidos.

<a id="sec-07"></a>

## 07–08 — Dominio Y Uml

### Modelo de clases: producción

[Modelo conceptual de clases de producción](diagrams/production-class-model.md)

#### Responsabilidades y límites

Project agrupa contenido y contexto. Publication conserva el plan editorial; Campaign y Series agrupan contenido relacionado de manera opcional. Production identifica una pieza de un formato; ProductionBatch agrupa producciones homogéneas con configuración compartida. ProductionDraft contiene CompositionDocument editable y revisión; ProductionVersion conserva el snapshot exacto. Output identifica archivos finales con orden e integridad; Review y Export referencian el resultado exacto, no el borrador. El clic de renderizado autoriza un snapshot, sin crear una etapa formal de aprobación previa.

BrandProfile y CreativeContext pueden implementarse como objetos de valor embebidos (JSONB). CreativeProfile conserva referencias y preferencias reutilizables. Template y TemplateVersion representan configuraciones reutilizables visuales o programadas según su tipo; los descriptores programados iniciales pueden permanecer en código versionado. La relación padre de versión es opcional y pertenece a la misma producción. La actualización de una plantilla no modifica composiciones independientes.

UML conceptual de clases y multiplicidades; atributos abreviados. Los detalles de tipos y métodos se definirán al implementar los casos de uso.

#### Modelo de composición común

CompositionDocument incluye versión de esquema, formato, dimensiones y perfil temporal cuando corresponda, escenas o páginas ordenadas, capas de elementos con identificadores estables, pistas globales, referencias a recursos y configuración de salida. Cada elemento declara tipo y propiedades compatibles: transformación, apariencia, tipografía, duración, animación, audio, agrupación o máscara cuando se implementen, zona segura y variables. El editor y los adaptadores de render comparten la interpretación del documento; no se almacena código ejecutable generado por IA como composición.

Las escenas determinan la estructura y duración total de las composiciones temporales; las páginas organizan las composiciones estáticas. Las pistas globales permiten intervalos independientes que atraviesan escenas. Una página estática no exige duración ni FPS. Las coordenadas, unidades temporales, orden de capas, interpolación, mezcla y capacidades se precisarán en los contratos de cada entrega; se mantiene el sistema de referencia del lienzo definido para zonas seguras. El frontend puede aplicar operaciones de edición y mantener historial de sesión; el backend valida la composición, sus referencias y la revisión persistida.

Diagrama conceptual abreviado; las cardinalidades de composición dependen del formato válido y las relaciones de persistencia se precisarán por módulo. Una producción puede reutilizar una plantilla sin depender de su existencia futura.

##### Contrato común implementado

El contrato CompositionDocument está implementado en `packages/contracts` mediante esquemas Zod estrictos y tipos TypeScript compartidos. La versión inicial admite `schemaVersion: 1` y distingue las modalidades STATIC y TEMPORAL.

Los documentos estáticos contienen páginas ordenadas y salida PNG; admiten historias y carruseles. Los temporales contienen escenas ordenadas, FPS, pistas globales y salida MP4; admiten reels e historias animadas.

Las coordenadas y dimensiones de elementos se expresan en píxeles del lienzo. Los tiempos se expresan en milisegundos enteros seguros. El orden de los arrays determina la secuencia y superposición. La duración total temporal se deriva de las escenas consecutivas.

El modelo admite texto, imágenes, formas, video, audio, subtítulos semánticos y superposiciones globales.

La edición temporal utiliza las pistas globales como representación habitual de elementos visuales, audio y subtítulos. Las capas visuales locales de borradores anteriores se convierten mediante una operación compartida y validada al inicializar la sesión de edición.

Las escenas pueden modificarse sin trasladar automáticamente los intervalos globales. La reducción de la duración total se restringe cuando compromete elementos existentes. El editor evita solapamientos dentro de una misma pista visual o de audio durante sus operaciones de edición.

La organización global conserva el contrato compartido, los recursos y las referencias existentes, sin introducir una migración física de PostgreSQL. Las referencias multimedia identifican archivos gestionados y preservan metadatos sin incorporar rutas físicas. Las zonas seguras conservan márgenes proporcionales y políticas opcionales por elemento o estilo de subtítulos.

La validación estructural y semántica interna comprende identificadores, compatibilidad de modalidades, referencias multimedia, tipos de recursos, límites temporales, recortes y márgenes. No acredita disponibilidad física, autorización, compatibilidad de motores ni fidelidad audiovisual.

Las propiedades avanzadas de animación, transiciones, interpolación, agrupación, máscaras y variables permanecen previstas para entregas posteriores. La persistencia JSONB de borradores y el control de revisión están implementados. La recuperación de conflictos desde el editor está implementada mediante estrategias explícitas que conservan cambios locales o recuperan la revisión remota. Los snapshots históricos y la migración entre versiones de documentos permanecen pendientes.

El contrato concreto, sus convenciones y las pruebas se documentan en [@kinetik/contracts](../packages/contracts/README.md).

### Modelo de clases: recursos y ejecución

[Modelo conceptual de clases de recursos y ejecución](diagrams/resource-class-model.md)

#### Identidad y procedencia

MediaAsset es el registro lógico; AssetFile identifica bytes específicos. Un recurso utilizable tiene al menos un archivo, pero el registro histórico puede conservarse sin bytes. AssetUsage conserva el contexto de uso y ExecutionFile registra entradas/salidas de una ejecución. ToolExecution puede existir sin ProductionJob si se ejecutó como herramienta independiente.

GenerationConfig es editable e independiente. Su vínculo con un recurso no sustituye el snapshot de ejecución. ToolExecution conserva parámetros y versión, puede referenciar otra ejecución reutilizada y mantiene estado técnico separado de evaluación creativa.

Las relaciones hacia Project son opcionales para recursos/configuraciones globales. Las referencias históricas hacia archivos son anulables.

WorkflowDefinition describe etapas, dependencias y opciones admitidas; BatchExecution y ProductionJob coordinan operaciones individuales de un lote o generación, sin exigir un worker autónomo inicial. ProviderCapability y ModelDescriptor declaran capacidades, parámetros y disponibilidad; ToolExecution registra la identidad y el contexto efectivos de la operación. Los nombres son conceptuales y no obligan a crear clases o tablas separadas para cada concepto.

<a id="sec-08"></a>

## 09 — Comportamiento

### Actividad de producción y revisión

[Actividad de producción individual y por lotes](diagrams/production-activity.md)

El flujo normal se basa en la preparación y previsualización editable antes de renderizar. No existe una aprobación previa separada obligatoria. El usuario decide cuándo generar la composición seleccionada. Los recursos intermedios pueden prepararse antes, dentro de su autorización. Un trabajo fallido no elimina una versión anterior válida.

En un lote, la preparación puede completarse para todas las piezas antes de editarlas; cada una conserva su composición independiente. Los trabajos definitivos de las piezas seleccionadas se programan secuencialmente. La aplicación informa el progreso y permite volver al editor, reintentar fallos o continuar las piezas independientes conforme a la política del lote.

### Secuencia: generación y cancelación

[Secuencia de generación, seguimiento y cancelación](diagrams/generation-sequence.md)

#### Flujo normal y alternativa

Tras mostrar la vista previa, la API recibe una orden explícita de generación con la revisión del borrador seleccionada. Valida el contrato, referencias y compatibilidad, captura snapshot, reserva la ejecución o registra trabajos pendientes autorizados cuando exista cola de lote, y responde 202. El coordinador de NestJS ejecuta procesos externos fuera del hilo de atención HTTP, valida salidas, persiste metadatos y registra COMPLETED; el usuario consulta estado mediante polling. La respuesta 202 no significa finalización. Si hay un error, registrar FAILED con detalle técnico y mensaje comprensible. No sustituir entradas ni modificar el snapshot durante la ejecución.

#### Eliminación y reutilización

La eliminación primero verifica la reserva activa y las referencias de borradores, solicita confirmación y registra intención de borrar. Coordina cambios de BD y almacenamiento, dejando snapshots históricos. En reutilización se verifica existencia, integridad y compatibilidad antes de saltar una etapa. No se reutiliza solo porque el nombre coincida.

Una solicitud de cancelación debe distinguir trabajos pendientes de activos: los pendientes pueden cancelarse sin iniciar procesos; para los activos verificar terminación efectiva antes de liberar recursos. Si la operación externa no admite cancelación, informar la limitación y no declarar detenido un trabajo que continúa; conservar el control sobre resultados y costos según la capacidad del proveedor.

### Estados de trabajo y revisión

[Estados técnicos de trabajo](diagrams/job-states.md)

Los estados terminales no se reabren. El nuevo intento registra un nuevo trabajo, vinculado a su versión/configuración. La solicitud de cancelación puede registrarse separadamente hasta confirmar que el proceso terminó. La reconciliación tras reinicio debe evitar dejar procesos huérfanos o liberar recursos en uso. El estado de un lote se deriva de sus trabajos y de su política de ejecución; pausa, espera de intervención y progreso agregado son conceptos de orquestación, no sustituyen los estados técnicos de cada trabajo.

[Revisión de producción y evaluación de configuraciones](diagrams/review-states.md)

Configuración: puede existir no probada. Producción: borrador previsualizable, acción de generación, resultado técnicamente válido y revisión creativa. La revisión previa es la experiencia de edición, no un estado de aprobación obligatorio. Confirmar el resultado puede integrarse en exportar. Modificar una configuración aprobada crea una variante evaluable y no altera la evidencia anterior. Las notas son opcionales.

#### Invariantes de aprobación

Se confirma el conjunto exacto de outputs, identificados por versión, orden y hash; la confirmación puede registrarse al exportar. Si se cambia el resultado, obtener una nueva versión y comprobarla; no modificar en sitio. El esquema físico deberá vincular ejecución final y outputs inequívocamente. La versión autorizada para render conserva la revisión del borrador y sus entradas efectivas; los cambios posteriores no la alteran.

<a id="sec-09"></a>

## 10 — Datos

### Modelo entidad–relación: contenido

PostgreSQL relacional, identificadores UUID, fechas TIMESTAMPTZ y JSONB para composiciones, contexto y configuraciones flexibles. Las 16 tablas de la línea base se conservan conceptualmente y se amplían por necesidad funcional. Las migraciones fijarán los tipos, restricciones e índices definitivos; no se presupone que todos los conceptos requieran una tabla separada ni que se implementen ahora.

| Tabla | Campos principales |
| --- | --- |
| projects | id PK; name; description; niche opcional; brand_config, creative_context JSONB; status; timestamps |
| buyer_personas | id PK; project_id FK; name; profile; pain_points/goals/objections JSONB; active |
| publications | id PK; project_id FK; buyer_persona_id FK nullable; relaciones opcionales a campaña/serie; title; topic; objective; copy_type; hook; script; copy; cta; hashtags/context JSONB; scheduled_at; timestamps |
| productions | id PK; project_id FK; publication_id FK nullable; batch_id opcional; name; content_type; timestamps |
| production_drafts | id PK; production_id FK UNIQUE; based_on_version_id nullable; composition JSONB con schema_version; revision; timestamps |
| production_versions | id PK; production_id FK; version_number; parent_id nullable; source_template/version opcional; draft_revision; config_snapshot JSONB versionado; hash; timestamps |
| production_outputs | id PK; version_id FK; storage_key; mime; size; checksum; order_index; metadata JSONB |
| reviews | id PK; version_id FK; status; notes; reviewed_at |
| exports | id PK; version_id FK; format; options JSONB; destination; status; created_at |

[Modelo entidad–relación conceptual de contenido](diagrams/content-er-model.md)

El diagrama utiliza cardinalidades entidad–relación para representar las asociaciones obligatorias y opcionales; las relaciones nuevas son conceptuales. Unicidad (production_id, version_number) y (version_id, order_index). Las nuevas relaciones se precisarán en la actualización del modelo conceptual y las migraciones por módulo. Para cloud, incorporar el modelo de identidad, membresía y autorización antes de desplegar; no asumir que el identificador de proyecto por sí solo constituye control de acceso.

### Estado del esquema físico

Las tablas funcionales `projects`, `productions`, `production_drafts`, `media_assets`, `asset_files` y `production_resources` están implementadas.

Productions contiene los campos `id`, `project_id`, `name`, `content_type`, `created_at` y `updated_at`. El proyecto asociado es obligatorio y la clave foránea utiliza `ON DELETE RESTRICT`.

Los tipos admitidos son REEL, STORY y CAROUSEL. La creación y el cambio de nombre requieren un proyecto activo; las consultas de producciones existentes de proyectos archivados permanecen disponibles.

La migración `1796735291529-CreateProductions.js` incorpora restricciones de nombre, tipo, fechas e integridad relacional, además de un índice sobre `project_id`.

ProductionDraft contiene `production_id`, `composition`, `revision`, `created_at` y `updated_at`. La relación con Production es de cero o un borrador por producción; `production_id` es clave primaria y foránea con ON DELETE RESTRICT.

La migración `1796772900000-CreateProductionDrafts.js` incorpora almacenamiento JSONB, restricciones de revisión positiva, documento JSON de tipo objeto y coherencia de fechas. La aplicación valida el contrato de composición y la compatibilidad con el tipo de producción.

La creación es explícita. Las actualizaciones reemplazan el documento completo, incrementan su revisión y condicionan la escritura a la revisión esperada mediante una operación atómica de PostgreSQL. Las solicitudes incompatibles no sobrescriben el borrador.

ProductionResources representa la selección persistente de recursos de cada espacio de trabajo. La tabla `production_resources` utiliza una clave primaria compuesta por `production_id` y `asset_id`, registra `added_at` y conserva integridad referencial mediante claves foráneas con ON DELETE CASCADE.

La migración `1797252000000-CreateProductionResources.js` incorpora esta relación e inicializa las selecciones de borradores existentes a partir de referencias compatibles a recursos disponibles. Los contenidos nuevos comienzan con una selección vacía.

La selección multimedia es independiente de las referencias utilizadas en el documento de composición. Retirar una asociación del espacio de trabajo no elimina el archivo, no modifica el borrador y no incrementa su revisión.

Los restantes campos y entidades del modelo conceptual se incorporarán por unidad funcional. Consultar la [documentación de migraciones](../database/migrations/README.md).

### Modelo entidad–relación: medios y trabajos

| Tabla | Campos principales |
| --- | --- |
| generation_configs | id PK; project_id nullable; name; description; tool_key; provider_key/model_key cuando corresponda; parameters; creative_context; tags JSONB; timestamps |
| media_assets | id PK; project_id nullable; generation_config_id nullable; name; description; media_type; origin_type; saved_to_library; license_info |
| asset_files | id PK; asset_id FK; storage_key UNIQUE; file_name; mime; size; checksum; technical_metadata JSONB |
| asset_usages | id PK; version_id FK; asset_file_id nullable; purpose; original_metadata; config_snapshot JSONB; used_at |
| production_jobs | id PK; version_id FK; referencia opcional a ejecución de lote; status; progress; error; timestamps |
| tool_executions | id PK; job_id nullable; generation_config_id nullable; tool_key; provider_key; model_key opcional; provider_version; config_snapshot; input_hash; status; reused_from nullable; review_status; notes; error; timestamps |
| execution_files | id PK; execution_id FK; asset_file_id nullable; direction INPUT/OUTPUT; purpose; original_metadata JSONB |

[Modelo entidad–relación conceptual de medios y trabajos](diagrams/media-er-model.md)

ON DELETE SET NULL en referencias históricas a archivos y configuraciones editables. Nunca cascada desde biblioteca hacia outputs. Validar referencias JSON de borradores. En diseño físico agregar mecanismo inequívoco de identificación de ejecución final, evaluación de configuración y recuperación de borrado.

### Ampliaciones conceptuales por capacidad

| Concepto | Datos y relaciones que deben resolverse |
| --- | --- |
| Campañas y series | Identidad, proyecto, contexto opcional y asociaciones de publicaciones/producciones. Definir cardinalidades y precedencia de contexto cuando se implemente. |
| Lotes y ejecuciones de lote | Proyecto, formato, configuración compartida, miembros, revisiones seleccionadas, política de errores, orden, estados y autorizaciones. |
| Plantillas y versiones | Tipo, origen, esquema, composición o descriptor, variables, dependencias, ámbito y versiones; referencias históricas anulables cuando se elimina el origen. |
| Perfiles creativos | Proyecto o ámbito global, referencias a medios, estilo, voz, instrucciones y configuración compatible; autorización de reutilización cuando corresponda. |
| Flujos configurables | Definición versionada de operaciones admitidas, dependencias, opciones, entradas/salidas y puntos de intervención; snapshot de ejecución. |
| Preferencias y capacidades de proveedores | Modelo, proveedor, capacidad y parámetros admitidos; preferencias globales/proyecto/operación; referencias a credenciales gestionadas por separado, sin exponer su valor. |
| Autorización y métricas | Alcance de operaciones, límites de consumo, costos conocidos, revisiones concretas, tiempos y mediciones; registros sin secretos. |
| Identidad y acceso cloud | Usuarios, sesiones y permisos por ámbito, propiedad o membresía de proyectos, recursos y trabajos; decidir modelo físico e integración de identidad antes del acceso remoto. |
| Almacenamiento y ejecución cloud | Identificadores lógicos de objetos, metadatos de transferencia, integridad, referencias a ejecución y estados durables; no guardar URLs temporales ni rutas absolutas de equipo como identidad del recurso. |

#### Datos conceptuales del centro de operaciones

| Concepto | Responsabilidad |
| --- | --- |
| Preferencias de dashboard | Identificadores de módulos, visibilidad, orden, configuración y filtros pertinentes. Persistencia inicial en el navegador; evaluar persistencia por usuario y sincronización multidispositivo al incorporar identidad. |
| Distribución de contenido | Proyecto, publicación editorial y producción o versión relacionada cuando corresponda, plataforma, cuenta, estado, fecha prevista, fecha efectiva, identificador externo y enlace. |
| Métricas y observaciones | Fuente, ámbito, distribución o agregado, indicador, unidad, período, valor, moneda cuando corresponda, fecha de observación y procedencia. |
| Atribución comercial | Relaciones verificables entre campañas, distribuciones, clics, contactos, conversiones y ventas; mecanismos de seguimiento, incertidumbre y resultados no atribuibles. |
| Alertas | Tipo, condición, ámbito, gravedad, evidencia, estado, fecha y preferencias de notificación o aplazamiento. |
| Integraciones | Proveedor, cuenta autorizada, capacidades, permisos, estado de sincronización, última actualización, errores y referencias seguras a credenciales. |

El calendario utiliza los registros editoriales y de distribución; no constituye una copia independiente de sus datos. Las estructuras son conceptuales y se precisarán cuando se implemente cada capacidad.

No se crean tablas físicas por anticipado. Se decidirá entre entidades y valores JSONB según las relaciones, restricciones y consultas de cada funcionalidad. Los documentos JSONB de composición y configuración tendrán validación de esquema, versión explícita y mecanismos de migración comprobables. Mantener referencias de recursos y restricciones importantes en el modelo relacional o en mecanismos de integridad verificables.

### Persistencia, integridad y almacenamiento

#### Restricciones y consultas

Validar pertenencia al mismo proyecto de buyer persona, publicación, producción, campaña/serie y lote; validar formato homogéneo del lote. Claves foráneas, índices de FKs y búsquedas según consultas. Hash no necesariamente único. Restricción de versión y orden; borrador único, revisión para evitar pérdida de cambios concurrentes y validación de referencias JSON. No usar synchronize=true; migraciones TypeORM desde el inicio, con reversión cuando sea segura y estrategia documentada para cambios de datos. Las migraciones de esquema de BD son distintas de las migraciones de documentos de composición.

#### Almacenamiento fuera de la base de datos

| Ruta configurable | Contenido |
| --- | --- |
| kinetik-data/library/ | Copias gestionadas de imágenes, videos, audio, animaciones y otros recursos reutilizables. |
| kinetik-data/productions/{id}/{version}/ | Archivos finales autónomos e inmutables tras aprobación. |
| kinetik-data/intermediate/ | Resultados intermedios reutilizables si existen y son compatibles. |
| kinetik-data/temporary/ | Archivos de trabajo, borrado seguro tras finalización. |
| kinetik-data/models/ | Modelos administrados directamente; respetar cachés nativas cuando corresponda. |
| kinetik-data/logs/ y exports/ | Logs técnicos y copias de exportación. |

Los recursos de uso exclusivo de un borrador se almacenarán en ubicaciones gestionadas y asociadas a la producción, sin exigir alta en biblioteca. Las rutas definitivas y políticas de limpieza se definirán con los módulos de archivos y borradores; nunca usar el archivo original externo como única copia gestionada.

PostgreSQL conserva su propio directorio de datos. No almacenar binarios pesados dentro de la BD. Separar datos reales del repositorio y del entorno de pruebas. Los respaldos requieren tanto base de datos como archivos, con consistencia documentada. En cloud, usar PostgreSQL compatible con las migraciones TypeORM y almacenamiento durable de objetos o equivalente, con permisos, integridad y recuperación verificables. Las rutas de la tabla son la organización local de referencia, no un requisito de rutas físicas en cloud. Separar credenciales y configuración por despliegue; el modelo de dominio utiliza claves lógicas independientes del proveedor. Validar cargas/descargas y reintentos, y emplear accesos temporales autorizados cuando corresponda. El almacenamiento efímero del proceso de render no sustituye el almacenamiento durable.

#### Edición y borrado seguro

Importar a una ubicación contenida; comprobar hash; registrar nueva identidad. Al sustituir, conservar snapshots y permitir eliminar los bytes anteriores. Si hay referencias históricas, mantener metadatos con referencia nula. Coordinar reserva/bloqueo, intención persistida y reconciliación almacenamiento/BD; no prometer atomicidad entre sistemas. En cloud, aplicar autorización al acceso y borrado de objetos y verificar limpieza de archivos temporales y cargas incompletas.

#### Reutilización

Clave de etapa = hash de entradas normalizadas, parámetros relevantes, identidad/hash de archivos y versión del proveedor. Verificar salida y registrar reutilización. Eliminar resultados intermedios puede requerir regeneración; el final aprobado sigue autónomo.

<a id="sec-10"></a>

## 11 — Arquitectura

### Monolito modular y dependencias

[Arquitectura lógica y dependencias](diagrams/architecture.md)

Las capas de presentación y aplicación coordinan casos de uso. El dominio no depende de NestJS, TypeORM ni binarios. Infraestructura implementa puertos; la composición de dependencias se realiza mediante DI. El diagrama distingue dependencia conceptual e interacción en ejecución.

Vista de responsabilidades e interacción, no de dependencias directas entre capas. El editor y el renderizador comparten el contrato de composición y la interpretación de propiedades; los adaptadores traducen a los motores admitidos. La persistencia y los archivos no dependen del proveedor elegido.

| Módulo | Responsabilidad |
| --- | --- |
| Projects / Content | Proyectos, marca, contexto, personas, publicaciones, campañas, series e importación. |
| Production / Processing | Composiciones, borradores, versiones, previsualización, lotes, orquestación, etapas, trabajos y cancelación. |
| Library / Configurations | Archivos, validación, metadatos, plantillas, perfiles creativos, configuraciones y reutilización. |
| Tools / Delivery | Registro de capacidades, adaptadores multimedia/IA, disponibilidad, diagnóstico, revisión del resultado y exportación. |

Patrones: Repository, Adapter, Strategy, DI; Facade solo cuando simplifique. Sin CQRS, microservicios, Redis, Kubernetes ni plugins dinámicos para el MVP. Mantener separada la coordinación de ejecuciones de la lógica HTTP y del dominio para poder extraer un worker independiente si las necesidades reales lo justifican. Implementar módulos y paquetes compartidos por unidades funcionales, no construir todo el esquema de dominio por anticipado.

### Portabilidad y despliegue autónomo

Separar responsabilidades de almacenamiento y ejecución mediante puertos y adaptadores incorporados por necesidad funcional. El adaptador inicial de almacenamiento usa el sistema de archivos local; un futuro adaptador cloud utilizará almacenamiento durable de objetos o equivalente. Los contratos gestionan identificadores, metadatos, lectura/escritura, integridad y eliminación, sin exponer rutas físicas a la interfaz. La coordinación de trabajos depende de capacidades de ejecución, no de comandos de Windows en el dominio. Mantener los detalles de procesos, temporales, binarios y modelos en infraestructura.

[Modalidades de despliegue local y cloud](diagrams/deployment.md)

Los dos despliegues comparten código y contratos, no una dependencia operativa entre instalaciones. El navegador puede editar y previsualizar mediante capacidades del dispositivo; el procesamiento definitivo se coordina por el entorno correspondiente, sin obligar al celular a ejecutar modelos pesados ni exigir una PC personal encendida. En cloud, los trabajos y sus estados deben persistir y desacoplarse del ciclo de vida de una petición HTTP y de la sesión del navegador. Evaluar procesos/servicios persistentes o workers remotos cuando se definan los límites del alojamiento; no asumir que una función serverless breve sirve para renderizar lotes. Validar compatibilidad de binarios, fuentes, modelos, sistema operativo, temporales, recursos y seguridad antes de seleccionar infraestructura.

El frontend mantiene una API configurable y contratos compartidos; evitar dependencias del navegador respecto de rutas locales, puertos fijos de producción o secretos. En cloud, diseñar autenticación, autorización, sesiones, HTTPS, políticas de acceso a recursos, protección contra abuso y límites de carga. La instalación local continúa restringida a localhost. No implementar proveedores concretos, servicios adicionales ni una arquitectura distribuida por anticipado.

### Procesamiento y API REST

#### Ejecución secuencial

API valida y reserva una operación pesada; responde 202 con jobId. Inicialmente NestJS coordina procesos externos locales y adaptadores sin servicio worker independiente; las etapas pesadas no bloquean la atención HTTP. Polling de estado, progreso real cuando medible, control de cancelación y procesos descendientes en Windows. Al incorporar lotes, persistir sus trabajos pendientes y snapshots autorizados; ejecutar secuencialmente, con idempotencia, prioridades, política de fallos y reanudación explícita. No reiniciar operaciones pagas ni transferencias privadas sin autorización vigente. En cloud, la coordinación y ejecución tendrán persistencia durable e independencia del navegador; una desconexión del cliente no cancela por sí sola un trabajo autorizado. La concurrencia se definirá por capacidad y presupuesto, manteniendo inicialmente el límite pesado acordado hasta validación.

| Ruta implementada o conceptual | Responsabilidad |
| --- | --- |
| GET/POST /projects | Listar/crear proyectos. Implementado. |
| GET /projects/:id | Consultar proyecto. Implementado. |
| GET/POST /productions | Listar/crear producciones. Implementado. |
| GET /productions?projectId=UUID | Filtrar por proyecto. Implementado. |
| GET/PATCH /productions/:id | Consultar y cambiar nombre. Implementado. |
| POST /publications/import | Validar y confirmar importación (contrato por definir). |
| POST /productions/:id/draft | Crear el borrador inicial. Implementado. |
| GET /productions/:id/draft | Recuperar el borrador persistido. Implementado. |
| PUT /productions/:id/draft | Guardar revisión del borrador y validar concurrencia. Implementado. |
| POST /productions/:id/generate | Autorizar render de la revisión seleccionada, devolver 202 o error de ocupado/incompatibilidad. |
| GET /jobs/:id; POST /jobs/:id/cancel | Estado y solicitud de cancelación. |
| GET/POST /assets; DELETE /assets/:id | Importación y validación de recursos, biblioteca y borrado validado. Implementado. |
| GET /productions/:id/resources | Recuperar la selección multimedia persistente. Implementado. |
| POST /productions/:id/resources | Incorporar uno o varios recursos compatibles al espacio de trabajo. Implementado. |
| DELETE /productions/:id/resources/:assetId | Retirar exclusivamente la asociación del espacio de trabajo. Implementado. |
| GET/POST /configurations | Configuraciones independientes. |
| POST /tools/:key/execute | Ejecutar operación independiente. |
| POST /versions/:id/reviews; /exports | Revisar y exportar resultados exactos. |
| GET/POST /batches; POST /batches/:id/generate | Preparar lotes, seleccionar revisiones y programar trabajos explícitos. |
| POST /batches/:id/cancel; /resume | Cancelar o reanudar operaciones pendientes conforme a su estado y autorización. |
| GET/POST /templates; /workflows | Gestionar plantillas y flujos compatibles cuando estén implementados. |
| GET /providers/capabilities | Consultar disponibilidad, modelos, parámetros y restricciones reales. |

#### Contratos y seguridad

Zod valida solicitudes y parámetros de herramientas, no sustituye reglas de negocio ni restricciones SQL. Usar Axios centralizado con TanStack Query; estados de servidor no duplicados en Zustand. API local restringida a localhost; en cloud, autenticación y autorización verificadas en servidor, HTTPS, sesiones seguras, control de origen y protección contra solicitudes abusivas según diseño. Rutas de archivos contenidas, evitar shell y argumentos arbitrarios, límites de importación, sanitización de SVG/HTML no confiable, errores estructurados y logs sin secretos. Los contratos versionados de composición, variables y resultados estructurados se validan también al persistir e importar. Las credenciales se gestionan fuera de las configuraciones exportables. La autorización de una operación concreta delimita sus entradas, proveedor, contexto y presupuesto aplicables. No ejecutar código arbitrario generado por modelos.

Las rutas no identificadas como implementadas son conceptuales y provisionales. Consultar los contratos HTTP vigentes en el README del backend. Los endpoints de autenticación, sesión y transferencia cloud se definirán al implementar ese despliegue. Definir códigos 400/404/409/422 según caso, manejo de idempotencia y concurrencia, y OpenAPI consistente con Zod durante desarrollo.

### Repositorio, instalación y launcher

| Directorio | Contenido |
| --- | --- |
| apps/web | React, interfaz y navegación. |
| apps/api | NestJS, casos de uso y persistencia. |
| packages/contracts | Zod y tipos compartidos. |
| packages/media-core | Modelo de composición y utilidades multimedia compartidas cuando se necesiten; adaptadores desacoplados según ámbito. |
| poc | CLI y experimentos mínimos independientes; conservar la línea base validada. |
| database/migrations; docs | Migraciones y documentación/ADR/diagramas. |
| scripts; tests; .github | Automatización, pruebas transversales, CI cuando corresponda. |

pnpm Workspaces, un lockfile, Node compatible con los paquetes, dependencias declaradas por paquete, .env.example, no node_modules ni datos privados en Git. Crear carpetas conforme se necesiten. La base web ya dispone de comandos de desarrollo, validación y migración; consultar los README y manifiestos vigentes para los scripts exactos.

### Organización del código y las pruebas

Cada aplicación o paquete del monorepositorio mantendrá su código funcional en `src/` y sus pruebas en `tests/`. Los directorios de pruebas conservarán los nombres de los módulos del código fuente para facilitar su localización.

Las pruebas se clasificarán en `unit/`, `integration/`, `browser/`, `e2e/` o `performance/`, según corresponda. Los directorios se crearán únicamente cuando sean necesarios.

Las pruebas transversales que involucren varias aplicaciones o paquetes podrán ubicarse en `tests/` en la raíz del monorepositorio. No se requiere un paquete independiente para las pruebas de cada módulo.

La organización aplicada durante la POC se documenta en la [guía y catálogo de pruebas](../poc/tests/README.md).

#### Estado de la base de aplicación

La base integrada en main mediante PR #2 (79f2119) contiene `apps/api` (NestJS, configuración de entorno, TypeORM/PostgreSQL y comprobación de salud de la base) y `apps/web` (React/Vite, navegación inicial, tema persistente, cliente HTTP y monitoreo de salud). La base de desarrollo y la de pruebas están separadas; existen comandos de migración y validación. El módulo inicial de Projects incorpora dominio, repositorio, casos de uso, API REST, persistencia TypeORM, migración PostgreSQL y workspace web. El paquete `packages/contracts` contiene los contratos Zod compartidos de Projects, Productions y Composition.

Productions incorpora dominio, casos de uso, repositorio, API REST, persistencia PostgreSQL y workspace web para gestionar registros de reel, historia y carrusel.

El frontend incorpora integración entre ambos módulos, filtros de proyecto, selección persistente, navegación contextual, marca enlazada a Inicio y un sistema de diseño semántico compartido.

ProductionDraft incorpora contratos compartidos, entidad de dominio, repositorio TypeORM, migración PostgreSQL, casos de uso y endpoints REST de creación, consulta y actualización. El control optimista evita sobrescrituras silenciosas y la escritura requiere un proyecto activo. La consulta de borradores archivados permanece disponible.

Estas capacidades satisfacen parcialmente RF-01, RF-05, RF-07 y RF-28, así como la detección de conflictos prevista en RN-48. La evidencia histórica de estas unidades no acreditaba todavía la recuperación de cambios desde el frontend, incorporada posteriormente en la issue #15. La generación y la exportación multimedia permanecen pendientes.

La validación histórica de cierre de Projects comprendió 337 pruebas automatizadas.

La validación integral histórica de cierre de Productions del 8 de diciembre de 2026 aprobó 590 pruebas automatizadas.

La implementación del modelo común de composición incorpora 522 pruebas de contratos sin modificar las aplicaciones, dependencias, migraciones ni la POC.

La validación integral de cierre de código de Composition, ejecutada el 8 de diciembre de 2026 sobre el commit `4402a17`, aprobó 587 pruebas de contratos compartidos, 119 unitarias de API, 85 E2E de API, 133 de web y 188 de POC (1112 en total), además de las comprobaciones de formato, análisis estático, tipado y compilación correspondientes.

La compilación web mantiene la advertencia no bloqueante de tamaño de chunks: el JavaScript principal ocupa 567,04 kB minificados y 178,63 kB comprimidos con gzip. Se difiere su optimización y la investigación de las causas del incremento.

La validación local de ProductionDraft, realizada el 8 de diciembre de 2026, aprobó 651 pruebas de Contracts, 201 pruebas unitarias de API y 155 pruebas E2E de API. Se incorporaron 216 pruebas nuevas. El inventario acumulado de las suites de validación integral comprende 1328 casos; la ejecución integral de esta unidad se verificará mediante GitHub Actions.

La integración continua ejecuta las comprobaciones del monorepositorio y la verificación de integridad de la POC en pull requests hacia main, cambios en main y ejecuciones manuales. La prueba de cancelación exclusiva de Windows se omite en Linux. Las pruebas de navegador y las evaluaciones audiovisuales manuales permanecen fuera del workflow.

Las migraciones de Projects, Productions y ProductionDrafts están aplicadas en desarrollo y pruebas. La POC permanece intacta respecto de v0.1.0.

Las 24 pruebas históricas de navegador de la POC no se incluyen en esta ejecución integral.

#### Biblioteca multimedia: implementación de la issue #14

Resources incorpora contratos Zod compartidos, identidad lógica MediaAsset, identidad física AssetFile, repositorio TypeORM, almacenamiento local mediante claves portables, inspección con Sharp y FFprobe, servicios de aplicación, API REST y biblioteca web.

La migración de medios se encuentra aplicada en las bases de desarrollo y pruebas. El modelo físico actual comprende `media_assets` y `asset_files`, con un archivo por recurso, ámbitos global, proyecto y producción, restricciones de integridad relacional y conservación de metadatos históricos.

Las importaciones generan copias gestionadas y calculan SHA-256 durante la preparación del archivo. Se admite PNG, JPEG y WebP estático; MP4 H.264 con AAC opcional; MP3, WAV PCM compatible y M4A AAC. El límite predeterminado es de 512 MiB por archivo, configurable desde el backend. La interfaz consulta el límite efectivo antes de transmitir los bytes. No existe un límite independiente de duración audiovisual en la importación.

La entrega de contenido utiliza streaming y rangos HTTP. La biblioteca ofrece búsqueda, filtros por proyecto y tipo multimedia, selección, previsualización, metadatos técnicos y registro opcional de licencia y procedencia. El ámbito exclusivo de producción está disponible tanto en la API como en la biblioteca principal y el editor. La importación directa, la selección múltiple de recursos y la inserción compatible de imágenes y videos mediante clic y arrastre están implementadas.

La eliminación requiere consultar los borradores afectados y confirmar el impacto vigente. El ciclo AVAILABLE, DELETION_PENDING y DELETED permite registrar intención, reintentar fallos físicos y conservar información histórica. Se elimina definitivamente la copia gestionada y no el original externo. No se implementa todavía una papelera ni restauración de bytes eliminados.

La implementación satisface las capacidades iniciales de RF-15 y RF-16 y la eliminación confirmada de RF-18. La integración directa con el editor fue incorporada posteriormente en la issue #16. No completa todavía RF-17 en su totalidad, las reservas de archivos por trabajos activos ni RF-19, cuya independencia de salidas se validará con el renderizado y la exportación.

#### Evidencia de validación de Resources

La validación local del 9 de diciembre de 2026 corresponde al código registrado en el commit `e28939d`.

| Suite | Casos aprobados |
| --- | ---: |
| Contracts | 864 |
| API unitarias | 397 |
| API E2E | 251 |
| Web | 214 |
| Total ejecutado | 1726 |

El inventario acumulado de la validación integral comprende 1914 casos, incluidos los 188 casos de la POC. Se incorporaron 586 casos respecto de la línea base anterior de 1328. La POC no se volvió a ejecutar en esta validación específica; se verificó su integridad respecto de v0.1.0. La validación integral local del 9 de diciembre de 2026 aprobó los 1914 casos, sin fallos ni omisiones, incluida la prueba de cancelación de procesos de Windows. Las cuatro migraciones están aplicadas en desarrollo y pruebas. La ejecución del workflow de integración continua permanece pendiente.

La comprobación manual acreditó importación, previsualización y reproducción de imágenes, audio WAV y videos MP4, incluido un video de aproximadamente diez minutos y tamaño reportado de 459 MB. Se verificaron el límite efectivo configurable, la separación de contextos y la eliminación confirmada desde la interfaz.

La compilación web produjo 597,74 kB de JavaScript principal minificado y 185,48 kB comprimidos con gzip. Se conserva la advertencia no bloqueante de Vite y se difiere su optimización.

#### Limitaciones y mejoras derivadas

La inspección audiovisual no realiza una decodificación completa de todos los fotogramas. La reproducción depende de las capacidades del navegador. No se recalcula el hash en cada entrega de contenido. Las operaciones de almacenamiento contemplan compensaciones y reintentos, pero no un reconciliador general frente a interrupciones abruptas. No existen aún cuotas globales, reservas de trabajos activos ni miniaturas optimizadas.

Como mejoras propuestas para la biblioteca avanzada de v0.4.0, evaluar papelera y restauración conservando la identidad de los archivos, listado de eliminaciones pendientes, simplificación de controles de actualización, edición de metadatos y generación de recursos derivados mediante herramientas independientes.

El posicionamiento y la transformación visual se implementaron en la issue #16. El recorte temporal no destructivo de video y audio está implementado mediante los controles temporales de la issue #17. La extracción de fragmentos como archivos reutilizables y otras operaciones de conversión o compresión se abordarán mediante las herramientas independientes previstas. Estas propuestas no incorporan funcionalidades avanzadas adicionales como condición para cerrar la issue #14.

Estos resultados acreditan los comportamientos técnicos comprobados durante la issue #14, no el funcionamiento del editor ni la aceptación integral del MVP.

#### Editor visual compartido: implementación de la issue #15

La issue #15 incorpora la integración de borradores con el frontend y la estructura inicial del editor para los formatos REEL, STORY y CAROUSEL. Está integrada en main mediante el PR #29.

Se implementan composiciones iniciales, selección de modalidades de historia, estado transitorio de edición, carga y guardado manual de borradores, detección de cambios pendientes, recuperación de conflictos de revisión, protección de navegación y restricciones de edición.

La interfaz proporciona un lienzo proporcional con dimensiones configurables, formatos predefinidos, zoom continuo, selector cromático reutilizable, catálogo contextual de recursos, inspector de propiedades y selección de páginas, escenas y elementos existentes.

El rediseño incorpora workspaces compactos, formularios contextuales, tarjetas seleccionables, búsqueda y ordenamiento de contenidos y recursos, reproductores personalizados, navegación lateral plegable, edición mediante lápiz y panel inferior redimensionable.

Estas capacidades constituyen avances parciales de RF-07, RF-08 y RF-30, entre otros requisitos relacionados. No acreditan todavía la edición audiovisual completa ni la fidelidad entre vista previa y render.

#### Evidencia de validación del editor inicial

La validación web del 10 de diciembre de 2026 corresponde al código funcional del commit `fc9d5f4`.

| Comprobación | Resultado |
| --- | --- |
| Archivos de pruebas web | 22 aprobados |
| Pruebas web | 420 aprobadas de 420 |
| Formato y análisis estático | Correctos |
| Tipado y compilación web | Correctos |
| Comprobaciones Git del diff | Correctas |

Se realizaron comprobaciones visuales progresivas de los controles y distribuciones durante el desarrollo. Las pruebas de componentes no sustituyen la validación audiovisual real.

El bundle principal ocupa aproximadamente 750,07 kB minificados y 231,63 kB comprimidos con gzip. Se conserva la advertencia no bloqueante de Vite.

#### Validación integral de cierre de la issue #15

La validación integral local del 10 de diciembre de 2026, ejecutada sobre el commit `1239950` mediante `pnpm check`, aprobó las siguientes suites:

| Suite | Pruebas aprobadas |
| --- | ---: |
| Contracts | 864 |
| API unitarias | 397 |
| API E2E | 251 |
| Web | 420 |
| POC | 188 |
| Total | 2120 |

No se registraron pruebas fallidas ni omitidas. Se aprobaron las comprobaciones de formato, análisis estático, tipado, compilación y estado del repositorio correspondientes a cada paquete.

Se incorporaron 206 pruebas web respecto de la línea base integral de Resources, que comprendía 1914 casos.

La comprobación `pnpm git:check:poc` confirmó que el directorio de la POC permanece intacto respecto de v0.1.0.

Se mantiene la advertencia no bloqueante de Vite sobre el tamaño del bundle principal.

La validación local está aprobada. El PR #29 fue integrado el 11 de diciembre de 2026 mediante el commit `8b2c498`. GitHub Actions aprobó el Pull Request (ejecución 48769915526) y main después del merge (ejecución 48770518034). Las pruebas históricas de navegador y la aceptación audiovisual integral del MVP no forman parte de estas 2120 pruebas.

#### Editor visual: implementación de la issue #16

La edición visual compartida permite crear, duplicar, eliminar y reordenar escenas y páginas, incorporar textos, formas bidimensionales, imágenes y videos compatibles y modificar sus propiedades.

La manipulación directa incluye desplazamiento, redimensionamiento, rotación, ajuste de contenido multimedia y controles de posición mediante teclado. La geometría de composición permanece independiente del zoom y de las preferencias de interfaz.

La gestión de capas incorpora selección sincronizada, renombrado, orden de superposición, visibilidad, bloqueo, opacidad, duplicación y eliminación contextual. Las operaciones respetan las restricciones de escritura y se conservan mediante la persistencia de borradores existente.

El editor diferencia tres conceptos:

- Biblioteca: recursos disponibles y administrados según su ámbito.
- Espacio de trabajo: selección persistente de recursos para un contenido.
- Composición: elementos que utilizan efectivamente referencias multimedia.

La incorporación a la selección no agrega automáticamente elementos al lienzo. Retirar un recurso del panel no elimina sus referencias ni sus archivos. La eliminación física continúa protegida por el mecanismo de comprobación de impacto de la biblioteca principal.

Las operaciones REST de selección multimedia utilizan contratos Zod compartidos, validación de compatibilidad de ámbitos, restricciones sobre proyectos archivados y persistencia PostgreSQL. Las incorporaciones múltiples rechazan selecciones inválidas sin guardar parcialmente la operación. La retirada de asociaciones es idempotente.

La importación desde el editor permite elegir ámbito global, de proyecto o exclusivo del contenido. Si la transferencia del archivo finaliza correctamente pero falla su incorporación al espacio de trabajo, puede reintentarse la asociación sin transferir nuevamente los bytes.

#### Tipografías locales y consistencia geométrica

El catálogo incorpora 30 familias modernas mediante Fontsource y conserva la compatibilidad con nueve familias tradicionales. Se distribuyen 112 variantes tipográficas y sus licencias originales. Las versiones de las dependencias se fijan mediante el manifiesto y el lockfile.

El selector contextual proporciona búsqueda, representación de cada familia con su propia tipografía y restricciones según las variantes disponibles. Las fuentes locales se sirven desde la aplicación sin depender de servicios externos durante su utilización.

La carga de fuentes mediante la API document.fonts precede a las operaciones tipográficas que requieren recalcular dimensiones. Se descartan resultados asíncronos obsoletos y se conserva la tipografía anterior ante fallos de carga durante un cambio.

Las pruebas automatizadas simulan la disponibilidad de las fuentes y las mediciones geométricas del navegador. La comprobación visual complementa estas pruebas. La equivalencia entre el editor y el motor de renderizado definitivo permanece pendiente.

#### Validación integral de la issue #16

Validación local ejecutada el 15 de diciembre de 2026 sobre el commit funcional `53bb688`.

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 890 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 724 |
| Total de la aplicación | 2282 |

Se aprobaron los procedimientos validate:contracts, validate:api, validate:web, git:check:poc y git:check. La duración registrada fue de 2 minutos y 4 segundos.

El registro final confirma 724 pruebas web aprobadas en 26 archivos, incluidas 232 pruebas de EditorWorkspace. Los recuentos de Contracts y API corresponden al inventario acumulado de las validaciones anteriores; sus resúmenes individuales no se incluyen en el extracto final disponible.

La comprobación de integridad confirmó que la POC permanece intacta respecto de v0.1.0. Sus pruebas no se volvieron a ejecutar durante esta validación específica de aplicación.

La compilación web finalizó correctamente. El JavaScript principal alcanzó 866,83 kB minificados y 261,15 kB con gzip. El CSS alcanzó 289,36 kB y 55,28 kB con gzip. La advertencia de Vite permanece registrada como deuda técnica.

La issue #16 fue validada localmente e integrada posteriormente en main mediante el PR #30. Estos resultados no acreditan todavía la producción audiovisual completa, la fidelidad del render ni las metas de productividad del MVP.

#### Edición temporal multipista: implementación de la issue #17

El editor incorpora una línea de tiempo horizontal redimensionable, regla graduada, duración total, zoom temporal y ajuste a la escala de referencia.

La línea temporal muestra las escenas en la base, la música por encima y los subtítulos vinculados justo encima de la narración correspondiente. Las pistas visuales ocupan la parte superior. Una pista visual puede contener elementos de distintos tipos en intervalos independientes.

Las capacidades implementadas comprenden:

- Edición numérica y visual de la duración de escenas.
- Desplazamiento horizontal y reorganización vertical de elementos visuales y audio.
- Inserción de elementos visuales y audios en pistas compatibles.
- Creación de pistas según necesidad y eliminación automática de pistas visuales y de audio vacías.
- Recortes no destructivos con conservación de los archivos originales.
- Edición numérica de intervalos temporales.
- Administración contextual de pistas, nombres y estados de activación.
- Clasificación de audio en narración, música y efectos sonoros.
- Ajuste de ganancia individual de clips de audio.
- Representación temporal de bloques de subtítulos existentes.
- Normalización de borradores anteriores y validación de límites temporales.

La interfaz utiliza colores e iconos diferenciados y menús contextuales discretos. Las preferencias visuales no forman parte de los documentos multimedia.

La selección y representación de elementos en el lienzo todavía se basa en la escena activa. No constituye una evaluación audiovisual sincronizada en un instante exacto de reproducción.

El cabezal de reproducción, el desplazamiento temporal interactivo durante la vista previa, la reproducción sonora y visual sincronizada y la fidelidad de render permanecen pendientes.

#### Validación integral de la issue #17

Validación local completada el 16 de diciembre de 2026 sobre el commit `f58bcb2`.

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 900 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 1140 |
| Total de la aplicación | 2708 |

Los procedimientos de validación de contratos, API y frontend finalizaron correctamente.

El registro final confirma directamente 1140 pruebas web aprobadas en 31 archivos, incluidas 356 pruebas de EditorWorkspace. Los restantes recuentos corresponden al inventario acumulado de las validaciones anteriores.

Se comprobó la integridad de la POC respecto de v0.1.0 sin repetir sus pruebas.

La compilación web finalizó correctamente. La advertencia de Vite relacionada con el tamaño del bundle permanece registrada como deuda técnica.

Las comprobaciones manuales confirmaron la inserción de elementos, los desplazamientos temporales, la reorganización de pistas y su diferenciación visual. La comprobación sonora de los niveles de audio y la visualización con subtítulos reales permanecen pendientes.

La issue #17 fue integrada mediante el PR #31. La CI de la base `f57f3fd` se encuentra aprobada.

#### Herramientas espaciales: implementación de la issue #18

La configuración de zona segura se incorpora al menú contextual de visualización. Las excepciones individuales se integran en las propiedades contextuales de los elementos.

Los contratos compartidos proporcionan el cálculo geométrico de límites, conversiones de unidades, resolución de políticas y corrección proporcional. Las operaciones utilizan las dimensiones reales del lienzo.

La política efectiva se determina mediante excepción individual, regla general o comportamiento por tipo de elemento.

Las transformaciones manuales implementadas aplican restricciones y diagnósticos según la política efectiva. Los textos disponen de ajustes de dimensiones medidos localmente. Los elementos sobredimensionados pueden requerir una corrección contextual.

Los perfiles predefinidos y el sombreado permiten evaluar áreas de riesgo de manera orientativa.

La corrección del reordenamiento global permite preservar los intervalos y propiedades de los elementos, separando pistas compartidas cuando resulte necesario.

Las ayudas de visualización permanecen fuera del documento de composición.

#### Validación integral de la issue #19

Validación integral local del 20/12/2026 sobre `eb432bd`.

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 1127 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 1528 |
| Total de la aplicación | 3323 |
| POC | 188 |
| Total de suites | 3511 |

El extracto final de terminal confirma directamente 1528 pruebas
web aprobadas en 41 archivos, incluidas 517 de EditorWorkspace,
y 188 pruebas de la POC aprobadas.

Los inventarios de Contracts y API se reconstruyen a partir
de los registros previos y las 111 pruebas de contratos
incorporadas durante la issue #19. Sus resúmenes individuales
no se encuentran en el extracto final disponible.

El procedimiento `pnpm check` concluyó correctamente, incluidos
los controles de formato, lint, tipos, compilación y pruebas
de los paquetes correspondientes.

- Duración total registrada: 00:03:12.
- Integridad de la POC respecto de v0.1.0: aprobada.
- Comprobaciones Git: aprobadas.
- Al finalizar la validación local quedaba pendiente exclusivamente documentación.

La compilación web registró 1001,96 kB de JavaScript minificado
y 299,11 kB comprimidos mediante gzip. El CSS alcanzó
307,05 kB y 58,04 kB comprimidos.

La advertencia de tamaño del bundle continúa como deuda
técnica no bloqueante.

La issue #19 está integrada y cerrada mediante PR #34.

- Commit documental: `d113f2c`.
- Commit de merge: `2d0fff4`.
- CI del Pull Request: ejecución 50697999048, aprobada.
- CI de main: ejecución 50698416590, aprobada.
- Rama funcional eliminada local y remotamente.
- POC original conservada sin modificaciones.

La fidelidad representativa y sus limitaciones se documentan en [HyperFrames](integrations/hyperframes.md).

#### Validación integral de la issue #18

Validación local completada el 18 de diciembre de 2026 sobre `4f98b06`.

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 1016 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 1296 |
| Total de la aplicación | 2980 |

El registro final confirma 1296 pruebas web aprobadas en 33 archivos, incluidas 462 pruebas de EditorWorkspace. Los recuentos restantes corresponden al inventario acumulado de las validaciones precedentes.

Los procedimientos integrales de Contracts, API y Web finalizaron correctamente. Se comprobó la integridad de la POC sin repetir sus pruebas.

Las comprobaciones manuales confirmaron los controles de márgenes, los perfiles, el sombreado y el reordenamiento de capas globales con la zona segura activa y desactivada.

La reproducción sincronizada, la composición automática por lotes y la verificación de archivos exportados permanecen pendientes.

#### Continuidad y unidades siguientes

Las instrucciones generales se mantienen en `AGENTS.md`. El estado operativo, los commits relevantes, las limitaciones y el siguiente paso se registran en `docs/development-status.md`.

Las issues #15 a #19 están integradas. La siguiente etapa corresponde a la issue #20, narración y subtítulos.

PoC: instalación manual nativa. MVP local: acceso directo, iniciar solo servicios necesarios, esperar disponibilidad, abrir navegador, mostrar mensajes claros, cerrar con seguridad sin detener servicios ajenos. Elegir script PowerShell o ejecutable según estabilidad; no exigir Electron/Tauri. Instalador completo e Inno Setup quedan para después. En cloud no se requiere launcher ni instalación nativa en el cliente; se accede mediante navegador y URL segura. Docker Compose opcional para PostgreSQL, WSL2 para incompatibilidad Linux; no modificar automáticamente la infraestructura anfitriona. Las descargas y actualizaciones de motores autorizados se rigen por RN-22 y RN-27.

<a id="sec-11"></a>

## 12 — Stack

### Stack aprobado: aplicación y calidad

| Área | Principal | Alternativas / condición |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | PoC sin frontend; web desde v0.2. |
| Navegación | TanStack Router | React Router. |
| Estado / datos | TanStack Query, Table, Form; Zustand | Table/Form donde se justifique; estado local useState; tema persistente. |
| HTTP | Axios | Fetch API; cancelación y errores centralizados. |
| UI | Tailwind CSS, shadcn/ui, Lucide React | Base UI o Radix, elegir una base; CSS Modules puntual; MUI alternativa. |
| Backend | Node.js, NestJS, Express adapter | FastAPI / Spring Boot alternativas históricas; Python para motores. |
| Persistencia | TypeORM, PostgreSQL | JSONB, migraciones; SQL directo si justificado. |
| Contratos | Zod | Validación compartida y reglas separadas. |
| Importación | ExcelJS, csv-parse | SheetJS alternativa; JSON estructurado. |
| Logging / API | NestJS Logger, filtros, OpenAPI/Swagger | Pino/Winston si conviene; API documentada. |
| Testing | Vitest, RTL, Supertest, Playwright | Jest si incompatibilidad; pruebas reales multimedia. |
| Calidad | ESLint y Prettier en la aplicación | Herramientas específicas de la POC según sus manifiestos; alternativas cuando se justifiquen. |
| Gestión | pnpm Workspaces, Git, GitHub | npm; Turborepo si necesario; Nx, Yarn, Bun candidatos. |

Stack aprobado con base inicial de API y web implementada. Las versiones exactas y los scripts vigentes se consultan en los manifiestos y lockfile; confirmar interoperabilidad ESM/decoradores, restricciones de versiones y compilaciones nativas al incorporar dependencias. Las capacidades futuras no se consideran instaladas por aparecer en esta tabla.

### Stack aprobado: producción multimedia e IA

| Área | Prioridad | Candidatos / criterio |
| --- | --- | --- |
| Render visual | HyperFrames 0.10.8 | Seleccionado en la POC; Remotion como alternativa evaluada. Ver ADR-001. |
| Animación | GSAP, funciones nativas y SVG | GSAP validado en transiciones experimentales; otras bibliotecas solo si se justifica. |
| Vectorial | SVG, imágenes importadas, Lottie | Rive posterior; revisar licencia de archivos. |
| 3D / partículas | No obligatorio | Three.js/R3F; PixiJS, Konva, Canvas API; solo cuando se justifique. |
| Gráficos | SVG propio; módulos D3 si necesarios | Recharts y Chart.js alternativas. |
| Multimedia | FFmpeg + FFprobe | MoviePy, Editly, GStreamer. |
| Voz | Qwen3-TTS local | Motor seleccionado técnicamente; referencias de voz sujetas a verificación de permisos de uso. Ver ADR-002. |
| STT / subtítulos | Whisper.cpp, modelo small multilingüe | Seleccionado técnicamente; alineación temporal por palabra. Ver ADR-003. |
| Imagen | Sharp; rembg previa validación | ImageMagick, Pillow, ONNX Runtime, Real-ESRGAN. |
| Generación imagen | ChatGPT externo + importar | SD/FLUX, ComfyUI, stable-diffusion.cpp experimentales. |
| Generación texto | ChatGPT externo + importar JSON | Ollama/Qwen3 4B/8B opcional; llama.cpp, LM Studio. |
| Composición audio | FFmpeg, TTS local, música importada | Revisar procedencia y licencia de audio. |

Candidatos adicionales conservados: Blender, Manim, Playwright como alternativa técnica de render, OpenVoice, Coqui y servicios de IA externos bajo autorización. Ninguno exige integración simultánea. Cada adaptador expone capacidades reales; las plantillas de motores distintos no son automáticamente portables.

La integración de IA será por capacidades: generación y análisis de texto/documentos, imagen, video, voz, transcripción, audio, análisis audiovisual y generación de composiciones estructuradas. Los adaptadores declaran modelos, versiones disponibles, modalidades, formatos, restricciones, parámetros y costos cuando puedan determinarse. El orquestador selecciona contexto pertinente, valida entradas/salidas y conserva procedencia. Preferencias globales se pueden personalizar por proyecto y operación. Los motores de composición y procesamiento multimedia no se confunden con proveedores generativos. No se requieren todos los tipos de IA en el MVP; las referencias externas pueden importarse sin proveedor integrado.

Decisiones de selección: [motor visual](decisions/001-visual-engine-selection.md), [motor de voz](decisions/002-tts-engine-selection.md) y [motor de subtítulos](decisions/003-subtitle-engine-selection.md). La selección técnica no sustituye las verificaciones de licencias y procedencia necesarias para publicar contenido o distribuir el software.

### Candidatos de infraestructura cloud (no seleccionados)

Evaluar servicios de alojamiento estático para React/Vite (por ejemplo, Vercel o Cloudflare Pages), PostgreSQL gestionado, autenticación y almacenamiento de objetos (por ejemplo, Supabase), y alojamiento compatible con NestJS y procesos de renderizado persistentes. Son candidatos, no dependencias aprobadas ni afirmaciones de gratuidad o compatibilidad actual. Antes de adoptar cada servicio, comprobar documentación y condiciones vigentes: permisos de uso comercial, cuotas, suspensión por inactividad, duración de solicitudes y procesos, CPU/RAM/GPU, espacio temporal y durable, transferencia, copias de seguridad, regiones, privacidad, costos y posibilidad de migrar datos. La disponibilidad de un frontend o BD gratuitos no acredita capacidad gratuita de renderizado multimedia o IA. No contratar ni habilitar cargos sin autorización.

### Licencias y criterios de selección

La selección se realiza por calidad percibida, rendimiento, facilidad de integración, reproducibilidad y elegibilidad comercial. El costo de licencia del motor no equivale al derecho de redistribuir sus modelos o los recursos creativos.

| Herramienta / grupo | Verificación antes de adoptar |
| --- | --- |
| Remotion / HyperFrames | Revisar términos del uso comercial/automatización y distribución; no asumir Remotion MIT. HyperFrames: confirmar versión, licencia y Windows. |
| GSAP / Rive / Lottie | Revisar restricciones de productos competidores, planes de editor/exportación y licencia de cada recurso vectorial. |
| FFmpeg | Compilación LGPL/GPL según componentes; códecs y posibles patentes; redistribución requiere revisión. |
| Piper / Kokoro | Motor Piper actual GPL; cada voz/modelo tiene condiciones propias. Verificar pesos y voz comercial antes de producción. |
| Whisper / rembg / modelos | Código y pesos se verifican por separado; evitar modelos de segmentación con uso no comercial. |
| OpenVoice / Coqui / Edge TTS | Clonación solo autorizada; XTTS v2 no elegible para uso comercial bajo licencia analizada; acceso Edge no asumir autorizado. |
| ChatGPT / proveedores externos | El acceso a una interfaz externa no implica acceso a su API; no automatizar la interfaz como sustituto de API. Sin gastos no aprobados. |
| Recursos creativos | Guardar fuente, autor y licencia cuando se conozcan; revisar imágenes, videos, música, tipografías y marcas. |

#### Referencias técnicas para verificación

Documentación oficial: Remotion, HyperFrames (repositorio oficial a confirmar), FFmpeg legal, Piper, Kokoro, Whisper.cpp, rembg, pnpm.

Estas referencias son puntos de comprobación, no una nueva auditoría de licencias. Condiciones y versiones deberán confirmarse al instalar o distribuir.

<a id="sec-12"></a>

## 13 — Interfaz

### Identidad visual: Graphite Blue

Dirección aprobada: Graphite Studio + simplicidad de Slate + azul eléctrico. Estética propia de un estudio multimedia, inspirada de manera general en herramientas profesionales sin replicar su identidad. Modo claro y oscuro con persistencia local; la base utiliza contexto de tema, Zustand se reserva para estado cliente compartido cuando se justifique. Colores de cada proyecto independientes de la interfaz.

Los [bocetos navegables de Kinetik](assets/kinetik-interface.html) definen la distribución aprobada el 24/12/2026. Abrir el archivo local en un navegador. El editor sustituye el menú general por una barra de herramientas, con lienzo central, propiedades contextuales y pistas o páginas en la zona inferior. Los datos son ilustrativos. La implementación es progresiva.

La columna Claro y los colores claros de los bocetos son provisionales. Revisar la paleta completa de la aplicación durante la modernización de la interfaz (PB-016 y PB-026).

| Token | Oscuro | Claro |
| --- | --- | --- |
| Fondo | #0e121a | #d6d9de |
| Navegación degradada | #161c2a a #0e1726 | #131c2a a #152237 |
| Panel | #151a22 | #f7f8fa |
| Campos | #181e25 | #eff2f5 |
| Borde | #303a46 | #b8bec7 |
| Primario | #1d63d8 | #0757e5 |
| Selección | #1c3154 | #f1f2f4 |
| Texto | #f0f4fa | #1f2937 |
| Canvas | #0c1118 | #c7cbd2 |
| Barra superior | #13171c | #eef1f4 |
| Encabezado de panel | #1b232c | #e7eaee |

Tipografía implementada: Geist Variable. La identidad Graphite Blue utiliza una variante oscura y una variante clara denominada Hybrid Studio. Ambas comparten variables CSS semánticas, componentes reutilizables y persistencia de tema.

Los valores efectivos de colores, degradados, sombras y dimensiones se mantienen en `apps/web/src/index.css`.

La variante clara conserva una navegación lateral oscura y superficies grises diferenciadas. Su referencia visual definitiva todavía no está versionada.

La estructura implementada incorpora navegación contextual, enlaces jerárquicos y acceso a Inicio desde la marca Kinetik.

Las referencias representan el objetivo a largo plazo. La fidelidad visual, el contraste, la densidad, el inspector, el lienzo y la timeline se refinarán incrementalmente.

### Pantallas y navegación

| Pantalla | Funciones principales |
| --- | --- |
| Inicio | Centro de operaciones personalizable: accesos rápidos, continuidad de trabajo, estado de producción, calendario editorial, indicadores, publicaciones destacadas, alertas y diagnóstico según capacidades disponibles. |
| Proyectos | Marca, contexto, producto, buyer personas, estrategia, campañas/series y proyecto activo. |
| Publicaciones | Carga manual, importación, contenido editable, planificación y preparación individual o por lotes. |
| Producciones | Editor visual, escenas, capas, pistas, vista previa editable, importación directa, trabajos, resultado, versiones y exportación; lotes y selección de piezas. |
| Biblioteca | Miniaturas, búsqueda, filtros, importación, selección, sustitución y eliminación. |
| Herramientas | Operaciones independientes: voz, transcripción, imagen, video, audio, texto y otras capacidades disponibles. |
| Configuración | Tema, preferencias globales, proveedores/modelos, rutas, diagnóstico y disponibilidad de motores. |
| Plantillas | Composiciones, componentes, estilos, presets, variables, perfiles y flujos reutilizables. |

[Organización conceptual del editor visual](diagrams/editor-layout.md)

El esquema funcional vigente conserva recursos a la izquierda, lienzo y vista previa al centro, propiedades a la derecha y escenas/capas/timeline en la parte inferior, con adaptación táctil progresiva. No exige la totalidad de controles avanzados en v0.2.

Flujo individual: crear desde cero, plantilla, producción previa, datos importados o instrucciones → preparar y editar composición → reproducir vista previa → generar explícitamente → visualizar archivo final y corregir si es necesario → confirmar/exportar. La preparación automática no salta el editor. Las plantillas y las composiciones generadas automáticamente son puntos de partida editables. Los resultados individuales y por lotes deben permitir modificar sus elementos y propiedades compatibles, sustituir recursos y regenerar partes concretas cuando corresponda, sin reconstruir toda la composición. No exigir una aprobación previa formal. Flujo por lotes: elegir formato, cantidad y contexto → preparar borradores → previsualizar y personalizar individualmente o aplicar cambios colectivos → seleccionar piezas → renderizar → visualizar y exportar resultados. El usuario puede generar solo parte del lote, volver a editar y conservar resultados válidos.

El editor combinará navegación y biblioteca de recursos, lienzo central con selección y reproducción, inspector de propiedades y timeline/escenas. Permitirá incorporar medios externos, gestionar capas, ajustar posición, tamaño, estilos, duraciones, audio y transiciones según las capacidades implementadas. La vista previa puede usar proxies de menor resolución o caché, pero debe mantener geometría, tiempos y representación visual/sonora compatibles con el resultado. Informar limitaciones o faltantes, evitando presentar como fiel una aproximación desconocida.

La interfaz implementada conserva navegación plegable, barra superior compacta, recursos a la izquierda, lienzo central, inspector a la derecha y panel inferior redimensionable. La edición mediante lápiz, el selector cromático contextual y la información técnica bajo demanda reducen los controles permanentes.

Las herramientas de inserción y edición contextual permanecen separadas del espacio ocupado por el lienzo. La selección de recursos, las propiedades del elemento activo y el panel de capas permiten conservar una distribución compacta. El editor proporciona controles de zoom del lienzo y de la línea temporal, con restablecimiento a la escala de referencia del 100 %.

El panel inferior presenta páginas en las composiciones estáticas y una línea de tiempo multipista en las temporales.

La línea temporal dispone de regla graduada, escenas proporcionales, pistas globales, desplazamientos, recortes, edición numérica y administración contextual. Las pistas visuales se organizan por orden de superposición; las pistas de audio se muestran encima de las escenas.

Los tipos de elementos se distinguen mediante colores e iconos. Los menús contextuales utilizan estilos compartidos con mayor contraste al interactuar.

La reproducción sincronizada, el cabezal de reproducción y las transiciones entre escenas se incorporarán en las unidades correspondientes.

La producción automatizada individual y por lotes debe conservar la posibilidad de intervenir manualmente sobre la composición. Incorporar controles avanzados de forma contextual y progresiva, sin replicar indiscriminadamente otros editores ni alterar las prioridades del roadmap. La definición detallada de tiempos, transiciones, solapamientos y operaciones se resolverá en las unidades funcionales correspondientes.

El principio de diseño es simplificar la creación y la edición habitual sin sacrificar el control creativo avanzado. La complejidad de los controles debe crecer según las necesidades del usuario, utilizando herramientas contextuales y opciones avanzadas bajo demanda.

Como referencia de interacción audiovisual, considerar la edición multipista de Canva: regla temporal, cabezal de reproducción, clips visuales, textos, subtítulos, videos y pistas de audio ajustables de forma independiente. Contemplar desplazamiento, recorte, duración, solapamiento y reproducción sincronizada. Mantener una vista compacta de escenas y una vista temporal detallada cuando se desarrollen las capacidades correspondientes, sin convertir esta referencia en una exigencia de paridad completa ni alterar el roadmap.

Opciones avanzadas plegables y herramientas independientes accesibles directamente. Componentes reutilizables: AppSidebar, MediaPreview, SceneStrip, ConfigurationPanel, JobProgress, ReviewPanel y ExportDialog, creados cuando se necesiten.

### Creación accesible y control avanzado

Aplicar RNF-03 desde la primera pieza. Priorizar la generación automática, permitir una guía visual opcional y conservar la edición avanzada sobre los mismos datos. La persona debe poder retomar el trabajo, corregir una excepción y reutilizar lo compatible al probar otro enfoque. Medir el tiempo de intervención por separado de la espera. Ver [Experiencia de creación](creation-experience.md) para la distribución aprobada, criterios de aceptación y evolución de Inicio por marca.

### Referencia funcional del dashboard de Inicio

La distribución objetivo combina análisis de resultados y continuidad del trabajo creativo, utilizando Graphite Blue y Hybrid Studio.

- Cabecera con contexto de proyecto, período, filtros pertinentes, nueva producción y personalización.
- Indicadores de rendimiento social y comercial con comparación de períodos y procedencia.
- Gráficos de evolución de indicadores y acceso al detalle.
- Estado de proyectos, producciones, borradores, trabajos, resultados y publicaciones.
- Sección Continuar trabajando con acceso directo a producciones recientes y borradores.
- Calendario editorial con vistas semanal y mensual, contenido pasado, próximo y pendiente.
- Publicaciones destacadas y comparativas por indicadores seleccionados.
- Alertas y observaciones accionables de planificación, producción, rendimiento e integraciones.
- Estado del sistema y actualización de datos externos.

El operador puede mostrar, ocultar y reordenar módulos, elegir indicadores compatibles y restaurar preferencias. Se priorizan secciones independientes, compactas y configurables para evitar sobrecarga visual. Evaluar distribuciones guardadas y tamaños configurables posteriormente.

El dashboard operativo inicial utiliza datos propios y reales de Kinetik. Incorporar nuevos módulos únicamente cuando existan capacidades útiles que los alimenten. No mostrar métricas ficticias ni gráficos decorativos como si representaran información real. Los estados vacíos, errores y datos no disponibles deben comunicarse explícitamente.

La distribución se adapta a escritorio, pantallas pequeñas y controles táctiles. Las preferencias locales no constituyen datos de negocio ni autorización de acceso.

### Diseño responsive y táctil

Mantener la referencia Graphite Blue de escritorio y adaptar progresivamente las pantallas a tamaños de viewport y métodos de entrada. En celulares y tablets, emplear navegación compacta, paneles plegables o inferiores, controles táctiles, zoom y desplazamiento del lienzo y una timeline adaptable. Ofrecer alternativas numéricas o controles accesibles para operaciones de arrastre; no depender exclusivamente de hover, atajos de teclado ni clic derecho. No reducir deliberadamente las funciones de edición, importación, lotes, previsualización y exportación por usar un dispositivo móvil; la paridad se comprobará por capacidad y modalidad, y las limitaciones transitorias se informarán.

La escala de la vista previa se separa de las coordenadas, resolución y tiempos de la composición. Optimizar la reproducción con proxies o representaciones compatibles cuando sea necesario, manteniendo el perfil de exportación seleccionado. En cloud, mostrar progreso de transferencias y trabajos, errores accionables y estado de guardado; detectar conflictos entre dispositivos. El cierre del navegador no debe detener un trabajo remoto autorizado. Probar orientación, teclado virtual, gestos, tamaños de pantalla y navegadores representativos. No se exige aplicación nativa ni PWA para el MVP; una PWA podrá evaluarse posteriormente sin comprometer la arquitectura web.

#### Zonas seguras y guías de composición

El editor dispone de un menú contextual general de zona segura en la barra superior y controles individuales en las propiedades contextuales de cada elemento.

Controles implementados:

- Activación de zona segura y visibilidad independiente de guías.
- Selector de perfiles predefinidos compatibles con el formato.
- Campos numéricos de los cuatro márgenes.
- Unidades de píxeles y porcentajes.
- Reglas horizontales y verticales adaptativas.
- Guías arrastrables y alternativas mediante teclado.
- Alineación magnética con indicadores de separación.
- Regla general y excepciones individuales.
- Advertencias y diagnósticos geométricos.
- Ajuste contextual de elementos fuera de los márgenes.
- Sombreado orientativo de las zonas exteriores al área segura.

Los márgenes se almacenan proporcionalmente respecto de las dimensiones reales del lienzo. Las interacciones son independientes del zoom.

El sombreado representa áreas de riesgo según los márgenes elegidos. No reproduce exactamente los controles de las plataformas ni garantiza la visibilidad del contenido.

La administración completa de perfiles personalizados, su duplicación y reutilización persistente como entidades independientes se incorporarán conforme al roadmap.

El perfil multiplataforma podrá calcularse mediante la intersección de zonas seguras cuando existan referencias compatibles y verificadas.

La composición automática deberá aprovechar las restricciones, diagnósticos y correcciones compartidos. Los fondos y elementos decorativos podrán ocupar todo el lienzo mediante posicionamiento libre.

Las producciones con conflictos bloqueantes que no puedan resolverse automáticamente deberán quedar pendientes de revisión, sin detener el procesamiento de otras producciones independientes del lote.

Las guías, reglas y sombreado son ayudas exclusivas del editor y no integran el documento multimedia. La exclusión en un archivo renderizado real deberá verificarse durante la integración audiovisual.

Se conserva la identidad visual Graphite Blue y el objetivo de controles sencillos con herramientas contextuales bajo demanda.

<a id="sec-13"></a>

## 14 — Pruebas

### Convenciones de organización y ejecución

- Mantener las pruebas separadas del código funcional y clasificadas por tipo y módulo.
- Utilizar nombres descriptivos en inglés y el sufijo `.test.ts` o `.test.tsx` para pruebas TypeScript.
- Conservar el sufijo `.test.html` para las pruebas HTML existentes de la POC.
- Verificar comportamientos válidos, errores, casos límite y regresiones.
- Utilizar recursos de prueba aislados y proteger los archivos originales.
- Mantener un catálogo actualizado que identifique los módulos, casos comprobados, dependencias y comandos de ejecución.
- Ejecutar las pruebas afectadas y las regresiones correspondientes antes de registrar cambios.

Durante la POC se utiliza Node.js Test Runner con TypeScript y TSX, además de pruebas HTML en navegador real. La base de aplicación incorpora Vitest y pruebas de API/web; React Testing Library y Supertest se utilizan según los módulos y Playwright se incorporará a los flujos críticos cuando corresponda.

Los comandos disponibles durante la POC son `pnpm test`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:browser` y `pnpm typecheck`.

`pnpm test` ejecuta las pruebas unitarias y de integración. Las pruebas de navegador se abren mediante un comando independiente y requieren verificar visualmente su informe.

Consultar la [guía y catálogo de pruebas de la POC](../poc/tests/README.md).

En la aplicación web utilizar los scripts vigentes del monorepositorio, incluida la validación agrupada `pnpm check` y los comandos de verificación de Git documentados en el README. La estrategia de pruebas distingue mocks de proveedores, pruebas reales con recursos autorizados, PostgreSQL de pruebas y validaciones manuales de calidad. No contabilizar pruebas no ejecutadas como aprobadas.

### Plan de verificación y productividad

Para PB-024, comparar publicaciones equivalentes en formato, duración y exigencia de calidad. Registrar por separado el tiempo humano de preparación, revisión y corrección, el tiempo de procesamiento y la proporción de piezas aceptadas sin abrir el editor. Comprobar la naturalidad al escuchar la voz junto con las imágenes, la legibilidad y la sincronía. Una pieza descartada o sin revisar no cuenta como aceptada.

| Nivel | Estrategia |
| --- | --- |
| Unitario | Vitest: Zod, reglas de negocio, hashes, dependencias, cálculos. |
| Integración / API | Vitest, Supertest, PostgreSQL de pruebas, directorios aislados; mocks de proveedores. |
| Frontend | React Testing Library: formularios, errores, tema y acciones; Playwright en flujos críticos reales. |
| Multimedia | FFprobe para metadatos; FFmpeg para decodificación; muestras cortas reales y revisión humana. |
| Rendimiento | Medir tiempo activo/total, CPU, RAM pico, disco, errores; ejecución secuencial, con metodología y limitaciones documentadas. Conservar datos particulares del entorno en informes locales. |
| Usabilidad | Prueba con un operador sin conocimientos técnicos: crear, previsualizar, editar, renderizar y exportar piezas individuales o lotes sin asistencia técnica. |
| Fidelidad y editor | Comparar fotogramas representativos, posiciones, texto, transiciones, duración, audio y sincronización entre vista previa y salida; probar guardado, historial y recuperación. |
| Lotes y proveedores | Validar selección explícita, aislamiento, límites de ejecución y costos, errores parciales, recuperación, contexto autorizado y contratos con adaptadores controlados. |
| Multidispositivo | Pruebas responsive y táctiles desde las primeras pantallas; flujos representativos en escritorio y navegador móvil real, accesibilidad, orientación, zoom y equivalencia de composición/exportación. |
| Cloud | Pruebas de autorización y aislamiento, persistencia, transferencias, conflictos entre sesiones, trabajos independientes del navegador y restauración. Validar capacidad de infraestructura, costos y rendimiento con cargas representativas antes de habilitar acceso remoto. |

#### PoC: criterios de selección

Las comparativas de motores visuales, voz y transcripción se consideran resueltas técnicamente conforme a los ADR correspondientes. Las POC-012–016 han completado la validación de mezcla, composición vertical, segmentación semántica, reutilización explícita, cancelación de un árbol controlado, rendimiento experimental y producción representativa. La medición de CPU del renderizado es no concluyente; no se establecen requisitos de hardware ni garantías de rendimiento. La revisión de plataformas permanece pendiente. No repetir comparativas ni ampliar catálogos de efectos sin una incertidumbre técnica concreta que impida avanzar.

#### Productividad: hipótesis, no resultados

| Referencia | Criterio de evaluación |
| --- | --- |
| Flujo manual equivalente | Medir línea base de tiempo activo y calidad. |
| Primera versión utilizable | Comprobar reducción del esfuerzo repetitivo. |
| MVP optimizado | Definir metas medibles tras la PoC y evaluar mejoras. |

Registrar preparación creativa, selección de archivos, configuración, correcciones, revisión y tiempo desatendido. Comparar publicaciones semejantes sin sacrificar calidad. El ahorro no se deduce de los tiempos de render por sí solos. Medir por separado preparación, revisión, correcciones, tiempo de cómputo, espera y tiempo total transcurrido, evitando contar dos veces intervalos solapados; registrar cantidad de piezas, reutilización y costos. Comparar lotes del mismo formato y calidad semejante con su elaboración manual. No fijar un porcentaje de ahorro sin línea base.

### Casos críticos y aceptación

| ID | Escenario | Resultado |
| --- | --- | --- |
| CP-001/002 | Proyecto e importación | Persistir identidad; validar y revisar datos. |
| CP-003/004 | Medios y validación | Copia, metadatos; rechazar parámetros inválidos. |
| CP-005/006/007 | Reel, historia, carrusel | MP4/PNG; dimensiones, duración y orden. |
| CP-008/009 | Reutilización | No repetir voz, STT ni segmentación cuando sean compatibles; cambiar únicamente la mezcla sin recodificar video compatible, preservar su integridad. |
| CP-010/011 | Borrado | Final histórico intacto; activo temporalmente bloqueado. |
| CP-012 | Configuración independiente | Guardar/recuperar sin archivo obligatorio. |
| CP-013/014/015 | Cancelar, fallar, reiniciar | Proceso realmente detenido; anteriores válidos; interrumpido. |
| CP-016 | Aprobar/exportar | Resultado exacto aprobado, sin sobrescritura. |
| CP-017/018 | Marca y tema | Cambiar proyecto; preferencia persistente. |
| CP-019 | Launcher | Abrir/cerrar sin comandos; instancia única. |
| CP-020/021 | Herramientas | Independientes; faltante informado, sin fallback silencioso. |
| CP-022 | Autorización | Rechazar ejecución/gasto no autorizado. |
| CP-023 | Validación de márgenes | Rechazar valores negativos o áreas útiles inválidas; comprobar límites, conversiones y adaptación a distintas resoluciones. |
| CP-024 | Edición visual y numérica | Sincronizar campos, reglas y guías arrastrables; comprobar alineación magnética y visibilidad independiente. |
| CP-025 | Perfiles y persistencia | Guardar, recuperar, modificar y restablecer perfiles; preservar snapshots históricos. |
| CP-026 | Composición automática | Posicionar elementos restringidos dentro del área segura, detectar conflictos y permitir fondos libres. Generar subtítulos a partir de bloques semánticos compartidos con SRT; conservar palabras y marcas individuales, comprobar sincronización y legibilidad. |
| CP-027 | Exportación y reutilización | Exportar sin guías ni controles simulados; reutilizar audio, STT y recursos compatibles. |
| CP-028 | Validación multiplataforma | Revisar visualmente publicaciones en las plataformas objetivo y comprobar advertencias de elementos fuera del área segura. |

### Casos críticos incorporados en v1.6

| ID | Escenario | Resultado esperado | Trazabilidad |
| --- | --- | --- | --- |
| CP-029 | Editor y lienzo vacío | Crear escenas y capas, ajustar propiedades y tiempos, duplicar/reordenar, reproducir y guardar sin render final automático. | HU-26; RF-05/30 |
| CP-030 | Vista previa y render | Comparar composición previa con salida final de la misma revisión; verificar fidelidad visual y temporal, incluidos subtítulos y audio. Informar diferencias; tolerancias por motor/formato se definirán en la implementación. | HU-05; RF-08; RNF-13 |
| CP-031 | Render explícito | Preparar recursos y borradores sin iniciar el archivo final; renderizar solo revisiones seleccionadas al accionar Generar, sin aprobación previa adicional. Cambios posteriores no alteran snapshots autorizados. | RF-09; RN-04/32/33 |
| CP-032 | Guardado y esquemas | Guardar, recuperar, deshacer/rehacer; rechazar revisiones conflictivas, migrar borrador compatible y conservar snapshots históricos. | HU-04/37; RF-07; RNF-14 |
| CP-033 | Importación desde editor | Aceptar recurso compatible, adaptar con autorización cuando sea viable, informar formato inválido o faltantes; mantener original intacto y elegir uso exclusivo o biblioteca. | HU-10; RF-15 |
| CP-034 | Lote homogéneo | Preparar un lote representativo de piezas distintas de un formato con contexto compartido; rechazar mezcla de formatos, editar individualmente y renderizar solo selecciones. | HU-27; RF-31 |
| CP-035 | Cambios colectivos | Previsualizar cambios generales sobre selección, conservar overrides compatibles e informar conflictos; excluir piezas no seleccionadas y versiones históricas. | HU-28; RF-32 |
| CP-036 | Recuperación y errores de lote | Simular fallo de una pieza, interrupción y reintento; mantener resultados válidos, aplicar política de continuar/detener, impedir reanudación silenciosa y respetar límite pesado. | HU-33; RF-39 |
| CP-037 | Plantillas y variables | Guardar composición/componente, importar/exportar configuración compatible, sustituir variables tipadas, informar faltantes y mantener producciones independientes tras cambio o borrado. | HU-29; RF-20/33/35 |
| CP-038 | Contexto y perfiles | Resolver valores por ámbitos, personalizar, conservar snapshots, compartir referencias autorizadas y no mezclar proyectos inadvertidamente. | HU-30; RF-34/37 |
| CP-039 | Proveedores, privacidad y costos | Usar adaptadores controlados para comprobar disponibilidad, selección, validación de parámetros, autorización de datos y gastos; no fallback, envío privado ni consumo fuera de alcance. | HU-31; RF-26/36 |
| CP-040 | Flujos y reutilización | Ejecutar etapas necesarias y omitir compatibles; permitir puntos de intervención y forzar regeneración; detenerse antes del render definitivo. | HU-32; RF-38 |
| CP-041 | Sugerencias de IA | Si la capacidad está integrada, validar estructura y ofrecer sugerencias sin aplicar cambios ni confirmar publicaciones automáticamente. | HU-34; RF-40 |
| CP-042 | Adaptación de formato | Adaptar una copia de composición, comprobar disposición, recursos y tiempos; conservar original y revisar antes de generar. | HU-35; RF-42 |
| CP-043 | Productividad | Comparar tiempos activos y totales, costos, correcciones, reutilización y calidad de publicaciones equivalentes individuales y por lotes. | HU-36; RF-41; RNF-02 |
| CP-044 | Exportación de lote | Visualizar resultados válidos, confirmar y exportar individual o conjuntamente versiones exactas seleccionadas; no exportar como aceptados resultados fallidos ni sobrescribir archivos históricos. | RF-13/14/31; RN-05 |
| CP-045 | Interfaz responsive y táctil | Crear y editar una composición representativa en escritorio y navegador móvil; validar selección, propiedades, gestos, alternativas accesibles, orientación y vista previa sin modificar resolución de salida. | RF-43; HU-38; RNF-17 |
| CP-046 | Paridad de salida | Renderizar la misma composición y perfil con motores compatibles desde dispositivos/entornos admitidos; comparar dimensiones, duración, contenido, audio y calidad, medir tiempos y documentar diferencias. | RN-46; RNF-13/18 |
| CP-047 | Acceso cloud autónomo | Desde otro dispositivo autorizado y sin PC personal activa, abrir proyecto, importar recursos, previsualizar, generar y exportar; rechazar sesiones y acceso a recursos/trabajos no autorizados. | RF-44/45/46; HU-24; RN-45/47 |
| CP-048 | Conflictos entre dispositivos | Editar el mismo borrador en dos sesiones; detectar revisión obsoleta y conservar trabajo recuperable; no modificar snapshots ya autorizados. | RF-44; HU-39; RN-48 |
| CP-049 | Almacenamiento portable | Verificar contratos con adaptador local y, al implementarlo, remoto: importación, integridad, permisos, transferencia interrumpida, reintento, borrado y restauración coherente de BD y medios. | RF-45; RN-26/47; RNF-07/19 |
| CP-050 | Trabajo remoto independiente | Iniciar render autorizado, cerrar navegador y volver a acceder; consultar estado durable, recuperar resultado o error, cancelar/reintentar según política sin ejecución duplicada. | RF-46; HU-40; RN-49 |
| CP-051 | Viabilidad cloud | Validar con publicaciones y lotes representativos compatibilidad de motores, capacidad, límites, latencia, tiempos, almacenamiento, transferencia, costos y condiciones de uso; informar cuota agotada sin degradación ni gasto silencioso. | RN-50; RNF-18/19 |

### Casos críticos del centro de operaciones

| ID | Caso | Aceptación | Trazabilidad |
| --- | --- | --- | --- |
| CP-052 | Dashboard operativo | Mostrar estados y registros reales, abrir producciones y borradores, comprobar filtros, accesos rápidos, errores y estados vacíos. | RF-47; HU-41 |
| CP-053 | Personalización | Mostrar, ocultar y reordenar módulos; recargar, recuperar preferencias y restablecer distribución. No alterar datos ni ejecutar consultas propias innecesarias de módulos ocultos. | RF-48; HU-42; RN-51 |
| CP-054 | Calendario editorial | Registrar fechas previstas y efectivas, consultar semanas y meses, filtrar estados y abrir contenido relacionado sin confundir exportación con publicación. | RF-49; HU-43; RN-53 |
| CP-055 | Distribución multiplataforma | Relacionar varias distribuciones con una producción o versión; conservar estados y métricas independientes, evitar duplicaciones y mezclar proyectos sin autorización. | RF-49/51; RN-52/54 |
| CP-056 | Integridad de indicadores | Comprobar períodos, unidades, procedencia, datos ausentes, desactualizados y errores; rechazar agregaciones incompatibles. | RF-50–52; RN-54/55; RNF-21 |
| CP-057 | Conversión y atribución | Mostrar resultados comerciales atribuibles y no atribuibles, comprobar moneda, devoluciones y denominadores; no calcular conversiones sin datos suficientes. | RF-52; RN-56; HU-45 |
| CP-058 | Alertas | Simular condiciones editoriales, operativas y externas; comprobar umbrales, gravedad, deduplicación, descarte y aplazamiento aplicables. | RF-53; RN-57; HU-46 |
| CP-059 | Seguridad de integraciones | Comprobar permisos, credenciales, cuotas, sincronización fallida, recuperación y funcionamiento local sin proveedor; impedir publicaciones o gastos no autorizados. | RF-51/55; RN-58; RNF-21 |
| CP-060 | Asistencia estratégica | Distinguir observaciones, incertidumbre e hipótesis; conservar control humano y no modificar publicaciones ni ejecutar acciones externas automáticamente. | RF-54; RN-59; HU-47 |

Los escenarios añadidos son criterios previstos, no pruebas ya implementadas o ejecutadas. La viabilidad del editor interactivo y la fidelidad de su previsualización deben validarse temprano en v0.2; las pruebas experimentales de la POC no sustituyen esta comprobación.

#### Definition of Done

Cumple requisitos y aceptación; respeta arquitectura y reglas; pruebas correspondientes pasan; maneja errores sin regresiones conocidas; documentación necesaria y commits versionados. En medios, además revisión estética, sonora y sincronización. Las funcionalidades nuevas y las correcciones deben incorporar o actualizar las pruebas correspondientes según su alcance y riesgo. Mantener actualizado el catálogo de pruebas cuando cambien los casos comprobados. No exigir cobertura 100% ni TDD estricto. En funcionalidades de editor y automatización, verificar uso desde la interfaz, guardado, recuperación, integridad de snapshots, fidelidad audiovisual, límites de autorización y ausencia de regeneración innecesaria según el caso. Distinguir comprobaciones automatizadas, revisiones humanas y mediciones experimentales. En nuevas interfaces, verificar adaptación responsive y métodos de entrada pertinentes; en infraestructura, comprobar que los contratos no dependan de rutas físicas o proveedores concretos. Para cloud, verificar seguridad, persistencia y límites operativos antes de habilitar acceso. No considerar implementada una capacidad por estar documentada.

#### Aceptación integral

Primera entrega v0.2: un operador crea un reel desde la interfaz, importa recursos, modifica la composición, reproduce la vista previa, inicia el render definitivo, visualiza el resultado y lo exporta sin comandos durante la producción. MVP local: abre desde escritorio, selecciona proyecto y contexto, prepara publicaciones individuales y lotes de un mismo formato (reels, historias o carruseles), personaliza y previsualiza, selecciona las piezas a renderizar, revisa y confirma los resultados y exporta sin asistencia. Comparar calidad y productividad con flujos manuales equivalentes. Aceptación cloud posterior: desde un navegador móvil y uno de escritorio autorizados, con la PC personal apagada, completar los flujos individuales y por lotes de los tres formatos admitidos, retomar borradores y trabajos entre sesiones, comprobar paridad funcional y de calidad, seguridad, recuperación y rendimiento/costos aceptables conforme a mediciones. Ambas aceptaciones permanecen pendientes de ejecución sobre la aplicación real.

<a id="sec-14"></a>

## 15 — Backlog

### Roadmap incremental de entregas

| Versión | Entrega | Resultado esperado |
| --- | --- | --- |
| v0.1.0 | PoC | CLI y comparativas, salida real 10 s → 30 s; reutilización, diagnóstico básico. |
| v0.1.x | CLI utilizable | Plantillas iniciales y primer reel representativo revisado y exportado. |
| v0.2.0 | Primera producción multimedia utilizable | Base web, proyecto mínimo, gestión común de reels, historias y carruseles, composición y borradores compartidos, importación directa, lienzo inicial, escenas y capas editables, zonas seguras, vista previa y exportación. Mantener como objetivo el primer reel completo con controles temporales básicos, narración/subtítulos, versiones, trabajos y MP4. Adelantar historias estáticas y carruseles básicos si las capacidades comunes lo permiten sin bloquear el flujo de reels. Diseño adaptable y contratos portables. |
| v0.3.0 | Proyectos y contenido | Marca, contexto creativo, buyer personas, estrategia, publicaciones, campañas/series e importación de datos validada. Coordinar PB-026 con PB-016 y validar la guía individual de PB-027. |
| v0.4.0 | Reutilización y lotes de reels | Biblioteca completa, configuraciones independientes, plantillas visuales y variables, perfiles creativos, herramientas, flujos predefinidos, preparación y render explícito de lotes homogéneos, recuperación y cambios colectivos básicos. |
| v0.5.0 | Consolidación de historias | Completar las capacidades pendientes de edición, previsualización, secuencias estáticas/animadas, adaptación compatible, producción individual y por lotes, PNG/MP4. Aprovechar las capacidades adelantadas en entregas anteriores. |
| v0.6.0 | Consolidación de carruseles | Completar las capacidades pendientes de páginas editables de cantidad variable, estilos compartidos, reordenamiento, producción individual y por lotes, imágenes ordenadas. Aprovechar las capacidades adelantadas en entregas anteriores. |
| v0.7.0 | Integración y estabilización | Consolidar lotes, editor, recuperación, rendimiento y productividad; proveedores adicionales si son viables, launcher local, diagnóstico, pruebas integrales y revisión de experiencia responsive/táctil y preparación para cloud. |
| v1.0.0 | MVP local | Uso cotidiano real de los tres formatos, individual y por lotes, con edición, previsualización, reutilización, importación, revisión y exportación, calidad y productividad verificadas; base portable y diseño multidispositivo progresivo. No requiere alojamiento cloud operativo. |
| v1.x+ | Evolución avanzada y cloud | Editor y animaciones avanzadas, nuevas capacidades y formatos, multiproveedor ampliado, constructor visual de flujos y despliegue cloud autónomo con acceso multidispositivo y equivalencia funcional/de calidad, sujeto a validaciones técnicas, de seguridad y económicas. |

#### Evolución incremental del centro de operaciones

| Versión | Entrega |
| --- | --- |
| v0.2.0 | Dashboard operativo con accesos rápidos, continuidad de trabajo, estado real de producción y personalización básica. Implementar después de la issue #23 y antes de la validación integral de la issue #24. No retrasar el primer flujo de producción por integraciones externas. |
| v0.3.0 | Calendario editorial, planificación, campañas, registro manual de distribuciones y avisos de planificación. |
| v0.4.0–v0.6.0 | Indicadores de productividad, volumen, reutilización, costos y producción individual y por lotes conforme existan datos verificables. |
| v0.7.0 | Evaluar integraciones sociales y comerciales, sincronización, comparativas, conversiones, alertas y personalización avanzada según viabilidad. Priorizar alternativas compatibles gratuitas, importaciones manuales y desacoplamiento de proveedores. |
| Posterior al MVP | Asistencia estratégica mediante IA y publicación automatizada opcional con autorización y capacidades verificadas. |

Los identificadores son hitos previstos, ajustables mediante decisiones documentadas cuando la experiencia real justifique adelantar o reorganizar funcionalidades. v0.2 es la primera entrega web utilizable: validar tempranamente la representación común de la composición y su fidelidad entre editor y HyperFrames, sin exigir una timeline multipista avanzada. Implementar primero las capacidades realmente compartidas por reels, historias y carruseles, y extender progresivamente las específicas de cada formato. Adelantar la producción estática cuando resulte viable, sin retrasar innecesariamente el primer reel completo. v0.3 y v0.4 completan contexto, reutilización y lotes de reels; v0.5 y v0.6 consolidan las capacidades pendientes de historias y carruseles. El MVP incorpora edición visual y lotes de los tres formatos, no exige todos los modelos generativos ni un constructor visual de flujos.

Implementar entregas verticales desde contratos y persistencia hasta backend, interfaz y pruebas, sin esperar a completar todo el dominio. No esperar v1.0 para producir contenido; utilizar v0.2 cuando su calidad y permisos sean suficientes. La CLI de la POC puede servir como referencia o alternativa si resulta útil, pero no ampliar infraestructura experimental como requisito previo. Las zonas seguras conservan la distribución de EP-19; cualquier aplazamiento de controles acordados debe documentarse expresamente.

La preparación para cloud comienza desde v0.2 mediante contratos, adaptadores y diseño responsive; la validación del despliegue completo es posterior al MVP local salvo reorganización expresa del roadmap. Antes de habilitarlo, comprobar seguridad, acceso independiente de equipos personales, persistencia, compatibilidad de motores, paridad de calidad y viabilidad de recursos/costos. No se fija todavía una versión exacta de lanzamiento cloud ni se exige contratar infraestructura.

#### Estado de ejecución de v0.2.0

| Unidad funcional | Estado |
| --- | --- |
| Infraestructura del monorepositorio, API y web | Implementada. |
| PostgreSQL, migraciones y contratos compartidos | Implementados para los módulos actuales. |
| Projects básico | Implementado. |
| Productions básico para los tres formatos | Implementado. |
| Integración Projects / Productions | Implementada. |
| Sistema visual y navegación contextual | Base implementada; refinamiento pendiente. |
| Contrato común de composición | Implementado y validado para los tres formatos. |
| Persistencia de borradores y control de revisión | Implementado y validado mediante la API. |
| Biblioteca básica e importación de recursos multimedia | Implementada, validada e integrada en main mediante PR #26; issue #14 cerrada. |
| Importación directa desde el editor | Implementada y validada localmente en la issue #16, con selección de ámbito y recuperación de incorporaciones fallidas. |
| Editor visual e integración de borradores con el frontend | Integración inicial en main mediante PR #29. |
| Edición de escenas, páginas, elementos visuales y capas | Implementada y validada localmente en la issue #16. |
| Selección multimedia persistente y tipografías locales | Implementadas y validadas localmente en la issue #16. |
| Controles temporales y pistas multimedia | Implementados e integrados mediante el PR #31. |
| Zonas seguras y alineación espacial | Implementadas y validadas localmente en la issue #18. |
| Fidelidad entre vista previa y render | Pendiente. |
| Primer flujo multimedia completo | Pendiente. |
| Dashboard operativo personalizable de Inicio | Previsto después de revisión y exportación, antes de la validación integral de v0.2.0. |

Se conserva el objetivo del primer reel completo y la incorporación anticipada de historias estáticas y carruseles según viabilidad.

#### Gestión

GitHub Issues + Projects para organizar tareas funcionales: Backlog, To Do, In Progress, Review, Done, Deferred y Discarded con motivo cuando corresponda. Desglosar requisitos, dependencias, aceptación y trazabilidad en unidades funcionales. Las revisiones documentales pueden agruparse en una rama y commits atómicos sin exigir una issue nueva. Repositorio público: excluir recursos privados, secretos, información comercial y datos personales; revisar historial, licencias y artefactos antes de versionar. Los cambios de código se validan antes de integrar.

### Estado y criterios de aceptación de la PoC

Estado al 5 de diciembre de 2026. Las 16 POC fueron ejecutadas y se consideran cerradas técnicamente dentro de su alcance experimental, con las observaciones y limitaciones explícitas de esta sección. La aceptación del MVP no está cubierta por este cierre.

| POC- | Tarea | Dep. | Aceptación | C. | Estado |
| --- | --- | --- | --- | --- | --- |
| 001 | Repo privado, Git y README | — | Repositorio listo; sin datos privados. | B | Completada |
| 002 | Node LTS, TS, pnpm | 001 | Entorno y lockfile reproducibles. | B | Completada |
| 003 | CLI/workspace mínimo | 002 | Comando base y ejecución de pruebas con Node.js Test Runner. | B | Completada |
| 004 | FFmpeg/FFprobe y doctor | 002 | Detectar binarios y capacidades. | B | Completada |
| 005 | Escena Remotion | 003/004 | MP4 vertical 10 s. | M | Completada |
| 006 | Escena HyperFrames equivalente | 003/004 | Misma entrada y perfil. | M | Completada |
| 007 | Comparación visual | 005/006 | Registrar resultados, seleccionar motor. | M | Completada |
| 008 | JSON + Zod | 007 | Configuración válida e inválida probada. | M | Completada |
| 009 | Evaluación de TTS local | 003 | Voz en español aceptable y audio reproducible; permisos de referencias pendientes para publicación. | M | Completada técnicamente |
| 010 | Whisper.cpp | 009 | Tiempos y texto revisables. | M | Completada |
| 011 | Imágenes y videos reales | 007/008 | Escena mixta reproducible, títulos y transiciones básicas validadas. | M | Completada |
| 012 | Componer narración/música | 004/009/011 | Mezcla reproducible, narración inteligible, duración alineada y salida audiovisual válida. | M | Completada |
| 013 | Exportar reel vertical con zona segura configurable | 010/012 | Validar 1080×1920 / 30 FPS, márgenes parametrizables, títulos y subtítulos semánticos dentro del área útil y exportación sin guías. | M | Completada técnicamente |
| 014 | Reutilización y cancelación | 008/013 | Reutilizar una etapa compatible sin repetir su procesamiento; cancelar una operación real, comprobar terminación de procesos pertinentes y preservar resultados válidos. | A | Completada en árbol controlado |
| 015 | Rendimiento y estabilidad | 013/014 | Registrar tiempos, CPU, RAM pico, espacio y errores del flujo representativo; comparar cuando corresponda. | M | Cerrada con limitación de CPU |
| 016 | Primer reel representativo | 015 | Exportar MP4 H.264/AAC de 25–30 s a 1080×1920 / 30 FPS con imágenes, videos, títulos, transiciones básicas, narración, música y subtítulos sincronizados; revisión audiovisual y zonas seguras. | A | Completada con observación sonora |

B = baja; M = media; A = alta. Dependencias orientativas; reutilizar una misma producción para varias validaciones cuando sea viable. Si falla un candidato o una validación crítica, documentar el bloqueo y evaluar una alternativa antes de decidir.

#### Cierre de POC-011

- Preparación de imágenes y videos reales, planificación temporal y exportación MP4 validadas.
- Títulos con posicionamiento automático y manual, tipografía y fondo configurables.
- Cut y Fade validados; Dissolve y Slide en cuatro direcciones validados experimentalmente.
- Superposición de dos videos preparados a partir de una misma fuente validada para Dissolve y Slide Left.
- Línea base al cierre de POC-011: 95 pruebas unitarias, 69 de integración y 24 de navegador aprobadas; TypeScript sin errores.

Consultar el [catálogo de pruebas y validación técnica](../poc/tests/README.md) para resultados, condiciones experimentales y limitaciones. La composición con superposición reduce la duración total; su política definitiva de sincronización queda pendiente. La integración de títulos en Dissolve y Slide no forma parte de este cierre.

#### Alcance experimental de POC-012–016 y condiciones de cierre

| POC | Límite de implementación experimental |
| --- | --- |
| 012 | Una mezcla de narración y música mediante FFmpeg, con niveles adecuados y duración controlada. Sin editor de audio ni procesamiento avanzado. |
| 013 | Una composición vertical con márgenes configurables, títulos y subtítulos semánticos legibles. Agrupación automática común para renderizado y SRT. Sin interfaz de guías, editor visual o gestión de perfiles. |
| 014 | Una demostración de reutilización compatible y cancelación segura. Sin persistencia, biblioteca definitiva ni infraestructura completa de trabajos. |
| 015 | Mediciones del flujo representativo y registro de limitaciones. Optimizar solo si existe un bloqueo de viabilidad. |
| 016 | Integración y revisión de una producción representativa con los componentes ya validados. Sin catálogo adicional de plantillas, efectos ni automatización de la interfaz. |

Cerrar cada POC cuando se resuelva la incertidumbre técnica, se cumpla la aceptación, se aprueben las pruebas pertinentes y se documenten los resultados y limitaciones. Las ampliaciones no necesarias para resolver riesgos técnicos se registrarán en el backlog. No se exige implementar durante la POC la arquitectura definitiva de cada módulo.

#### Cierre de POC-012–016

| POC | Evidencia técnica | Limitación o condición pendiente |
| --- | --- | --- |
| 012 | Mezcla FFmpeg con narración y música, 10 s, revisión y decodificación correctas. | Ajustes de mezcla y normalización según voz y recursos. |
| 013 | Exportación vertical Full HD, dos perfiles de márgenes, posicionamiento automático y agrupación semántica común a SRT y render experimental. | Perfiles no oficiales; UI y validación de plataforma pendientes. |
| 014 | Reutilización explícita de recursos; cancelación de un árbol Node.js/FFmpeg, verificación de terminación, eliminación parcial e integridad SHA-256 del original. | Cancelación de otros motores, aislamiento, propagación de señales y gestión persistente pendientes. |
| 015 | Flujo representativo medido: preparación, composición, render y exportación en 85,54 s acumulados con voz y STT reutilizados; estimación de memoria y tamaños de resultados. | CPU del render no concluyente por una muestra anómala; etapas breves sin muestras; sin medición de espacio temporal máximo ni benchmark repetido. |
| 016 | Reel de 30 s, 1080 × 1920, 900 fotogramas, cinco escenas, títulos, Fade, voz, música y 14 bloques semánticos. Decodificación correcta, hash del flujo de video intacto tras mezcla y evaluación manual 4,67/5. | Volumen de voz bajo (equilibrio sonoro 2/5); revisión en plataformas y permisos de recursos pendientes. |

Línea base final: 112 pruebas unitarias y 76 de integración aprobadas en una misma suite de Node.js (188/188); 24 pruebas de navegador aprobadas en la última validación de POC-013. Inventario: 212 casos en 20 archivos. TypeScript sin errores. Los experimentos manuales no se cuentan como casos automatizados adicionales.

Consultar [producción representativa y rendimiento](integrations/representative-production.md), [gestión de procesos](integrations/process-management.md) y el [catálogo de pruebas](../poc/tests/README.md). Las métricas son resultados experimentales, no garantías universales ni una medición de productividad humana.

#### Mejoras diferidas al MVP

| Mejora | Destino previsto |
| --- | --- |
| Extracción de un módulo compartido de títulos y unificación de generadores | EP-05/08; integrar cuando se requiera en la aplicación web. |
| Títulos asociados a Dissolve y Slide; contrato JSON común para transiciones | EP-08; resolver sincronización y duración antes de integrar transiciones superpuestas con narración. |
| Animaciones independientes de títulos y subtítulos; estilos avanzados de karaoke | EP-08/05; priorizar según necesidad real de producción. |
| Perfiles reutilizables de animaciones y efectos | EP-12; sujetos a priorización. |
| Ampliación del catálogo de transiciones | Evolución del producto; no bloquea la primera entrega web. |
| Segmentación semántica común para todos los subtítulos automáticos, incluyendo futuros estilos de resaltado | EP-05/08; requisito RF-10, reutilizar el agrupador validado; ampliar pruebas lingüísticas según idioma admitido. |
| Control independiente de volumen de narración y música, normalización de intensidad y previsualización sonora | EP-08/13; permitir ajustar la mezcla sin repetir etapas compatibles. |
| Integración de zonas seguras y coordenadas manuales dependientes del lienzo | EP-08/19; conservar perfiles configurables y verificar plataformas. |
| Cancelación integrada, recuperación de trabajos y comprobación automática de compatibilidad de recursos | EP-06/08/11/13; validar motores reales, aislamiento y limpieza segura. |
| Medición fiable de CPU, memoria y almacenamiento temporal | EP-17/18; mejorar instrumentación cuando sea necesario, sin repetir experimentos sin motivo. |

Estas mejoras no amplían retrospectivamente los criterios de cierre de la POC ni constituyen por sí solas compromisos de entrega de v0.2. La asignación de detalles a versiones se resolverá en las tareas del MVP.

### Épicas y trazabilidad del MVP

| Épica | Objetivo | v | Trazabilidad |
| --- | --- | --- | --- |
| EP-01/02 | Entorno y motores visuales | 0.1 | RNF-01/05/10; RF-25 |
| EP-03/04 | Voz, STT y composición | 0.1 | RF-10/12/27 |
| EP-05 | Plantillas iniciales y evolución visual | 0.1.x–0.4 | RF-06/08/10/20/33/35 |
| EP-06/07 | Backend, persistencia e interfaz | 0.2 | RF-07/09/28; RNF-03/05/06/14 |
| EP-08 | Editor y producción individual de reels | 0.2 | RF-05/08–14/30; RNF-13 |
| EP-09 | Proyectos e identidad creativa | 0.2 mínimo; 0.3 completo | RF-01/02/34/37 |
| EP-10 | Publicaciones, campañas, series e importación | 0.3 | RF-03/04/34 |
| EP-11 | Biblioteca multimedia | 0.2 importación mínima; 0.4 completo | RF-15–19/21 |
| EP-12 | Configuraciones, plantillas y perfiles reutilizables | 0.4 | RF-20–22/33/35/37 |
| EP-13 | Herramientas independientes | 0.4 | RF-23–27/36 |
| EP-14 | Historias individuales y por lotes | 0.2 individual según viabilidad; 0.5 consolidación y lotes | RF-05/08/12/14/30–32/39/42 |
| EP-15 | Carruseles individuales y por lotes | 0.2 individual según viabilidad; 0.6 consolidación y lotes | RF-05/08/12/14/30–32/39/42 |
| EP-16 | Launcher y diagnóstico | 0.7 | RF-25/28; RNF-03 |
| EP-17/18 | Testing, rendimiento, productividad y documentación | Todas | RNF-01–19; CP-001–051; RF-41 |
| EP-19 | Zonas seguras, reglas y guías de composición | 0.2–0.6 | RF-29; RN-28–30; HU-25; CP-023–028 |
| EP-20 | Modelo de composición y fidelidad del editor | 0.2–0.7 | RF-07/08/30; RNF-13/14/16; CP-029–032 |
| EP-21 | Automatización, lotes y recuperación | 0.4–0.7 | RF-31/32/38/39; RN-31–35/43; CP-034–036/040/044 |
| EP-22 | Integración IA por capacidades y continuidad creativa | Progresiva; ampliación 0.7 y posterior | RF-26/36/37/40; RN-22/39/40/44; CP-038/039/041 |
| EP-23 | Adaptación de formatos | 0.5–0.7 | RF-42; HU-35; CP-042 |
| EP-24 | Diseño responsive, táctil y portabilidad de contratos | Desde 0.2; mejoras progresivas | RF-43; RNF-10/17/18; RN-46; HU-38; CP-045/046 |
| EP-25 | Despliegue cloud autónomo y acceso seguro | Preparación desde 0.2; implementación posterior al MVP local | RF-44–46; RNF-08/10/18/19; RN-45/47–50; HU-24/39/40; CP-047–051 |

### Épicas del centro de operaciones

| Épica | Objetivo | Entrega | Trazabilidad |
| --- | --- | --- | --- |
| EP-26 | Dashboard operativo modular y personalizable | 0.2; ampliación progresiva | RF-47/48; RN-51; RNF-20; HU-41/42; CP-052/053 |
| EP-27 | Calendario editorial y registro de distribuciones | 0.3 | RF-49/53; RN-52/53/57; HU-43/46; CP-054/055/058 |
| EP-28 | Productividad, analítica social y comercial | 0.4–0.6 interna; 0.7 externa según viabilidad | RF-41/50–53; RN-54–58; RNF-21; HU-44–46; CP-056–059 |
| EP-29 | Asistencia estratégica y distribución automatizada | Posterior al MVP; opcional | RF-54/55; RN-58/59; HU-47; CP-059/060 |

EP-19: cálculo y composición experimental validados en POC-013 y POC-016. La issue #18 incorpora campos numéricos, reglas, guías arrastrables, alineación magnética, advertencias, políticas compartidas, corrección proporcional, sombreado orientativo y perfiles iniciales para reels, historias y carruseles en v0.2. La administración completa de perfiles reutilizables permanece prevista para v0.4; la consolidación de las capacidades específicas de historias y carruseles continúa según el roadmap.

#### Prioridades transversales

Must para el MVP: salida válida; editor de escenas, capas y controles temporales; previsualización editable representativa antes del render definitivo; autorización explícita de generación; revisión y confirmación de resultados sin pasos redundantes; importación directa de recursos externos, seguridad local, historial, borrado libre de archivos históricos, configuraciones y plantillas reutilizables, tres formatos individuales y por lotes, personalización individual y colectiva, zonas seguras configurables, segmentación semántica de subtítulos automáticos, recuperación y uso cotidiano sin comandos. Should: ampliar controles visuales y temporales, mejorar eficiencia de reutilización, rendimiento y calidad de la previsualización, adaptación entre formatos y evaluación asistida cuando resulte viable. Opcional o posterior: rembg avanzado, módulos D3, Lottie adicional, Ollama, nuevos proveedores y modelos generativos, animaciones complejas y constructor visual de flujos. La fidelidad básica de la previsualización no es opcional. No introducir herramientas sin necesidad concreta ni exigir todas las capacidades avanzadas para el MVP.

El diseño responsive, los controles táctiles y la portabilidad arquitectónica se incorporan desde el desarrollo inicial; la paridad móvil completa y el acceso cloud independiente son objetivos de la evolución cloud, no condiciones de cierre del MVP local. Los requisitos de autenticación, autorización y viabilidad cloud son obligatorios antes de habilitar ese acceso. La timeline multipista se incorpora progresivamente antes del MVP consolidado; los controles avanzados quedan para evolución. La integración de proveedores nuevos no es condición de cierre si no hay una opción viable. Las prioridades y criterios de zonas seguras de EP-19 se mantienen hasta una decisión documentada distinta.

El backlog de épicas es la línea base; las tareas funcionales desglosarán criterios y dependencias. La base web está integrada en el repositorio público; el estado del tablero se verificará al organizar las próximas entregas. Las revisiones de documentación no requieren una issue propia. No registrar como implementadas las capacidades aún previstas.

<a id="sec-15"></a>

## 16 — Decisiones

### Registro consolidado de decisiones

| ID | Decisión | Estado |
| --- | --- | --- |
| ADR-01 | Web inicialmente local / Windows | Aprobado; localhost en instalación local; evolución a cloud autónomo según ADR-23, sin exposición remota de la instalación local. |
| ADR-02 | Monolito modular / capas | Aprobado; DI, puertos y adaptadores. |
| ADR-03 | PostgreSQL + TypeORM | Aprobado; sustituye SQLite preliminar; JSONB/migraciones. |
| ADR-04 | Binarios fuera de BD | Aprobado; resultados finales autónomos, almacenamiento local inicial y adaptador remoto futuro según ADR-24. |
| ADR-05 | Un trabajo pesado secuencial | Aprobado; polling, cancelación y reinicio explícito. Coordinación local inicial; cola persistente al incorporar lotes, sin concurrencia avanzada obligatoria. |
| ADR-06 | Reutilización por entradas/configuración | Aprobado; verificar archivos, hashes y versiones. |
| ADR-07 | Borrado histórico y presets independientes | Aprobado; no retención obligatoria de bytes. |
| ADR-08 | Stack web TS | Aprobado: React/Vite, NestJS, Zod, TanStack, Axios, Zustand. |
| ADR-09 | Motor visual y TTS | HyperFrames y Qwen3-TTS seleccionados técnicamente; consultar los ADR específicos y condiciones de licencias. |
| ADR-10 | Multimedia y STT | FFmpeg/FFprobe, Sharp, Whisper.cpp prioritarios; rembg condicional. |
| ADR-11 | IA opcional por capacidades | Aprobado; prioridad local/gratuita, importación externa, adaptación multiproveedor progresiva y servicios pagos/remotos solo bajo autorización y condiciones verificadas. |
| ADR-12 | pnpm Workspaces | Aprobado; npm alternativa; Turborepo/Nx cuando se justifique. |
| ADR-13 | Instalación y launcher | Aprobado en alcance; inicio simple MVP, instalador completo futuro. |
| ADR-14 | Graphite Blue | Aprobado; claridad Slate, azul, tema claro/oscuro, independiente de marca. |
| ADR-15 | Testing y entregas | Aprobado; Vitest/RTL/Supertest/Playwright progresivos, PoC primero. |
| ADR-16 | Modelo común de composición | Aprobado; editor híbrido de escenas, capas y timeline; documentos independientes del motor, editables según capacidades. |
| ADR-17 | Vista previa antes del render definitivo | Aprobado; revisión natural en editor, acción explícita de generación sobre revisión concreta y confirmación del resultado al revisar/exportar; sin aprobación previa separada. |
| ADR-18 | Producción por lotes | Aprobado; piezas distintas de un mismo formato, contexto compartido, personalización y selección de render; trabajos secuenciales y recuperación explícita. |
| ADR-19 | Contexto y reutilización | Aprobado; preferencias por ámbito, perfiles creativos, plantillas versionadas e independencia de las producciones; actualización voluntaria. |
| ADR-20 | Persistencia híbrida y evolución | Aprobado; entidades relacionales, composiciones JSONB validadas y versionadas, migraciones explícitas y snapshots históricos inmutables. |
| ADR-21 | Coordinación de procesamiento | Aprobado; NestJS coordina procesos externos locales, lógica de ejecución separada y extracción de worker solo si se justifica; ejecución cloud autónoma posterior según ADR-23/24. |
| ADR-22 | Entregas funcionales incrementales | Aprobado; base común para reels, historias y carruseles desde v0.2, capacidades específicas incrementales, primer reel completo como objetivo de v0.2 y producción estática anticipada según viabilidad. Lotes de reels en v0.4 y consolidación de historias y carruseles en v0.5–0.6. MVP con los tres formatos; evitar sobreingeniería y documentar cambios de prioridad. |
| ADR-23 | Una aplicación web, dos despliegues autónomos | Aprobado; local y cloud independiente de PC personal, misma base de código; sin modalidad híbrida dependiente de equipo personal ni app móvil nativa. MVP inicialmente local. |
| ADR-24 | Almacenamiento y procesamiento portables | Aprobado; puertos/adaptadores con implementación local inicial y remota posterior; PostgreSQL compatible, archivos fuera de BD, trabajos durables en cloud. Proveedores por viabilidad, priorizar alternativas gratuitas compatibles y sin gastos no autorizados. |
| ADR-25 | Experiencia multidispositivo y seguridad cloud | Aprobado; responsive y táctil desde inicio, paridad funcional y calidad objetivo, rendimiento sujeto a medición; autenticación, autorización, HTTPS y aislamiento antes de acceso cloud; control de revisiones entre dispositivos. |
| ADR-26 | Dashboard modular y preferencias | Aprobado en alcance; componentes independientes, personalización básica al final de v0.2, persistencia local inicial de preferencias y ampliación conforme existan datos reales. Sin sistema genérico de plugins obligatorio. |
| ADR-27 | Separación entre contenido, producción y distribución | Aprobado conceptualmente; preservar Publication como contenido editorial, Production como composición y las distribuciones como registros por plataforma, cuenta y fecha. No crear tablas físicas antes de la unidad correspondiente. |
| ADR-28 | Integraciones de medición y automatización | Aprobado en alcance; adaptadores desacoplados, alternativas manuales, verificación de permisos, costos y calidad de datos. No seleccionar todavía proveedores obligatorios ni exigir publicación automática. |

Los IDs ADR-01–25 son identificadores del registro consolidado de la especificación; no corresponden uno a uno a D001–D068 del análisis original ni a los nombres de archivos ADR específicos de motores en `docs/decisions/`. Los ADR-16–25 registran decisiones de v1.6; su documentación específica y los diagramas afectados se actualizarán por separado en esta rama. Las decisiones históricas de selección de motores se conservan.

### Pendientes, riesgos y condiciones de cierre

| Pendiente / riesgo | Tratamiento |
| --- | --- |
| Autenticación y roles | Mantener localhost en local; definir identidad, sesiones, autorización por ámbito, HTTPS, aislamiento, credenciales y pruebas antes de habilitar cloud. No exponer la instalación local a LAN o Internet. |
| Rendimiento del entorno local | Mediciones experimentales de TTS/STT y render 720p/1080p disponibles. Mejorar el muestreo de CPU, medir máximos de memoria y espacio temporal, repetir en condiciones comparables y determinar requisitos de hardware cuando corresponda. |
| Licencias y compatibilidad | Verificar versión, compilación, pesos, recursos y redistribución antes de usar/adoptar. |
| Integridad FS/BD | Definir y probar reserva, borrado pendiente, reconciliación y trazabilidad final. |
| Identidad y UI | Base Graphite Blue e Hybrid Studio implementada con Geist Variable y navegación contextual. Refinar fidelidad, densidad, contraste, paneles y accesibilidad. Incorporar la referencia clara definitiva. |
| Bundle del frontend | Vite advierte sobre un chunk superior a 500 kB. Medición del 15/12/2026: 866,83 kB minificados y 261,15 kB con gzip. Evaluar división de código y carga diferida sin ocultar la advertencia. |
| Distribución tipográfica | Evaluar subconjuntos de caracteres, formatos de archivo y carga diferida según necesidades reales. Mantener las licencias y comprobar fidelidad con el renderizador. |
| Miniaturas del editor | Pendientes las miniaturas reales de escenas, páginas y videos. Coordinar su implementación con previsualización y fidelidad, evitando mecanismos duplicados. |
| Launcher | Seleccionar script/exe y gestión de PostgreSQL; inicio/cierre sin detener servicios ajenos. |
| Contratos y esquema físico | Precisar estados, constraints, snapshots, links de outputs/reviews y migraciones. |
| Productividad y calidad | Evaluar tiempo humano y total de publicaciones comparables; ajustar metas. |
| Fidelidad de la previsualización | Validar temprano en v0.2 el contrato de composición, la reproducción interactiva y su correspondencia con HyperFrames; definir tolerancias por propiedad/formato. No asumir que la POC valida un editor interactivo. |
| Contexto y plantillas | Precisar precedencia de ámbitos, compatibilidad de variables, actualización voluntaria y migraciones de esquema por funcionalidad. |
| Lotes y recuperación | Diseñar persistencia de pendientes, autorización de snapshots, políticas de error, pausas y recuperación antes de activar lotes; verificar límite de una operación pesada. |
| Proveedores de IA | Validar capacidad, calidad, licencias, permisos de API y recursos, costos y datos autorizados al incorporar cada integración; mantener importación externa como alternativa. |
| Viabilidad del despliegue cloud | Evaluar alojamiento frontend/API, PostgreSQL, almacenamiento durable, capacidad de render e IA, permisos de uso, cuotas, costos, disponibilidad y respaldo. No se ha seleccionado infraestructura ni validado ejecución cloud; no garantizar gratuidad o rendimiento igual al local. |
| Experiencia móvil y continuidad | Validar navegadores, controles táctiles, fluidez, transferencias, calidad equivalente, conflictos entre sesiones y recuperación de trabajos remotos. No hay editor móvil ni acceso cloud implementados todavía. |
| Revisión documental | Revisar visualización de las fuentes Mermaid versionadas y mantener su coherencia con la especificación, los ADR y README/AGENTS. Los PNG técnicos de v1.5 son históricos; la descripción normativa vigente prevalece. |

#### Perfiles iniciales de zonas seguras

Perfiles implementados en la issue #18:

| Perfil | Lienzo de referencia | Superior | Inferior | Izquierdo | Derecho |
| --- | --- | ---: | ---: | ---: | ---: |
| Reels orgánicos | 1080 × 1920 px | 80 px | 400 px | 60 px | 160 px |
| Historias orgánicas | 1080 × 1920 px | 250 px | 340 px | 60 px | 60 px |
| Carruseles orgánicos | 1080 × 1350 px | 80 px | 80 px | 80 px | 80 px |
| Instagram Ads conservador | Vertical compatible | 14 % | 35 % | 6 % | 6 % |
| Margen editorial | Formatos compatibles | 5 % | 5 % | 5 % | 5 % |

Los márgenes se adaptan proporcionalmente. El perfil de carrusel contempla también el recorte central de una vista de cuadrícula de proporción 3:4; en un lienzo cuadrado de 1080 px, los márgenes horizontales resultan de 165 px y los verticales de 64 px.

Los perfiles orgánicos son referencias de diseño adoptadas para la edición inicial. No constituyen requisitos oficiales de publicación ni garantías de visibilidad. Su validación en plataformas reales permanece pendiente.

La referencia publicitaria conservadora se diferencia expresamente de las recomendaciones orgánicas.

La tabla siguiente conserva las referencias históricas de la POC, no los perfiles actualmente ofrecidos por el editor.

Medidas de referencia para un lienzo de 1080 × 1920 px. Todos los valores de la tabla corresponden a distancias desde los bordes del lienzo, no a posiciones absolutas de las guías.

| Perfil | Superior (px) | Inferior (px) | Izquierdo (px) | Derecho (px) | Estado |
| --- | ---: | ---: | ---: | ---: | --- |
| Personalizado original | 220 | 360 | 80 | 220 | Experimental |
| Orgánico equilibrado | 240 | 480 | 80 | 240 | Propuesto |
| Multiplataforma conservador | 270 | 680 | 120 | 300 | Validado experimentalmente en composición local |

El perfil personalizado original procede de una configuración manual de Canva: guía vertical izquierda en x = 80 px, derecha en x = 860 px, guía horizontal superior en y = 220 px e inferior en y = 1560 px. Su área útil es de 780 × 1340 px.

Los perfiles restantes son propuestas de diseño, no especificaciones oficiales de las plataformas. El perfil orgánico equilibrado se propone como punto de partida para pruebas de reels orgánicos; no se considera aprobado hasta validar un resultado real. El perfil multiplataforma conservador es una referencia inicial, no una intersección verificada de perfiles oficiales.

La POC-013 validó márgenes parametrizables y la POC-016 revisó localmente un reel representativo con el perfil conservador (área útil de 660 × 970 px). No se realizó comprobación dentro de Instagram ni TikTok. Esta validación continúa pendiente del MVP y se realizará cuando sea viable con recursos autorizados, registrando las condiciones de visualización sin datos personales. No publicar material sin permisos.

Los reels y las historias requieren considerar controles superpuestos. En carruseles de Instagram los márgenes serán opcionales; en carruseles de otras plataformas se podrán activar cuando existan controles superpuestos o necesidades específicas de composición. Los perfiles particulares se precisarán durante el desarrollo de cada formato.

Las medidas deberán poder actualizarse conforme evolucionen las interfaces de las plataformas. La simulación de controles es orientativa y no garantiza la visibilidad en todos los dispositivos.

Referencias para verificar durante la implementación (orientaciones publicitarias; no equivalen a garantías para contenido orgánico):

- https://www.facebook.com/business/ads-guide/update/video/instagram-reels
- https://ads.tiktok.com/resources/help/article/tiktok-auction-in-feed-ads

#### Gestión del Product Backlog

Las propuestas y ampliaciones identificadas durante el desarrollo se registran en [Product Backlog](product-backlog.md), distinguiendo funcionalidades aprobadas, aplazadas, propuestas y descartadas.

Evaluar valor, complejidad, dependencias y riesgo de desviación antes de ampliar una unidad funcional. La incorporación de mejoras no debe comprometer el primer flujo completo de producción multimedia.

#### Control de alcance y fuente

La especificación consolida los requisitos, reglas y decisiones de arquitectura vigentes. Se conservan los identificadores anteriores y se incorporan otros sin establecer equivalencia individual con inventarios preliminares. Los diagramas vigentes son fuentes Mermaid conceptuales en `docs/diagrams/`; su visualización se comprobará en GitHub y los contratos y el esquema físico se ajustarán durante la implementación. Los PNG técnicos de v1.5 son referencias históricas. Conservar la dirección visual objetivo, los registros de validaciones y la independencia de la POC.

#### Siguiente paso

Con la edición visual y temporal, las herramientas espaciales y la previsualización audiovisual integradas en main, iniciar la issue #20 desde el commit de merge `2d0fff4`. Continuar v0.2.0 con la issue #20 para narración y subtítulos, seguida de renderizado, revisión y exportación. Consultar las issues vigentes y `docs/development-status.md` para identificar el siguiente paso exacto. Adelantar las capacidades estáticas cuando aporten utilidad sin comprometer la primera producción audiovisual completa. No bloquear un formato por dificultades específicas de otro ni introducir abstracciones, dependencias o infraestructura innecesarias. Aprovechar la POC sin trasladar automáticamente su infraestructura experimental. No crear todos los módulos ni tablas antes de contar con una primera producción utilizable. Aplicar desde estos módulos diseño responsive y contratos portables de almacenamiento/ejecución donde corresponda; no implementar infraestructura cloud ni cambiar dependencias hasta que exista una necesidad y se valide su viabilidad.
