# Kinetik — Especificación de ingeniería de software

Aplicación web local para crear, procesar y exportar contenido multimedia mediante plantillas parametrizables, recursos reutilizables, automatización progresiva y revisión humana.

| Versión del documento | Estado | Fecha |
| --- | --- | --- |
| 1.5 — cierre técnico de la POC v0.1.0 | Validación técnica finalizada con limitaciones documentadas | 5 de diciembre de 2026 |

### Propósito

Consolidar los requisitos, las decisiones de ingeniería, el diseño visual, la estrategia de pruebas y el backlog de Kinetik, manteniendo la trazabilidad de la planificación y de las validaciones técnicas.

### Alcance de esta línea base

Instalación inicial en Windows, uso cotidiano sin comandos y generación incremental de reels, historias y carruseles. Identidad propia Graphite Blue, independiente de las marcas y proyectos gestionados.

Documento de planificación y seguimiento técnico, no versión 1.0 del software. La prueba de concepto ha completado sus 16 validaciones técnicas, con limitaciones registradas; la aplicación web y su aceptación integral permanecen pendientes. Las cifras de productividad son metas hasta contar con mediciones comparables de publicaciones reales.

## Índice y control de cambios

Edición 1.1 | 01/12/2026 | Revisión editorial: enfoque exclusivo en el producto, ejemplos genéricos y métricas independientes del contexto de uso.

Edición 1.2 | 04/12/2026 | Ampliación de requisitos: zonas seguras configurables, guías visuales, perfiles reutilizables y composición automática. Afecta RF-29, RN-28–30, HU-25, CP-023–028, POC-013, POC-016 y EP-19.

Edición 1.3 | 05/12/2026 | Separación del código fuente y las pruebas, clasificación por tipo y módulo, comandos de ejecución y catálogo de pruebas. Afecta RNF-05, organización del repositorio, estrategia de pruebas y Definition of Done.

Edición 1.4 | 05/12/2026 | Cierre técnico de POC-011, actualización del estado de los motores, criterios de cierre y delimitación de POC-012–016. Se conserva el alcance funcional del MVP y el roadmap de versiones.

Edición 1.5 | 05/12/2026 | Cierre técnico de POC-012–016, ampliación del contrato vertical HD/Full HD, segmentación semántica obligatoria, observaciones de mezcla y medición de rendimiento, actualización del catálogo y política de privacidad documental. Afecta RF-10, RN-20, RNF-11, HU-07, CP-008/009, CP-026 y EP-08/19. Se conservan los requisitos y el roadmap del MVP.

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

> Conversión a Markdown del documento maestro v1.1. Se conserva la línea base de requisitos y diseño; el estado de las validaciones se actualiza en esta especificación y se detalla en los ADR, documentos de integración y catálogo de pruebas. Los diagramas originales se mantienen como imágenes.

<a id="sec-01"></a>

## 01 — Visión

### Producto, usuarios y objetivos

#### Problema y oportunidad

Kinetik surge de la necesidad de reducir el esfuerzo repetitivo en la producción de contenido digital. La elaboración manual de guiones, selección de medios, composición audiovisual, ajustes visuales y exportación dificulta mantener un flujo de producción consistente. El producto centraliza estas operaciones y automatiza las etapas repetibles, preservando el control creativo.

| Objetivo | Resultado esperado |
| --- | --- |
| Productividad | Reducir el esfuerzo activo de producción y facilitar la reutilización de contenido, recursos y configuraciones. |
| Calidad técnica | Ofrecer una aplicación modular, mantenible, documentada y verificable, con salidas multimedia válidas. |
| Usabilidad | Permitir que el operador creativo complete el flujo cotidiano sin comandos ni conocimientos técnicos de los motores. |
| Costo operativo | Priorizar procesamiento local y evitar dependencias de servicios pagos obligatorios en el MVP. |

#### Usuarios y contexto

Operador creativo: selecciona contenido, plantillas y recursos; genera, revisa y exporta. Operador técnico: configura motores, versiones y rutas, diagnostica problemas y desarrolla nuevas plantillas. En el uso local ambos pueden ser la misma persona; no se presupone control de acceso por roles en la primera entrega.

#### Indicadores de éxito

Trabajo activo por publicación, tiempo total, cantidad de correcciones, calidad visual y sonora, reutilización de recursos, estabilidad y volumen de producción. Establecer metas cuantitativas tras obtener una línea base comparable.

#### Evolución del producto

El alcance inicial es una aplicación local independiente del nicho o finalidad de las publicaciones. Una eventual distribución comercial es una posibilidad futura, no un compromiso de producto ni un requisito del MVP.

<a id="sec-02"></a>

## 02 — Alcance

### PoC, MVP y exclusiones

| Etapa | Incluido |
| --- | --- |
| PoC v0.1.0 | CLI, configuración JSON, validación Zod, composición representativa con imágenes, videos, títulos, narración local, subtítulos, mezcla y MP4. Validar motores, reutilización, importación real, errores, cancelación y rendimiento. Sin GUI, BD, auth ni Docker. |
| v0.1.x utilizable | Aprovechar la CLI y las plantillas iniciales si permiten producir contenido con calidad suficiente. No ampliar la CLI como producto independiente ni convertir su perfeccionamiento en un requisito previo a v0.2. |
| MVP v1.0.0 | Web local: proyectos, publicaciones manual/importadas, reels, historias estáticas/animadas, carruseles, plantillas parametrizables, revisión, versiones, biblioteca, configuraciones independientes, herramientas, zonas seguras configurables, exportación y launcher. |
| Futuro | Editor visual libre, 3D complejo, IA generativa local pesada, clonación vocal, APIs pagas, publicación automática, analítica, flujos configurables, colas paralelas, SaaS, instalación integral y multiplataforma. |

#### Supuestos de operación

Entorno inicial Windows, acceso exclusivo mediante localhost en el equipo anfitrión. Los requisitos mínimos y recomendados de hardware se determinarán mediante pruebas de rendimiento. Una operación pesada simultánea. Los recursos importados se gestionan como copias locales; archivos originales externos no se modifican.

#### No es un editor generalista

Las plantillas son código versionado con parámetros. Se pueden previsualizar escenas y modificar opciones admitidas; no se exige edición libre de cada fotograma ni conversión automática de cualquier prompt a video. La generación de cada formato requiere autorización individual.

Autenticación y roles: decisión pendiente, propuesta de aplazamiento bajo acceso exclusivo mediante localhost. No abrir LAN ni Internet sin revisar seguridad y definir autenticación.

