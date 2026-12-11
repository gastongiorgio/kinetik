# Kinetik — Estado y continuidad del desarrollo

> Documento operativo de seguimiento. Actualizar conforme avance el proyecto. Leer antes de retomar el desarrollo en una nueva sesión.

## 1. Punto de continuidad

| Concepto | Estado |
| --- | --- |
| Última actualización | 11/12/2026 |
| Versión de la POC | v0.1.0 |
| Hito activo | v0.2.0 |
| Objetivo del hito | Primera aplicación web utilizable para producción multimedia |
| Issue activa | #16 — Implementar la edición de escenas, páginas y capas |
| Rama base integrada | main |
| Rama activa | feature/scene-layer-editing |
| Último commit funcional verificado | 1d0243f |
| Última unidad implementada | 8.2.3 — Reordenamiento de escenas y páginas |
| Unidad actual | 8.3 — Incorporación de textos y formas |
| Próxima acción | Implementar la incorporación de textos y formas al contenedor activo |
| Siguiente issue funcional | #17 — Controles temporales y pistas multimedia |
| Pruebas web verificadas | 473/473, en 22 archivos |
| Última validación integral | 2120/2120, correspondiente al cierre de la issue #15 |
| Último commit funcional validado mediante pruebas web | 1d0243f |
| Integridad de la POC | Verificada respecto de v0.1.0 |
| Integración continua | Aprobada en PR #29 y main |
| Última integración verificada | 8b2c498 |
| Issue completada | #15 |
| Estado del MVP | En desarrollo; todavía no utilizable para producir un reel completo desde la interfaz |

Issue completada: https://github.com/gastongiorgio/kinetik/issues/15

Issue activa: https://github.com/gastongiorgio/kinetik/issues/16

La unidad 7.8 está completada. La issue #15 fue integrada mediante el PR #29 el 11 de diciembre de 2026, commit `8b2c498`. La validación integral local aprobó 2120 pruebas. GitHub Actions aprobó tanto el Pull Request como la integración en main.

La rama feature/visual-editor fue eliminada local y remotamente después de comprobar su integración completa. La siguiente unidad funcional corresponde a la issue #16.

## 2. Visión del producto

Kinetik busca reducir el esfuerzo repetitivo de producción de contenido multimedia y permitir experimentar con diferentes estrategias, formatos, marcas y productos sin reconstruir el proceso completo.

La aplicación debe permitir producción individual, producción por lotes, reutilización de recursos y configuraciones, automatización progresiva y edición manual de los resultados.

El objetivo no es replicar íntegramente Canva ni otras herramientas de edición. Se pretende conservar las capacidades audiovisuales necesarias, con menos complejidad en el flujo habitual y herramientas avanzadas disponibles cuando resulten necesarias.

La automatización no debe impedir la modificación manual de una composición.

El ahorro de tiempo y la calidad de los resultados deberán verificarse mediante publicaciones reales. No existen todavía mediciones suficientes para garantizar mejoras concretas de productividad.

## 3. Arquitectura e infraestructura

- Monorepositorio administrado mediante pnpm Workspaces.
- Frontend React, TypeScript, Vite, Tailwind CSS, shadcn/ui y Radix UI.
- Navegación mediante TanStack Router.
- Estado del servidor mediante TanStack Query y comunicación HTTP con Axios.
- Backend NestJS con arquitectura modular y API REST.
- Persistencia PostgreSQL mediante TypeORM y migraciones.
- Contratos compartidos TypeScript y Zod en `packages/contracts`.
- POC audiovisual independiente en `poc/`.
- HyperFrames como motor visual principal seleccionado.
- FFmpeg, FFprobe y Sharp para capacidades de procesamiento multimedia.
- Integraciones de voz y subtítulos según los ADR y resultados de la POC.
- Desarrollo inicialmente local, con portabilidad progresiva.

Consultar la especificación y los README correspondientes para verificar versiones, dependencias y decisiones vigentes.

No trasladar automáticamente implementaciones de la POC al producto.

## 4. Capacidades implementadas

### 4.1. Infraestructura general

