# Kinetik — Product Backlog

| Concepto | Valor |
| --- | --- |
| Versión del documento | 1.24 |
| Fecha de creación | 14/12/2026 |
| Última actualización | 27/12/2026 |
| Estado | Documento vivo |
| Hito funcional activo | v0.2.0 |

## 1. Propósito

Registrar, evaluar y conservar propuestas de evolución de Kinetik
sin comprometer automáticamente su implementación ni modificar
el alcance del desarrollo en curso.

El registro permite preservar ideas, decisiones, alternativas,
dependencias y motivaciones, evitando que la necesidad de conservar
una propuesta provoque su implementación prematura.

Este documento complementa el roadmap, la especificación de
ingeniería, las decisiones de arquitectura y las issues funcionales.
No los sustituye ni modifica por sí mismo.

## 2. Objetivo prioritario del producto

Alcanzar una primera aplicación web que permita producir,
editar, previsualizar, renderizar y exportar contenido multimedia
real mediante un flujo de trabajo utilizable.

Priorizar la validación mediante producciones reales antes de
ampliar indiscriminadamente las capacidades creativas, técnicas
o de automatización.

La v0.2.0 constituye el primer hito de utilización efectiva.
No esperar a completar todas las capacidades del MVP para
comenzar a utilizar la aplicación.

La calidad, mantenibilidad y evolución futura deben equilibrarse
con el tiempo necesario para entregar valor funcional.

## 3. Fuentes de planificación

| Documento | Responsabilidad |
| --- | --- |
| README.md | Visión del producto y roadmap oficial |
| software-engineering-specification.md | Requisitos, arquitectura y criterios de ingeniería |
| development-status.md | Estado operativo y continuidad del desarrollo |
| decisions/ | Decisiones de arquitectura y sus fundamentos |
| GitHub Issues y Projects | Trabajo comprometido y seguimiento de ejecución |
| product-backlog.md | Propuestas, evaluaciones y decisiones de evolución |

El Product Backlog no constituye una autorización para iniciar
el desarrollo de una funcionalidad.

Cuando una propuesta ya esté contemplada en otra fuente,
registrar únicamente su alcance adicional, refinamiento o
decisión pendiente, conservando la referencia correspondiente.

## 4. Política de actualización inmediata

Actualizar este documento cuando:

- Surja una nueva propuesta técnicamente plausible.
- Se amplíe o refine una propuesta existente.
- Cambie su prioridad, alcance o viabilidad.
- Aparezcan nuevas dependencias o limitaciones.
- Se apruebe o postergue su implementación.
- Se decida sustituir o descartar una propuesta.
- Se obtenga evidencia que modifique una evaluación anterior.

La actualización se realizará en el momento de la decisión,
independientemente de la unidad funcional o rama activa.

Esta política constituye una excepción a la consolidación
documental al cierre de las etapas de implementación.

Registrar una propuesta no requiere abandonar la tarea actual,
crear una rama funcional adicional ni implementar código.

Las actualizaciones exclusivamente documentales no requieren
ejecutar suites automatizadas de la aplicación.

## 5. Control de alcance

Antes de incorporar una funcionalidad no prevista, evaluar:

1. Relación con el objetivo de la entrega actual.
2. Utilidad para el flujo de producción real.
3. Frecuencia del problema que resuelve.
4. Consecuencias de implementarla o postergarla.
5. Complejidad técnica y mantenimiento.
6. Dependencias y posibles efectos sobre la arquitectura.
7. Existencia de una alternativa más sencilla.
8. Riesgo de retrasar funcionalidades prioritarias.
9. Posibilidad de validarla mediante experiencia de uso.

### 5.1 Clasificación

| Clasificación | Interpretación |
| --- | --- |
| Dentro del alcance | Corresponde a la entrega comprometida |
| Ampliación justificada | Resuelve una necesidad relevante no prevista inicialmente |
| Riesgo de scope creep | Puede retrasar objetivos más importantes |
| Fuera del alcance | Debe evaluarse para una entrega posterior |

Las ampliaciones relevantes requieren una evaluación explícita
de ventajas, desventajas, alternativas y consecuencias.

No comenzar su implementación sin una decisión expresa.

### 5.2 Principios

- Priorizar entregas funcionales utilizables.
- Evitar sobreingeniería y dependencias innecesarias.
- No replicar indiscriminadamente otros editores.
- Preferir mejoras justificadas por necesidades reales.
- Mantener la posibilidad de evolución incremental.
- No confundir viabilidad técnica con prioridad de producto.
- Utilizar evidencia de uso para revisar las prioridades.
- Preservar las decisiones descartadas y sus fundamentos.

## 6. Estados de las propuestas

| Estado | Descripción |
| --- | --- |
| Propuesta | Registrada, pendiente de evaluación |
| En evaluación | Utilidad, alcance o viabilidad en análisis |
| Aceptada | Considerada conveniente, sin compromiso de entrega |
| Planificada | Incorporada expresamente al trabajo comprometido |
| Postergada | Válida, pero no prioritaria en la etapa actual |
| En desarrollo | Implementación iniciada |
| Implementada | Implementación y aceptación verificadas |
| Descartada | Rechazada con motivo documentado |
| Sustituida | Reemplazada por una propuesta o decisión posterior |

No reutilizar identificadores ni eliminar el historial de
propuestas descartadas o sustituidas.

Una versión sugerida no equivale a una versión comprometida.

## 7. Estructura de las propuestas

Cada propuesta tendrá un identificador estable PB-NNN.

Registrar, según su complejidad:

- Título y categoría.
- Fecha de creación y última actualización.
- Descripción y problema que resuelve.
- Beneficios y limitaciones.
- Viabilidad técnica.
- Complejidad estimada.
- Dependencias.
- Prioridad y estado.
- Versión sugerida o comprometida.
- Referencias a requisitos, issues o decisiones existentes.
- Historial de cambios y fundamentos.

Las propuestas sencillas pueden documentarse mediante una fila
en el registro consolidado.

Las propuestas complejas tendrán una sección de detalle propia.

Las estimaciones iniciales son cualitativas y podrán cambiar
cuando exista evidencia técnica suficiente.

## 8. Límite de alcance de la issue #16

Rama: feature/scene-layer-editing.

El alcance de cierre acordado comprende:

- Completar la edición compartida de escenas, páginas y capas.
- Consolidar las operaciones y controles visuales existentes.
- Integrar la gestión multimedia del espacio de trabajo.
- Incorporar una selección inicial de tipografías locales.
- Proporcionar un selector tipográfico básico.
- Corregir errores que comprometan el funcionamiento.
- Ejecutar las validaciones correspondientes.
- Consolidar la documentación, integrar y cerrar la issue.

La gestión multimedia integrada se considera una ampliación
justificada porque resuelve una limitación estructural del
flujo de edición individual.

La importación directa ya forma parte del roadmap de v0.2.0.

No incorporar nuevas capacidades creativas avanzadas a esta
rama sin una evaluación expresa de alcance.

La siguiente prioridad funcional permanece vinculada a los
controles temporales y pistas multimedia de la issue #17.

## 9. Registro consolidado

Todas las propuestas de la carga inicial se registran el
14/12/2026.

Las versiones sugeridas son orientativas y no modifican
automáticamente el roadmap oficial.