<a id="sec-03"></a>

## 03 — Requisitos Funcionales

### Proyectos, contenido y producción

| ID | Requisito consolidado |
| --- | --- |
| RF-01 | Crear, editar y archivar proyectos; mantener identidad de marca por proyecto. |
| RF-02 | Gestionar buyer personas; asignación opcional a una publicación del mismo proyecto. |
| RF-03 | Crear y editar publicaciones: tema, objetivo, hook, guion, copy, CTA, hashtags y contexto. |
| RF-04 | Importar Excel/CSV y datos JSON estructurados; validar, mapear campos, revisar y corregir antes de confirmar. |
| RF-05 | Crear producción de reel, historia o carrusel con o sin publicación base; reutilizar contexto sin obligar a generar todos los formatos. |
| RF-06 | Seleccionar plantilla programada y versión; mostrar solo parámetros admitidos, prellenar valores y validar. |
| RF-07 | Guardar un borrador editable por producción; descartar o retomar desde una versión previa. |
| RF-08 | Previsualizar configuración/escenas cuando sea posible, sin iniciar nuevas operaciones costosas no autorizadas. |
| RF-09 | Autorizar explícitamente la generación; crear trabajo, mostrar estado, progreso medible y errores. |
| RF-10 | Generar narración, subtítulos y composición con recursos importados o generados; reutilizar resultados compatibles. Todos los subtítulos generados automáticamente utilizarán por defecto una segmentación semántica común, de longitud variable, que preserve texto, orden y marcas temporales por palabra; no agrupar por cantidades fijas de palabras. Aplicar los bloques tanto a la exportación SRT como a la composición, incluidos los futuros estilos de resaltado por palabra. Validar la calidad para cada idioma admitido. |
| RF-11 | Cancelar un trabajo activo y reintentar creando un trabajo nuevo; conservar resultados válidos. |
| RF-12 | Generar reels verticales e historias animadas; generar historias estáticas y carruseles con cantidad de diapositivas admitida por plantilla. |
| RF-13 | Revisar resultado exacto, aprobar o rechazar con notas opcionales; consultar versiones y regenerar sin sobrescribir las anteriores. |
| RF-14 | Exportar versión aprobada; comprobar formato y compatibilidad, sin regenerar si el resultado existente sirve. |

Numeración nueva de esta línea base: agrupa requisitos históricos por responsabilidad. No es una transcripción literal de los 162 requisitos preliminares.

### Biblioteca, configuraciones y herramientas

| ID | Requisito consolidado |
| --- | --- |
| RF-15 | Importar archivos mediante copia gestionada; registrar tipo, tamaño, hash, metadatos, procedencia y licencia cuando se conozca. |
| RF-16 | Listar, buscar, filtrar, previsualizar y seleccionar recursos globales o del proyecto. |
| RF-17 | Editar metadatos y sustituir archivos por una nueva identidad de contenido; conservar histórico técnico sin obligar a conservar bytes antiguos. |
| RF-18 | Eliminar recursos/archivos históricos tras confirmación; advertir impactos en borradores y regeneración; impedir solo el acceso conflictivo mientras una operación activa los necesita. |
| RF-19 | Conservar el resultado final autónomo; copiar separadamente cuando se incorpora a la biblioteca para reutilización. |
| RF-20 | Guardar configuraciones con nombre, etiquetas, contexto opcional y parámetros antes o después de generar; editarlas, duplicarlas y eliminarlas independientemente del archivo. |
| RF-21 | Consultar snapshots históricos, origen, parámetros y relaciones de uso; regenerar o sustituir recursos con advertencia de diferencias. |
| RF-22 | Evaluar configuraciones mediante un resultado real; marcar experimental/no probada, aprobada o rechazada con notas opcionales. |
| RF-23 | Listar y ejecutar herramientas integradas de forma independiente: TTS, STT, procesamiento de imagen/video, según capacidades. |
| RF-24 | Registrar ejecución, entradas/salidas, proveedor, versión, parámetros, estado y reutilización; permitir guardar recursos o exportarlos. |
| RF-25 | Detectar dependencias, versiones, modelos y capacidades; indicar faltantes y alternativas sin selección silenciosa. |
| RF-26 | Seleccionar proveedor predeterminado y permitir elección explícita entre disponibles cuando exista más de uno. |
| RF-27 | Exportar audio, subtítulos y texto individualmente; exportar recursos en formatos admitidos sin modificar originales. |
| RF-28 | Gestionar preferencia de tema; abrir y cerrar aplicación desde escritorio sin comandos, diagnóstico comprensible. |
| RF-29 | Configurar, visualizar, editar y reutilizar zonas seguras por plataforma y formato; permitir márgenes personalizados, guías arrastrables, reglas, alineación magnética, simulación de controles y advertencias de composición. Aplicar los límites a la generación automática sin incorporarlos al resultado exportado. |

RF-18 y RF-20 son condiciones expresamente requeridas para el MVP. Generación asistida de texto mediante ChatGPT e importación son prioritarias; Ollama integrado es opcional.

<a id="sec-04"></a>

## 04 — Calidad

### Requerimientos no funcionales

| ID | Área | Criterio |
| --- | --- | --- |
| RNF-01 | Rendimiento | Un trabajo pesado a la vez; medir CPU, RAM, duración y espacio, liberar modelos y procesos innecesarios. |
| RNF-02 | Productividad | Comparar tiempo humano y total con un flujo manual equivalente; establecer metas tras medir publicaciones representativas. |
| RNF-03 | Usabilidad | Flujo guiado, errores accionables, opciones avanzadas plegables, acceso directo de escritorio. |
| RNF-04 | Accesibilidad | Contraste, teclado, foco, etiquetas y texto comprensible; validar ambos temas. |
| RNF-05 | Mantenibilidad | Monolito modular, contratos Zod, adaptadores, responsabilidad separada, código en inglés y pruebas progresivas. |
| RNF-06 | Integridad | Validar formato, tamaño, ruta y hash; salidas finales independientes; migraciones y transacciones donde correspondan. |
| RNF-07 | Recuperación | Identificar trabajos interrumpidos, conservar resultados previos válidos, documentar respaldo/restauración BD + archivos. |
| RNF-08 | Seguridad | Localhost, credenciales fuera de Git, rutas contenidas, argumentos sin shell, límites de recursos, no código generado arbitrario. |
| RNF-09 | Costo | Sin compras automáticas; autorización expresa para operaciones pagas si se incorporan. |
| RNF-10 | Portabilidad | Rutas configurables y APIs de sistema; Windows primero, Docker/WSL opcionales, evitar dependencias innecesarias. |
| RNF-11 | Trazabilidad | Registrar versiones, configuración histórica, errores y procedencia; logs sin datos privados innecesarios. Excluir de Git nombres personales, rutas absolutas personales, identificadores concretos de equipos y procesos, detalles del hardware particular y recursos privados. Documentar resultados técnicos y metodología; conservar informes detallados del entorno fuera del repositorio. |
| RNF-12 | Licencias | Revisar licencia de motor, modelos, fuentes, recursos y condiciones de redistribución antes del uso correspondiente. |