- Aplicación web y API REST.
- Configuración validada y comunicación entre frontend y backend.
- Persistencia PostgreSQL y contratos compartidos.
- Scripts de desarrollo, compilación y validación.
- Sistema visual reutilizable.
- Temas claro y oscuro con persistencia de preferencia.
- Indicador de conexión.
- Navegación contextual y enlace a Inicio desde la marca.

### 4.2. Proyectos

- Creación, listado, consulta y selección.
- Tarjetas seleccionables con distribución uniforme.
- Acciones para consultar y crear contenidos.
- Formulario de creación contextual y plegable.
- Persistencia de selección.
- Restricciones de escritura relacionadas con proyectos archivados.

Pendiente: actualización de nombre, descripción y temática; búsqueda, ordenamiento, archivo y eliminación según las unidades funcionales correspondientes.

### 4.3. Biblioteca de recursos

- Importación local de imágenes, videos y audios.
- Almacenamiento gestionado independiente del archivo original.
- Catálogo, búsqueda, filtros, ordenamiento y selección.
- Vista previa de imágenes, incluidos fondos transparentes.
- Reproductores personalizados de audio y video.
- Consulta de metadatos y detalles técnicos.
- Eliminación con comprobación de impacto y confirmación.
- Recuperación de eliminaciones pendientes mediante identificador.
- Menús contextuales y cierre mediante Escape o interacción exterior.
- Distribución de escritorio con catálogo a la izquierda, previsualización central y detalles a la derecha.
- Acciones de importación y opciones avanzadas alineadas en la parte superior derecha.
- Catálogo alineado arriba, sin desplazamiento vertical causado por la fila de acciones.

Pendiente: actualización de metadatos, miniaturas reales de video, importación directa desde el editor y otras capacidades previstas.

### 4.4. Contenido

La interfaz utiliza las denominaciones Contenido, Mis contenidos, Crear contenido y Editor. Los identificadores técnicos de Productions y las rutas existentes se conservan.

- Creación de reels, historias y carruseles.
- Formulario de creación contextual.
- Catálogo de tarjetas seleccionables.
- Búsqueda normalizada por nombre.
- Filtros de proyecto y tipo.
- Ordenamiento.
- Selección y deselección.
- Apertura del editor mediante doble clic o botón Abrir editor.
- Edición en línea del nombre.
- Consulta del proyecto, tipo y fechas del contenido.
- Recuperación ante resultados de creación inciertos.

Las tarjetas utilizan iconos representativos; todavía no tienen miniaturas generadas de las composiciones.

Pendiente: duplicación, eliminación segura y otras operaciones previstas en el roadmap.

### 4.5. Modelo y persistencia del editor

- `CompositionDocument` como modelo común validado.
- Modalidades estática y temporal.
- Composición inicial según tipo de contenido.
- Historias con selección de modalidad cuando corresponde.
- Estado transitorio del editor y selección de contenedores y elementos existentes.
- Carga, creación y actualización de borradores.
- Guardado manual.
- Control optimista de concurrencia mediante revisiones.
- Recuperación de conflictos conservando cambios locales o utilizando la revisión remota según la decisión del usuario.
- Protección de navegación y salida con cambios sin guardar.
- Protección contra guardados duplicados.
- Restricciones de escritura y estados de solo lectura.

No confundir revisiones de concurrencia con historial de versiones inmutables.

El guardado automático y el historial de versiones siguen pendientes.

### 4.6. Interfaz actual del Editor

