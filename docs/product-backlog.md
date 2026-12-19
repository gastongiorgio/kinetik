# Kinetik — Product Backlog

| Concepto | Valor |
| --- | --- |
| Versión del documento | 1.10 |
| Fecha de creación | 14/12/2026 |
| Última actualización | 19/12/2026 |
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
| PB-016 | Rediseño de la paleta del tema claro | UX/UI | Media | Media | Por definir | Postergada |
| PB-017 | Mostrar y ocultar la línea temporal | Editor | Media | Baja | v0.2.0 | Implementada |
| PB-018 | Evaluación incremental de motores multimedia alternativos | Producción multimedia | Alta | Por evaluar | v0.2.0 | Aceptada |
| PB-019 | Reproducción integrada y pantalla completa | Editor | Media | Por evaluar | v0.2.0 | Implementada |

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

Las formas de onda de audio son una capacidad diferenciada
que deberá evaluarse junto con los controles temporales.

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
y 11.6.3. La sincronización de video y audio sigue pendiente en las
unidades 11.7 y 11.8.

Evidencia: commits `6cdb2bf`, `7cb2255` y `d3bac92`.

## 11. Plantilla para nuevas propuestas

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