| ID | Propuesta | Categoría | Prioridad | Complejidad inicial | Versión sugerida | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| PB-001 | Estilos predeterminados de texto | Editor | Media | Media | v0.4.0 | Postergada |
| PB-002 | Selector tipográfico avanzado | Editor | Media | Media | Por definir | Postergada |
| PB-003 | Importación de tipografías personalizadas | Editor | Media | Media | Por definir | Postergada |
| PB-004 | Carpetas y colecciones multimedia | Recursos | Media | Media | v0.4.0 | Postergada |
| PB-005 | Recursos favoritos | Recursos | Media | Baja | v0.4.0 | Postergada |
| PB-006 | Etiquetas de recursos | Recursos | Media | Media | v0.4.0 | Postergada |
| PB-007 | Papelera y restauración de archivos | Recursos | Media | Alta | v0.4.0 | Postergada |
| PB-008 | Importación mediante arrastre de archivos externos | Recursos | Media | Media | Por definir | Postergada |
| PB-009 | Ampliación del ámbito de recursos existentes | Recursos | Media | Media | v0.4.0 | Postergada |
| PB-010 | Selección automática de recursos según el guion | Automatización | Por evaluar | Alta | Por definir | Propuesta |
| PB-011 | Formas avanzadas y elementos 3D | Editor | Baja | Alta | v1.x+ | Postergada |
| PB-012 | Comercialización de Kinetik | Producto | Por evaluar | Alta | Posterior al MVP | Propuesta |
| PB-013 | Gestión multimedia integrada en el editor | Editor y recursos | Alta | Media | v0.2.0 | Implementada |
| PB-014 | Miniaturas reales de escenas, páginas y videos | Editor y recursos | Media | Media | v0.2.0 (sugerida) | Postergada |
| PB-015 | Distribución personalizable del editor | Editor | Baja | Alta | Por definir | Postergada |
| PB-016 | Rediseño de la paleta del tema claro | UX/UI | Media | Media | v0.3.0 sugerida | Aceptada |
| PB-017 | Mostrar y ocultar la línea temporal | Editor | Media | Baja | v0.2.0 | Implementada |
| PB-018 | Evaluación incremental de motores multimedia alternativos | Producción multimedia | Alta | Por evaluar | v0.2.0 | Aceptada |
| PB-019 | Reproducción integrada y pantalla completa | Editor | Media | Por evaluar | v0.2.0 | Implementada |
| PB-020 | Agilidad y precisión de la edición manual | Editor y UX/UI | Alta | Por evaluar | Por definir | Postergada |
| PB-021 | Proxies multimedia y calidad de previsualización | Producción multimedia | Alta | Por evaluar | Por definir | Postergada |
| PB-022 | Indicadores de progreso y seguimiento de operaciones | Producción multimedia | Alta | Por evaluar | v0.2.0 (alcance inicial) | Planificada |
| PB-023 | Alineación de subtítulos con el guion original | Narración y subtítulos | Por evaluar | Por evaluar | Por definir | Propuesta |
| PB-024 | Perfiles narrativos y pausas automáticas | Producción multimedia | Alta | Por evaluar | v0.4.0 (orientativa) | Aceptada |
| PB-025 | Biblioteca de voces y selección automática de perfiles vocales | Producción multimedia | Alta | Por evaluar | Después de #20, antes de lotes | Aceptada |
| PB-026 | Navegación del editor y temas | UX/UI | Alta | Por evaluar | v0.3.0 sugerida | Aceptada |
| PB-027 | Creación automática y guía opcional | Producción | Alta | Por evaluar | v0.3.0 a v0.4.0 sugeridas | Aceptada |
| PB-028 | Seguimiento por marca y aprendizaje de campañas | Inicio | Alta | Por evaluar | Progresiva según roadmap | Aceptada |
| PB-029 | Subtítulos dinámicos y galería de animaciones | Editor | Por evaluar | Por evaluar | Por definir | Propuesta |
| PB-030 | Formas de onda en clips de audio | Editor | Alta | Por evaluar | v0.2.0 sugerida | Propuesta |
| PB-031 | Regeneración segura y selectiva de narración | Producción | Por evaluar | Por evaluar | Después del primer reel exportable | Postergada |
| PB-032 | Edición temporal fina de narración y subtítulos | Editor | Por evaluar | Por evaluar | Después del primer reel exportable | Propuesta |

## 10. Detalle de propuestas

### PB-001 — Estilos predeterminados de texto

Proporcionar configuraciones reutilizables para títulos,
subtítulos, cuerpo de texto, destacados y llamadas a la acción.

Permitir personalización de tipografía, tamaño, color,
alineación y apariencia.

Evaluar su integración con estilos, perfiles creativos
y plantillas contemplados en RF-20.

Decisión: postergar. La inserción y edición básica de textos
es suficiente para continuar el primer flujo funcional.

### PB-002 — Selector tipográfico avanzado

Ampliar el selector inicial con categorías, favoritos,
tipografías recientes, filtros por características y
previsualizaciones configurables.

Depende del catálogo local y de la resolución consistente
de fuentes entre editor y renderizado.

Decisión: el selector básico con búsqueda y previsualización
está implementado y validado localmente en la issue #16.

Se incorporaron 30 familias modernas, 112 variantes y
compatibilidad con nueve familias tradicionales.

Las capacidades avanzadas permanecen postergadas.
La fidelidad con el renderizador se comprobará posteriormente.

### PB-003 — Importación de tipografías personalizadas

Permitir incorporar archivos tipográficos compatibles,
registrar sus metadatos y utilizarlos en composiciones.

Evaluar formatos, validación, almacenamiento, licencias,
seguridad y fidelidad del renderizado.

Decisión: postergar hasta consolidar el catálogo de fuentes
locales y verificar su utilización en las salidas definitivas.

### PB-004 — Carpetas y colecciones multimedia

Organizar recursos mediante agrupaciones personalizadas
sin duplicar físicamente los archivos.

Evaluar colecciones independientes de los ámbitos de
disponibilidad y del espacio de trabajo de cada contenido.

Decisión: evaluar durante la evolución de la biblioteca
prevista para v0.4.0.

### PB-005 — Recursos favoritos

Permitir marcar recursos utilizados frecuentemente y
acceder a ellos mediante filtros específicos.

Decisión: postergar hasta contar con experiencia de uso
y una biblioteca suficientemente amplia.

### PB-006 — Etiquetas de recursos

Permitir clasificar recursos mediante etiquetas y
realizar búsquedas y filtros combinados.

Considerar su utilización posterior en selección asistida
y automatización de contenidos.

Decisión: postergar para la biblioteca avanzada.

### PB-007 — Papelera y restauración de archivos

Separar la retirada recuperable de un recurso de su
eliminación física definitiva.

Conservar la identidad del archivo durante la recuperación.
Evaluar integridad de referencias, políticas de retención,
espacio de almacenamiento y eliminaciones pendientes.

Referencia: mejora ya contemplada en la evolución de la
biblioteca de la especificación de ingeniería.

Decisión: no implementar en la issue #16.

### PB-008 — Importación mediante arrastre de archivos externos

Permitir arrastrar imágenes, videos y audios desde el
explorador de archivos al editor o biblioteca.

Reutilizar las validaciones, restricciones y operaciones
de importación existentes.

Decisión: priorizar inicialmente la importación mediante
selector de archivos. Incorporar el arrastre posteriormente.

### PB-009 — Ampliación del ámbito de recursos existentes

Permitir que un recurso exclusivo de un contenido pueda
pasar a estar disponible para el proyecto o globalmente.

Evitar copias físicas innecesarias y preservar identidad,
metadatos, licencias y referencias existentes.

Evaluar las restricciones de cambio de ámbito y su efecto
sobre otras producciones.

Decisión: postergar hasta consolidar la gestión multimedia.

### PB-010 — Selección automática de recursos según el guion

Analizar un guion o contexto creativo para sugerir recursos
existentes que resulten adecuados para una producción.

Considerar metadatos, etiquetas, relevancia semántica,
ámbitos permitidos, licencias y disponibilidad.

Mantener revisión y sustitución manual de las sugerencias.

La propuesta puede complementar las capacidades de
composición automática y preparación de lotes previstas
en el roadmap.

Decisión: investigar posteriormente. No es una dependencia
del primer flujo individual de producción.

### PB-011 — Formas avanzadas y elementos 3D

Ampliar las herramientas visuales con geometrías complejas,
elementos tridimensionales, partículas y transformaciones
avanzadas cuando exista una necesidad creativa justificada.

Evaluar rendimiento, representación común y compatibilidad
con el motor de renderizado.

Referencia: evolución avanzada ya contemplada en la
especificación de ingeniería.

Decisión: conservar las formas básicas en la etapa actual.
No incorporar motores 3D como dependencia del MVP.

### PB-012 — Comercialización de Kinetik

Evaluar la posibilidad de distribuir o comercializar
la aplicación después de validar su utilidad real.

Analizar demanda, costos, mantenimiento, seguridad,
licencias, distribución y sostenibilidad económica.

No incorporar suscripciones, facturación, planes comerciales
ni infraestructura SaaS como requisito del MVP local.

Referencia: evolución futura contemplada en la
especificación de ingeniería.

Decisión: reconsiderar cuando exista evidencia suficiente
de utilización, calidad y productividad.

Actualización del 24/12/2026. Mantener Kinetik como herramienta personal. Reconsiderar su comercialización como última etapa, después del despliegue en la nube y la integración de los modelos de IA previstos, si el producto demuestra utilidad. La autorización de uso comercial de una voz para contenido promocional es independiente de la venta de la aplicación. Revisarla antes de utilizar la voz en campañas.

### PB-013 — Gestión multimedia integrada en el editor

Separar tres conceptos independientes:

- Biblioteca: archivos multimedia disponibles.
- Espacio de trabajo: recursos seleccionados para un contenido.
- Composición: referencias utilizadas por escenas, páginas,
  capas y pistas.

El espacio de trabajo debe permitir seleccionar recursos
sin incorporar automáticamente todos los archivos accesibles.

Proporcionar acceso directo a la biblioteca mediante un
panel superpuesto, con búsqueda, filtros y selección múltiple.

Permitir importar archivos sin abandonar el editor,
seleccionando su ámbito de disponibilidad:

- Exclusivo del contenido.
- Proyecto actual.
- Global.

La importación desde el editor incorpora el recurso al
espacio de trabajo, pero no automáticamente a la composición.