- Barra superior compacta.
- Regreso al contexto de Contenido.
- Nombre editable mediante lápiz.
- Botón Guardar y estados de persistencia.
- Información técnica bajo demanda.
- Panel de recursos contextual con búsqueda y filtros.
- Lienzo con representación proporcional de elementos existentes.
- Zoom continuo de 1 % a 200 %, con ajuste automático al espacio disponible al 100 %.
- Panel de propiedades contextual según la selección.
- Formatos predefinidos y dimensiones personalizadas.
- Edición independiente de ancho y alto.
- Selector cromático reutilizable con rueda, brillo, entrada hexadecimal y colores recientes.
- Vista previa del color antes de confirmar, con cancelación sin modificar el borrador.
- Panel inferior compacto para páginas y escenas.
- Panel de elementos y capas plegable, ubicado debajo del inspector.
- Creación de páginas y escenas vacías.
- Duplicación con nuevos identificadores y conservación de contenido, duración y referencias a recursos.
- Eliminación contextual con confirmación y protección del último contenedor.
- Reordenamiento mediante arrastre directo y alternativa de teclado sin controles visibles adicionales.
- Numeración dinámica según posición, independiente de los nombres internos.
- Tarjetas compactas con menú individual, fondo del lienzo y duración para escenas temporales.
- Conservación de la selección según el identificador del contenedor.
- Protección provisional de pistas globales ante operaciones estructurales incompatibles.
- Redimensionamiento vertical del panel inferior.
- Persistencia local de su altura.
- Restablecimiento de altura mediante doble clic y controles de teclado.

El panel inferior actual representa estructura y selección. No constituye todavía una línea de tiempo audiovisual operativa.

Los recursos del panel lateral todavía no pueden insertarse en el lienzo mediante clic o arrastre.

### 4.7. Navegación y diseño compartido

- Barra lateral expandible y contraíble en escritorio.
- Preferencia de expansión persistente.
- Iconos con posición y tamaño estables al cambiar de estado.
- Nombres accesibles y títulos informativos.
- Sección activa destacada.
- Eliminación del encabezado redundante Espacio de trabajo.
- Eliminación de la línea horizontal desalineada debajo del logotipo.
- Distribuciones adaptables y desplazamientos internos en escritorio.
- Componentes compactos y coherentes en los módulos principales.

La validación multidispositivo completa continúa pendiente.

## 5. Historial técnico relevante

Los siguientes commits permiten recuperar decisiones y estados anteriores. No constituyen la totalidad del historial de la rama.

| Commit | Resultado |
| --- | --- |
| e196948 | Integración HTTP de borradores |
| 0c87486 | Consultas y mutaciones de borradores |
| 2cdf953 | Creación de composiciones iniciales |
| 8d87e8b | Estado y navegación del editor |
| a632074 | Workspace y lienzo del editor |
| 536b172 | Zoom y ajuste inicial |
| 03d4209 | Dimensiones configurables |
| b5cd3fe | Guardado persistente |
| 60aa073 | Protección de navegación |
| efab591 | Recuperación de conflictos |
| 5ce7826 | Tarjetas seleccionables reutilizables |
| 33d35fa | Reproductores multimedia personalizados |
| 085fa4d | Terminología de Contenido |
| c0078a7 | Creación contextual y recuperación |
| d9b2ccc | Catálogo de contenido seleccionable |
| c019a19 | Edición en línea del nombre |
| 357746d | Formularios contextuales compartidos |
| 8db92d5 | Búsqueda, filtros y ordenamiento |
| 6f926f8 | Barra superior del editor |
| 452d27a | Maximización del área de trabajo |
| 705d8cd | Zoom continuo |
| c25c788 | Propiedades contextuales y dimensiones editables |
| 7e04d1a | Selector cromático y robustez de edición de dimensiones |
| 703c761 | Panel inferior compacto |
| e2811e3 | Panel inferior redimensionable |
| f628be9 | Estados visuales de guardado |
| a8d2d24 | Navegación lateral plegable |
| fc9d5f4 | Coherencia final de workspaces y acciones |
| 698417d | Contexto permanente e instrucciones generales |
| 1239950 | Documentación técnica del editor y rediseño |
| 3be90db | Registro de la validación integral |
| 8b2c498 | Integración del editor visual mediante PR #29 |
| fa5e591 | Creación de escenas y páginas |
| f7505ce | Duplicación, numeración dinámica y diseño compacto de tarjetas |
| d1f4542 | Eliminación de escenas y páginas |
| 1d0243f | Reordenamiento mediante arrastre |

## 6. Archivos relevantes para continuar