#### Metas de salida

Pruebas iniciales 720 × 1280 / 10 s; reel representativo 1080 × 1920 / 30 s / 30 FPS, MP4 H.264/AAC, validado técnicamente y revisado localmente. Historias estáticas 1080 × 1920; carrusel 1080 × 1350 por diapositiva. La validación de plataformas y de los restantes formatos permanece pendiente del MVP.

<a id="sec-05"></a>

## 05 — Reglas De Negocio

### Identidad, estados y ciclo de vida

| ID | Regla consolidada |
| --- | --- |
| RN-01 | Una identidad de marca por proyecto; una publicación puede tener un buyer persona opcional del mismo proyecto. |
| RN-02 | Una publicación puede originar varias producciones; una producción tiene un único tipo de contenido y cero o una publicación base. |
| RN-03 | Una producción posee como máximo un borrador editable. Las versiones conservan snapshots y numeración única, con padre opcional. |
| RN-04 | La autorización de generar y la aprobación creativa posterior son distintas. El clic explícito de generación puede constituir autorización. |
| RN-05 | Resultado técnico completado no equivale a aprobado. La aprobación se refiere a la versión y al conjunto exacto de salidas, sin sustitución posterior. |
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
| RN-15 | Solo una operación pesada activa inicialmente; rechazar con mensaje si está ocupado, sin cola automática persistente. |
| RN-16 | Estados de trabajo: PENDING, RUNNING, COMPLETED, FAILED, CANCELLED, INTERRUPTED. Reintentar crea otro trabajo. |
| RN-17 | Cancelar exige detener el proceso y sus descendientes pertinentes antes de liberar el bloqueo; si falla, registrar error y mantener protección. |
| RN-18 | Ante reinicio, detectar trabajos no terminales y marcarlos interrumpidos tras verificar que ya no están activos; no reanudarlos silenciosamente. |
| RN-19 | Reutilizar si hash de entradas/configuración relevante, versión de motor y archivos existentes/integridad coinciden. Forzar regeneración es una elección explícita. |
| RN-20 | Dependencias por etapa: cambios de voz o texto pueden invalidar subtítulos y tiempos; cambios exclusivamente visuales de subtítulos no invalidan transcripción ni segmentación compatible; cambios de volumen o música no invalidan la voz original, transcripción ni video si se conservan sus tiempos y demás entradas relevantes; cambios de copy no renderizado no afectan video. Verificar compatibilidad conforme a RN-19. |
| RN-21 | Reutilizar entre producciones de forma explícita al inicio; no deduplicación global obligatoria ni equivalencia automática entre motores. |
| RN-22 | No gastar, descargar o cambiar proveedor automáticamente. Un proveedor incompatible se informa y requiere elección. |
| RN-23 | La ejecución independiente usa los mismos servicios/adaptadores, requiere autorización de generación, pero no aprobación de una producción completa para exportar. |
| RN-24 | Exportar sin recodificar si compatible; convertir a archivo nuevo cuando corresponda. No sobrescribir una salida aprobada. |
| RN-25 | La configuración histórica facilita regenerar, pero faltantes de archivos, modelos o versiones pueden exigir sustitución y nueva revisión. |
| RN-26 | Las operaciones FS/BD no son una transacción atómica: registrar intención, coordinar bloqueo y reconciliar fallos al reiniciar. |
| RN-27 | La instalación y actualización son deliberadas. No modificar motores/modelos en uso activo; diagnosticar faltantes sin impedir otras operaciones. |
| RN-28 | Una zona segura define cuatro márgenes independientes, relativos a las dimensiones del lienzo. Los márgenes deben ser no negativos y conservar un área útil válida. Los perfiles pueden seleccionarse, personalizarse, guardarse, duplicarse y desactivarse. |
| RN-29 | Los elementos podrán respetar obligatoriamente la zona segura, generar una advertencia al excederla o posicionarse libremente. Los fondos y elementos decorativos podrán ocupar todo el lienzo. Las guías y controles simulados nunca se incluirán en la exportación. Si un elemento restringido no puede ajustarse sin comprometer su contenido, informar el conflicto y solicitar corrección antes de generar. |
| RN-30 | Modificar la zona segura invalida únicamente las etapas de composición afectadas. No obliga a regenerar narración, transcripción ni recursos visuales compatibles. Las versiones anteriores conservan el snapshot de su configuración original. |

La estrategia de caché multimedia pertenece a Kinetik. La caché de compilación de pnpm/Turborepo no la reemplaza.

<a id="sec-06"></a>

## 06 — Historias

### Historias de usuario y aceptación I