La importación desde la biblioteca principal no incorpora
automáticamente recursos a espacios de trabajo existentes.

Eliminar del panel significa retirar una asociación del
espacio de trabajo, sin eliminar archivos ni capas.

La eliminación física permanece exclusivamente en la
biblioteca principal, con confirmación de impacto.

Persistir la selección por contenido sin duplicar archivos
multimedia y sin depender exclusivamente del navegador.

Preservar los recursos utilizados por composiciones existentes
al modificar el espacio de trabajo.

No incorporar secciones de recursos ocultos, contadores
de ocultación ni gestión de papelera en el editor.

La implementación debe reutilizar los componentes, contratos
y servicios existentes cuando resulte adecuado.

El modelo se implementó mediante `production_resources`,
con contratos compartidos y endpoints de consulta,
incorporación y retirada.

La interfaz mantiene las tres responsabilidades independientes
y permite recuperar incorporaciones fallidas sin repetir
la transferencia del archivo.

Decisión: ampliación justificada y aprobada para v0.2.0.
Limitar su implementación a las operaciones necesarias
para el flujo individual de edición multimedia.

Referencias: RF-15, RF-16, RF-18, RF-30 y ADR-22.

Resultado al 15/12/2026: implementada y validada localmente.

Evidencia: commits `12ffe0d`, `d562ea2` y `078c65c`.
Integración en main pendiente.

### PB-014 — Miniaturas reales de escenas, páginas y videos

Actualmente las imágenes muestran miniaturas, los videos
utilizan iconos y las tarjetas de escenas y páginas
representan principalmente el fondo.

Incorporar miniaturas que permitan distinguir composiciones
y un fotograma representativo de cada video.

Evaluar generación, actualización, caché, reutilización
de mecanismos existentes y rendimiento.

Decisión: no ampliar la issue #16. Evaluar posteriormente
su coordinación con la issue #19, previsualización y fidelidad.

La versión sugerida no constituye un compromiso definitivo.

Ampliación registrada el 02/01/2027 durante #27: reutilizar miniaturas coherentes en Inicio, Contenido, Biblioteca, editor, plantillas y portadas de proyectos cuando corresponda. Para imágenes, usar una representación reducida; para videos, un fotograma representativo; para composiciones y plantillas, una vista fija derivada de su estado visual. Mantener la relación de aspecto sin deformar ni recortar información esencial; conservar iconos cuando no haya miniatura disponible. Audios, música, narración y subtítulos mantienen sus iconos distintivos.

Evaluar generación y almacenamiento local de imágenes pequeñas, caché invalidada por revisión del contenido o identidad/hash del archivo, carga bajo demanda, reutilización entre vistas y limpieza de miniaturas cuando se eliminen archivos. No renderizar videos completos solo para actualizar una tarjeta. La implementación se delimitará en una issue posterior, sin bloquear #24 ni el flujo automático PB-027.

Las formas de onda de audio son una capacidad diferenciada
que se detalla en PB-030.

### PB-015 — Distribución personalizable del editor

Fecha de creación: 15/12/2026.

Evaluar una distribución configurable de los paneles
del editor según las preferencias y necesidades del usuario.

Considerar mecanismos de contracción, expansión,
redimensionamiento, reorganización y restauración
de la distribución predeterminada.

Evaluar posteriormente paneles desacoplables y
configuraciones persistentes de espacios de trabajo.

La distribución básica de ancho completo del panel
inferior se implementó en la issue #17 como preparación
para la edición temporal multipista.

Evidencia: commit ed4c994.

Decisión: postergar las capacidades avanzadas de
personalización hasta validar el flujo de producción
multimedia individual mediante contenidos reales.

No incorporar dependencias de gestión avanzada de
ventanas ni modificar el alcance de v0.2.0.

#### Refinamiento — Panel derecho contextual y plegable

Fecha de registro: 18/12/2026.

La revisión de las distribuciones de Canva, CapCut y Clipchamp
identificó la utilidad de liberar espacio del lienzo mediante
paneles de edición contextuales o plegables.

Evaluar una implementación acotada en Kinetik:

- Permitir contraer completamente el panel derecho.
- Ofrecer un control accesible para mostrar las capas.
- Abrir las propiedades y la posición mediante acciones explícitas.
- Conservar la selección al abrir o cerrar el panel.
- Recordar la preferencia visual del usuario.
- Ampliar el espacio disponible para el lienzo cuando el panel esté oculto.
- Mantener la biblioteca de recursos y la línea temporal independientes
  de la visibilidad del panel derecho.

La preferencia no debe modificar el documento de composición
ni generar cambios pendientes de guardado.

Decisión del 19/12/2026: postergar su implementación hasta una entrega
específica de UX/UI. La unidad 11.6 se limita a las capacidades necesarias
de visualización y reproducción, sin incorporar la personalización
independiente de los paneles laterales.

Referencias:

- https://www.canva.com/help/glow-up/
- https://www.capcut.com/resource/capcut-desktop-tutorial
- https://support.microsoft.com/en-us/clipchamp/how-to-preview-a-video-in-full-screen-mode

Decisión: conservar la propuesta para su evaluación posterior.
No adelantar la personalización avanzada de espacios de trabajo.

#### Refinamiento — Visibilidad global e individual de paneles

Fecha de registro: 19/12/2026.

Permitir personalizar el espacio disponible para el lienzo sin abandonar
el modo de edición ni activar la pantalla completa.

Evaluar las siguientes capacidades:

- Control general para contraer los paneles laterales conjuntamente.
- Restauración de la distribución anterior mediante el mismo control.
- Controles individuales para mostrar y ocultar cada panel lateral.
- Conservación de un acceso visible y accesible para restaurar los paneles.
- Independencia de la visibilidad de la línea temporal.
- Conservación de la edición, selección, zoom y posición de reproducción.
- Conservación de las preferencias visuales del usuario.

Estas operaciones representan cambios de distribución del editor,
no modos adicionales de reproducción ni modificaciones del documento
de composición.

Reutilizar los componentes existentes y evitar sistemas avanzados
de gestión de ventanas mientras no exista una necesidad comprobada.

Decisión: mantener la propuesta postergada para una futura entrega de UX/UI.
No implementar estas capacidades dentro de la issue #19.

### PB-016 — Rediseño de la paleta del tema claro

Fecha de registro: 16/12/2026.

La comprobación visual del editor evidenció insuficiente
contraste entre superficies, paneles, controles y estados
de selección en el tema claro.

Rediseñar su paleta mediante los tokens compartidos de
la interfaz, manteniendo una jerarquía visual consistente
y diferenciando los distintos tipos de elementos.

Conservar el tema oscuro y el patrón discreto de menús
contextuales aprobado durante la issue #17.

Validar contraste, legibilidad, estados interactivos
y consistencia en ambos temas.

Decisión: postergar el rediseño. No constituye una
dependencia del primer flujo audiovisual ni modifica
el alcance de la issue #17.


Actualización del 24/12/2026. Se acepta coordinar el tema claro con PB-026 para v0.3.0 como objetivo orientativo. Se mantiene fuera del primer flujo audiovisual.

Durante la modernización de la interfaz, revisar de forma integral la paleta clara de toda la aplicación. La distribución aprobada no fija los colores claros del prototipo. Comparar alternativas en Inicio, biblioteca, editor, diálogos y configuración antes de elegir la nueva paleta.

Revisar fondos, superficies, bordes, sombras, textos, iconos, acentos, pistas y estados de foco, selección, interacción, desactivación, aviso y error. Comprobar la legibilidad en sesiones de edición y que los estados se distingan también sin depender del color. Conservar la identidad oscura, los colores de marca y el resultado exportado. Registrar los valores elegidos y actualizar los bocetos tras la validación visual.

### PB-017 — Mostrar y ocultar la línea temporal

Fecha de registro: 18/12/2026.

Incorporar un control discreto en la barra inferior, junto a los controles de zoom, que permita mostrar y ocultar la línea temporal.

Permitir liberar espacio vertical para el lienzo sin eliminar las pistas ni cambiar los intervalos multimedia.

Mantener una barra inferior compacta cuando la línea temporal esté oculta, conservando el acceso al control que permite restaurarla.

Preservar altura configurada, zoom temporal, selección, posición de reproducción y preferencias visuales cuando corresponda.

Mantener disponibles los controles esenciales de reproducción al ocultar la línea temporal.

Distribución acordada:

- Con la línea temporal visible, conservar los controles de reproducción centrados encima de la regla temporal.
- Con la línea temporal oculta, mantener una barra inferior compacta con el reproductor centrado.
- Conservar en ambos estados el acceso a reproducción, pausa, inicio, final, tiempo actual y duración total.
- Mantener a la derecha el control para restaurar la línea temporal y el zoom del lienzo.
- Conservar internamente el zoom temporal y restaurarlo al volver a mostrar las pistas.
- No interrumpir la reproducción ni modificar el documento al contraer o restaurar el panel.
- Mantener la identidad visual de Kinetik y evitar duplicar los controles.

