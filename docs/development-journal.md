# Kinetik — Bitácora de desarrollo y aprendizajes técnicos

Registro de problemas reales, investigación, decisiones, resultados, limitaciones y aprendizajes durante el desarrollo de Kinetik.

Complementa la [especificación de ingeniería](software-engineering-specification.md), el [estado del desarrollo](development-status.md) y el [Product Backlog](product-backlog.md).

Distingue conocimientos practicados de conceptos estudiados. La implementación de una funcionalidad no implica dominio exhaustivo de las tecnologías utilizadas.

## 1. Selección del motor de renderizado

### Problema

Seleccionar un motor visual adecuado para la producción multimedia local sin depender exclusivamente de documentación comercial o expectativas de rendimiento.

### Investigación y solución

Se compararon Remotion y HyperFrames mediante una composición vertical de 10 segundos, resolución 720 × 1280, 30 FPS y 300 fotogramas.

Se realizaron tres ejecuciones por motor y se revisaron fotogramas representativos.

### Resultado

| Motor | Tiempo promedio |
| --- | ---: |
| Remotion | 21,93 s |
| HyperFrames | 17,39 s |

HyperFrames presentó una reducción aproximada del 20,7 % en el tiempo del benchmark.

Se seleccionó como motor principal y Remotion se conservó como alternativa técnica.

Las configuraciones de codificación no eran idénticas. El resultado corresponde a una composición sencilla y no constituye una garantía general de rendimiento.

### Aprendizajes

- Comparación experimental de tecnologías.
- Repetición de mediciones.
- Evaluación visual y cuantitativa.
- Decisiones arquitectónicas respaldadas por evidencia.

Evidencia: [ADR-001](decisions/001-visual-engine-selection.md).

## 2. Síntesis de voz local

### Problema

La pronunciación correcta no garantiza ritmo, pausas, expresividad ni naturalidad adecuados para contenido audiovisual.

### Investigación y solución

Se evaluaron diferentes motores y demostraciones de síntesis de voz.

Kokoro fue funcional, pero presentó una entonación insuficientemente natural. Se continuó la evaluación de alternativas y se seleccionó técnicamente Qwen3-TTS Base.

Se incorporaron perfiles vocales reutilizables, revisión fija del modelo, ejecución offline y normalización mediante FFmpeg.

No todos los candidatos fueron ejecutados localmente.

### Resultado

Dos narraciones de 31,36 y 29,04 segundos requirieron 202,33 y 187,98 segundos de generación mediante CPU.

Las muestras cortas obtuvieron una evaluación subjetiva de 4,89 sobre 5.

El pico observado de memoria residente fue de 6,07 GiB.

Estos resultados corresponden a las condiciones de evaluación registradas. La integración con la aplicación web permanece pendiente.

### Aprendizajes

- Evaluación perceptual de resultados de IA.
- Diferenciación entre calidad y velocidad.
- Configuración reproducible de modelos.
- Procesamiento y normalización de audio.
- Evaluación de dependencias, licencias y recursos computacionales.

Evidencia: [ADR-002](decisions/002-tts-engine-selection.md).

## 3. Errores en la medición del rendimiento

### Problema

El primer instrumento de medición produjo métricas inconsistentes durante la finalización de procesos.

### Solución

Se corrigió el instrumento y se verificó mediante un proceso de duración limitada antes de repetir la medición.

Se conservaron los resultados originales y se declaró no concluyente una medición anómala de CPU del renderizado.

No se determinó la causa exacta de esa anomalía.

### Resultado

La ejecución de preparación, composición, renderizado y mezcla/exportación acumuló 85,54 segundos, reutilizando voz y transcripción.

El renderizado representó 73,89 segundos.

La medición no incluye generación de voz, transcripción, esfuerzo humano ni validaciones posteriores.

### Aprendizajes

- Validación de instrumentos de medición.
- Diferenciación entre tiempo interno y externo.
- Identificación de datos inválidos.
- Registro transparente de resultados no concluyentes.
- Separación entre rendimiento técnico y productividad humana.

Evidencia: [producción representativa](integrations/representative-production.md).

## 4. Arquitectura y contratos compartidos

### Problema

Mantener coherencia entre frontend, backend, persistencia y tres formatos de composición sin duplicar modelos incompatibles.

### Solución

Se adoptó un monorepositorio pnpm con contratos TypeScript y Zod compartidos.

El backend se organiza como monolito modular NestJS, con separación de dominio, aplicación, infraestructura y presentación HTTP.

Los casos de uso dependen de contratos de repositorio. Las implementaciones TypeORM se proporcionan mediante inyección de dependencias.

PostgreSQL conserva relaciones y restricciones. Los documentos multimedia utilizan JSONB validado.

Las bases de desarrollo y pruebas son independientes y las migraciones se ejecutan explícitamente.

### Resultado

Se implementaron Projects, Productions, Composition, persistencia de borradores y Resources sobre una infraestructura compartida.

Los contratos protegen estructura y semántica, mientras el dominio y PostgreSQL mantienen sus respectivas reglas e integridad.

### Aprendizajes

- Organización de monorepositorios.
- Validación en tiempo de ejecución.
- Inyección de dependencias y proveedores.
- Separación de responsabilidades.
- Persistencia relacional y documental.
- Migraciones y pruebas de integración.