| ID | Necesidad | Aceptación mínima | RF |
| --- | --- | --- | --- |
| HU-01 | Como operador, quiero crear proyecto y marca. | Dado un proyecto válido, al guardar se conserva su identidad y puede seleccionarse. | RF-01/02 |
| HU-02 | Importar el calendario de contenido. | Archivo válido: previsualizar y confirmar; inválido: mostrar errores por fila sin importación silenciosa. | RF-03/04 |
| HU-03 | Crear un reel con o sin publicación. | Seleccionar plantilla, validar parámetros, autorizar y obtener MP4 reproducible. | RF-05/06/09 /12 |
| HU-04 | Guardar y retomar un borrador. | Al reabrir se conservan datos; una versión aprobada no se altera. | RF-07/13 |
| HU-05 | Previsualizar antes de renderizar. | Mostrar vista previa disponible sin generar recursos no autorizados. | RF-08 |
| HU-06 | Revisar una versión generada. | Aprobar o rechazar el resultado exacto; notas opcionales; rechazar no elimina automáticamente. | RF-13 |
| HU-07 | Regenerar solo lo necesario. | Cambiar estilo de subtítulos reutiliza audio, tiempos y bloques semánticos compatibles; ajustar únicamente la mezcla reutiliza el video y demás etapas compatibles. | RF-10/21 |
| HU-08 | Combinar animación y video real. | Plantilla admitida incorpora ambos y audio con tiempos compatibles. | RF-10/12 |
| HU-09 | Exportar una publicación aprobada. | Descargar archivos de la versión exacta y en el orden previsto. | RF-14/27 |
| HU-10 | Importar y reutilizar medios. | Conservar copia gestionada, registrar metadatos, previsualizar y seleccionar. | RF-15/16 |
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
| HU-17 | Generar carrusel. | Cantidad permitida por plantilla, imágenes ordenadas y revisables. | RF-12/14 |
| HU-18 | Cancelar y reintentar. | Trabajo termina efectivamente; nuevo intento no sobrescribe resultado anterior. | RF-11 |
| HU-19 | Recuperar tras una interrupción. | Detectar trabajo interrumpido, conservar etapas válidas y permitir nuevo intento. | RF-11/24 |
| HU-20 | Cambiar tema y abrir desde escritorio. | Preferencia persiste; inicio/cierre sin consola, errores comprensibles. | RF-28 |
| HU-21 | Administrar opciones avanzadas. | Parámetros de proveedor solo cuando disponibles; configuración validada antes de ejecutar. | RF-06/26 |
| HU-22 | Usar contenido de IA externo. | Importar JSON/texto, editar y revisar antes de autorizar generación audiovisual. | RF-03/04 |
| HU-23 | Proteger trabajo local. | Respaldar y restaurar BD y archivos mediante procedimiento documentado. | RNF-07 |
| HU-24 | Usar la app desde otro equipo. | Diferida: requiere diseño de acceso, autenticación y autorización antes de habilitar red. | RNF-08 |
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

#### Escenarios transversales

Eliminación activa: dado un recurso bloqueado por un trabajo, al solicitar eliminar se rechaza temporalmente; al terminar el proceso se puede volver a intentar. Gasto: dado un proveedor pago, no se ejecuta sin autorización explícita. Fallo: una generación fallida no invalida la versión anterior aprobada.

<a id="sec-07"></a>

## 07–08 — Dominio Y Uml

### Modelo de clases: producción

![Uml clases produccion](assets/uml-clases-produccion.png)

#### Responsabilidades y límites

Project agrupa contenido y marca. Publication conserva el plan creativo; Production define la pieza a generar. ProductionDraft es editable; ProductionVersion conserva la configuración exacta. Output identifica cada archivo final con orden e integridad; Review y Export referencian la versión, no el borrador.

BrandProfile y CreativeContext pueden implementarse como objetos de valor embebidos (JSONB). Template es un descriptor de código versionado, no una entidad persistida inicialmente. La relación padre de versión es opcional y debe pertenecer a la misma producción.

UML conceptual de clases y multiplicidades; atributos abreviados. Los detalles de tipos y métodos se definirán al implementar los casos de uso.

### Modelo de clases: recursos y ejecución

![Uml clases recursos](assets/uml-clases-recursos.png)

#### Identidad y procedencia

MediaAsset es el registro lógico; AssetFile identifica bytes específicos. Un recurso utilizable tiene al menos un archivo, pero el registro histórico puede conservarse sin bytes. AssetUsage conserva el contexto de uso y ExecutionFile registra entradas/salidas de una ejecución. ToolExecution puede existir sin ProductionJob si se ejecutó como herramienta independiente.

GenerationConfig es editable e independiente. Su vínculo con un recurso no sustituye el snapshot de ejecución. ToolExecution conserva parámetros y versión, puede referenciar otra ejecución reutilizada y mantiene estado técnico separado de evaluación creativa.

Relaciones opcionales hacia Project para recursos/configuraciones globales; omitidas del dibujo para legibilidad. Referencias históricas hacia archivos son anulables.

<a id="sec-08"></a>

## 09 — Comportamiento

### Actividad de producción y revisión

![Actividad produccion](assets/actividad-produccion.png)

La revisión es posterior a la generación. Una vista previa puede ser una composición previa o un resultado de prueba, con autorización cuando implique un procesamiento nuevo. Un trabajo fallido no elimina una publicación previamente aprobada.

### Secuencia: generación y cancelación

![Secuencia generacion](assets/secuencia-generacion.png)

#### Flujo normal y alternativa

Sin cancelación, el worker valida las salidas, persiste metadatos y pasa a COMPLETED; el usuario consulta el estado mediante polling. La respuesta 202 no significa que haya finalizado. Si hay un error, se registra FAILED con detalle técnico y mensaje comprensible.

#### Eliminación y reutilización

La eliminación primero verifica la reserva activa y las referencias de borradores, solicita confirmación y registra intención de borrar. Coordina cambios de BD y archivo, dejando snapshots históricos. En reutilización se verifica existencia, integridad y compatibilidad antes de saltar una etapa. No se reutiliza solo porque el nombre coincida.

### Estados de trabajo y revisión

![Estados trabajo](assets/estados-trabajo.png)

Los estados terminales no se reabren. El nuevo intento registra un nuevo trabajo, vinculado a su versión/configuración. La solicitud de cancelación puede registrarse separadamente hasta confirmar que el proceso terminó. La reconciliación tras reinicio debe evitar dejar procesos huérfanos o liberar recursos en uso.

![Estados revision](assets/estados-revision.png)

Configuración: puede existir no probada. Producción: resultado técnicamente válido pasa a revisión. Modificar una configuración aprobada crea una variante evaluable y no altera la evidencia anterior. Las notas son opcionales.

#### Invariantes de aprobación

Se revisa el conjunto exacto de outputs, identificados por versión, orden y hash. Si se cambia el resultado, debe obtenerse una nueva versión y revisión; no se modifica en sitio. El esquema físico deberá vincular ejecución final y outputs de modo inequívoco.

<a id="sec-09"></a>

## 10 — Datos

### Modelo entidad–relación: contenido

PostgreSQL relacional, identificadores UUID, fechas TIMESTAMPTZ y JSONB para configuraciones flexibles. Las siguientes 16 tablas son una línea base conceptual; las migraciones fijarán los tipos, restricciones e índices definitivos.

| Tabla | Campos principales |
| --- | --- |
| projects | id PK; name; description; niche; brand_config JSONB; status; timestamps |
| buyer_personas | id PK; project_id FK; name; profile; pain_points/goals/objections JSONB; active |
| publications | id PK; project_id FK; buyer_persona_id FK nullable; title; topic; objective; copy_type; hook; script; copy; cta; hashtags JSONB; scheduled_at; timestamps |
| productions | id PK; project_id FK; publication_id FK nullable; name; content_type; timestamps |
| production_drafts | id PK; production_id FK UNIQUE; based_on_version_id nullable; configuration JSONB; revision; timestamps |
| production_versions | id PK; production_id FK; version_number; parent_id nullable; template_key/version; config_snapshot JSONB; hash; timestamps |
| production_outputs | id PK; version_id FK; storage_key; mime; size; checksum; order_index; metadata JSONB |
| reviews | id PK; version_id FK; status; notes; reviewed_at |
| exports | id PK; version_id FK; format; options JSONB; destination; status; created_at |