Referencias de interacción: Canva y Clipchamp permiten contraer la línea temporal. Adobe Premiere mantiene los controles de reproducción asociados al monitor de previsualización.

Esta distribución se implementará en la unidad 11.6, sin adelantar las capacidades de personalización de PB-015.

La visibilidad constituye una preferencia de interfaz independiente del documento de composición y no debe generar cambios pendientes de guardado.

Decisión inicial: aceptada como mejora de usabilidad vinculada con la issue #19.

Decisión del 18/12/2026: implementación aprobada dentro de la unidad 11.6 de la issue #19, como ampliación acotada y justificada de usabilidad. No introduce cambios en los contratos de composición ni anticipa las capacidades avanzadas de personalización de PB-015.

Resultado del 19/12/2026: implementada y validada en la unidad 11.6.1.
Evidencia: commits `cb21a0f` y `d3bac92`.

### PB-018 — Evaluación incremental de motores multimedia alternativos

Fecha de registro: 18/12/2026.

Los motores seleccionados en la POC constituyen la referencia técnica inicial, pero su utilización no representa una obligación irreversible.

Durante las issues #19, #20 y #22 podrán evaluarse alternativas concretas de motores visuales, síntesis de voz, transcripción, subtítulos y procesamiento multimedia.

Comparar alternativas mediante entradas equivalentes y criterios verificables:

- Calidad visual o sonora.
- Fidelidad y precisión.
- Velocidad y consumo de recursos.
- Viabilidad de procesamiento local.
- Licencias compatibles con el uso previsto.
- Costos y ausencia de dependencias de pago obligatorias.
- Compatibilidad y mantenimiento de la integración.

No realizar otra POC general ni reiniciar la investigación ya completada.

Realizar pruebas acotadas en el contexto de la funcionalidad que se esté integrando. Sustituir una alternativa únicamente cuando exista una ventaja comprobable y la decisión de cambio esté documentada.

Conservar los contratos de composición, la independencia de motores y las decisiones históricas. Actualizar los ADR correspondientes si cambia una selección técnica.

Decisión: aceptada como criterio de evaluación. Todavía no se han seleccionado motores alternativos adicionales. Consultar las propuestas disponibles al iniciar cada integración.

#### Refinamiento — Motores de narración y rendimiento

Fecha: 21/12/2026.

Conservar Pocket TTS como alternativa para futuras
evaluaciones de generación rápida de narraciones en CPU.

Evaluar posteriormente:

- Naturalidad y precisión fonética en español latinoamericano.
- Fidelidad de diferentes identidades vocales.
- Número de pasos de generación y relación calidad-rendimiento.
- Ecualización, de-essing y procesamiento de audio cuando
  resuelvan necesidades comprobadas.
- Reutilización de modelos y referencias vocales en memoria.
- Posibles modalidades de generación rápida y de alta calidad.
- Procedencia, licencias y permisos de las referencias.

La ecualización no se considera una solución comprobada
para errores de pronunciación o entonación.

No se ha demostrado que la velocidad de Pocket sea la
causa de las irregularidades sonoras observadas.

La incorporación de un segundo motor requerirá una ventaja
comprobable que justifique su integración y mantenimiento.

Mantener Qwen3-TTS como motor principal.
Pocket TTS permanece como alternativa postergada.

VoxCPM2 se conserva como candidato para diseño de voces.
No incorporar nuevos motores ni ampliar la biblioteca
vocal dentro de la issue #20.

### PB-019 — Reproducción integrada y pantalla completa

Fecha de registro: 19/12/2026.

Simplificar la experiencia de previsualización mediante dos formas de
presentación del mismo reproductor:

- Reproducción dentro del editor, conservando las preferencias de reglas,
  guías y zonas seguras.
- Visualización en pantalla completa, sin ayudas visuales ni herramientas
  de edición, con controles de reproducción y salida accesible.

Mantener el tiempo de reproducción al cambiar de presentación y preservar
las preferencias del editor. No modificar el documento de composición.

Reutilizar el controlador de reproducción y la evaluación audiovisual.
No incorporar sesiones multimedia independientes para cada presentación.

Sustituir el botón de vista previa actual por un control de pantalla
completa asociado al reproductor.

Descartar la vista previa ampliada intermedia por resultar redundante.
No adelantar la personalización avanzada de paneles prevista en PB-015.

Referencias:

- https://www.canva.com/help/creating-and-editing-videos/
- https://www.capcut.com/resource/capcut-desktop-tutorial
- https://support.microsoft.com/en-us/clipchamp/how-to-preview-a-video-in-full-screen-mode

Decisión: implementación acotada aprobada dentro de las unidades 11.6.2
y 11.6.3 de la issue #19. Priorizar la sincronización audiovisual y la
fidelidad del resultado antes que las ampliaciones del editor manual.

Resultado del 19/12/2026: implementada y validada en las unidades 11.6.2
y 11.6.3. La sincronización de video se completó posteriormente en
la unidad 11.7. La reproducción y mezcla de audio permanecen pendientes.

Evidencia: commits `6cdb2bf`, `7cb2255` y `d3bac92`.

### PB-020 — Agilidad y precisión de la edición manual

Fecha de registro: 19/12/2026.

Estado: postergada.
Prioridad: alta.
Complejidad: por evaluar.

#### Problema observado

Durante la preparación manual de un reel real de educación financiera,
compuesto por seis escenas y 32 segundos, se identificaron operaciones
repetitivas y dificultades para organizar elementos visuales.

La experiencia confirmó la necesidad de facilitar las correcciones
manuales de composiciones generadas automáticamente por Kinetik,
sin convertir el editor en un sistema avanzado de edición profesional.

#### 1. Historial de deshacer y rehacer

Priorizar la implementación del requisito RF-07 existente,
registrado también en CP-032 y ADR-004.

Incorporar:

- Controles discretos de deshacer y rehacer en la barra superior.
- Atajos Ctrl+Z, Ctrl+Y y Ctrl+Shift+Z.
- Historial de modificaciones del documento durante la sesión.
- Agrupación de cada arrastre, transformación o recorte completo
  en una única operación reversible.
- Restauración coherente de propiedades, intervalos y organización
  de los elementos afectados.
- Invalidación de las operaciones de rehacer cuando se realiza
  una nueva modificación después de deshacer.
- Conservación de los atajos nativos durante la edición de texto
  y otros campos de entrada.

Excluir del historial la reproducción, pausa, navegación temporal,
selección, zoom y las preferencias visuales de interfaz.

Distinguir el historial de edición del control de concurrencia,
guardado, recuperación y versionado persistente.

Implementar esta capacidad antes de incorporar operaciones de
ajuste automático que modifiquen el documento.

#### 2. Copiar, pegar y duplicar elementos

Reutilizar la duplicación de capas ya implementada.

Agregar:

- Copiar mediante Ctrl+C.
- Pegar mediante Ctrl+V.
- Duplicar mediante Ctrl+D.
- Reutilización de elementos entre escenas y páginas compatibles.
- Conservación de propiedades visuales, estilos y referencias
  multimedia.
- Identificadores independientes para los elementos duplicados.
- Reutilización de archivos originales sin duplicarlos físicamente.

Definir la ubicación y los intervalos de los elementos pegados
de acuerdo con el contexto de edición y las restricciones vigentes.

No interferir con las operaciones nativas del portapapeles
durante la edición de texto y formularios.

#### 3. Menús temporales compactos

Reducir las dimensiones de los menús contextuales y campos
numéricos de las pistas cuando no sean necesarias.

Conservar etiquetas, unidades, contraste, accesibilidad,
validación y confirmación de valores.

Reutilizar los componentes compartidos de edición temporal.

Durante las pruebas reales también se observó que el
menú de edición temporal puede abrirse incorrectamente
en la esquina superior izquierda del editor.

Corregir el posicionamiento para que el menú permanezca
anclado al botón contextual que lo abre.

Adaptar su ubicación al espacio disponible y evitar
desbordamientos, incluso con desplazamiento y zoom
de la línea temporal.

Comprobar el posicionamiento junto con la compactación
de estos menús.

#### 4. Inserción y edición de textos

Evaluar un tamaño inicial más cómodo para la edición directa.

El tamaño actual utiliza el 6 % del lado menor del lienzo.
Probar inicialmente el 9 %, equivalente a 97,2 píxeles para
un lienzo de 1080 por 1920.

Evaluar el inicio inmediato de la edición del texto recién
insertado, con su contenido inicial seleccionado.

Conservar el comportamiento proporcional en distintos formatos
y verificar las restricciones de geometría y zonas seguras.

La proporción inicial es una propuesta experimental,
no un valor definitivo.

#### 5. Movimiento y alineación magnética temporal

Facilitar el desplazamiento horizontal y vertical de elementos
entre pistas compatibles.