| Archivo o directorio | Responsabilidad |
| --- | --- |
| `apps/web/src/components/layout/app-shell.tsx` | Estructura general y navegación plegable |
| `apps/web/src/components/layout/workspace-layout.css` | Distribuciones reutilizables y variantes de escritorio |
| `apps/web/src/index.css` | Variables semánticas y sistema visual |
| `apps/web/src/pages/projects-page.tsx` | Gestión visual de proyectos |
| `apps/web/src/pages/resources-page.tsx` | Distribución y operaciones de Biblioteca |
| `apps/web/src/pages/productions-page.tsx` | Catálogo y gestión de contenidos |
| `apps/web/src/pages/production-editor-page.tsx` | Sesión del editor, borradores y guardado |
| `apps/web/src/features/productions/editor-state.ts` | Estado, selección y reducer |
| `apps/web/src/features/productions/create-initial-composition.ts` | Composiciones iniciales |
| `apps/web/src/features/productions/editor/editor-workspace.tsx` | Distribución, estado visual y coordinación |
| `apps/web/src/features/productions/editor/editor-canvas.tsx` | Representación proporcional del lienzo |
| `apps/web/src/features/productions/editor/editor-resource-panel.tsx` | Catálogo contextual del editor |
| `apps/web/src/features/productions/editor/editor-properties-panel.tsx` | Inspector y dimensiones |
| `apps/web/src/features/productions/editor/editor-structure-panel.tsx` | Creación, duplicación, eliminación y reordenamiento de escenas y páginas |
| `apps/web/src/features/productions/editor/editor-layers-panel.tsx` | Selección y representación de capas del contenedor activo |
| `apps/web/src/features/productions/editor/editor-navigation-guard.tsx` | Protección de cambios pendientes |
| `apps/web/src/features/productions/editor/editor-revision-conflict.tsx` | Recuperación de conflictos |
| `apps/web/src/features/productions/components/production-rename-form.tsx` | Edición reutilizable del nombre |
| `apps/web/src/components/ui/color-picker.tsx` | Selector cromático reutilizable |
| `apps/web/tests/unit/productions/` | Pruebas del catálogo, estado, editor y navegación |
| `packages/contracts/` | Contratos y validaciones compartidas |
| `docs/assets/kinetik-editor-reference.webp` | Referencia visual del editor |

Verificar las rutas y el contenido real antes de modificar archivos.

## 7. Decisiones de diseño consolidadas

### 7.1. Automatización y control creativo

Kinetik debe permitir preparar contenido rápidamente, reutilizar configuraciones y producir lotes, sin eliminar la posibilidad de intervenir manualmente.

Las herramientas avanzadas deben aparecer de forma contextual. No es necesario exponer permanentemente todos los controles.

La edición manual, la producción individual y la producción por lotes deben compartir el mismo modelo de composición.

### 7.2. Edición en línea

Utilizar lápices junto a valores editables cuando exista una operación real de actualización.

Confirmar mediante Enter o check y cancelar mediante Escape o cruz cuando resulte apropiado.

No mostrar lápices para campos de proyectos o recursos cuya actualización todavía no está implementada.

La futura edición de estos metadatos deberá conservar las reglas de validación, persistencia y manejo de errores.

### 7.3. Lienzo

Mantener separadas la resolución real del contenido y la escala de visualización.

El zoom, la selección y las preferencias visuales no deben modificar la composición ni producir cambios sin guardar.

Las dimensiones y el color confirmados sí modifican el borrador.

### 7.4. Guardado

Mantener el guardado manual en la implementación actual.

Distinguir los estados de guardado exitoso, cambios pendientes, guardado en curso, error y bloqueo.

Cuando un error o bloqueo ocurre con cambios locales pendientes, conservar la indicación Cambios sin guardar.

No modificar las protecciones de concurrencia para simplificar la interfaz.

### 7.5. Preferencias visuales

La navegación plegable, la altura del panel inferior, el tema y los colores recientes son preferencias locales de interfaz, no propiedades de las composiciones.

No incorporarlas al documento multimedia ni a los resultados exportados.

### 7.6. Línea de tiempo audiovisual futura

El objetivo de evolución es una línea de tiempo compacta, intuitiva y horizontal, inspirada en la facilidad de uso de editores audiovisuales modernos.