Evidencia: [API](../apps/api/README.md), [contratos](../packages/contracts/README.md) y [migraciones](../database/migrations/README.md).

## 5. Concurrencia y recuperación de borradores

### Problema

Evitar que revisiones obsoletas sobrescriban modificaciones existentes o que la navegación provoque pérdida silenciosa de trabajo.

### Solución

Se implementó control optimista de revisión, actualización condicionada mediante PostgreSQL, guardado manual, protección de navegación y recuperación explícita de conflictos.

La interfaz diferencia cambios pendientes, guardado, éxito, error y restricciones de escritura.

### Resultado

La issue #15 se integró mediante PR #29, commit `8b2c498`.

La validación integral aprobó 2120 pruebas, incluidas las 188 de la POC.

Las revisiones de concurrencia no constituyen un historial de versiones inmutables.

### Aprendizajes

- Concurrencia optimista.
- Operaciones atómicas.
- Estado transitorio frente a estado persistido.
- Recuperación de errores.
- Protección del trabajo del usuario.

Evidencia: [ADR-004](decisions/004-composition-model.md) y [estado del desarrollo](development-status.md).

## 6. Integridad y eliminación de recursos multimedia

### Problema

Gestionar archivos sin modificar originales externos y conservar información recuperable ante fallos de almacenamiento o eliminación.

### Solución

Se separó la identidad lógica MediaAsset de la identidad física AssetFile.

Los binarios se almacenan fuera de PostgreSQL. Se incorporaron inspección multimedia, SHA-256, streaming HTTP, rangos de bytes y comprobación de impacto antes de eliminar.

Los estados AVAILABLE, DELETION_PENDING y DELETED permiten representar la disponibilidad y recuperar eliminaciones pendientes.

### Resultado

Se comprobaron importación, reproducción, restricciones de formatos, persistencia y recuperación de fallos.

La eliminación conserva metadatos históricos y no modifica los originales externos.

Todavía no existe papelera ni un reconciliador general de interrupciones abruptas.

### Aprendizajes

- Integridad de archivos.
- Almacenamiento desacoplado.
- Streaming HTTP.
- Consistencia entre almacenamiento y base de datos.
- Operaciones recuperables y pruebas con fallos simulados.