![Er contenido](assets/er-contenido.png)

Aristas del padre al dependiente; discontinuas = FK opcional. Unicidad (production_id, version_number) y (version_id, order_index).

### Modelo entidad–relación: medios y trabajos

| Tabla | Campos principales |
| --- | --- |
| generation_configs | id PK; project_id nullable; name; description; tool_key; provider_key; parameters; creative_context; tags JSONB; timestamps |
| media_assets | id PK; project_id nullable; generation_config_id nullable; name; description; media_type; origin_type; saved_to_library; license_info |
| asset_files | id PK; asset_id FK; storage_key UNIQUE; file_name; mime; size; checksum; technical_metadata JSONB |
| asset_usages | id PK; version_id FK; asset_file_id nullable; purpose; original_metadata; config_snapshot JSONB; used_at |
| production_jobs | id PK; version_id FK; status; progress; error; timestamps |
| tool_executions | id PK; job_id nullable; generation_config_id nullable; tool_key; provider_key; provider_version; config_snapshot; input_hash; status; reused_from nullable; review_status; notes; error; timestamps |
| execution_files | id PK; execution_id FK; asset_file_id nullable; direction INPUT/OUTPUT; purpose; original_metadata JSONB |

![Er medios](assets/er-medios.png)

ON DELETE SET NULL en referencias históricas a archivos y configuraciones editables. Nunca cascada desde biblioteca hacia outputs. Validar referencias JSON de borradores. En diseño físico agregar mecanismo inequívoco de identificación de ejecución final, evaluación de configuración y recuperación de borrado.

### Persistencia, integridad y almacenamiento

#### Restricciones y consultas

Validar que buyer persona/publicación/producción pertenecen al mismo proyecto. Claves foráneas, índices de FKs y búsquedas (proyecto, tipo, estado, hash) según consultas. Hash no necesariamente único. Restricción de versión y orden; borrador único. No usar synchronize=true en el MVP; migraciones TypeORM desde el inicio.

#### Almacenamiento fuera de la base de datos

| Ruta configurable | Contenido |
| --- | --- |
| kinetik-data/library/ | Copias gestionadas de imágenes, videos, audio, animaciones. |
| kinetik-data/productions/{id}/{version}/ | Archivos finales autónomos e inmutables tras aprobación. |
| kinetik-data/intermediate/ | Resultados intermedios reutilizables si existen y son compatibles. |
| kinetik-data/temporary/ | Archivos de trabajo, borrado seguro tras finalización. |
| kinetik-data/models/ | Modelos administrados directamente; respetar cachés nativas cuando corresponda. |
| kinetik-data/logs/ y exports/ | Logs técnicos y copias de exportación. |

PostgreSQL conserva su propio directorio de datos. No almacenar binarios pesados dentro de la BD. Separar datos reales del repositorio y del entorno de pruebas. Los respaldos requieren tanto base de datos como archivos, con consistencia documentada.

#### Edición y borrado seguro

Importar a una ubicación contenida; comprobar hash; registrar nueva identidad. Al sustituir, conservar snapshots y permitir eliminar los bytes anteriores. Si hay referencias históricas, mantener metadatos con referencia nula. Coordinar reserva/bloqueo local, intención persistida y reconciliación FS/BD; no prometer atomicidad que el sistema de archivos no ofrece.

#### Reutilización

Clave de etapa = hash de entradas normalizadas, parámetros relevantes, identidad/hash de archivos y versión del proveedor. Verificar salida y registrar reutilización. Eliminar resultados intermedios puede requerir regeneración; el final aprobado sigue autónomo.

<a id="sec-10"></a>

## 11 — Arquitectura

### Monolito modular y dependencias

![Arquitectura](assets/arquitectura.png)

Las capas de presentación y aplicación coordinan casos de uso. El dominio no depende de NestJS, TypeORM ni binarios. Infraestructura implementa puertos; la composición de dependencias se realiza mediante DI. El diagrama distingue dependencia conceptual e interacción en ejecución.

| Módulo | Responsabilidad |
| --- | --- |
| Projects / Content | Proyectos, marca, personas, publicaciones e importación. |
| Production / Processing | Borradores, versiones, revisión, jobs, etapas y cancelación. |
| Library / Configurations | Archivos, metadatos, reutilización y presets independientes. |
| Tools / Delivery | Registro de capacidades, adaptadores, diagnóstico y exportación. |

Patrones: Repository, Adapter, Strategy, DI; Facade solo cuando simplifique. Sin CQRS, microservicios, Redis, Kubernetes ni plugins dinámicos para el MVP.

### Procesamiento y API REST

#### Ejecución secuencial

API valida y reserva una operación pesada; responde 202 con jobId. Worker/proceso externo ejecuta etapas necesarias: preparación, TTS, STT, render y composición. Polling de estado; progreso real cuando medible. Control de cancelación y procesos descendientes en Windows. No bloquear HTTP durante procesamiento pesado.

| Ruta conceptual | Responsabilidad |
| --- | --- |
| GET/POST /projects | Listar/crear proyectos. |
| POST /publications/import | Validar y confirmar importación (contrato por definir). |
| PUT /productions/:id/draft | Guardar revisión del borrador. |
| POST /productions/:id/generate | Autorizar ejecución, devolver 202 o error de ocupado. |
| GET /jobs/:id; POST /jobs/:id/cancel | Estado y solicitud de cancelación. |
| GET/POST /assets; DELETE /assets/:id | Biblioteca y borrado validado. |
| GET/POST /configurations | Configuraciones independientes. |
| POST /tools/:key/execute | Ejecutar operación independiente. |
| POST /versions/:id/reviews; /exports | Revisar y exportar resultados exactos. |

#### Contratos y seguridad

Zod valida solicitudes y parámetros de herramientas, no sustituye reglas de negocio ni restricciones SQL. Usar Axios centralizado con TanStack Query; estados de servidor no duplicados en Zustand. API local, rutas de archivos contenidas, evitar shell y argumentos arbitrarios, límites de importación, sanitización de SVG/HTML no confiable, errores estructurados y logs sin secretos.