Permitir visualizar separadamente, según las capacidades implementadas:

- Escenas.
- Imágenes.
- Textos y títulos.
- Subtítulos.
- Formas.
- Videos.
- Narración.
- Audios y efectos sonoros.
- Música.

Incorporar transiciones entre escenas accesibles desde la propia línea de tiempo, con selección y ajuste manual cuando resulte necesario.

Contemplar selección, desplazamiento, duración, recorte, orden de superposición, reproducción sincronizada y controles de audio.

La distribución deberá crecer progresivamente, sin imponer la complejidad de un editor profesional completo durante las primeras entregas.

La definición exacta de interacciones, transiciones, duraciones y solapamientos se resolverá en las unidades correspondientes.

Estas capacidades son requisitos y objetivos de evolución, no funcionalidades disponibles actualmente ni una ampliación automática del alcance de la issue #15.

## 8. Roadmap funcional pendiente

Conservar el roadmap oficial de versiones del README y los criterios de aceptación de las issues.

### Issue #15 — Editor visual compartido

Issue completada, validada e integrada en main mediante el PR #29.

Cierre verificado el 11 de diciembre de 2026:

- [x] Documentación actualizada.
- [x] Validación integral local: 2120 pruebas aprobadas.
- [x] Criterios de aceptación revisados.
- [x] Pull Request #29 integrado.
- [x] CI del Pull Request aprobado.
- [x] CI de main aprobado.
- [x] Issue cerrada.
- [x] Ramas de desarrollo eliminadas.

### Issue #16 — Edición de escenas, páginas y capas

Issue activa en la rama feature/scene-layer-editing. La issue #15 ya está cerrada.

Criterios de aceptación registrados:

- Crear, duplicar, eliminar y reordenar escenas y páginas.
- Agregar textos, imágenes, formas y videos según el formato.
- Modificar posición, dimensiones, rotación, opacidad y estilos.
- Gestionar el orden de superposición de capas.
- Persistir los cambios y validar las composiciones resultantes.

Contemplar incorporación de recursos al lienzo mediante clic y arrastre, con alternativas accesibles.

Plan interno de implementación:

- [x] 8.1 — Creación de escenas y páginas.
- [x] 8.2.1 — Duplicación y numeración dinámica.
- [x] 8.2.2 — Eliminación.
- [x] 8.2.3 — Reordenamiento; validación visual detallada pendiente cuando existan miniaturas reales.
- [ ] 8.3 — Incorporación de textos y formas.
- [ ] 8.4 — Incorporación de imágenes y videos.
- [ ] 8.5 — Edición de propiedades y estilos.
- [ ] 8.6 — Manipulación directa en el lienzo.
- [ ] 8.7 — Gestión de capas.
- [ ] 8.8 — Persistencia y validación integral.

El renombrado individual de escenas y páginas queda pospuesto. Se conservan los nombres internos por compatibilidad; la interfaz muestra etiquetas derivadas de la posición.

No iniciar funcionalidades fuera del alcance de la issue por anticipado.

### Issue #17 — Controles temporales y pistas multimedia

- Duración y orden temporal de escenas.
- Intervalos de elementos multimedia.
- Pistas de audio, subtítulos y superposiciones.
- Recortes y niveles de audio.
- Validación de límites temporales.

La evolución multipista y las transiciones deberán coordinarse con este bloque y las capacidades posteriores de previsualización y renderizado.

### Issue #18 — Herramientas de zonas seguras

- Márgenes configurables.
- Reglas y guías arrastrables.
- Alineación magnética.
- Políticas ENFORCE, WARN y FREE.
- Advertencias y simulaciones de plataformas.
- Exclusión de guías en el resultado exportado.

### Issue #19 — Previsualización y fidelidad

- Composiciones estáticas y temporales.
- Reproducción, pausa y desplazamiento temporal.
- Sincronización de elementos visuales y audio.
- Comparación con HyperFrames.
- Documentación de tolerancias y limitaciones.

### Issue #20 — Narración y subtítulos