- Preservar el tiempo original durante movimientos principalmente
  verticales.
- Evitar que pequeños desplazamientos involuntarios del puntero
  impidan colocar elementos en intervalos disponibles.
- Incorporar alineación magnética con los extremos de elementos,
  límites de escenas y composición, y posición del cabezal.
- Utilizar tolerancias visuales dependientes del zoom temporal,
  con límites temporales razonables.
- Permitir activar o desactivar la alineación magnética temporal
  independientemente de la alineación espacial del lienzo.
- Preservar y comprobar la eliminación de pistas vacías existente.

No permitir solapamientos incompatibles dentro de una pista.

#### 6. Ajuste inteligente a intervalos disponibles

Cuando un elemento se aproxima a un intervalo disponible,
priorizar su alineación magnética sin modificar su duración.

Si la duración del elemento excede el espacio disponible,
permitir un recorte no destructivo del elemento arrastrado.

El ajuste debe:

- Preservar los archivos originales.
- Conservar la posibilidad de recuperar la porción recortada.
- Mantener la posición y duración de los elementos vecinos.
- Preservar la sincronización de videos, textos, audio y subtítulos.
- Respetar las restricciones temporales y los límites de origen.
- Mantener la duración total de la composición.
- Aplicarse únicamente al confirmar el arrastre.
- Integrarse con deshacer y rehacer.

No desplazar, sobrescribir ni recortar automáticamente otros
elementos para crear espacio.

#### 7. Previsualización visual del recorte

Durante el arrastre, representar visualmente la porción
del elemento que quedaría fuera del intervalo disponible.

Para recortes significativos, evaluar inicialmente un umbral
superior a 500 milisegundos.

Representar la región que se recortaría mediante:

- Sombreado semitransparente.
- Rayado diagonal discreto.
- Contorno diferenciado.
- Apariencia adaptada a los temas claro y oscuro.

No incorporar mensajes visibles ni ventanas de confirmación
que interrumpan el arrastre.

Actualizar la representación en tiempo real y restaurar
el estado original si se cancela la operación.

El umbral inicial deberá validarse mediante composiciones reales,
sin ocultar ajustes perceptibles en elementos de corta duración.

#### Referencias exploradas

- https://helpx.adobe.com/premiere/desktop/edit-projects/change-clip-sequence/snap-clips.html
- https://www.capcut.com/resource/capcut-desktop-tutorial
- https://support.microsoft.com/en-us/clipchamp/how-to-remove-gaps-on-the-timeline
- https://support.apple.com/en-bw/guide/final-cut-pro/verc147f195/mac
- https://www.canva.com/help/creating-and-editing-videos/

Las referencias sirven para evaluar patrones consolidados
de interacción, no para reproducir íntegramente otros editores.

#### Evaluación de alcance y decisión

Adoptar soluciones de alineación y organización sencillas,
orientadas a reducir el tiempo de corrección manual.

Postergar los sistemas avanzados de inserción, sobrescritura,
edición ripple, modificación automática de velocidad y
gestión compleja de modos de edición.

No ampliar la issue #19 con estas capacidades.

Completar primero la reproducción audiovisual, la evaluación
de fidelidad y las validaciones comprometidas.

Definir posteriormente una issue acotada para implementar
estas mejoras, priorizando deshacer y rehacer y la precisión
de las operaciones temporales.

### PB-021 — Proxies multimedia y calidad de previsualización

Fecha de registro: 19/12/2026.

Estado: postergada.
Prioridad: alta.
Complejidad: por evaluar.

#### Problema observado

Durante la reproducción de una composición real,
un video vertical de resolución 2160 x 3840
presentó interrupciones perceptibles.

Una copia optimizada a 1080 x 1920 permitió
reproducir el contenido de manera fluida.

La prueba no aisló la resolución, la tasa de bits
ni otras características de codificación como
causa exclusiva del problema.

#### Propuesta

Evaluar la generación de representaciones multimedia
optimizadas para la edición y reproducción interactiva.

Conservar siempre los archivos originales.

Permitir que el reproductor utilice una representación
de menor costo de decodificación cuando sea necesario.

Mantener independientes:

- Resolución original del recurso.
- Resolución de trabajo de la composición.
- Resolución de previsualización.
- Perfil y calidad de exportación.

#### Capacidades por evaluar

- Generación de proxies mediante FFmpeg.
- Reutilización y almacenamiento de representaciones optimizadas.
- Selección automática según características del recurso
  y rendimiento comprobado.
- Control opcional de calidad de previsualización.
- Correspondencia temporal entre proxy y original.
- Conservación de recortes, duración y propiedades audiovisuales.
- Uso de los recursos originales para el render definitivo.

Las representaciones optimizadas no deben reemplazar
los originales ni reducir silenciosamente la calidad
del resultado exportado.

#### Requisitos relacionados

- RNF-16: interactividad.
- RNF-18: calidad y rendimiento por entorno.
- RN-46: independencia entre previsualización y exportación.

#### Decisión

Conservar la propuesta para una futura unidad de
optimización multimedia.

No ampliar la issue #19 con un sistema completo
de generación y gestión de proxies.

La fluidez, compatibilidad y consumo de recursos
deberán medirse antes de seleccionar una solución definitiva.

### PB-022 — Indicadores de progreso y seguimiento de operaciones

Fecha de registro: 21/12/2026.

Estado: planificada para narración y subtítulos.
Prioridad: alta.
Complejidad: por evaluar según el alcance.

#### Propuesta

Mostrar información de progreso durante la creación de recursos
individuales y, progresivamente, producciones completas y lotes.

- Indicadores compactos asociados a la operación correspondiente.
- Etapa actual, estado, tiempo transcurrido y errores comprensibles.
- Porcentaje solo si el motor o la etapa proporciona una medida fiable;
  indicador indeterminado en los demás casos.
- Cancelación y reintento cuando sean compatibles con la operación.
- Notificación discreta del resultado y continuidad de la edición.
- Diferenciación entre cancelación solicitada y confirmada.
- Seguimiento por etapas en las producciones completas y por lote.

Evaluar una vista general de actividad que reúna las operaciones
sin imponer complejidad en los controles cotidianos del editor.

#### Evaluación de alcance

La necesidad refina RF-09, RF-24 y RF-39. No constituye un
sistema adicional de trabajos paralelo al roadmap existente.

Implementar primero la visualización de las operaciones de
narración y subtítulos en 12.7 de la issue #20. Consolidar
los trabajos de renderizado en la issue #21 y ampliar el
seguimiento a otras capacidades conforme se integren.
Los lotes conservan su planificación posterior.

No implementar en la issue #20 un gestor general persistente,
una cola de lotes ni concurrencia pesada adicional.
Las barras de progreso no deben inventar porcentajes ni
declarar disponibles resultados sin validar.

### PB-023 — Alineación de subtítulos con el guion original

Fecha de registro: 22/12/2026.

Estado: propuesta pendiente de evaluación.

#### Problema observado

Una transcripción puede introducir errores ortográficos,
variaciones de puntuación y representaciones numéricas diferentes
incluso cuando la pronunciación del audio es correcta.

En narraciones generadas por Kinetik existe un guion original
que puede servir como referencia textual.

#### Propuesta

Evaluar la alineación entre el guion original y las palabras
reconocidas mediante Whisper.cpp.

- Conservar ortografía, nombres propios y terminología del guion.
- Aprovechar los tiempos detectados en el audio.
- Considerar equivalencias entre números y expresiones habladas.
- Detectar omisiones, repeticiones y diferencias de pronunciación.
- Conservar la transcripción original para revisión.
- Identificar correspondencias inciertas y permitir corrección manual.
- Evitar sustituciones automáticas cuando el audio difiera del guion.

Mantener la transcripción independiente para audios importados
que carezcan de texto de referencia.

#### Evaluación de alcance

Evaluar precisión, complejidad, rendimiento y compatibilidad
con los contratos de transcripción y subtítulos.

Priorizar soluciones locales y reutilización de resultados.
No incorporar automáticamente esta propuesta a la issue #20.

### PB-024 — Perfiles narrativos y pausas automáticas

Fecha de registro: 23/12/2026. Estado: aceptada, sin fecha comprometida.

#### Necesidad

El flujo manual previo en Canva requería entre 60 y 120 minutos por publicación según la experiencia de uso reportada. Ajustar cada recurso por separado consumía tiempo destinado a la estrategia comercial y dificultaba probar otras ideas. Es una referencia inicial pendiente de medición comparable.

El flujo esperado es generar, revisar y seleccionar las piezas aptas para exportar desde la vista previa. Abrir el editor solo para resolver excepciones. La publicación y el render final siguen bajo control del usuario.

#### Comportamiento esperado

#### Selector de estilo de narración