Rutas provisionales. Definir códigos 400/404/409/422 según caso, manejo de idempotencia y concurrencia, y OpenAPI consistente con Zod durante desarrollo.

### Repositorio, instalación y launcher

| Directorio | Contenido |
| --- | --- |
| apps/web | React, interfaz y navegación. |
| apps/api | NestJS, casos de uso y persistencia. |
| packages/contracts | Zod y tipos compartidos. |
| packages/media-core | Adaptadores y utilidades técnicas; reutilizables por CLI. |
| poc | CLI y experimentos mínimos. |
| database/migrations; docs | Migraciones y documentación/ADR/diagramas. |
| scripts; tests; .github | Automatización, pruebas transversales, CI cuando corresponda. |

pnpm Workspaces, un lockfile, Node LTS compatible, dependencias declaradas por paquete, .env.example, no node_modules ni datos privados en Git. Crear carpetas conforme se necesiten. Scripts propuestos: dev, build, test, lint, typecheck, poc, doctor, db:migrate.

### Organización del código y las pruebas

Cada aplicación o paquete del monorepositorio mantendrá su código funcional en `src/` y sus pruebas en `tests/`. Los directorios de pruebas conservarán los nombres de los módulos del código fuente para facilitar su localización.

Las pruebas se clasificarán en `unit/`, `integration/`, `browser/`, `e2e/` o `performance/`, según corresponda. Los directorios se crearán únicamente cuando sean necesarios.

Las pruebas transversales que involucren varias aplicaciones o paquetes podrán ubicarse en `tests/` en la raíz del monorepositorio. No se requiere un paquete independiente para las pruebas de cada módulo.

La organización aplicada durante la POC se documenta en la [guía y catálogo de pruebas](../poc/tests/README.md).

![Launcher](assets/launcher.png)

PoC: instalación manual nativa. MVP: acceso directo, iniciar solo servicios necesarios, esperar disponibilidad, abrir navegador, mostrar mensajes claros, cerrar con seguridad sin detener servicios ajenos. Elegir script PowerShell o ejecutable según estabilidad; no exigir Electron/Tauri. Instalador completo e Inno Setup quedan para después. Docker Compose opcional para PostgreSQL, WSL2 para incompatibilidad Linux; no descargar/actualizar automáticamente.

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
| Calidad | ESLint, Prettier | Biome. |
| Gestión | pnpm Workspaces, Git, GitHub | npm; Turborepo si necesario; Nx, Yarn, Bun candidatos. |

Stack previsto para la aplicación web. Confirmar versiones, interoperabilidad ESM/decoradores y compilaciones nativas durante la implementación del MVP. Las dependencias de la POC se registran en los manifiestos del workspace.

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

Decisiones de selección: [motor visual](decisions/001-visual-engine-selection.md), [motor de voz](decisions/002-tts-engine-selection.md) y [motor de subtítulos](decisions/003-subtitle-engine-selection.md). La selección técnica no sustituye las verificaciones de licencias y procedencia necesarias para publicar contenido o distribuir el software.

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

Dirección aprobada: Graphite Studio + simplicidad de Slate + azul eléctrico. Estética propia de un estudio multimedia, inspirada de manera general en herramientas profesionales sin replicar su identidad. Modo claro y oscuro con Zustand y persistencia local; colores de cada proyecto independientes de la interfaz.

![Graphite blue](assets/graphite-blue.png)

Referencia visual conceptual con datos genéricos: estudio Graphite Blue, navegación lateral, biblioteca, vista previa central, secuencia inferior y panel de configuración. No representa una interfaz implementada ni amplía el alcance del MVP.

| Token | Oscuro | Claro |
| --- | --- | --- |
| Fondo | #101319 | #F1F4F8 |
| Navegación | #171C25 | #FFFFFF |
| Panel | #1D232D | #FFFFFF |
| Superficie | #282F3C | #E8EDF4 |
| Borde | #323B49 | #D6DFEA |
| Primario | #2563EB | #2563EB |
| Acento | #7CB5FF | #1D4ED8 |
| Texto | #F1F5F9 | #172033 |

Tipografía propuesta: Inter. Paleta y logo provisionales; verificar contraste, legibilidad y accesibilidad durante la implementación. Variables CSS + Tailwind; preferencias de tema en Zustand.

### Pantallas y navegación

| Pantalla | Funciones principales |
| --- | --- |
| Inicio | Crear reel/historia/carrusel; continuar borradores y consultar trabajos recientes. |
| Proyectos | Marca, producto, buyer personas y proyecto activo. |
| Publicaciones | Carga manual, importación, contenido editable; preparar producción. |
| Producciones | Plantilla, parámetros, escenas, vista previa, progreso, revisión, versiones, exportación. |
| Biblioteca | Miniaturas, búsqueda, filtros, importación, selección, sustitución y eliminación. |
| Herramientas | Operaciones independientes: voz, transcripción, imagen, video, instrucciones. |
| Configuración | Tema, configuraciones nombradas, diagnóstico y disponibilidad de motores. |

![Wireframe produccion](assets/wireframe-produccion.png)

Wireframe funcional simplificado: izquierda contenido, centro vista previa, derecha parámetros, abajo secuencia de escenas. La secuencia no es un editor libre de video.

Flujo guiado: seleccionar contenido → elegir formato/plantilla → personalizar → autorizar/generar → revisar → exportar. Opciones avanzadas plegables; herramienta independiente accesible directamente. Componentes reutilizables: AppSidebar, MediaPreview, SceneStrip, ConfigurationPanel, JobProgress, ReviewPanel y ExportDialog, creados cuando se necesiten.

#### Zonas seguras y guías de composición

El editor de producción incorporará una sección de zona segura dentro del panel derecho de configuración.

Controles previstos:

- Activación de zona segura y visibilidad independiente de sus guías.
- Selector de plataforma y perfil.
- Campos numéricos de los cuatro márgenes.
- Selector de unidades: píxeles o porcentajes.
- Reglas horizontales y verticales.
- Guías arrastrables sobre la previsualización.
- Alineación magnética configurable.
- Simulación de controles de plataformas sociales.
- Advertencias de elementos fuera de los límites.
- Reajuste automático de composición.
- Guardado y restablecimiento de perfiles.

Los márgenes se almacenarán proporcionalmente respecto a las dimensiones del lienzo. La interfaz permitirá trabajar con medidas exactas en píxeles. El origen de coordenadas será la esquina superior izquierda del lienzo: las guías izquierda y superior indican directamente el margen desde ese borde; las guías derecha e inferior se convierten restando su posición al ancho y alto respectivamente.