- Importación o generación de narraciones.
- Transcripción con marcas temporales por palabra.
- Segmentación semántica validada.
- Edición de textos, tiempos y estilos.
- Reutilización de resultados compatibles.
- Importación externa sin dependencia obligatoria de IA.

### Issue #21 — Versiones y trabajos de renderizado

- Versiones independientes del borrador editable.
- Trabajos asociados a revisiones concretas.
- Estados, progreso y errores.
- Cancelación y recuperación.
- Conservación de resultados válidos y protección de recursos.

### Issues siguientes

| Issue | Objetivo |
| --- | --- |
| #22 | Generación multimedia mediante HyperFrames y FFmpeg |
| #23 | Revisión y exportación de producciones |
| #24 | Validación del primer flujo completo |
| #27 | Dashboard operativo personalizable de Inicio |

Consultar los criterios vigentes de cada issue antes de implementarla.

## 9. Roadmap de versiones

| Versión | Objetivo |
| --- | --- |
| v0.1.0 | POC técnica validada |
| v0.2.0 | Primera aplicación web utilizable y primer flujo completo de reels |
| v0.3.0 | Proyectos, identidad, contexto creativo y planificación editorial |
| v0.4.0 | Plantillas, herramientas, reutilización y primeros lotes de reels |
| v0.5.0 | Consolidación de historias y lotes |
| v0.6.0 | Consolidación de carruseles y lotes |
| v0.7.0 | Integración, rendimiento, recuperación y estabilización |
| v1.0.0 | MVP local completo validado mediante uso real |
| Posterior al MVP | Evaluación de cloud autónomo, acceso multidispositivo y evolución avanzada |

El roadmap del README y la especificación prevalecen sobre este resumen.

## 10. Validaciones y limitaciones actuales

### Última validación web registrada

- 473 pruebas aprobadas de 473.
- 22 archivos de pruebas aprobados.
- 67 pruebas del estado del editor.
- 61 pruebas de EditorWorkspace.
- Prettier, ESLint, TypeScript y compilación correctos.
- Comprobaciones Git correctas.
- Creación, duplicación y eliminación verificadas manualmente.
- Arrastre, indicador de destino, cambio de opacidad y numeración observados en el navegador.
- Validación visual detallada del reordenamiento pendiente hasta disponer de miniaturas con contenido real.

Validaciones incrementales: 434 pruebas en 8.1, 449 en 8.2.1, 464 en 8.2.2 y 473 en 8.2.3.

La validación integral siguiente se realizará antes del cierre e integración de la issue #16.

### Validación integral de cierre

Ejecutada el 10 de diciembre de 2026 sobre el commit `1239950`.

| Suite | Pruebas aprobadas |
| --- | ---: |
| Contracts | 864 |
| API unitarias | 397 |
| API E2E | 251 |
| Web | 420 |
| POC | 188 |
| Total | 2120 |

- Pruebas fallidas: 0.
- Pruebas omitidas: 0.
- `pnpm check`: aprobado.
- `pnpm git:check:poc`: aprobado.
- Repositorio limpio y sincronizado al finalizar la validación.

El PR #29 fue integrado en main mediante el commit `8b2c498`.

- CI del Pull Request: aprobado, ejecución 48769915526.
- CI posterior al merge: aprobado, ejecución 48770518034.
- Repositorio local sincronizado.
- Rama feature/visual-editor eliminada local y remotamente.

### Limitaciones y deuda técnica

- El bundle JavaScript supera el umbral de advertencia de Vite de 500 kB; última medición de 761,08 kB antes de gzip.
- La optimización mediante división de código se evaluará en una unidad apropiada.
- No existe todavía edición completa de elementos mediante manipulación directa.
- No existe todavía reproducción sincronizada de composiciones.
- No existe todavía renderizado ni exportación desde el flujo web.
- No existe todavía una línea de tiempo audiovisual operativa.
- No existe todavía producción por lotes en la aplicación.
- Las miniaturas reales de composiciones y videos están pendientes.
- Repetir la comprobación visual del arrastre con escenas y páginas que tengan contenido distinguible.
- La protección de pistas globales restringe provisionalmente ciertas operaciones de duplicación, eliminación y reordenamiento; revisar durante la issue #17.
- La interacción táctil de reordenamiento y el historial de deshacer y rehacer quedan pendientes.
- Las operaciones de actualización de proyectos y recursos están pendientes.
- La validación móvil integral está pendiente.
- El origen exacto de una regresión anterior en los clics de edición de dimensiones no quedó determinado. La interacción se corrigió y validó utilizando controles nativos y manejo de eventos en captura. Evitar modificar este comportamiento sin pruebas y comprobación real en el navegador.