Propuesta del 24/12/2026. Ubicar «Estilo de narración» entre «Guion» y «Voz», en el lugar que ocupaba «Finalidad». La voz identifica quién habla. El estilo orienta el ritmo del montaje. Usar «Automático» como opción inicial cuando se pueda resolver con el contexto de la pieza. Respetar las preferencias de la marca, permitir una elección por lote y excepciones por publicación. Ante contexto insuficiente, conservar la cadencia natural.

| Opción propuesta | Criterio de montaje |
| --- | --- |
| Natural | Conservar la fluidez original y corregir solo desajustes con lo visual. |
| Educativo | Dar tiempo para leer cifras y distinguir los pasos de una explicación. |
| Ventas | Separar el problema, el beneficio y la llamada a la acción cuando lo necesiten. |
| Motivacional | Dar espacio a una frase clave antes del cierre. |
| Dinámico | Mantener la continuidad entre ideas breves y cortes rápidos. |
| Reflexivo | Dejar un momento para pensar tras una pregunta que lo justifique. |

Reservar la personalización de perfiles para opciones avanzadas. «Ventas» describe la intención narrativa y no cambia los permisos de la voz. La generación de voz con subtítulos sigue siendo una sola acción.

Para validar, comparar el mismo guion, voz y montaje con dos estilos. Por ejemplo, al mostrar una cifra, comprobar que Educativo deja leerla y que Ventas coordina el cierre con la aparición de la llamada a la acción. Si el audio ya incluye la pausa necesaria, conservarla. Verificar el vínculo de los subtítulos y que aplicar el mismo perfil dos veces no prolongue el resultado.

El adaptador de síntesis actual no envía instrucciones de estilo. Empezar con decisiones de montaje verificables sobre fragmentos seguros. No ofrecer cambios de emoción o entonación hasta comprobar que el motor puede aplicarlos. Mostrar el selector cuando tenga efecto real.

**Ritmo entre escenas (24/12/2026).** Al planificar cada cambio de escena, considerar el final de la idea anterior, las pausas ya presentes, la duración real de la transición y cuándo se entiende el elemento visual al que alude la frase siguiente. Si una cifra se revela tras la transición, dejar que se vea antes de nombrarla cuando el relato lo requiera. Si ambos efectos se solapan, contar el tiempo compartido una sola vez. Añadir solo el silencio que falte en un límite seguro del habla y desplazar el fragmento de voz y sus subtítulos juntos. No recortar palabras, mover los elementos visuales ni silenciar la música. Respetar ajustes manuales.

Probar una revelación con entrada diferida, una pausa natural ya suficiente y una frase que continúa sobre un cambio de plano. La primera puede necesitar una pausa breve. Las otras dos deben conservar su continuidad. Comparar el resultado con la voz original y comprobar que no se acumule desfase ni se exceda la duración disponible. Si falta espacio, informar y ofrecer alternativas antes de alterar la composición.

Conservar la cadencia natural de la voz. Dividir un fragmento mantiene la continuidad del audio. Decidir si hace falta una pausa adicional según el sentido de la frase, la relación con lo que sigue y la entonación. Preferir ajustes breves y evitar duraciones fijas por signo de puntuación, cambio de escena o perfil. Reservar los silencios prolongados para una intención expresiva explícita. Distinguir un silencio de narración de un silencio de toda la banda sonora. La música puede continuar mientras se lee un gráfico. Mantener siempre el vínculo temporal entre la voz y sus subtítulos asociados. Corregir el texto no modifica el audio.

#### Un único control de pausas (25/12/2026)

Ofrecer «Pausas» para toda la narración. Incluir automático, sin pausa adicional, valores breves predefinidos y segundos personalizados con decimales. Aplicar la separación al inicio, entre frases y al final. Descontar el silencio que ya existe y evitar acumular pausas al repetir un ajuste. La posición de inserción es independiente de esta separación. No imponer un silencio por bloque visual ni cortar una palabra.

Permitir ajustar una pausa individual por valor o arrastre desde cualquiera de las dos pistas. Desplazar cada fragmento de voz con sus subtítulos. Conservar los intervalos posteriores al desplazar los siguientes pares y respetar los ajustes manuales. No desplazar música ni elementos visuales. Avisar si falta espacio.

Validar los tiempos contra las marcas vinculadas. Un silencio inicial o final legítimo no es un fallo. Ante un conflicto real, señalar el fragmento con un icono, color y texto, mostrar el instante y ofrecer «Ir al problema». Bloquear la edición temporal afectada hasta resolverlo. Ofrecer «Sincronizar automáticamente» si el vínculo permite una corrección inequívoca sin perder cambios. Conservar las demás pistas.

#### Escenarios de aceptación

1. Una imagen aparece en el segundo cero y la voz empieza 800 ms después. Los subtítulos acompañan a la voz. Ampliar la imagen deja ambos tiempos intactos.
2. Si una pregunta y su respuesta forman una idea continua, respetar la transición de la voz. Si la respuesta introduce una revelación, evaluar si la cadencia existente ya aporta el énfasis buscado. Solo añadir la pausa breve que falte. Reaplicar el perfil no debe acumular silencios.
3. Dividir una narración entre dos frases, insertar una pausa y mover el segundo fragmento junto con sus subtítulos. Recuperar el montaje anterior al deshacer, incluso si los fragmentos cruzan escenas.
4. Si una pausa no cabe en una duración fija, conservar la narración completa, señalar la pieza afectada y permitir revisar alternativas sin bloquear las demás.
5. En un lote de veinte piezas, si dos necesitan ajustes, permitir revisar y seleccionar las otras dieciocho sin abrirlas en el editor. Este escenario prueba el flujo y no establece una tasa de acierto esperada.

#### Entrega progresiva

- Issue #20, unidad 12.6. Mantener como base el vínculo voz-subtítulos, los recortes reversibles y la conservación de cambios manuales compatibles. Verificar la persistencia del vínculo.
- Evaluar a continuación la división vinculada, el ajuste manual de pausas y la resincronización. Diseñar operaciones reutilizables por el generador y el editor.
- Proponer los perfiles reutilizables y las reglas automáticas para la etapa de flujos y lotes de v0.4.0. Evaluar después la planificación semántica asistida por IA. La coordinación inicial con recursos visuales complementa PB-010 y la alineación con el guion se trata en PB-023.

Medir el tiempo activo y las piezas aceptadas sin edición según RF-41. Validar ritmo y claridad con material real antes de fijar valores predeterminados.

### PB-025 — Biblioteca de voces y selección automática de perfiles vocales

Fecha de registro y aceptación 23/12/2026. Prioridad alta. Complejidad por evaluar.

#### Objetivo

Ofrecer inicialmente seis identidades vocales diferenciadas en español latinoamericano neutro. Permitir que una marca mantenga una voz reconocible o varíe las voces entre publicaciones sin elegir una manualmente para cada pieza. Configurar la identidad vocal por separado del ritmo y las pausas de PB-024.

#### Selección y permisos

- Voz fija para toda la producción o el lote.
- Rotación entre las voces elegidas, sin repetición inmediata cuando exista otra opción compatible.
- Selección contextual según la intención del guion, el tono y las preferencias de la marca. Permitir cambiar la elección por pieza.
- Filtrar por finalidad antes de seleccionar. Si no hay voces autorizadas, informar el motivo y omitir la síntesis. Nunca cambiar automáticamente a evaluación privada.
- Conservar el identificador y la versión del perfil utilizado en cada resultado.

#### Criterios de aceptación

1. Comparar los seis perfiles con los mismos guiones de prueba, incluidos preguntas, importes, porcentajes y llamados a la acción. Evaluar naturalidad, pronunciación, neutralidad del acento y diferenciación entre voces.
2. Verificar la procedencia, integridad y permisos de cada referencia. Alejandro y Valentina son referencias iniciales de evaluación privada. Solo podrán utilizarse comercialmente si se acredita la autorización. Evaluar sustituciones cuando corresponda.
3. Comprobar con un lote de prueba que los tres modos respetan las voces habilitadas, la finalidad y las preferencias por pieza. Cambiar la voz de una pieza debe conservar las demás.

#### Entrega prevista

Ampliar y validar el catálogo después de la issue #20, antes de consolidar los lotes. Evaluar las referencias con el motor existente según PB-018. Integrar la selección automática con los flujos de producción. La versión queda por definir.

### PB-026 — Navegación del editor y temas

24/12/2026 · Aceptada · UX/UI · Prioridad alta · v0.3.0 sugerida

Concentrar las herramientas en una barra vertical y conservar el lienzo, las propiedades contextuales y la reproducción al plegar paneles. Coordinar con PB-016 sin exigir la personalización completa de PB-015.

Reutilizar controles de #20. Probar ocho herramientas, dos temas y ambos modos de composición antes de sustituir la distribución actual.

Viable por etapas. Estimar complejidad al delimitar cada issue. Se aprueba la dirección de producto sin ampliar #20. Ver [Experiencia de creación](creation-experience.md).

### PB-027 — Creación automática y guía opcional