El perfil multiplataforma podrá calcularse mediante la intersección de las zonas seguras seleccionadas para un mismo formato. El cálculo de posición y tamaño utilizará las dimensiones reales del lienzo, independientemente del zoom de la previsualización.

La composición automática utilizará el área útil para títulos, subtítulos, cifras, CTA, logotipos y otros elementos importantes. Los fondos y elementos decorativos podrán extenderse hasta los bordes del lienzo. Las imágenes y personajes sujetos a límites se ajustarán según los parámetros admitidos por la plantilla, preservando sus proporciones cuando corresponda.

Las reglas, guías y controles simulados constituyen elementos exclusivos del editor y no forman parte de la composición renderizada.

El diseño respetará la identidad visual Graphite Blue y la estructura de paneles existente.

La manipulación de guías y elementos se limitará a las capacidades admitidas por cada plantilla, sin convertir Kinetik en un editor generalista.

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

Durante la POC se utiliza Node.js Test Runner con TypeScript y TSX, además de pruebas HTML ejecutadas en un navegador real. Vitest, React Testing Library, Supertest y Playwright corresponden a la estrategia prevista para el MVP.

Los comandos disponibles durante la POC son `pnpm test`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:browser` y `pnpm typecheck`.

`pnpm test` ejecuta las pruebas unitarias y de integración. Las pruebas de navegador se abren mediante un comando independiente y requieren verificar visualmente su informe.

Consultar la [guía y catálogo de pruebas de la POC](../poc/tests/README.md).

### Plan de verificación y productividad

| Nivel | Estrategia |
| --- | --- |
| Unitario | Vitest: Zod, reglas de negocio, hashes, dependencias, cálculos. |
| Integración / API | Vitest, Supertest, PostgreSQL de pruebas, directorios aislados; mocks de proveedores. |
| Frontend | React Testing Library: formularios, errores, tema y acciones; Playwright en flujos críticos reales. |
| Multimedia | FFprobe para metadatos; FFmpeg para decodificación; muestras cortas reales y revisión humana. |
| Rendimiento | Medir tiempo activo/total, CPU, RAM pico, disco, errores; ejecución secuencial, con metodología y limitaciones documentadas. Conservar datos particulares del entorno en informes locales. |
| Usabilidad | Prueba con un operador sin conocimientos técnicos: inicio desde escritorio, generación y exportación sin asistencia. |

#### PoC: criterios de selección

Las comparativas de motores visuales, voz y transcripción se consideran resueltas técnicamente conforme a los ADR correspondientes. Las POC-012–016 han completado la validación de mezcla, composición vertical, segmentación semántica, reutilización explícita, cancelación de un árbol controlado, rendimiento experimental y producción representativa. La medición de CPU del renderizado es no concluyente; no se establecen requisitos de hardware ni garantías de rendimiento. La revisión de plataformas permanece pendiente. No repetir comparativas ni ampliar catálogos de efectos sin una incertidumbre técnica concreta que impida avanzar.

#### Productividad: hipótesis, no resultados

| Referencia | Criterio de evaluación |
| --- | --- |
| Flujo manual equivalente | Medir línea base de tiempo activo y calidad. |
| Primera versión utilizable | Comprobar reducción del esfuerzo repetitivo. |
| MVP optimizado | Definir metas medibles tras la PoC y evaluar mejoras. |

Registrar preparación creativa, selección de archivos, configuración, correcciones, revisión y tiempo desatendido. Comparar publicaciones semejantes sin sacrificar calidad. El ahorro no se deduce de los tiempos de render por sí solos.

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

#### Definition of Done

Cumple requisitos y aceptación; respeta arquitectura y reglas; pruebas correspondientes pasan; maneja errores sin regresiones conocidas; documentación necesaria y commits versionados. En medios, además revisión estética, sonora y sincronización. Las funcionalidades nuevas y las correcciones deben incorporar o actualizar las pruebas correspondientes según su alcance y riesgo. Mantener actualizado el catálogo de pruebas cuando cambien los casos comprobados. No exigir cobertura 100% ni TDD estricto.

#### Aceptación integral

Un operador sin conocimientos técnicos abre Kinetik desde escritorio, selecciona proyecto, importa o carga contenido, elige plantilla, personaliza, genera, revisa, aprueba, exporta y cierra sin comandos ni asistencia. Pendiente de ejecutar sobre aplicación real.

<a id="sec-14"></a>

## 15 — Backlog

### Roadmap incremental de entregas

| Versión | Entrega | Resultado esperado |
| --- | --- | --- |
| v0.1.0 | PoC | CLI y comparativas, salida real 10 s → 30 s; reutilización, diagnóstico básico. |
| v0.1.x | CLI utilizable | Plantillas iniciales y primer reel representativo revisado y exportado. |
| v0.2.0 | Web de reels | Backend, BD, interfaz, mínimo proyecto/recursos, generar/revisar/exportar. |
| v0.3.0 | Contenido | Proyectos completos, marca, buyer personas e importación. |
| v0.4.0 | Biblioteca | Archivos, historial, borrado, configuraciones independientes y herramientas. |
| v0.5.0 | Historias | PNG y MP4 mediante plantillas parametrizables. |
| v0.6.0 | Carruseles | Diapositivas ordenadas y exportación de imágenes. |
| v0.7.0 | Estabilización | Launcher, diagnóstico, usabilidad y pruebas integrales. |
| v1.0.0 | MVP | Uso cotidiano real; tres formatos, biblioteca, configuración, revisión y exportación. |

Los identificadores de versión son hitos previstos y se ajustarán según resultados. v0.2 es la primera entrega web utilizable de reels y requiere una base mínima de proyecto e importación directa de recursos; v0.3/v0.4 completan los módulos. Implementar flujos funcionales incrementales desde la interfaz hasta la persistencia y el procesamiento, sin esperar a completar todos los módulos del backend. No esperar v1.0 para producir contenido: aprovechar la CLI si satisface la calidad y los permisos de uso correspondientes. La v0.1.x no exige ampliar la infraestructura experimental antes de iniciar v0.2.

#### Gestión

GitHub Issues + Projects: Backlog, To Do, In Progress, Review, Done, Deferred y Discarded (motivo). Cada tarea tendrá descripción, prioridad, complejidad, versión, dependencias, aceptación y vínculo a commits. Git privado al inicio; público solo tras revisar recursos, secretos, historial y licencias.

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
| EP-05 | Plantillas iniciales | 0.1.x | RF-06/08/10 |
| EP-06/07 | Backend, persistencia e interfaz | 0.2 | RF-07/09/28; RNF-03/05/06 |
| EP-08 | Producción/revisión de reels | 0.2 | RF-05/09–14 |
| EP-09 | Proyectos e identidad | 0.3 | RF-01/02 |
| EP-10 | Publicaciones e importación | 0.3 | RF-03/04 |
| EP-11 | Biblioteca multimedia | 0.4 | RF-15–19/21 |
| EP-12 | Configuraciones reutilizables | 0.4 | RF-20–22 |
| EP-13 | Herramientas independientes | 0.4 | RF-23–27 |
| EP-14 | Historias | 0.5 | RF-05/12/14 |
| EP-15 | Carruseles | 0.6 | RF-05/12/14 |
| EP-16 | Launcher y diagnóstico | 0.7 | RF-25/28; RNF-03 |
| EP-17/18 | Testing, rendimiento y documentación | Todas | RNF-01–12; CP-001–028 |
| EP-19 | Zonas seguras, reglas y guías de composición | 0.2–0.6 | RF-29; RN-28–30; HU-25; CP-023–028 |

EP-19: cálculo y composición experimental validados en POC-013 y POC-016; incorporar campos numéricos, reglas, guías arrastrables, alineación magnética, advertencias y simulación de plataformas en v0.2; administración completa de perfiles reutilizables en v0.4; perfiles para historias en v0.5 y márgenes opcionales para carruseles según plataforma en v0.6.

#### Prioridades transversales

Must: salida válida, revisión y autorización, importación, seguridad local, historial, borrado libre de archivos históricos, presets independientes, tres formatos, zonas seguras configurables, segmentación semántica de subtítulos automáticos y uso sin comandos. Should: optimizar aún más el tiempo activo, la calidad de las vistas previas y la eficiencia de la reutilización. La reutilización básica y la vista previa cuando sea viable siguen dentro del MVP. Opcional: rembg avanzado, módulos D3, Lottie adicional, Ollama. No introducir nuevas herramientas sin necesidad medida.

El backlog de épicas es la línea base; las Issues de cada versión desglosarán criterios y dependencias. El repositorio privado está operativo. El estado del tablero se verificará al organizar las entregas del MVP.

<a id="sec-15"></a>

## 16 — Decisiones

### Registro consolidado de decisiones

| ID | Decisión | Estado |
| --- | --- | --- |
| ADR-01 | Web local / Windows | Aprobado; acceso exclusivo mediante localhost; auth pendiente. |
| ADR-02 | Monolito modular / capas | Aprobado; DI, puertos y adaptadores. |
| ADR-03 | PostgreSQL + TypeORM | Aprobado; sustituye SQLite preliminar; JSONB/migraciones. |
| ADR-04 | Binarios fuera de BD | Aprobado; resultados finales autónomos. |
| ADR-05 | Un trabajo pesado secuencial | Aprobado; polling, cancelación y reinicio, sin cola avanzada. |
| ADR-06 | Reutilización por entradas/configuración | Aprobado; verificar archivos, hashes y versiones. |
| ADR-07 | Borrado histórico y presets independientes | Aprobado; no retención obligatoria de bytes. |
| ADR-08 | Stack web TS | Aprobado: React/Vite, NestJS, Zod, TanStack, Axios, Zustand. |
| ADR-09 | Motor visual y TTS | HyperFrames y Qwen3-TTS seleccionados técnicamente; consultar los ADR específicos y condiciones de licencias. |
| ADR-10 | Multimedia y STT | FFmpeg/FFprobe, Sharp, Whisper.cpp prioritarios; rembg condicional. |
| ADR-11 | IA local opcional | ChatGPT externo; importación; sin APIs pagas ni agentes obligatorios. |
| ADR-12 | pnpm Workspaces | Aprobado; npm alternativa; Turborepo/Nx cuando se justifique. |
| ADR-13 | Instalación y launcher | Aprobado en alcance; inicio simple MVP, instalador completo futuro. |
| ADR-14 | Graphite Blue | Aprobado; claridad Slate, azul, tema claro/oscuro, independiente de marca. |
| ADR-15 | Testing y entregas | Aprobado; Vitest/RTL/Supertest/Playwright progresivos, PoC primero. |

IDs ADR de esta edición, no equivalentes uno a uno a D001–D068 del análisis original. Agrupan las decisiones vigentes y sus sustituciones conocidas; no recrean el registro histórico literal.

### Pendientes, riesgos y condiciones de cierre

| Pendiente / riesgo | Tratamiento |
| --- | --- |
| Autenticación y roles | Confirmar aplazamiento bajo localhost. No habilitar acceso remoto/LAN sin diseño y pruebas de seguridad. |
| Rendimiento del entorno local | Mediciones experimentales de TTS/STT y render 720p/1080p disponibles. Mejorar el muestreo de CPU, medir máximos de memoria y espacio temporal, repetir en condiciones comparables y determinar requisitos de hardware cuando corresponda. |
| Licencias y compatibilidad | Verificar versión, compilación, pesos, recursos y redistribución antes de usar/adoptar. |
| Integridad FS/BD | Definir y probar reserva, borrado pendiente, reconciliación y trazabilidad final. |
| Identidad y UI | Ajustar paleta, tipografía, accesibilidad y paneles con datos representativos y pruebas de usabilidad. |
| Launcher | Seleccionar script/exe y gestión de PostgreSQL; inicio/cierre sin detener servicios ajenos. |
| Contratos y esquema físico | Precisar estados, constraints, snapshots, links de outputs/reviews y migraciones. |
| Productividad y calidad | Evaluar tiempo humano y total de publicaciones comparables; ajustar metas. |

#### Perfiles iniciales de zonas seguras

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

#### Control de alcance y fuente

La especificación consolida los requisitos, reglas y decisiones de arquitectura vigentes. La numeración corresponde a la línea base documental consolidada y no establece una equivalencia individual con los inventarios preliminares. Los diagramas representan el diseño conceptual y se actualizarán cuando se definan los contratos y el esquema físico durante la implementación.

#### Siguiente paso

Concluir el versionado de la línea base v0.1.0 e iniciar v0.2.0 con entregas funcionales incrementales para el flujo web de reels. Aprovechar los módulos y contratos validados sin trasladar automáticamente la infraestructura experimental. Mantener el alcance del MVP y sus requisitos de seguridad, integridad, privacidad y licencias; resolver las limitaciones técnicas en las tareas correspondientes.