No presentar capacidades de la POC como funcionalidades integradas en la aplicación web.

## 11. Comandos habituales

Ejecutar desde la raíz del monorepositorio.

Backend en una terminal:

`pnpm dev:api`

Frontend en otra terminal:

`pnpm dev:web`

Validación del frontend:

`pnpm validate:web`

Pruebas unitarias del frontend en formato compacto:

`pnpm --filter @kinetik/web exec vitest run tests/unit --reporter=dot`

Validación integral:

`pnpm validate`

Validación integral y comprobaciones Git:

`pnpm check`

Comprobaciones Git sin modificar el repositorio:

`pnpm git:check`

Las operaciones de commit, push y pull se realizan manualmente.

## 12. Próximo paso exacto

Continuar en la rama feature/scene-layer-editing, issue #16, unidad 8.3.

1. Leer AGENTS.md y este documento.
2. Verificar la rama, el último commit y los cambios locales.
3. Revisar los contratos de elementos TEXT y SHAPE.
4. Revisar el reducer, el lienzo, el inspector y el panel de capas.
5. Implementar la incorporación de textos y formas al contenedor activo.
6. Validar identificadores, propiedades iniciales, intervalos temporales, selección, restricciones de escritura y persistencia.
7. Incorporar pruebas y realizar comprobaciones manuales.
8. Confirmar los avances mediante commits atómicos en la rama actual.

No abrir otro Pull Request hasta completar los criterios de aceptación de la issue #16.

### Historial de cierre de la issue #15

### 7.8.1 — Continuidad

- [x] Crear el AGENTS general.
- [x] Crear este documento.
- [x] Incorporar su enlace al README principal.
- [x] Verificar los cambios y preparar el commit documental.

### 7.8.2 — Actualización documental del rediseño

- Actualizar el estado de implementación en el README principal.
- Actualizar el README del frontend.
- Actualizar las instrucciones específicas del frontend cuando corresponda.
- Actualizar la especificación de ingeniería.
- Actualizar el diagrama conceptual del editor.
- Registrar la evidencia y limitaciones actuales.
- Diferenciar el editor implementado de su evolución audiovisual prevista.
- Conservar el roadmap oficial y los requisitos existentes.

La revisión documental 1.13 actualiza el estado de implementación, las convenciones visuales, el diagrama del editor y la evidencia de las 420 pruebas web. También actualiza el seguimiento de los ADR 004 y 005.

El diff documental fue validado correctamente y publicado mediante el commit `1239950`. La unidad 7.8.2 está completada.

### 7.8.3 — Cierre

- [x] Ejecutar validaciones integrales: 2120 pruebas aprobadas.
- [x] Revisar los criterios de aceptación de la issue #15.
- [x] Revisar los cambios y preparar los commits correspondientes.
- [x] Registrar en este documento el resultado de la validación integral local.
- [x] Preparar el Pull Request #29.
- [x] Verificar integración y CI del Pull Request y de main.

La issue #15 está cerrada. Continuar con la issue #16 según el roadmap vigente.

## 13. Cómo utilizar este documento en otra conversación

Proporcionar al agente la URL del repositorio, la rama activa y la ubicación de este documento.

Solicitar que lea primero `AGENTS.md` y este archivo, compruebe el estado real de Git y retome el siguiente paso documentado.

Si existen modificaciones locales sin publicar, compartir su estado y contenido antes de que el agente proponga cambios sobre esos archivos.

No depender exclusivamente de este documento si su estado difiere de la evidencia actual del repositorio.

Actualizarlo al finalizar una unidad relevante para conservar la continuidad del proyecto.