24/12/2026 · Reafirmada 01/01/2027 · Aceptada · Producción · Prioridad principal después de #24 · v0.3.0 a v0.4.0 sugeridas

Reducir el tiempo activo y la dificultad de empezar sin experiencia en edición. La creación automática es el objetivo principal de Kinetik; el editor manual no debe ser un paso obligatorio. Ampliar RNF-03 con una ruta guiada reanudable que permita configurar y delegar, no aprender a editar.

Entregas progresivas propuestas, a delimitar en issues independientes:

1. Después de #24, crear un reel completo desde guion, objetivo y preferencias mínimas mediante una plantilla reutilizable, medios autorizados y los motores existentes. Mostrar el borrador listo para revisión.
2. Automatizar selección y obtención de medios autorizados; incorporar generación visual 2D/3D y de videos según viabilidad y calidad. Planificar escenas, voz, subtítulos, textos, formas y transiciones, música y sincronización sin intervención manual obligatoria.
3. Extender la ruta a historias y carruseles exportables. Validar lotes pequeños antes de escalar a 10, 20 o 30 piezas, con progreso, regeneración selectiva, aprobación y descarga conjunta en ZIP.

Aceptación: una persona sin experiencia en edición puede obtener una pieza comparable en calidad a una elaboración manual, sin montar la línea temporal, revisar antes y después del render y descargar el resultado. Medir tiempo activo y total, correcciones y tasa de aprobación sin edición. Evitar gastos no autorizados y verificar uso comercial. La prueba manual de #24 no acredita PB-027; el calendario, los menús avanzados y el perfeccionamiento visual del editor no deben bloquearlo.

Probar primero una pieza y después lotes compatibles. Poder crear una variante y corregir excepciones sin rehacer el resto. Depende de borradores, plantillas, trabajos y reutilización según la etapa.

Viable por etapas. Estimar complejidad al delimitar cada issue. Se aprueba la dirección de producto sin ampliar #20. Ver [Experiencia de creación](creation-experience.md).

### PB-028 — Seguimiento por marca y aprendizaje de campañas

24/12/2026 · Aceptada · Inicio · Prioridad alta · Progresiva según roadmap

Refinar RF-47 a RF-53 con conteos por pieza y distribución, próximos pasos por cuenta y comparación de variantes con un objetivo explícito. Conectar resultados con la creación de una nueva prueba.

Usar datos locales primero. Validar una pieza en dos redes, períodos sin datos y calendario manual. Las métricas externas dependen de importación o acceso autorizado.

Viable por etapas. Estimar complejidad al delimitar cada issue. Se aprueba la dirección de producto sin ampliar #20. Ver [Experiencia de creación](creation-experience.md).

### PB-029 — Subtítulos dinámicos y galería de animaciones

24/12/2026 · Propuesta · EP-08/05 · Relacionada con PB-002 y PB-024.

La unidad 12.7.14 permite ajustar el estilo estático del reel. Se propone incorporar «Animación» dentro de «Estilo de subtítulos», antes de la tipografía. El objetivo es comparar los efectos sin tener que recordar sus nombres.

- Mostrar tarjetas con nombre, la misma frase de ejemplo y tiempos comparables. Reproducir la muestra al pasar el puntero, enfocar con teclado o tocar el control de vista previa. Explorar las tarjetas no modifica el borrador. Ofrecer reproducción manual con movimiento reducido.
- Al seleccionar, reflejar el efecto en el lienzo para todos los subtítulos del reel. Mostrar el color de resaltado solo cuando se utilice.
- Evaluar primero clásico por frases, karaoke que resalta la palabra pronunciada y palabra por palabra. Considerar después resaltado progresivo, aparición acumulativa, recuadro activo, aumento breve de tamaño y desvanecido.
- Permitir una selección automática según la marca y el estilo narrativo (PB-024), con ajuste manual. Mantener independientes la presentación y el ritmo de la voz.

Permitir cambiar la presentación después sin volver a sintetizar ni transcribir, preservando tiempos, vínculo y correcciones. Ofrecer karaoke solo con tiempos fiables por palabra. Si faltan, explicar la limitación y ofrecer frases. Verificar contraste sobre fondos claros y oscuros, legibilidad móvil, pausas, recortes y coincidencia entre vista previa y exportación. Validar primero una pieza y después la reutilización por marca y lote.

Decisión del 28/12/2026: los tres modos básicos (clásico, karaoke y palabra por palabra) y el color de resaltado se incorporan a #20 mediante un selector Tipo de subtítulo dentro de Estilo de subtítulos. La galería, efectos adicionales y selección automática se mantienen en PB-029 fuera del alcance inmediato. La equivalencia de exportación se validará en #21.

### PB-030 — Formas de onda en clips de audio

25/12/2026 · Propuesta · Relacionada con PB-014, PB-020 y PB-024.

Mostrar la amplitud del audio real a lo largo del tiempo dentro de cada clip de voz, música y otros audios. Permitir ubicar silencios, ataques y finales de frase al ajustar pausas y cortes. Conservar el color, nombre, controles y estado de selección. La forma de onda sirve de guía y no determina por sí sola los límites de palabras ni los errores de sincronización.

Evaluar una primera versión en v0.2.0, en una tarea de edición temporal independiente de #20, junto con la división y el ajuste de pausas. No bloquear el primer render. Refinar contraste y densidad en ambos temas con PB-026.

Calcular picos por intervalos a partir del recurso y reutilizarlos por identidad del archivo. Dibujar solo la porción visible según el inicio en el archivo, la duración y el zoom. Evitar decodificar otra vez durante el arrastre. Si los datos aún no están disponibles, conservar el clip editable sin inventar una señal.

Validar con voz que incluya una pausa conocida, música y clips recortados o divididos de una misma fuente. Comprobar alineación con el cabezal al mover, ampliar, reducir, guardar y reabrir. Medir fluidez y memoria con varios audios largos antes de fijar la estrategia de caché.

## 11. Plantilla para nuevas propuestas

### PB-031 - Regeneración segura y selectiva de narración

27/12/2026 — Postergada por decisión de producto — Producción — Después del primer flujo de renderizado y exportación.

Conservar la identidad de inserciones y el contrato opcional de configuración implementados en 12.8.7 A y C.1. El diseño de 12.8.7 B permanece en docs/diagrams/editor-layout.md. Quedan pendientes la captura/recuperación de configuración real, la regeneración de una toma con reemplazo seguro, la regeneración selectiva de subtítulos y el recálculo de pausas. Retomar cuando una prueba de uso real justifique su beneficio; no condicionar el cierre de #20 ni el primer reel exportable a esta mejora. Evitar cambios destructivos y conservar la configuración existente si se decide continuar.

### PB-032 - Edición temporal fina de narración y subtítulos

28/12/2026 - Propuesta del usuario - Editor y producción - Después del primer reel exportable.

Ampliar la edición de voz y subtítulos ya generados, sin modificar los archivos de origen. Ya existen división antes de un bloque vinculado, recortes de audio, eliminación de clips de audio y eliminación de pistas completas. Evaluar los huecos específicos que aún requieran intervención manual.

- Permitir cambiar la velocidad de reproducción de un fragmento de narración de forma no destructiva. Remapear las marcas y los bloques asociados para conservar sincronía, incluidas las palabras activas del karaoke. Preservar el tono de voz cuando el motor lo admita; ofrecer control independiente de subtítulos solo si están desvinculados.
- Completar cortes y eliminación de fragmentos individuales de voz y subtítulos, incluida una opción explícita para eliminar ambos cuando estén vinculados. Diferenciar eliminación del clip en una producción de la eliminación del recurso original.
- Validar guardado, reapertura, edición, previsualización y exportación coherentes; no regenerar automáticamente el audio ni la transcripción.

Priorizar según pruebas del flujo de producción. No bloquear el cierre de #20 ni el comienzo de #21; no implementar todavía.

### PB-033 — Permitir corregir palabras de subtítulos generados

29/12/2026 — Defecto corregido, validado e integrado mediante PR #39.

El editor rechaza cambios en el número de palabras cuando el bloque contiene marcas por palabra o tiene narrationLink. Una transcripción incorrecta como «Ahorrarnos significa dejar de disfrutar.» no puede corregirse a «Ahorrar no significa dejar de disfrutar.». No es un límite de caracteres: compositionSubtitleTextSchema exige texto no vacío, y editor-track-management.ts reutiliza las marcas existentes por índice. sync-narration-subtitles.ts también exige una correspondencia inequívoca al recortar o mover la voz.