Evidencia: [Resources](../apps/api/README.md#recursos-multimedia) y [modelo entidad-relación](diagrams/media-er-model.md).

## 7. Geometría y manipulación directa del editor

### Problema

Permitir desplazar, redimensionar y rotar elementos sin confundir las dimensiones reales de una composición con su representación visual ampliada o reducida.

### Solución

Se separaron las coordenadas del documento, el zoom y los controles de selección.

Se implementaron transformación directa, controles numéricos, conservación de proporciones, restricciones de movimiento, rotación y gestión de capas.

Se protegieron los elementos bloqueados y las composiciones de solo lectura.

### Resultado

El editor permite modificar textos, imágenes, videos compatibles y formas bidimensionales.

Las operaciones se conservan al guardar y reabrir borradores.

La validación combina pruebas de estado, interacción y comprobaciones manuales.

### Aprendizajes

- Sistemas de coordenadas.
- Transformaciones geométricas.
- Escalado y rotación.
- Estado transitorio de interacciones.
- Diseño contextual y accesibilidad mediante teclado.
- Pruebas de componentes interactivos.

Evidencia: commits `d5e33d7`, `e75d783`, `755eefe` y `2da31eb`.

Consultar el [editor](../apps/web/src/features/productions/editor/) y sus [pruebas](../apps/web/tests/unit/productions/editor-workspace.test.tsx).

## 8. Separación de biblioteca, espacio de trabajo y composición

### Problema

Mostrar automáticamente todos los archivos disponibles congestiona el editor. Quitar un recurso del panel no debe destruir el archivo ni romper una composición existente.

### Investigación y solución

Se establecieron tres responsabilidades independientes:

- Biblioteca general de recursos.
- Selección persistente del espacio de trabajo.
- Referencias utilizadas por el documento de composición.

Se incorporó `production_resources` con clave primaria compuesta, integridad referencial y migración de referencias compatibles.

La API permite consultar, incorporar múltiples recursos y retirar asociaciones.

El frontend mantiene la selección mediante consultas independientes de TanStack Query.

La importación física y la asociación se gestionan como operaciones separadas. Si falla la segunda, se permite reintentar sin repetir la transferencia.

### Resultado

Se incorporaron 6 pruebas E2E de persistencia, 18 de contratos y 10 E2E de operaciones REST en este bloque, además de pruebas web.

Una prueba específica verifica que la recuperación realiza una sola subida y dos intentos de asociación.

Se preservan archivos, capas y borradores al retirar recursos del panel.

### Aprendizajes

- Modelado de relaciones muchos a muchos.
- Claves primarias compuestas.
- Migración de datos existentes.
- Restricciones de ámbito.
- Idempotencia.
- Consistencia de caché.
- Recuperación de operaciones de múltiples etapas.

Evidencia: commits `12ffe0d`, `d562ea2` y `078c65c`.

Consultar [migración](../database/migrations/1797252000000-CreateProductionResources.js) y [documentación de API](../apps/api/README.md).

## 9. Carga tipográfica y medición de textos

### Problema

El navegador puede calcular dimensiones utilizando una tipografía sustituta si la fuente seleccionada todavía no está disponible.

Además, algunas familias no disponen de todas las variantes de peso y cursiva.

### Investigación y solución

Se reutilizó Fontsource para distribuir fuentes localmente.

Una instalación múltiple quedó incompleta. El procedimiento se corrigió mediante instalación y verificación individual de dependencias.

Se registraron las variantes instaladas, se preservaron licencias y se fijaron versiones reproducibles.

Se incorporó un selector flotante con búsqueda y vista previa.

La API `document.fonts` permite esperar la disponibilidad de las fuentes locales antes de confirmar cambios tipográficos y realizar mediciones.

Se descartan resultados asíncronos obsoletos y se conserva la fuente anterior ante fallos de carga durante un cambio.

### Resultado

| Concepto | Cantidad |
| --- | ---: |
| Familias modernas locales | 30 |
| Familias tradicionales compatibles | 9 |
| Variantes importadas | 112 |
| Licencias preservadas | 30 |
| Nuevas pruebas de integración tipográfica | 6 |

EditorWorkspace aprobó 232 pruebas.

El funcionamiento se verificó adicionalmente en el navegador.

Las pruebas de JSDOM simulan disponibilidad de fuentes y geometría. No acreditan fidelidad con el motor de renderizado definitivo.

### Aprendizajes

- Gestión reproducible de dependencias.
- Recursos asíncronos.
- Prevención de condiciones de carrera.
- Medición dependiente de fuentes.
- Normalización de variantes.
- Recuperación y cancelación de operaciones.

Evidencia: commit `53bb688` y [catálogo tipográfico](../apps/web/src/features/productions/editor/fonts/).

## 10. Desarrollo incremental y control de alcance

### Problema

La incorporación continua de mejoras visuales puede retrasar la primera versión realmente utilizable.

### Solución

Se estableció un Product Backlog independiente con registro de propuestas, prioridades, decisiones, dependencias y aplazamientos.

Se incorporaron las mejoras multimedia y tipográficas necesarias para completar la edición visual.

Las miniaturas reales, los estilos predefinidos, las fuentes personalizadas, los favoritos y otras capacidades avanzadas permanecen pendientes.

Se mantuvo la independencia de la POC y la separación entre implementación, validación e integración.

### Resultado al 15/12/2026

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 890 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 724 |
| Total | 2282 |

La validación integral de aplicación concluyó correctamente sobre `53bb688` en 2 minutos y 4 segundos.

El registro final confirma 724 pruebas web aprobadas en 26 archivos. Los recuentos de Contracts y API corresponden al inventario incremental; el extracto final no incluye sus resúmenes individuales.

Se verificó la integridad de la POC respecto de v0.1.0 sin repetir sus pruebas.

La compilación produjo 866,83 kB de JavaScript minificado y 261,15 kB con gzip. La advertencia de tamaño permanece como deuda técnica.

PR, CI y merge de la issue #16 están pendientes al registrar este cierre local.

### Aprendizajes

- Descomposición incremental del desarrollo.
- Control de alcance.
- Trazabilidad de decisiones.
- Commits revisables.
- Pruebas automatizadas y validación manual.
- Diferenciación entre deuda técnica y bloqueos funcionales.

Evidencia: [Product Backlog](product-backlog.md), [estado del desarrollo](development-status.md) y commit `8869a9e`.

## 11. Evolución hacia una arquitectura multipista global

### Problema

La edición de elementos visuales dentro de escenas individuales restringía sus intervalos temporales e impedía desplazarlos libremente entre escenas. Esta organización también dificultaba una futura generación automatizada basada en la duración de narraciones y recursos.

### Solución

Se separó la estructura de escenas de la ubicación temporal de los elementos multimedia.

Las pistas globales utilizan intervalos absolutos y permiten desplazar, reorganizar y recortar elementos sin modificar los archivos originales. Las operaciones se validan antes de actualizar el documento.

Se incorporó una conversión de las capas locales anteriores para conservar la compatibilidad con los borradores existentes.

### Resultado

El editor permite reorganizar elementos visuales y audios independientemente de las escenas, administrar pistas y realizar recortes no destructivos.

La arquitectura proporciona un documento común para la futura composición automatizada, la previsualización sincronizada y el renderizado, sin depender de las interacciones manuales del editor.

La validación local aprobó 1140 pruebas web en 31 archivos. La reproducción audiovisual sincronizada todavía debe implementarse y validarse.

Evidencia: [ADR-004](decisions/004-composition-model.md), [contratos compartidos](../packages/contracts/README.md) y commit `f58bcb2`.

## 12. Aislamiento de pruebas de integración

### Problema

El CI posterior al merge del PR #31 presentó un fallo intermitente en las pruebas E2E. Distintas suites compartían la misma base de datos PostgreSQL y podían consultar datos inválidos introducidos temporalmente por otras pruebas.

### Solución

Se configuró la ejecución secuencial de los archivos de pruebas E2E para evitar interferencias sobre la base de datos compartida. Las pruebas unitarias conservaron su ejecución paralela.

### Resultado

Dos ejecuciones locales consecutivas aprobaron las 271 pruebas E2E sin modificar los casos de prueba ni reducir las validaciones del dominio.

La CI posterior de la base `f57f3fd` fue aprobada en la ejecución 49948846981.

Evidencia: `apps/api/vitest.config.e2e.ts` y [ejecución de CI](https://github.com/gastongiorgio/kinetik/actions/runs/49837846381).

## 13. Restricciones geométricas y control creativo

### Problema

Los márgenes seguros debían funcionar como restricciones de composición reutilizables sin convertir toda la edición manual en un conjunto de operaciones rígidas.

También era necesario contemplar elementos rotados, diferentes dimensiones del lienzo, textos que cambian de tamaño y excepciones creativas.

### Solución

Se separaron las operaciones geométricas compartidas, las políticas de posicionamiento y las preferencias visuales del editor.

Se incorporó una regla general opcional con excepciones individuales, evaluación de desbordamientos, diagnósticos y corrección proporcional.

Los controles se reorganizaron en menús contextuales para evitar duplicar información y reducir la complejidad del flujo habitual.

### Resultado

Los márgenes, restricciones manuales, perfiles, advertencias y sombreado están implementados y validados localmente.

Las operaciones compartidas podrán reutilizarse durante la futura generación automática. Su integración con los motores de renderizado todavía debe comprobarse.

Evidencia: commits `f71fd30`, `1b90cfb`, `44857ca`, `4f29896` y `4f98b06`.

## 14. Regresión en el reordenamiento de capas globales

### Problema

Durante la comprobación manual de herramientas de zonas seguras se detectó que las capas de un reel no podían reordenarse mediante arrastre desde el panel lateral.

La investigación identificó una restricción anterior que deshabilitaba las capas globales. La operación de reordenamiento todavía contemplaba únicamente las capas locales.

### Solución

Se incorporó el reordenamiento de elementos visuales globales, preservando sus propiedades e intervalos temporales.

Las pistas compartidas pueden separarse cuando es necesario representar el orden solicitado sin mover conjuntamente otros elementos.

Se añadieron pruebas específicas de reordenamiento global, pistas compartidas, elementos bloqueados y arrastre con la zona segura activa y desactivada.

### Resultado

La interacción fue confirmada manualmente y las pruebas de regresión fueron aprobadas.

La validación integral identificó además una expectativa desactualizada que exigía deshabilitar el arrastre global. Se actualizó para reflejar la capacidad recuperada.

El cierre funcional de la issue #18 aprobó 1296 pruebas web en 33 archivos.

### Aprendizajes

- Las pruebas específicas pueden no detectar casos introducidos por cambios anteriores del modelo.
- La validación manual ayuda a identificar restricciones funcionales que no están representadas en las pruebas existentes.
- Los cambios de comportamiento requieren revisar las expectativas automatizadas relacionadas.
- La validación integral y las pruebas de regresión complementan las comprobaciones unitarias.

Evidencia: commit `239fc4f`.

## 15. Estabilidad visual del cabezal durante la reproducción

### Problema

Durante la reproducción continua se observó un ligero titileo del
cabezal temporal. El problema no se manifestaba con el cabezal detenido.

### Solución

Se ajustó la posición visual del cabezal a la cuadrícula de píxeles
físicos de la pantalla, considerando la densidad de píxeles del dispositivo.

El ajuste afecta únicamente su representación gráfica y no redondea
la posición temporal utilizada para evaluar la composición.

También se refinó la superficie interactiva para permitir arrastrar
el cuerpo del cabezal y no solamente su indicador superior.

### Resultado

La comprobación manual confirmó la desaparición del titileo observado
y el correcto funcionamiento del arrastre.

Las 22 pruebas específicas finales fueron aprobadas.

### Aprendizajes

- Diferenciar las coordenadas temporales de las coordenadas visuales.
- Considerar el antialiasing como posible causa de variaciones perceptibles
  al desplazar líneas delgadas por posiciones fraccionarias.
- Complementar las pruebas automatizadas con observación visual de
  interfaces animadas.

La corrección fue confirmada en el entorno utilizado para el desarrollo;
no constituye una validación de todos los dispositivos y densidades de pantalla.

Evidencia: commit `27c94ba`.

## 16. Estabilidad del editor durante la reproducción

### Problema

Durante la reproducción, los paneles cambiaban de tamaño, las reglas
parpadeaban y seleccionar o arrastrar una capa podía desplazar
involuntariamente el cabezal al inicio de esa capa.

### Solución

Se sustituyó el intercambio de componentes de edición y previsualización
por un único lienzo persistente en el editor, reutilizando la evaluación
temporal compartida. Los controles permanecen montados y se deshabilitan
cuando corresponde, sin alterar las dimensiones de los paneles.

La selección y el arrastre de capas pausan el reloj sin cambiar su
posición visible. La selección de una capa no activa artificialmente su
contenido fuera de su intervalo temporal.

Las pruebas detectaron una regresión en el cierre de menús de inserción
durante el guardado. Se corrigió mediante el control explícito de su
estado de apertura, sin desmontar las herramientas.

### Resultado y aprendizajes

- 558/558 pruebas aprobadas en tres archivos y comprobación manual exitosa.
- Preservar la identidad de un componente evita reinicializaciones y
  cálculos de geometría innecesarios.
- Separar el tiempo de reproducción de la selección y la edición.
- Mantener las pruebas de regresión al sustituir componentes y sus estados.
- Las comprobaciones visuales complementan las pruebas automatizadas.

Al cierre de esta unidad todavía no se había implementado la sincronización efectiva de videos y audio.

Evidencia: commit `d3bac92`.

## 17. Sincronización de video y validación con contenido real

### Problema

La representación visual de videos no garantizaba que su
reproducción nativa coincidiera con el tiempo de la composición.
Era necesario controlar intervalos, recortes, deriva temporal,
pausa y cambios de presentación.

### Solución

Se incorporó un componente nativo de reproducción de video
que recibe objetivos temporales calculados por el evaluador
audiovisual compartido.

El reloj de composición permanece como referencia temporal.

Las sesiones multimedia sincronizan el tiempo de origen,
esperan metadatos, corrigen desviaciones y liberan la
reproducción al desmontarse.

El editor y la presentación en pantalla completa utilizan
la misma lógica audiovisual.

El audio permanece silenciado hasta la unidad 11.8.

### Resultado

- 601/601 pruebas aprobadas en cinco archivos.
- Cuatro pruebas específicas de integración de video aprobadas.
- Prettier, ESLint, TypeScript y comprobaciones Git aprobados.

Se preparó una composición real de seis escenas y 32 segundos,
utilizando cuatro videos, dos imágenes y textos superpuestos.

El responsable del producto confirmó que los recursos visuales
se mostraron en el momento correspondiente.

### Aprendizajes y mejoras detectadas

El uso real reveló operaciones repetitivas y dificultades
que no se habían identificado mediante pruebas automatizadas.

Se registró PB-020, incluyendo portapapeles de elementos,
deshacer y rehacer, edición de textos, menús compactos,
alineación magnética temporal y recorte inteligente.

No debilitar las restricciones del modelo temporal para mejorar
la interacción del usuario. Aplicar tolerancias en la propuesta
de movimiento y confirmar únicamente intervalos válidos.

La fidelidad frente al motor de renderizado y la sincronización
sonora permanecen pendientes.

Evidencia: commits `1721a80`, `eaaa18c` y `2b0227c`.

## 18. Reproducción audiovisual y mezcla de audio

### Problema

La reproducción visual sincronizada no era suficiente
para previsualizar una composición multimedia completa.

Era necesario combinar pistas musicales, narraciones,
efectos y audio original de video, respetando intervalos,
recortes, ganancias y el reloj de composición.

### Evaluación técnica

Se compararon elementos multimedia nativos, Web Audio API,
audio decodificado en memoria, Howler.js y procesamiento
mediante FFmpeg.

Se seleccionó Web Audio API combinada con elementos
multimedia nativos para reutilizar la reproducción existente,
gestionar ganancias independientes y mezclar fuentes
simultáneas.

No se incorporaron dependencias adicionales.

### Solución

Se separaron las responsabilidades de evaluación temporal,
mezcla, control de sesiones e integración con el editor.

El reloj de composición conserva la referencia temporal.

El mezclador compartido permite gestionar las pistas de
audio y el audio original de video sin duplicar
la reproducción entre superficies visuales.

### Resultado

- 674/674 pruebas específicas aprobadas en ocho archivos.
- Prettier, ESLint, TypeScript y comprobaciones Git aprobados.
- Comprobación manual aprobada con un reel de 36 segundos,
  seis escenas, cuatro videos, dos imágenes, textos y música.
- Validación del volumen independiente, silenciamiento,
  persistencia, pausa y desplazamiento temporal.

### Problema detectado durante las pruebas reales

Un video vertical de 2160 x 3840 píxeles, a 30 FPS,
presentó reproducción entrecortada.

Se generó una copia de prueba a 1080 x 1920 mediante FFmpeg,
conservando el recurso original.

La reproducción de la copia optimizada fue fluida según
la comprobación del responsable del producto.

La conversión modificó la resolución y la codificación.
No se determinó mediante mediciones aisladas la causa
exacta del problema de rendimiento.

### Aprendizajes y limitaciones

- Separar calidad de previsualización y calidad de exportación.
- Conservar los archivos multimedia originales.
- Identificar fuentes por sesión y clip, no solo por archivo.
- Gestionar el ciclo de vida de las conexiones de audio.
- Utilizar composiciones reales para observar problemas
  que no aparecen en pruebas con elementos simulados.
- Evaluar proxies multimedia cuando el rendimiento lo requiera,
  sin reducir silenciosamente la calidad del resultado final.

La reproducción correcta de la composición de prueba no
constituye una garantía general de rendimiento para todos
los videos 4K o todos los dispositivos.

Se registra PB-021 para la futura evaluación de proxies.

La fidelidad frente a HyperFrames permanece pendiente.

Evidencia: commits `65098a3`, `782ce9b`, `73b1b72`,
`0240b39` y `a55cfd8`.

## 19. Previsualización audiovisual y fidelidad de renderizado

### Problema

La representación editable y el motor de renderizado utilizan
mecanismos diferentes. Era necesario comprobar que una misma
composición mantuviera sus propiedades visuales, temporales
y sonoras.

### Solución

Se reutilizó el contrato común de composición mediante
evaluación temporal compartida, reproducción sincronizada,
mezcla de audio y representación visual de subtítulos.

Se mantuvo un único reloj de composición y se eliminaron
evaluaciones redundantes.

Se corrigió el ciclo de vida de las sesiones multimedia
al retirar elementos y ocultar el editor.

### Validación

Se preparó una composición real de seis escenas y 36 segundos,
con videos, imágenes, textos, subtítulos y música.

HyperFrames generó un video experimental Full HD vertical
a 30 FPS.

La comparación verificó:

- 21 clips.
- 47 estados temporales.
- 18 fotogramas representativos.
- SSIM mínimo de 0,986141.
- SSIM promedio de 0,991181.
- Mezcla sonora contrastada mediante FFmpeg.
- Revisión audiovisual manual aprobada.

La validación integral de la aplicación finalizó correctamente
el 20/12/2026. Web aprobó 1528 pruebas y la POC aprobó 188.

### Aprendizajes

- Separar la fidelidad del modelo de la igualdad de píxeles.
- Complementar la evaluación visual manual con mediciones.
- Diferenciar sincronización interactiva y precisión del render.
- Evitar evaluaciones y sesiones multimedia innecesarias.
- Utilizar pruebas representativas sin prometer equivalencia universal.
- Separar ejecución local de funcionamiento completamente offline.
- Permitir la autonomía de los motores conservando el control
  de costos, sustitución de motores y transferencia de datos.

Durante la comprobación documental y experimental se corrigió
una incompatibilidad de lectura de arreglos JSON entre
PowerShell 5.1 y versiones posteriores. La corrección afectó
al script de validación, no al funcionamiento de Kinetik.

Evidencia funcional: `d8786ca`, `b8452bf`, `be824cf` y `eb432bd`.

Consultar `docs/integrations/hyperframes.md` y los ADR
de integración de proveedores y estrategia de despliegue.

### Cierre de la issue #19

Registro de continuidad: 21/12/2026.

La funcionalidad fue integrada mediante PR #34,
con commit de merge `2d0fff4`.

La integración continua del Pull Request y de main
fue aprobada. La rama funcional fue eliminada después
de verificar su integración.

La reproducción de la composición representativa
y su fidelidad constituyen la base para incorporar
narraciones y subtítulos generados automáticamente.

Se inicia la issue #20 desde la rama
`feature/narration-subtitles`.

## 20. Seguimiento del aprendizaje

El proyecto proporciona experiencias concretas para estudiar y explicar:

- TypeScript y validación mediante Zod.
- Arquitectura modular y capas.
- Inyección de dependencias en NestJS.
- Persistencia PostgreSQL y TypeORM.
- Concurrencia y recuperación de errores.
- React y gestión del estado.
- Geometría de interfaces interactivas.
- Recursos asíncronos.
- Pruebas unitarias, de componentes y E2E.

Registrar nuevos desafíos conforme avance el desarrollo, indicando problema, alternativas, solución, evidencia y limitaciones.

No presentar los conocimientos practicados como dominio profesional acreditado.

No convertir el número de pruebas en porcentaje de cobertura ni los tiempos de renderizado en ahorro de tiempo humano.

La productividad del producto deberá comprobarse mediante publicaciones reales y comparaciones equivalentes.

## 21. Evaluación incremental de motores de narración

Fecha: 21/12/2026.

Durante la issue #20 se evaluó Pocket TTS como alternativa
ligera al motor de síntesis seleccionado en la POC.

La voz predeterminada Lola produjo una narración larga
en 11,40 segundos, con naturalidad satisfactoria, pero
con acento de España en lugar de español latinoamericano neutro.

El acceso a los pesos con clonación vocal requirió la
autorización manual de las condiciones de Hugging Face.

La descarga autenticada se completó correctamente.
Sin embargo, el ejecutable nativo no consiguió cargar
esos pesos mediante su resolución habitual de archivos.

Se resolvió la prueba creando una configuración local
basada en la configuración original del ejecutable e
indicando la ruta directa del modelo descargado.

Se verificó su integridad mediante SHA256.

La generación con referencias personalizadas funcionó,
aunque la evaluación auditiva detectó irregularidades
en la voz femenina y algunas imprecisiones fonéticas
en la masculina.

En la comparación corta masculina, Pocket registró
3,31 segundos y Qwen 58,22 segundos de tiempo externo.
La medición no es estrictamente equivalente debido
al procesamiento de normalización.

Se conserva Qwen por su mayor calidad percibida.

Pocket se registra como alternativa prometedora.
No se atribuyen los problemas de pronunciación a su
velocidad ni se garantiza su corrección mediante
ecualización o ajustes de generación.

No se modificó la POC original ni se incorporaron
nuevas dependencias a la aplicación.

Consultar ADR-002 y PB-018.

## 22. Integración de síntesis de voz con NestJS

Fecha: 21/12/2026. Issue #20, unidad 12.3.

### Arquitectura

Se separaron catálogo, autorización, ejecución y validación
mediante un puerto de síntesis y un adaptador Qwen.

NestJS registra el proveedor mediante un token de inyección.
La API puede iniciarse sin configurar el motor.

### Reutilización del entorno experimental

Se reutilizaron los pesos originales y el entorno Python
sin duplicar descargas ni modificar la POC.

Las advertencias de FlashAttention y SoX no impidieron
la generación mediante CPU.

### Integridad y permisos

Las referencias se identifican mediante perfil, versión
y checksum SHA-256. Se verifica su autorización antes
de ejecutar Python.

La aprobación de calidad permanece separada de los
permisos comerciales.

### Comunicación entre Node.js y Python

Se implementó comunicación JSON por entrada estándar,
referencias Base64 y directorios temporales independientes.

La normalización se realiza mediante FFmpeg.
El resultado se verifica mediante contratos y SHA-256.

### Cancelación de procesos

La ejecución de Python puede iniciar procesos secundarios.
Se implementó terminación mediante taskkill en Windows
y grupos de procesos en sistemas POSIX.

Las pruebas locales comprobaron cancelación, timeout
y terminación de un proceso descendiente real.

### Preservación de errores durante la limpieza

ESLint detectó el riesgo de lanzar excepciones desde finally
mediante la regla no-unsafe-finally.

Se separó la limpieza y se incorporó AggregateError
para conservar los errores simultáneos de ejecución
y eliminación de archivos temporales.

Se añadieron pruebas específicas para ambos escenarios.

### Resultados

Valentina V2 produjo 7,28 segundos de narración
en 68,18 segundos de procesamiento, con RTF 9,37.

La evaluación auditiva aprobó entonación, fluidez
y pronunciación. Se midieron -15,8 LUFS y -1,5 dBTP.

Queda pendiente evaluar textos largos y la reutilización
del modelo en memoria.

### Evidencia

- `3653a44` — Catálogo vocal.
- `0a0b861` — Runtime Python.
- `3d99559` — Adaptador Qwen.
- `4c99652` — Ejecución controlada.
- `e73e4b7` — Integración NestJS.
- 100 pruebas nuevas de narración.
- Regresión de 768 pruebas aprobadas.
- POC original preservada.

## 23. Transcripción local y ejecución compartida de procesos

Fecha de cierre 22/12/2026. Issue #20, unidad 12.4.

### Arquitectura de transcripción

Se incorporó el puerto AudioTranscriber y su implementación
WhisperAudioTranscriber mediante inyección de dependencias.

El dominio normaliza los intervalos temporales.
La infraestructura interpreta el formato específico de Whisper.cpp,
prepara el audio y administra la ejecución del motor.

La configuración independiente permite utilizar síntesis y
transcripción por separado o simultáneamente.

### Separación de responsabilidades

Durante la integración se identificaron responsabilidades comunes
entre los procesos externos de Qwen y Whisper.

Se extrajo runLocalProcess como infraestructura compartida para
centralizar la ejecución, los límites de salida, los tiempos máximos,
la cancelación y la terminación de procesos.

Los adaptadores conservan las decisiones específicas de cada motor.

Este cambio redujo la complejidad del runtime de Qwen y evitó
duplicar la gestión de procesos externos.

### Cancelación y protección de temporales

Solicitar la cancelación de un proceso no garantiza su terminación.

Se incorporó ProcessTerminationError para distinguir los casos
en los que el sistema operativo no permite confirmar el cierre.

Los archivos temporales se conservan cuando existe incertidumbre
sobre su utilización por procesos todavía activos.

### Reconstrucción temporal

Whisper.cpp proporciona tokens que pueden representar fragmentos
de palabras, signos de puntuación y espacios.

La reconstrucción DTW agrupa esos tokens y comprueba la integridad
del texto antes de normalizar los intervalos temporales.

Se conservan advertencias sobre segmentos vacíos, duraciones
reducidas y ajustes temporales.

### Resultados observados

La narración de Valentina V2 de 7,28 segundos produjo 17 palabras
con ambos métodos de transcripción.

- DTW mediante runtime local en 4,97 segundos.
- Convencional mediante runtime local en 4,16 segundos.
- DTW mediante NestJS en 4,80 segundos.
- Regresión automatizada de 983 pruebas aprobadas.

Los métodos coincidieron textualmente, aunque ambos reprodujeron
un error ortográfico de reconocimiento.

Se propone evaluar la alineación con el guion original cuando
este se encuentre disponible. La propuesta queda pendiente
de evaluación en PB-023.

### Aprendizajes técnicos

- Separación entre puertos, adaptadores y ejecución externa.
- Reutilización de infraestructura mediante refactorización.
- Inyección de proveedores opcionales en NestJS.
- Validación de integridad mediante SHA-256.
- Gestión de procesos y cancelación con AbortSignal.
- Aislamiento de archivos temporales.
- Pruebas unitarias independientes de motores instalados.
- Validación complementaria con motores y recursos reales.

## 24. Primera generación de voz y subtítulos desde el editor (24/12/2026)

### Resultado

Evaluación privada de Alejandro V1 con un guion de 354 caracteres. Una acción inició la síntesis y la transcripción. El resultado de 18,24 segundos no cabía en la única escena de 5 segundos. Al ampliarla a 30 segundos y reintentar la inserción aparecieron la narración y nueve bloques de subtítulos. PostgreSQL registró una síntesis y una generación de subtítulos para el mismo recurso.

### Evaluación y aprendizaje

Valoración del usuario de 9/10. Destacó pronunciación, entonación y fluidez. Las pausas lingüísticas resultaron naturales, aunque las ideas se percibieron demasiado seguidas. La prueba utilizó una sola escena y no permite evaluar transiciones reales. Conservar esta voz como referencia de escucha privada. Probar el ritmo audiovisual con varias escenas según PB-024 antes de cambiar la velocidad general de la voz.

### 29/12/2026 — Fidelidad tipográfica en la primera exportación desde el editor (#23)

La revisión manual y VLC revelaron texto común recortado dentro del MP4 aunque el lienzo lo mostraba completo. La sustitución de Arial en HyperFrames alteró el ancho medido y provocó un salto de línea en una caja de una sola línea. Se registraron fuentes locales y variantes mediante alias explícitos para conservar métricas; una prueba E2E comprueba el texto completo directamente en el MP4. El usuario confirmó la corrección. Evidencia posterior: 940 unitarias API y 32 E2E focalizadas aprobadas, incluyendo render real y cancelación. La revisión y descarga desde el editor se validaron manualmente; también pasaron 1666 pruebas Web.

Durante esa revisión se descubrió PB-033: el editor solo permite correcciones con la misma cantidad de palabras cuando existen marcas temporales o vínculo con audio. Es necesario conservar sincronización, no imponer esa cardinalidad al usuario. Se investigará la reasignación de marcas y la persistencia de correcciones en una tarea posterior y acotada; no se modifica la funcionalidad en #23.

### 29/12/2026 — Corrección de cardinalidad en subtítulos (PB-033)

El error de edición se debía a una protección que solo permitía reemplazar palabras por índice, sin alterar su número. La corrección estima las marcas de los fragmentos editados, conserva anclas y tiempos exteriores y actualiza la copia editable del vínculo en coordenadas de origen, sin alterar la transcripción registrada ni el archivo de voz. La primera ejecución de pruebas detectó una expectativa incorrecta: un desplazamiento debía conservar dos bloques, no uno. Corregida la expectativa, pasaron 1387 Contracts, 943 unitarias API y 641 Web focalizadas. El usuario confirmó edición, generación, aprobación y descarga de un nuevo MP4. La redistribución no sustituye una alineación acústica; no se amplía PB-023.

### 02/01/2027 — Dashboard operativo, continuidad y gestión de resultados (#27)

Se sustituyó el Inicio estático por un tablero compacto de consultas de solo lectura sobre datos existentes. Se consolidaron trabajos y resultados en «Videos recientes» para evitar duplicaciones; los nombres visibles de los videos incorporan un número estable por contenido, independiente de las versiones del borrador. Se preservaron preferencias locales y navegación directa al trabajo seleccionado. El resumen conserva su fila al plegar la barra lateral: la distribución anterior cambiaba de posición al cruzar un umbral de ancho, lo que desorientaba al usuario.

Para liberar almacenamiento sin perder trazabilidad, la eliminación se restringe a resultados rechazados. Una intención persistente previene cambios de revisión concurrentes y permite reintentar la remoción del MP4 y su manifiesto; el trabajo conserva su identidad y numeración. La migración se probó en ambas bases. Inicialmente se aplicó solo en la base de pruebas y tres consultas de Inicio fallaron en la base de desarrollo; aplicar la migración a esta última resolvió el problema. La comprobación de disponibilidad de API no garantiza que el esquema de datos esté actualizado.

Contratos 1393/1393, E2E focalizadas 33 aprobadas y una omitida, Web focalizadas 63/63 para eliminación. El usuario confirmó la validación integral sin conservar la salida completa y la eliminación desde la interfaz; las E2E verifican la remoción de los archivos administrados y la recuperación ante un fallo parcial. La revisión final de la interfaz y las 25/25 pruebas focalizadas de Inicio/navegación fueron aprobadas. Se registran las miniaturas en PB-014 y la creación automática como prioridad de producto en PB-027; no se amplía #27. Pendiente integración mediante PR y CI.

### 02/01/2027 — Primer reel completo y aceptación funcional de v0.2.0 (#24)

El montaje privado de un reel educativo se completó en la interfaz, con tres escenas (6 s, 7,5 s y 6,5 s), dos videos, una imagen, tres títulos, música, narración Valentina V2 de unos 18 s y subtítulos karaoke. Se pasó de la duración inicial de 30 s a 20 s para acompañar la voz. El usuario confirmó la previsualización, persistencia, sincronización, render, aprobación, descarga y reproducción en VLC de un MP4 vertical 1080 × 1920 a 30 FPS. Se estimaron 5–6 min de trabajo activo, unos 3 min 10 s para voz/subtítulos y 1 min para render; no fue una medición controlada, los recursos ya existían y se recibió orientación. No se publicó ni se verificó comercialmente la voz; no equivale a una creación automática ni a demostrar ahorro frente a un ensayo equivalente.

La prueba detectó un menú visual anclado incorrectamente, controles redundantes de inicio/final y etiquetas genéricas de texto. Se usó el propio disparador de tres puntos para anclar el menú, manteniendo su posicionamiento adaptativo; la duración se modifica sin trasladar el inicio y el volumen de audio mantiene su validación. El texto real se presenta en la pista, con elipsis, título de apoyo y alternativa si está vacío, preservando el nombre interno de la capa. Cambios acotados a Web, con pruebas de duración, volumen, intervalos ocupados y etiquetas; el usuario aceptó el resultado.

Validación integral: 1393 Contracts, 943 unitarias API, 365 E2E API (una omitida), 1681 Web y 188 POC; 4570 aprobadas. Formato, lint, typecheck y build correctos. Los avisos de Babel y tamaño de chunk Vite no bloquearon la validación. Se verificó que poc/ no difiere de v0.1.0. La aceptación funcional permite cerrar el alcance de v0.2.0 después de PR/CI. Las mejoras detectadas de narración, generación visual y animaciones se registran en el backlog; PB-027 es la siguiente prioridad, sin ampliar #24.
