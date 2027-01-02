# Kinetik

[![CI](https://github.com/gastongiorgio/kinetik/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gastongiorgio/kinetik/actions/workflows/ci.yml)

Aplicación web generalista de edición visual, producción multimedia y automatización de contenido digital, inicialmente local.

## Descripción

Kinetik busca que una persona pueda crear reels, historias y carruseles de calidad con unas pocas decisiones y sin aprender otro editor ni organizar manualmente cada elemento. El objetivo es automatizar la preparación, selección o generación de medios, montaje, sincronización y presentación de las piezas, para empezar a publicar cuanto antes y sostener un volumen de contenido mayor. El editor visual es una herramienta complementaria para corregir excepciones, personalizar o crear libremente; comparte el mismo borrador con el flujo automático. Esta es la dirección del producto, no una afirmación de que todas las capacidades estén implementadas.

La visión incluye producción individual y por lotes de publicaciones de un mismo formato, con contexto creativo compartido y personalización individual. La composición se prepara y previsualiza como borrador editable antes de autorizar el render definitivo; el resultado exacto se revisa antes de exportar. La IA es opcional y los recursos externos pueden importarse sin depender de un proveedor concreto.

El proyecto utiliza un monorepositorio que contiene una prueba de concepto multimedia independiente, una aplicación web y una API REST.

## Desafíos técnicos y aprendizajes

Kinetik se desarrolla como una aplicación de producción multimedia y como un proyecto de práctica de ingeniería de software.

Las decisiones técnicas se respaldan mediante código, pruebas, mediciones y documentación de sus limitaciones.

| Desafío | Solución y evidencia |
| --- | --- |
| Selección del motor visual | HyperFrames obtuvo un tiempo promedio de 17,39 s frente a 21,93 s de Remotion en un benchmark específico. [ADR-001](docs/decisions/001-visual-engine-selection.md). |
| Arquitectura y contratos | Monorepositorio, NestJS, React, PostgreSQL y contratos Zod compartidos. [API](apps/api/README.md). |
| Protección de borradores | Control optimista de revisión y recuperación de conflictos. [ADR-004](docs/decisions/004-composition-model.md). |
| Integridad multimedia | Identidad lógica y física independiente, SHA-256 y operaciones recuperables. [Modelo de recursos](docs/diagrams/media-er-model.md). |
| Geometría del editor | Coordenadas reales independientes del zoom, transformación y pruebas de interacción. [Editor](apps/web/src/features/productions/editor/). |
| Selección multimedia | Persistencia independiente de biblioteca, espacio de trabajo y composición. |
| Tipografías y medición | Carga asíncrona, normalización de variantes y protección contra resultados obsoletos. [Catálogo](apps/web/src/features/productions/editor/fonts/). |
| Arquitectura temporal multipista | Separación de escenas e intervalos globales, compatibilidad con borradores anteriores y recortes no destructivos. [ADR-004](docs/decisions/004-composition-model.md). |

Consultar la [bitácora de desarrollo y aprendizajes técnicos](docs/development-journal.md) para conocer las dificultades encontradas, alternativas evaluadas, soluciones, resultados y limitaciones.

Las mediciones experimentales no representan garantías universales de rendimiento ni acreditan todavía la productividad del MVP.

## Objetivos

- Reducir el trabajo activo de producción multimedia de una o dos horas por publicación a minutos, como objetivo a validar con piezas comparables.
- Delegar la creación individual y por lotes desde el objetivo, el guion y unas pocas preferencias, sin montaje manual obligatorio ni pérdida de calidad.
- Generar reels, historias y carruseles.
- Integrar motores de procesamiento mediante adaptadores.
- Facilitar la reutilización de recursos y configuraciones.
- Priorizar el procesamiento local y las alternativas gratuitas compatibles, sin gastos no autorizados.
- Mantener libertad creativa mediante escenas, capas y pistas temporales editables.
- Conservar una única aplicación web adaptable a distintos dispositivos, preparada para un futuro despliegue cloud autónomo.
- Proporcionar una interfaz accesible y personalizable.
- Mantener una arquitectura extensible y mantenible.

## Centro de operaciones

Kinetik contempla un dashboard de Inicio modular y personalizable que conecta el trabajo creativo con la planificación editorial y el análisis de resultados.

La evolución prevista incluye accesos rápidos, continuidad de producciones, estado de trabajos, calendario editorial, indicadores de productividad, métricas sociales y comerciales, publicaciones destacadas y alertas.

El operador podrá mostrar, ocultar y reordenar módulos, conservar preferencias y filtrar la información disponible según contexto. Las integraciones externas se incorporarán según permisos, viabilidad, costos y calidad de datos, manteniendo alternativas manuales.

Estas capacidades se desarrollarán progresivamente. El dashboard operativo inicial de v0.2.0 utiliza datos reales de Kinetik: resumen, continuidad del trabajo, videos recientes y proyectos activos, con filtro por proyecto y módulos personalizables. Su implementación fue validada localmente; la integración de #27 queda sujeta al PR y CI.

## Continuidad del desarrollo

Consultar [AGENTS.md](AGENTS.md) para conocer las instrucciones generales de desarrollo y [Estado y continuidad del desarrollo](docs/development-status.md) para retomar la unidad activa, verificar las funcionalidades implementadas, consultar los pendientes y continuar desde el siguiente paso documentado.

## Estado del proyecto

La validación técnica de la prueba de concepto (POC) `v0.1.0` se encuentra finalizada, con sus capacidades y limitaciones documentadas.

La infraestructura de la aplicación web, los módulos básicos de Projects y Productions, el contrato común de composición multimedia, la persistencia de borradores con control de revisión y la biblioteca de recursos multimedia están implementados. El próximo hito es `v0.2.0`, primera aplicación web utilizable para la producción multimedia, con un flujo completo de reels como objetivo y capacidades compartidas de historias y carruseles incorporadas progresivamente.

### Infraestructura implementada

- Monorepositorio administrado mediante pnpm Workspaces.
- API REST desarrollada con NestJS.
- Configuración del entorno validada mediante Zod.
- Persistencia con PostgreSQL y TypeORM.
- Bases de datos independientes para desarrollo y pruebas.
- Infraestructura de migraciones versionadas.
- Aplicación web desarrollada con React, TypeScript y Vite.
- Sistema de diseño Graphite Blue mediante Tailwind CSS y shadcn/ui.
- Temas claro y oscuro con persistencia local.
- Navegación tipada mediante TanStack Router.
- Estructura compartida de navegación y espacios de trabajo.
- Comunicación HTTP mediante Axios y TanStack Query.
- Validación de respuestas de la API mediante Zod.
- Indicador de disponibilidad del backend y PostgreSQL.
- Pruebas automatizadas y scripts centralizados de desarrollo y validación.
- Política de antigüedad mínima de publicación de dependencias.
- Paquete compartido de contratos y validaciones Zod (`@kinetik/contracts`).
- Módulo inicial de Projects con dominio, casos de uso, API REST y persistencia PostgreSQL.
- Creación, listado, consulta y selección de proyectos desde la interfaz web.

El módulo inicial de Projects está integrado en main mediante PR #5 (commit 18e14f9).

La gestión básica de Productions incorpora:

- Creación, listado, filtrado, consulta y cambio de nombre de producciones.
- Tipos de contenido REEL, STORY y CAROUSEL.
- Persistencia PostgreSQL y contratos Zod compartidos.
- Integración entre Projects y Productions.
- Restricciones de escritura para proyectos archivados.
- Selección persistente de proyectos y producciones.
- Navegación contextual y acceso a Inicio desde la marca Kinetik.

La creación de registros de producción no implica todavía generación multimedia.

### Modelo común de composición

El paquete `@kinetik/contracts` incorpora `CompositionDocument`, un contrato multimedia compartido, validado y versionado, independiente de los motores de renderizado.

- Modalidades estáticas para historias y carruseles, y temporales para reels e historias animadas.
- Lienzos configurables, páginas, escenas y capas ordenadas.
- Elementos de texto, imágenes, formas y video.
- Pistas globales de audio, subtítulos y superposiciones.
- Subtítulos semánticos con marcas temporales por palabra.
- Referencias multimedia portables, hashes SHA-256 y metadatos de recursos.
- Márgenes proporcionales y políticas de zonas seguras.
- Validación estructural y semántica de referencias, identificadores, recortes y límites temporales.
- Serialización JSON y versión explícita del esquema.

El modelo cuenta con 522 pruebas automatizadas propias. Consultar la [documentación de contratos compartidos](packages/contracts/README.md) para conocer las estructuras, convenciones y limitaciones.

### Persistencia de borradores

La API permite crear, consultar y actualizar un borrador editable por producción mediante el contrato compartido `CompositionDocument`.

- Persistencia PostgreSQL mediante JSONB y migraciones versionadas.
- Compatibilidad con reels, historias estáticas y animadas, y carruseles.
- Control optimista de concurrencia mediante revisiones.
- Inserción y actualización atómicas para evitar sobrescrituras.
- Restricciones de escritura para proyectos archivados.
- Endpoints REST de creación, consulta y actualización.

La integración de borradores con el frontend está implementada. El editor permite crear, cargar y guardar borradores manualmente, detectar conflictos de revisión, recuperar cambios y proteger la navegación cuando existen modificaciones pendientes.

El historial de versiones inmutables, el guardado automático, los controles temporales avanzados, la resolución operativa de recursos para renderizado y la exportación permanecen pendientes.

Consultar la [documentación de la API](apps/api/README.md) para conocer los contratos HTTP y las restricciones de persistencia.

### Biblioteca de recursos multimedia

La biblioteca permite importar, organizar, buscar, filtrar, seleccionar, previsualizar y eliminar imágenes, videos y audios mediante la interfaz web.

- Copias gestionadas independientes de los archivos originales.
- Almacenamiento físico configurable fuera del repositorio y PostgreSQL.
- Validación de contenido mediante Sharp y FFprobe, metadatos técnicos y SHA-256.
- Recursos globales, asociados a proyectos y exclusivos de producciones, accesibles desde la biblioteca y el editor.
- Importación de hasta 512 MiB por archivo de manera predeterminada, configurable desde el backend.
- Entrega de contenido mediante streaming HTTP y solicitudes parciales de bytes.
- Eliminación definitiva con confirmación de impacto, conservación de metadatos históricos y reintento de eliminaciones pendientes.
- Integración mediante Axios, TanStack Query y contratos Zod compartidos.

La biblioteca no modifica los archivos originales. El editor mantiene una selección persistente por contenido, permite importar directamente, elegir ámbito, seleccionar varios recursos e insertar imágenes y videos mediante clic y arrastre. Quitar del panel no elimina archivos ni modifica capas. La edición multimedia independiente, la papelera y la restauración permanecen pendientes.

### Editor visual compartido

El editor común para reels, historias y carruseles admite operaciones de edición visual estática y temporal. La issue #16 está integrada en main. La edición temporal multipista de la issue #17 está integrada en main mediante el PR #31. Las herramientas de zonas seguras de la issue #18 están implementadas y validadas localmente.

- Creación de composiciones iniciales según el formato.
- Modalidades estática y temporal.
- Lienzo proporcional con dimensiones configurables.
- Formatos predefinidos y resolución personalizada.
- Zoom continuo y ajuste al espacio disponible.
- Edición en línea del nombre y las dimensiones.
- Selector cromático reutilizable para el fondo del lienzo.
- Catálogo contextual de recursos con búsqueda y filtros.
- Creación, duplicación, eliminación y reordenamiento de páginas y escenas.
- Inserción y edición de textos, formas 2D, imágenes y videos compatibles.
- Manipulación directa de posición, dimensiones y rotación.
- Controles numéricos y desplazamiento mediante teclado.
- Gestión de capas con orden, nombre, duplicación, visibilidad, bloqueo y opacidad.
- Catálogo de 30 familias modernas locales y nueve tradicionales compatibles.
- 112 variantes tipográficas y selector con búsqueda y vista previa.
- Herramientas flotantes y propiedades bajo demanda.
- Inspector de propiedades contextual.
- Panel inferior compacto y redimensionable.
- Guardado manual y recuperación de conflictos.
- Protección contra pérdida de cambios durante la navegación.

### Edición temporal multipista

- Línea de tiempo horizontal con regla graduada y zoom.
- Escenas proporcionales a su duración.
- Pistas visuales globales independientes de las escenas.
- Desplazamiento horizontal y reorganización vertical.
- Creación de pistas según necesidad y retirada de pistas vacías.
- Recortes no destructivos, ajuste numérico de duración de clips y desplazamiento por arrastre.
- Inserción y edición temporal de clips de audio.
- Clasificación de audio en narración, música y efectos sonoros.
- Control individual del volumen y activación de pistas.
- Representación de bloques de subtítulos existentes.
- Menús contextuales y diferenciación visual por tipo de elemento.
- Compatibilidad con borradores anteriores.

El documento de composición permanece independiente del renderizador. Los archivos originales no se modifican durante la edición temporal.

La reproducción sincronizada, el cabezal de reproducción, la generación de narraciones y subtítulos, el renderizado MP4, la revisión y la exportación se han integrado. El primer reel completo se validó el 02/01/2027 (#24); consultar el estado de continuidad para la evidencia y sus límites. Las miniaturas generalizadas, las transiciones y los efectos avanzados siguen pendientes.

La validación web del 16/12/2026 aprobó 1140 pruebas distribuidas en 31 archivos, incluidas 356 de EditorWorkspace.

Consultar [la documentación del frontend](apps/web/README.md) y [el estado de continuidad](docs/development-status.md).

### Zonas seguras y alineación espacial

- Márgenes configurables en píxeles y porcentajes.
- Reglas espaciales adaptativas y guías arrastrables.
- Alineación magnética con el lienzo, las guías y otros elementos.
- Indicadores dinámicos de alineación y separación.
- Regla general de posicionamiento y excepciones individuales.
- Políticas de cumplimiento, advertencia y posicionamiento libre.
- Restricciones durante transformaciones y ajustes de texto.
- Corrección contextual de elementos fuera de los márgenes.
- Perfiles orientativos para reels, historias y carruseles.
- Sombreado opcional de las zonas exteriores al área segura.
- Preferencias visuales independientes del documento multimedia.
- Reordenamiento de capas locales y globales, con pruebas de regresión.

Las herramientas se implementaron mediante contratos y operaciones geométricas compartidas, independientes del motor de renderizado.

Los perfiles constituyen referencias de diseño, no garantías de visibilidad en plataformas sociales. Las guías y el sombreado son ayudas del editor y no forman parte del contenido exportable.

La generación automática por lotes y la comprobación de archivos exportados utilizando estas reglas permanecen pendientes.

### Validación de recursos multimedia

Validación local de la issue #14, 9 de diciembre de 2026, código registrado en el commit `e28939d`: 864 pruebas de Contracts, 397 unitarias de API, 251 E2E de API y 214 de Web aprobadas (1726 en total). Se incorporaron 586 casos respecto del inventario anterior.

El inventario acumulado de la validación integral comprende 1914 casos, incluidos los 188 de la POC previamente validados o inventariados. La POC permanece intacta respecto de `v0.1.0`; su suite no se volvió a ejecutar durante esta validación específica.

Se comprobó manualmente la importación y reproducción de imágenes, audio WAV y video MP4, incluido un archivo de video de aproximadamente diez minutos y 459 MB reportados por el operador. Se verificaron los ámbitos de biblioteca, la eliminación y la configuración efectiva del límite de importación.

La validación integral local del 9 de diciembre de 2026 aprobó los 1914 casos, sin fallos ni omisiones. Las cuatro migraciones están aplicadas en desarrollo y pruebas. El PR #26 está integrado en main mediante el commit 28d5cc9, con integración continua aprobada antes y después del merge.

### Integración continua

GitHub Actions ejecuta automáticamente las validaciones del monorepositorio en pull requests hacia main, cambios integrados en main y ejecuciones manuales.

El workflow utiliza Ubuntu 24.04, Node.js 24, pnpm, PostgreSQL 17 y FFmpeg. Instala las dependencias mediante el lockfile, aplica las migraciones sobre una base de datos temporal, ejecuta `pnpm check` y verifica la integridad de la POC mediante `pnpm git:check:poc`.

La prueba de cancelación de procesos específica de Windows se omite en Linux. Las pruebas de navegador y las validaciones audiovisuales manuales permanecen fuera del workflow.

Consultar el [workflow de integración continua](.github/workflows/ci.yml) y su [historial de ejecuciones](https://github.com/gastongiorgio/kinetik/actions).

### Validación de borradores

Validación local de la issue #11, 8 de diciembre de 2026, commit `f4a97ef`: 651 pruebas de contratos compartidos, 201 pruebas unitarias de API y 155 pruebas E2E de API aprobadas. Se incorporaron 216 pruebas nuevas.

El inventario acumulado de las suites incluidas en la validación integral comprende 1328 casos, incluyendo las suites de Web y POC previamente validadas. La ejecución integral de esta unidad se verificará mediante GitHub Actions en el pull request.

La migración de borradores se encuentra aplicada en las bases de desarrollo y pruebas.

### Previsualización audiovisual y fidelidad

Se implementó la previsualización audiovisual compartida de
composiciones estáticas y temporales mediante el contrato común.

Capacidades incorporadas:

- Evaluación visual y audiovisual por instante de composición.
- Reproducción, pausa y navegación temporal.
- Cabezal interactivo y desplazamiento manual.
- Línea temporal contraíble con controles persistentes.
- Ayudas visuales independientes de la reproducción.
- Visualización limpia en pantalla completa.
- Reproducción sincronizada de videos y audio.
- Mezcla simultánea mediante Web Audio API.
- Audio original de video y ganancias individuales.
- Representación temporal de subtítulos existentes.
- Pausa al ocultar el editor.
- Eliminación de evaluaciones redundantes.
- Liberación de sesiones multimedia retiradas.

La comprobación experimental de fidelidad utilizó una
composición representativa de 36 segundos y seis escenas,
renderizada con HyperFrames 0.10.8 a 1080 x 1920 y 30 FPS.

Se verificaron 21 clips y 47 estados temporales. Los 18
fotogramas comparados alcanzaron un SSIM mínimo de 0,986141
y promedio de 0,991181.

La comprobación audiovisual manual fue aprobada.

Consultar [HyperFrames](docs/integrations/hyperframes.md)
para las tolerancias y limitaciones de esta prueba.

La generación automática de narración y subtítulos,
la integración del render definitivo, la revisión y la
exportación permanecen en sus respectivas issues.

### Validación actual de la aplicación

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

### Validación técnica histórica

Validación histórica de cierre de código de Composition, 8 de diciembre de 2026, commit `4402a17`.

| Suite | Pruebas aprobadas |
| --- | ---: |
| POC: pruebas unitarias | 112 |
| POC: pruebas de integración | 76 |
| Backend: pruebas unitarias | 119 |
| Backend: pruebas E2E | 85 |
| Frontend: pruebas unitarias y de componentes | 133 |
| Contratos compartidos: pruebas unitarias | 587 |
| Total | 1112 |

La validación integral incluye comprobaciones de formato, análisis estático, tipado, compilación y pruebas según la configuración de cada paquete.

Las validaciones integrales anteriores de Projects y Productions comprendieron 337 y 590 pruebas, respectivamente. Las 24 pruebas históricas de navegador de la POC no se incluyen en las 1112 pruebas de esa validación histórica. La cantidad de pruebas no representa un porcentaje de cobertura. Las migraciones de Projects, Productions y ProductionDrafts están aplicadas en desarrollo y pruebas. La POC permanece intacta respecto de v0.1.0.

### Prueba de concepto

La POC `v0.1.0` permanece funcional e independiente dentro del monorepositorio.

- 16 de 16 POC ejecutadas y evaluadas.
- 188 pruebas de Node.js aprobadas: 112 unitarias y 76 de integración.
- 24 pruebas de navegador aprobadas en la última ejecución de su suite (POC-013).
- Inventario de la POC: 212 casos en 20 archivos de pruebas.
- TypeScript sin errores.

### Capacidades validadas en la POC

- Configuración multimedia JSON y validación mediante Zod.
- Renderizado vertical HD y Full HD con HyperFrames.
- Preparación de imágenes y videos mediante Sharp, FFmpeg y FFprobe.
- Síntesis de voz local con Qwen3-TTS.
- Transcripción y marcas temporales por palabra con Whisper.cpp.
- Segmentación semántica automática compartida por la exportación SRT y la composición experimental.
- Posicionamiento y personalización de títulos; márgenes de zona segura configurables en experimentos.
- Transiciones Cut y Fade; Dissolve y Slide validadas experimentalmente, incluida la superposición de dos segmentos de video.
- Mezcla de narración y música, reutilización explícita de recursos y exportación sin recodificar video compatible.
- Cancelación de un árbol controlado de procesos en Windows, eliminación del resultado parcial y preservación del original.

### Producción representativa

| Indicador | Resultado |
| --- | --- |
| Resolución / duración / FPS | 1080 × 1920 / 30 s / 30 |
| Fotogramas | 900 |
| Escenas | 5 (imágenes y videos) |
| Títulos / bloques semánticos | 5 / 14 |
| Formato | MP4, H.264 High y AAC LC |
| Integridad | Decodificación correcta; flujo de video conservado tras la mezcla |
| Evaluación audiovisual local | Aprobada con observación sobre el volumen de narración |

Las capacidades multimedia corresponden a módulos y experimentos de la POC, no a una aplicación web integrada. La medición de CPU del renderizado fue no concluyente y las mediciones de rendimiento no establecen requisitos mínimos de hardware. La comprobación en plataformas sociales y los permisos de los recursos utilizados permanecen pendientes.

Consultar [producción representativa y rendimiento](docs/integrations/representative-production.md) para conocer las condiciones, los resultados y las limitaciones de la validación.

## Stack tecnológico

### Aplicación web

| Área | Tecnologías implementadas |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Navegación | TanStack Router |
| Estado del servidor | TanStack Query |
| Comunicación HTTP | Axios |
| Backend | Node.js, NestJS, Express |
| Base de datos | PostgreSQL, TypeORM |
| Interfaz | Tailwind CSS, shadcn/ui, Lucide, Geist |
| Validación | Zod y contratos compartidos |
| Testing | Vitest, React Testing Library, Supertest, jsdom |
| Calidad de código | ESLint, Prettier |
| Gestión de dependencias | pnpm Workspaces |
| Control de versiones | Git, GitHub |

TanStack Table, TanStack Form, Zustand y Playwright forman parte de las tecnologías previstas y se incorporarán cuando las funcionalidades correspondientes lo requieran.

### Motores y herramientas de la POC

| Área | Tecnologías |
| --- | --- |
| Entorno | Node.js, TypeScript, TSX, pnpm Workspaces |
| Composición visual | HyperFrames |
| Animaciones | GSAP |
| Multimedia | FFmpeg, FFprobe, Sharp |
| Síntesis de voz | Qwen3-TTS |
| Transcripción | Whisper.cpp |
| Validación | Zod |
| Testing | Node.js Test Runner, node:assert/strict, pruebas HTML de navegador |

Los motores seleccionados y sus condiciones de adopción se documentan en los ADR correspondientes.

## Arquitectura

La aplicación se desarrolla como un monolito modular con arquitectura por capas dentro de un monorepositorio administrado mediante pnpm Workspaces.

La comunicación entre el frontend y el backend utiliza una API REST. La persistencia relacional corresponde a PostgreSQL mediante TypeORM.

La arquitectura incorpora un modelo de composición común, validado y versionado, independiente del renderizador, implementado mediante contratos TypeScript y Zod compartidos.

Se contempla incorporar adaptadores de capacidades multimedia e IA, persistencia relacional con JSONB para composiciones y configuraciones, y archivos gestionados fuera de PostgreSQL. Los módulos y adaptadores se incorporarán cuando las unidades funcionales los requieran. No se trasladará automáticamente el código experimental de la POC.

### Estrategia de despliegue

La prioridad es completar y validar el MVP en la PC con procesamiento y almacenamiento locales. Desde v0.2 se contemplan contratos portables, rutas configurables, desacoplamiento del procesamiento y diseño responsive y táctil progresivo.

Después de validar el MVP local se evaluará un despliegue cloud autónomo, accesible desde navegadores de computadoras, celulares y tablets sin depender de una PC personal encendida. Se priorizarán alternativas gratuitas compatibles con el uso previsto. No se selecciona ningún proveedor ni se implementará infraestructura cloud durante el MVP. La equivalencia funcional y de calidad es un objetivo de validación; los tiempos de procesamiento y la gratuidad no están garantizados. La eventual comercialización del software y el alojamiento de pago se evaluarán por separado si se decide avanzar en esa dirección. No se prevé una aplicación móvil nativa.

Consultar [ADR-007](docs/decisions/007-deployment-strategy.md) y el [diagrama de despliegue](docs/diagrams/deployment.md).

### Estructura del repositorio

| Directorio | Responsabilidad |
| --- | --- |
| `apps/api/` | Backend y API REST. |
| `apps/web/` | Aplicación web. |
| `packages/contracts/` | Esquemas Zod y tipos compartidos entre aplicaciones. |
| `database/migrations/` | Migraciones versionadas de PostgreSQL. |
| `docs/` | Especificación de ingeniería, decisiones y documentación técnica. |
| `docs/diagrams/` | Diagramas técnicos editables en Mermaid. |
| `poc/` | Prueba de concepto multimedia independiente. |

### Comunicación entre componentes

```mermaid
flowchart LR
    Web["React / Vite"]
    Proxy["Proxy HTTP de Vite"]
    API["NestJS / REST"]
    DB[("PostgreSQL")]

    Web -->|Axios / TanStack Query| Proxy
    Proxy -->|HTTP| API
    API -->|TypeORM| DB
```

Durante el desarrollo, la aplicación web utiliza peticiones relativas al prefijo `/api`. El proxy de Vite las reenvía al backend local.

El frontend y el backend están restringidos a la interfaz loopback.

## Requisitos del entorno

- Node.js 24.
- pnpm 12.16.1.
- PostgreSQL 17.
- Git.
- FFprobe disponible en PATH para la inspección de audio y video.
- FFmpeg y dependencias adicionales según las necesidades de procesamiento multimedia y de la POC.

Los requisitos específicos de FFmpeg, HyperFrames, Qwen3-TTS, Whisper.cpp y otros motores se encuentran en sus respectivas guías de integración.

## Instalación y configuración

Ejecutar desde la raíz del repositorio:

```powershell
pnpm install --frozen-lockfile
```

Configurar las bases de datos PostgreSQL de desarrollo y pruebas siguiendo las instrucciones del [backend](apps/api/README.md).

Crear los archivos privados de configuración cuando todavía no existan:

```powershell
Copy-Item -LiteralPath apps/api/.env.example -Destination apps/api/.env
Copy-Item -LiteralPath apps/api/.env.test.example -Destination apps/api/.env.test
```

Completar las credenciales correspondientes a cada entorno.

No sobrescribir archivos de configuración existentes ni incorporar credenciales al repositorio.

## Desarrollo local

Iniciar el backend desde una terminal:

```powershell
pnpm dev:api
```

Iniciar el frontend desde otra terminal:

```powershell
pnpm dev:web
```

| Servicio | Dirección |
| --- | --- |
| Aplicación web | http://127.0.0.1:5173 |
| API REST | http://127.0.0.1:3000 |
| Comprobación de salud | http://127.0.0.1:3000/health |

El indicador de conexión de la aplicación web refleja la disponibilidad del backend y su acceso a PostgreSQL.

Para detener los servicios, utilizar `Ctrl + C` en sus respectivas terminales.

## Diseño e interfaz

Kinetik utiliza Graphite Blue como identidad visual, con una variante oscura y una variante clara denominada Hybrid Studio. Ambos temas comparten variables CSS semánticas, tipografía Geist Variable, componentes reutilizables y navegación lateral oscura con degradados.

La interfaz incorpora navegación lateral plegable con preferencia persistente e iconos de posición estable, marca Kinetik enlazada a Inicio, navegación contextual superior y espacios de trabajo independientes.

La distribución de escritorio prioriza el área de edición, los controles compactos y el desplazamiento interno de los paneles. Los formularios contextuales, tarjetas seleccionables, edición mediante lápiz e información técnica bajo demanda constituyen patrones compartidos.

La referencia visual clara todavía no está versionada. La fidelidad definitiva a las referencias se refinará conforme evolucionen las funcionalidades.

Los [bocetos del editor](docs/assets/kinetik-interface.html) muestran el diseño aprobado. Abrir el archivo local en un navegador para recorrer las vistas. El [esquema del editor](docs/diagrams/editor-layout.md) complementa esta referencia y describe la organización objetivo: recursos, lienzo y vista previa, propiedades y timeline. La interfaz se desarrollará incrementalmente con controles reales, accesibilidad y adaptación progresiva a pantallas pequeñas.

## Verificación

Todos los comandos se ejecutan desde la raíz del repositorio.

### Validaciones generales

| Comando | Responsabilidad |
| --- | --- |
| `pnpm check` | Validaciones generales y comprobaciones de Git. |
| `pnpm validate` | Validaciones de contratos, backend, frontend y POC. |
| `pnpm typecheck` | Verificación de tipos de los paquetes. |
| `pnpm validate:contracts` | Validación de contratos compartidos. |
| `pnpm validate:api` | Validación completa del backend. |
| `pnpm validate:web` | Validación completa del frontend. |
| `pnpm validate:poc` | Tipado y pruebas automatizadas de la POC. |
| `pnpm test:contracts` | Pruebas unitarias de contratos compartidos. |
| `pnpm test:api` | Pruebas unitarias del backend. |
| `pnpm test:api:e2e` | Pruebas E2E del backend. |
| `pnpm test:web` | Pruebas automatizadas del frontend. |
| `pnpm format:api` | Aplicar el formato de código del backend. |
| `pnpm format:web` | Aplicar el formato de código del frontend. |

Las pruebas E2E requieren una base de datos de pruebas correctamente configurada. Las pruebas del frontend no requieren iniciar el backend.

### Prueba de concepto

| Comando | Responsabilidad |
| --- | --- |
| `pnpm poc` | Iniciar la POC. |
| `pnpm doctor` | Diagnóstico del entorno multimedia. |
| `pnpm test` | Pruebas unitarias y de integración de la POC. |
| `pnpm test:unit` | Pruebas unitarias de la POC. |
| `pnpm test:integration` | Pruebas de integración de la POC. |
| `pnpm test:browser` | Apertura de las pruebas de navegador. |
| `pnpm render:test` | Prueba de renderizado. |
| `pnpm render:hyperframes:test` | Prueba de renderizado con HyperFrames. |

Los resultados de navegador se verifican visualmente. Las validaciones de renderizado se registran por separado de las pruebas automatizadas.

Consultar el [catálogo de pruebas y validación técnica](poc/tests/README.md) para conocer los requisitos de ejecución, los casos verificados y las limitaciones.

### Control de versiones

| Comando | Responsabilidad |
| --- | --- |
| `pnpm git:check` | Consultar el estado, diferencias resumidas y últimos commits. |
| `pnpm git:sync` | Actualizar referencias remotas y consultar el estado local. |
| `pnpm git:check:poc` | Comprobar que la POC permanece intacta respecto de `v0.1.0`. |

Las operaciones `git add`, `git commit`, `git push` y `git pull` se realizan explícitamente después de revisar los cambios correspondientes.

## Seguridad y privacidad

- Restringir los servicios locales a la interfaz loopback.
- Mantener las credenciales y configuraciones privadas fuera del repositorio.
- Utilizar bases de datos y usuarios independientes para desarrollo y pruebas.
- Mantener deshabilitada la sincronización automática del esquema PostgreSQL.
- Administrar las dependencias mediante un único archivo de bloqueo.
- Fijar versiones exactas para las nuevas dependencias.
- Exigir una antigüedad mínima de publicación de 24 horas mediante `minimumReleaseAge` y `minimumReleaseAgeStrict`.
- No incorporar excepciones a las políticas de seguridad sin una revisión y justificación explícitas.
- No incorporar servicios externos sin autorización.
- Revisar las licencias de los motores y recursos multimedia antes de su utilización comercial.

La política de dependencias reduce determinados riesgos de la cadena de suministro, pero no reemplaza la revisión de dependencias, vulnerabilidades y licencias.

## Roadmap

**Prioridad operativa acordada el 27/12/2026:** cerrar la narración y los subtítulos con las capacidades actuales, congelar las mejoras avanzadas del editor y completar las issues #21 a #24 (versiones y trabajos de renderizado, generación multimedia, revisión/exportación y prueba real de un reel sin terminal). Después, priorizar una creación automática individual basada en una plantilla y recursos del usuario, seguir con historias y carruseles exportables y validar lotes pequeños antes de escalar. El dashboard ampliado y las mejoras de edición quedan supeditados al flujo utilizable. Las versiones indicadas abajo mantienen la visión de largo plazo; el orden operativo de las entregas se revisará según el ahorro real de tiempo.

**Reafirmación del 01/01/2027:** cerrar #27, aceptar #24 como prueba del flujo multimedia existente y, a continuación, entregar una creación automática individual con recorrido guiado, plantilla reutilizable y medios autorizados. Ampliar la selección y generación de recursos, historias, carruseles y exportación por lotes de forma incremental. No exigir terminar las pantallas avanzadas para empezar a producir publicaciones reales. La referencia de aceptación está en [Experiencia de creación](docs/creation-experience.md) y PB-027.

- [x] v0.1.0 — Validación técnica de la prueba de concepto.
- [ ] v0.1.x — Aprovechamiento opcional de la CLI y plantillas iniciales.
- [x] v0.2.0 — Primera aplicación web utilizable para producción multimedia (alcance funcional aceptado en #24; cierre formal sujeto a integración y CI).
  - [x] Infraestructura inicial del monorepositorio.
  - [x] Backend, persistencia y migraciones.
  - [x] Frontend, sistema de diseño y navegación.
  - [x] Comunicación entre frontend y backend.
  - [x] Módulo básico de proyectos y contratos compartidos.
  - [x] Gestión básica común de producciones de reel, historia y carrusel.
  - [x] Integración entre Projects y Productions.
  - [x] Navegación contextual y acceso a Inicio desde la marca.
  - [x] Modelo común de composición multimedia.
  - [x] Persistencia de borradores y control de revisión.
  - [x] Biblioteca básica, importación, previsualización y gestión de recursos.
  - [x] Importación directa desde el editor y editor visual compartido inicial.
  - [x] Edición de escenas, páginas, elementos visuales y capas.
  - [x] Selección multimedia persistente y tipografías locales.
  - [x] Controles temporales y pistas multimedia.
  - [x] Herramientas de zonas seguras, reglas espaciales y alineación magnética.
  - [x] Validación temprana de fidelidad entre previsualización y render.
  - [x] Primer flujo completo de reels: edición, vista previa, render, revisión y exportación en una prueba privada desde la interfaz.
  - [x] Dashboard operativo de Inicio, continuidad de trabajo y personalización de módulos (#27 integrado mediante PR #40).
  - La base común de historias y carruseles está disponible; sus flujos completos de exportación se validarán en entregas posteriores.
- [ ] v0.3.0 — Prioridad inicial: primera creación automática individual y guiada de reels (PB-027), apoyada en plantilla, guion, preferencias mínimas y medios autorizados. Incorporación progresiva de identidad, contexto creativo y gestión de publicaciones; campañas, series, importación, calendario editorial y registro de distribuciones según dependencias y prioridad de producto.
- [ ] v0.4.0 — Biblioteca, plantillas, variables, perfiles, herramientas independientes, reutilización, primeros lotes de reels e indicadores internos de productividad con ampliación progresiva hasta v0.6.0.
- [ ] v0.5.0 — Consolidación de historias estáticas y animadas, edición, adaptación y lotes.
- [ ] v0.6.0 — Consolidación de carruseles editables, adaptación de formatos y lotes.
- [ ] v0.7.0 — Integración, rendimiento, recuperación, diagnóstico, launcher, estabilización y evaluación de integraciones de métricas sociales y comerciales, comparativas y alertas.
- [ ] v1.0.0 — MVP local completo y validado mediante uso real en la PC.
- [ ] Posterior al MVP — Evaluar viabilidad del despliegue cloud autónomo, acceso multidispositivo, asistencia estratégica mediante IA y publicación automatizada opcional.

La v0.2.0 constituye el primer hito de uso mediante interfaz web. Desde esta versión se priorizan las capacidades realmente compartidas por los tres formatos, incorporando progresivamente sus funciones específicas sin crear editores independientes ni ampliar innecesariamente la complejidad del desarrollo. El aprovechamiento de la CLI no exige ampliar la POC antes de iniciar ese desarrollo. Las mejoras y limitaciones se gestionan en el backlog de la especificación de ingeniería.

## Documentación

### Aplicación

- [Backend y API REST](apps/api/README.md)
- [Aplicación web](apps/web/README.md)
- [Contratos compartidos y modelo de composición](packages/contracts/README.md)
- [Migraciones de base de datos](database/migrations/README.md)
- [Especificación de ingeniería de software](docs/software-engineering-specification.md)
- [Product Backlog y control de alcance](docs/product-backlog.md)
- [Bitácora de desarrollo y aprendizajes](docs/development-journal.md)
- [Diagramas de ingeniería](docs/diagrams/README.md)
- [Referencia visual del editor](docs/assets/kinetik-interface.html)
- [Organización del editor](docs/diagrams/editor-layout.md)

### Validación e integraciones multimedia

- [Catálogo de pruebas y validación técnica](poc/tests/README.md)
- [Producción representativa y rendimiento](docs/integrations/representative-production.md)
- [Ejecución, reutilización y cancelación de procesos](docs/integrations/process-management.md)
- [Integración de FFmpeg y FFprobe](docs/integrations/ffmpeg.md)
- [Integración de Remotion](docs/integrations/remotion.md)
- [Integración de HyperFrames](docs/integrations/hyperframes.md)
- [Integración de Qwen3-TTS](docs/integrations/qwen-tts.md)
- [Integración de Whisper.cpp](docs/integrations/whisper-cpp.md)
- [Configuración de plantillas multimedia](docs/integrations/template-configuration.md)

### Decisiones de arquitectura

- [ADR-001 — Selección del motor visual](docs/decisions/001-visual-engine-selection.md)
- [ADR-002 — Selección del motor de voz](docs/decisions/002-tts-engine-selection.md)
- [ADR-003 — Selección del motor de subtítulos](docs/decisions/003-subtitle-engine-selection.md)
- [ADR-004 — Modelo de composición](docs/decisions/004-composition-model.md)
- [ADR-005 — Flujo de producción](docs/decisions/005-production-workflow.md)
- [ADR-006 — Integración de proveedores](docs/decisions/006-provider-integration.md)
- [ADR-007 — Estrategia de despliegue](docs/decisions/007-deployment-strategy.md)

Los recursos privados, archivos generados e informes detallados del entorno permanecen fuera del repositorio. Las mediciones documentadas corresponden a resultados experimentales, no a garantías generales de rendimiento.

## Licencia

Proyecto de software propietario en desarrollo. Actualmente no se concede una licencia de distribución o reutilización del código.