- Permitir corregir texto, separar y unir palabras, y añadir o eliminar palabras sin regenerar el audio ni alterar la duración global del bloque.
- Diseñar una reasignación de tiempos acotada: conservar las marcas de palabras no afectadas y ajustar las del fragmento corregido, sin solapamientos ni salida del bloque. Distinguir tiempos estimados de una alineación verificada. Preservar la fuente original y las correcciones al mover, cortar o guardar y reabrir, también en karaoke y palabra por palabra.
- No quitar solamente la validación: revisar la reconstrucción de las pistas vinculadas, los recortes y la fidelidad entre previsualización y MP4. Si una corrección no puede mantener tiempos fiables, ofrecer una alternativa clara y no perder texto editado.
- Evitar un límite arbitrario de palabras o caracteres. Si se requiere una restricción real de seguridad o legibilidad, mostrarla explícitamente; una advertencia de lectura no debe impedir una corrección normal.

Validar el ejemplo observado, inserción, eliminación, unión, separación, corrección sin cambio de cantidad, conservación de marcas no afectadas, persistencia y exportación. Investigar por separado la discrepancia entre guion, transcripción original y segmentación (PB-023); no atribuir el error al motor sin comprobar su salida. No adelantar la regeneración avanzada ni ampliar #23.

**Resolución del 29/12/2026.** Se eliminó la exigencia de igual cantidad de palabras. Contracts reasigna las marcas del fragmento editado y mantiene el vínculo fuente actualizado; conserva los tiempos sin cambios cuando resulta posible, los límites del bloque y las palabras fuera del recorte. Se permiten cambios de cardinalidad y el texto sin marcas continúa libre. Si no cabe en el intervalo con duraciones positivas o existe un vínculo ambiguo, la edición no se aplica y se informa el problema. Las marcas reasignadas son aproximaciones, no una alineación acústica nueva. No se incorporó metadato ni interfaz adicional para clasificarlas; esa precisión corresponde a PB-023. Se conserva el resultado original, sin regenerar la voz.

Validación: 1387 Contracts, 943 unitarias API y 641 Web focalizadas aprobadas, incluida conservación al recortar, mover, dividir y reabrir y render HTML de los tres modos. Corrección manual del defecto, generación, aprobación y descarga de una nueva versión MP4 confirmadas por el usuario. La corrección quedó integrada mediante PR #39. PB-023 sigue como investigación independiente.

### Observaciones de la validación #24 — 02/01/2027

El primer reel completo fue aceptado por el usuario. Las siguientes mejoras se registran dentro de las propuestas existentes, sin ampliar #24 ni abrir nuevas issues en este cierre:

- **PB-024 / PB-032:** seleccionar la velocidad de la narración antes de generarla (más lenta, normal o más rápida) y sincronizar los subtítulos con el audio resultante. En la prueba, la voz fue clara pero algo rápida para el gusto del usuario. Preservar naturalidad y tono cuando sea viable; no fijar rangos o motor sin evaluación. Mantener la edición no destructiva posterior de PB-032 como capacidad complementaria.
- **PB-031 / PB-032:** eliminar de una vez la narración generada y sus subtítulos vinculados, con confirmación; ofrecer regeneración que reemplace esas inserciones solo tras completarse correctamente. Conservar el montaje, otros audios y los archivos de origen reutilizables; no acumular duplicados ni perder la toma válida si falla la nueva.
- **PB-010 / PB-027:** incorporar «Generar» junto a Biblioteca e Importar en Recursos para crear imágenes y videos bajo demanda, con estilo, tipo (2D/3D cuando corresponda), duración para video y parámetros mínimos. Reutilizar esa capacidad en el flujo automático de escenas, comprobando calidad, viabilidad, licencias, almacenamiento y costes autorizados.
- **PB-027 / PB-029 (RF-08 y RF-30):** transiciones de escena y animaciones de entrada, permanencia y salida para textos, formas y subtítulos. Aplicación automática según contexto/plantilla, con selección y revisión manual opcionales. Mantener legibilidad, sincronía y equivalencia entre previsualización y MP4. Los modos básicos de subtítulos ya existen; la galería y efectos adicionales siguen pendientes.
- **PB-020:** se corrigió el anclaje del menú visual, se simplificaron los controles de duración/audio y se muestran textos reales en sus clips. No se amplía aquí la edición avanzada.

La prioridad inmediata de producto es la primera creación automática individual guiada (PB-027), no perfeccionar indefinidamente el editor. Las capacidades multimedia adicionales se integrarán de forma progresiva con ese objetivo.

### PB-NNN — Título

- Fecha de creación:
- Última actualización:
- Categoría:
- Estado:
- Prioridad:
- Complejidad estimada:
- Viabilidad técnica:
- Versión sugerida:
- Dependencias:
- Referencias:

#### Descripción

#### Problema que resuelve

#### Beneficios y limitaciones

#### Evaluación de alcance

#### Decisión

#### Historial de decisiones

## 12. Historial del documento

| Fecha | Versión | Cambios |
| --- | --- | --- |
| 14/12/2026 | 1.0 | Creación del registro inicial, política de actualización inmediata, control de alcance, delimitación de la issue #16 y registro de propuestas PB-001 a PB-013. |
| 15/12/2026 | 1.1 | PB-013 implementada localmente; selector básico completado sin adelantar PB-002 ni PB-003; PB-014 registrada y postergada. |
| 15/12/2026 | 1.2 | PB-015 registrada y postergada; distribución personalizable del editor. |
| 16/12/2026 | 1.3 | PB-016 registrada y postergada. Se conserva el diseño del tema oscuro. |
| 18/12/2026 | 1.4 | PB-017 y PB-018 registradas: ocultación de la línea temporal y evaluación incremental de motores multimedia. |
| 18/12/2026 | 1.5 | PB-017 planificada dentro de la issue #19; alcance y preferencias de visualización precisados. |
| 18/12/2026 | 1.6 | PB-015 refinada con la propuesta de panel derecho contextual y plegable. |
| 19/12/2026 | 1.7 | PB-017 refinada: conservación del reproductor en la barra inferior al ocultar la línea temporal. |
| 19/12/2026 | 1.8 | PB-019 registrada; simplificación a dos experiencias de visualización y aplazamiento de PB-015. |
| 19/12/2026 | 1.9 | PB-015 refinada con controles globales e individuales de visibilidad de paneles, independientes de la línea temporal. |
| 19/12/2026 | 1.10 | PB-017 y PB-019 implementadas y validadas; sincronización audiovisual pendiente. |
| 19/12/2026 | 1.11 | PB-020 registrada y postergada a partir de pruebas reales; priorización del historial de edición, alineación temporal y recorte inteligente. |
| 19/12/2026 | 1.12 | PB-020 refinada con corrección del posicionamiento de menús; PB-021 registrada para optimización multimedia mediante proxies. |
| 21/12/2026 | 1.13 | PB-018 refinada tras la evaluación de Pocket TTS; se conserva Qwen3-TTS y se postergan las alternativas y optimizaciones adicionales. |
| 21/12/2026 | 1.14 | PB-022 registrada: indicadores de progreso de generación y seguimiento incremental de operaciones. |
| 22/12/2026 | 1.15 | PB-023 registrada para evaluar la alineación de subtítulos con el guion original. |
| 23/12/2026 | 1.16 | PB-024 aceptada. Perfiles narrativos, pausas y revisión por excepción. |
| 23/12/2026 | 1.17 | PB-025 aceptada. Seis perfiles vocales y selección por finalidad, marca y pieza. |
| 24/12/2026 | 1.18 | PB-026 a PB-028 aceptadas. Se coordina PB-016 con el rediseño. |
| 24/12/2026 | 1.19 | PB-024 refinada tras la primera escucha desde el editor. Coordinar pausas con transiciones y entradas visuales. |
| 24/12/2026 | 1.20 | PB-012 aclarada. La comercialización de la aplicación se evaluará en último término. |
| 24/12/2026 | 1.21 | PB-024 precisa el selector de estilo narrativo y agrega Ventas y Motivacional como opciones propuestas. |
| 24/12/2026 | 1.22 | PB-029 propuesta. Se corrige la posición del estilo narrativo en PB-024. |
| 25/12/2026 | 1.23 | PB-024 establece pausas unificadas y vinculación temporal permanente. PB-030 propone formas de onda reales. |
| 27/12/2026 | 1.24 | PB-029 distingue el estilo estático de la galería de animaciones con vista previa. |
| 27/12/2026 | 1.25 | PB-031 registra regeneración avanzada postergada; prioridad al primer reel exportable y la creación automática individual. |
| 28/12/2026 | 1.26 | PB-032 registra velocidad, cortes y eliminación fina de narración y subtítulos, sin ampliar #20. |
| 29/12/2026 | 1.27 | PB-033 registra el defecto de edición de subtítulos que cambia la cantidad de palabras; resolver antes de validar el primer reel. |
| 29/12/2026 | 1.28 | PB-033 corregida y validada localmente; PB-023 continúa como mejora independiente. |
| 02/01/2027 | 1.29 | #24 aceptada: velocidad previa a la síntesis, eliminación/reemplazo vinculado, generación visual en Recursos y transiciones/animaciones registradas en propuestas existentes. PB-027 mantiene prioridad. |
