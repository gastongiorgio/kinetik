# Kinetik — Estado y continuidad del desarrollo

> Documento operativo de seguimiento. Actualizar conforme avance el proyecto. Leer antes de retomar el desarrollo en una nueva sesión.

## 1. Punto de continuidad

| Concepto | Estado |
| --- | --- |
| Última actualización | 02/01/2027 |
| Versión de la POC | v0.1.0 |
| Hito activo | v0.2.0 — alcance funcional aceptado; integración y cierre formal pendientes |
| Objetivo del hito | Primera aplicación web utilizable para producción multimedia |
| Issue activa | #24 - Validación del primer flujo completo de producción multimedia |
| Rama base integrada | main |
| Rama activa | test/first-reel-validation |
| Último commit local revisado | 6fcfcd2 (merge del PR #40, base de #24); correcciones y documentación de esta prueba pendientes de commit |
| Última unidad funcional implementada | Correcciones acotadas de menús y etiquetas de clips de la línea temporal (#24) |
| Última unidad validada | Primer reel completo desde la interfaz: previsualización, guardado/reapertura, render, revisión, aprobación, descarga y reproducción en VLC; aceptación del usuario el 02/01/2027 |
| Unidad actual | #24 validada funcionalmente; cierre documental y PR/CI pendientes |
| Próxima acción | Publicar los commits de #24, abrir PR, verificar CI y merge; cerrar formalmente el hito v0.2.0 y delimitar PB-027 |
| Siguiente issue funcional | Delimitar una primera entrega vertical de creación automática individual y guiada (PB-027) tras #24 |
| Última validación web integral | 1681/1681 en 47 archivos (02/01/2027) |
| Última validación web de producciones | Suite integral Web aprobada; 15 pruebas focalizadas de los ajustes de duración, audio y etiquetas aprobadas (02/01/2027) |
| Pruebas de EditorWorkspace | 523/523 incluidas en la suite integral Web (02/01/2027) |
| Última validación de Contracts | 1393/1393 en 28 archivos (02/01/2027) |
| Última validación de API (narración) | 449/449 unitarias y 77/77 E2E (27/12/2026) |
| Última validación del runtime Python de Qwen | 18/18 (27/12/2026) |
| Inventario histórico de pruebas de aplicación | 3807 (corte 3d2e77f) |
| Inventario histórico de suites con POC | 3995 (corte 3d2e77f) |
| Última validación integral | 02/01/2027 (#24): Contracts 1393; API unitarias 943 (47 archivos); API E2E 365 aprobadas y 1 omitida (13 archivos); Web 1681; POC 188. Total 4382 de aplicación y 4570 incluyendo POC, más 1 omitida. Formato, lint, typecheck y build aprobados; CI de #24 pendiente. |
| Base publicada antes de integrar el seguimiento con TanStack Query | 488e20f |
| Integridad de la POC | Verificada contra v0.1.0: sin cambios en poc/, typecheck y 188/188 pruebas aprobados (02/01/2027) |
| Integración continua de la issue #19 | Aprobada en PR #34 y main |
| Commit base de main | 6fcfcd219fb5d3d1612177d4a4e5f6e3276e3d4f |
| Última issue integrada | #27, PR #40; dashboard operativo integrado (6fcfcd2), ramas local y remota eliminadas |
| Estado del MVP | Base multimedia y primer reel completo aceptados; creación automática individual/guiada (PB-027) prioritaria. Historias, carruseles exportables, efectos avanzados y lotes pendientes. |

### Inicio de la validación de #24 - 02/01/2027

Prueba privada de un reel educativo representativo, vertical 1080 × 1920, 30 FPS, objetivo de 25-30 s y tres escenas. Usar imágenes y videos autorizados disponibles, títulos breves, narración en español, subtítulos sincronizados y música de fondo autorizada si está disponible. Ajustar la duración a la voz real; no recortar el discurso ni ocultar limitaciones. Las voces de evaluación cuya licencia comercial no se ha verificado solo se usarán en la prueba privada, sin publicación.

1. Preparar los servicios y recursos antes de iniciar la medición; registrar también el esfuerzo de preparación/importación. Crear el contenido y completar el montaje desde la interfaz, sin terminal durante la producción.
2. Generar voz y subtítulos, insertar medios, títulos y audio, ajustar los tiempos y guardar. Reabrir el borrador y comprobar que conserva el montaje y la sincronización.
3. Revisar la vista previa completa, legibilidad, zonas seguras, sincronización y balance de audio. Generar el MP4, revisar el resultado, aprobar, descargar y reproducir el archivo exportado fuera de Kinetik. Registrar cualquier diferencia o fallo.
4. Medir tiempo activo, espera de motores y tiempo total, anotando operaciones manuales, correcciones y reintentos. Contrastar con el procedimiento manual equivalente (1-2 h es la referencia histórica declarada, no un ensayo controlado). Registrar si falta una comparación directa equivalente.

### Resultado y aceptación de #24 — 02/01/2027

- Reel educativo de hábitos de ahorro, tres escenas de 6 s, 7,5 s y 6,5 s (20 s en total), ajustadas a una narración de aproximadamente 18 s. Dos videos y una imagen de la biblioteca, tres títulos, música de fondo y subtítulos karaoke generados y sincronizados con la voz Valentina V2. Montaje desde la interfaz, con guion y orientación suministrados para la prueba.
- El usuario confirmó guardado y recuperación del montaje, previsualización, voz y subtítulos sincronizados, música, render correcto, revisión, aprobación y descarga. MP4 de 1080 × 1920 a 30 FPS, reproducido correctamente en VLC. No se publicó en redes: evaluación privada; falta verificar los derechos comerciales de la voz de evaluación y de los medios antes de publicar.
- Tiempo activo estimado por el usuario en 5–6 min, sin cronómetro; espera de generación de voz/subtítulos de aproximadamente 3 min 10 s y render de aproximadamente 1 min. Los archivos ya estaban disponibles. No se midieron la preparación externa, la conversación ni un ensayo manual equivalente. La referencia histórica de 1–2 h no demuestra una reducción cuantitativa comparable. No se validó aún el uso autónomo por Gisel ni la producción por lotes.
- Correcciones aceptadas: menú de duración de elementos visuales anclado a sus tres puntos; los clips de texto muestran su contenido real con truncamiento y alternativa si está vacío. Se retiraron los campos de inicio y la indicación redundante de final de los ajustes de clips visuales/audio: el desplazamiento sigue por arrastre; la duración y el volumen conservan las validaciones. Sin cambios en contratos o archivos de origen.
- Mejoras no bloqueantes: velocidad de narración antes de generar, eliminación conjunta y reemplazo seguro de voz/subtítulos (PB-024, PB-031, PB-032); generación de imágenes/videos en Recursos (PB-010, PB-027); transiciones entre escenas y animaciones de textos, formas y subtítulos (RF-08, RF-30, PB-027, PB-029). Miniaturas generales siguen en PB-014. No se implementaron estas mejoras aquí.
- Validación integral de 4570 pruebas aprobadas y una omitida (render real opcional en la suite E2E); formato, lint, typecheck y build aprobados. Avisos no bloqueantes de Babel por el tamaño de EditorWorkspace y Vite por el tamaño de un chunk. Las pruebas de fallos internos simulados se completaron correctamente. POC íntegra respecto de v0.1.0.

**Decisión:** el usuario acepta #24 y el alcance funcional del hito v0.2.0. Es una validación del flujo multimedia individual con montaje manual asistido, no de la automatización integral. Queda pendiente integrar el PR con CI aprobado y confirmar el cierre formal. El siguiente trabajo funcional será definir la primera entrega vertical de creación automática individual y guiada (PB-027), con revisión antes y después de render, sin exigir montaje manual. Las mejoras avanzadas del editor y los formatos adicionales se incorporarán cuando aporten valor al flujo.

### Cierre funcional de la issue #27 — 02/01/2027

- Inicio consulta datos locales mediante cuatro módulos independientes: resumen, seguir editando, videos recientes y proyectos activos. Los accesos rápidos, el filtro de proyecto y los enlaces individuales permiten continuar el trabajo. Los módulos visibles se pueden ocultar, mostrar, reordenar y restablecer mediante un menú superpuesto; las preferencias son locales al navegador. Los módulos ocultos no inician consultas propias.
- Videos recientes concentra trabajos y resultados; los aprobados se distinguen por «Listo para descargar». El número de cada reel es estable por contenido y no equivale a la revisión de su borrador. Se conserva la numeración después de eliminar un resultado.
- La eliminación de un video requiere rechazo y confirmación. Registra intención antes de tocar MP4 y manifiesto administrados, bloquea cambios de revisión y permite reintentar si falla parcialmente. El historial del trabajo conserva la marca de eliminación; los resultados eliminados no se muestran ni cuentan. No se eliminan borradores, medios origen, otros videos ni copias descargadas fuera del almacenamiento de Kinetik.
- La distribución usa el contenedor disponible; el resumen conserva una fila completa con cuatro indicadores en escritorio (dos columnas en espacios pequeños) y las listas mantienen su orden al plegar/desplegar el menú. Se mantiene el orden voluntario configurado por el usuario. Se comprobó visualmente la disposición final.
- Commits funcionales publicados: d6aad22, e1192b4, f835375, 0b6d6c0, 3b7e723. El commit caef511 reafirma la automatización como prioridad del producto. Las migraciones de numeración y eliminación se aplicaron en las bases local y de pruebas.
- Evidencia disponible: Contracts 1393/1393; API 943/943 unitarias en la validación anterior a eliminación, E2E focalizadas 33 aprobadas y 1 omitida (render real opcional), Web focalizadas 63/63 para eliminación; la validación integral posterior fue informada como correcta por el usuario, sin registro de totales en la conversación. Tras el último ajuste se verificaron formato, lint, typecheck y 25/25 Web en Inicio y navegación. CI del PR #40 (53301590042) y de main (53302985083) aprobados; merge 6fcfcd2 y limpieza de ramas confirmados. Esta evidencia no acredita el flujo automatizado de creación.
- Fuera de alcance: calendario, métricas sociales/comerciales, publicación automática, asistencia estratégica, integraciones externas y miniaturas generalizadas (PB-014). «Listo para descargar» refleja la decisión de revisión persistida; la API comprueba la disponibilidad e integridad del archivo al abrir/exportar.

### Reafirmación del objetivo y orden operativo — 01/01/2027

El producto debe permitir a Gastón y Gisel crear contenido publicable con pocas decisiones, en minutos de trabajo activo y con calidad comparable al flujo manual. El editor existente y las capacidades multimedia son la base técnica para que la aplicación prepare las piezas automáticamente; aprender un nuevo editor no es el objetivo.

Cerrar #27 y ejecutar #24 para validar un reel representativo completo sin terminal, incluyendo revisión previa y posterior, y exportación. Si el montaje es manual, registrar la prueba como validación multimedia, no como automatización. Después, hacer prioritaria una primera creación individual automática con plantilla, guion, medios autorizados y recorrido guiado sencillo. Extenderla por entregas a planificación y generación/selección de medios, formatos adicionales y lotes aprobables con ZIP. No anteponer refinamientos opcionales de editor, calendario o configuración avanzada. Ver [Experiencia de creación](creation-experience.md), PB-027, README y AGENTS.md.

El cambio de prioridad documental no implementa estas capacidades ni cierra la issue #27. La aceptación de productividad requiere pruebas reales comparables y medición de intervención humana; no constituye una promesa de tiempos o calidad todavía demostrados.

### Decisión de producto del 23/12/2026

PB-024 y la especificación 1.19 registran el objetivo de generar piezas listas para revisar con un estilo narrativo reutilizable. La edición manual se reserva para excepciones. Solo se vinculan la narración y sus subtítulos. Las pausas pueden atravesar escenas y son independientes del montaje visual.

La unidad 12.6 incluye la sincronización de subtítulos con su clip de narración. Los perfiles, la planificación de pausas y su aplicación por lotes quedan registrados para etapas posteriores. No se amplía el alcance de la issue #20.

### Integración de la unidad 12.6 (23/12/2026)

Las pistas generadas por appendNarrationSubtitles incorporan narrationLink con la identidad del clip, el resultado y las marcas originales de las palabras. Las pistas anteriores sin vínculo mantienen su comportamiento. El editor aplica syncNarrationSubtitles al mover, trasladar o recortar el clip. Al ampliar el intervalo recupera palabras ocultas. Si una corrección manual impide reconstruir los tiempos con seguridad, el recorte se rechaza. Al eliminar el clip desde removeAudioClip, los subtítulos visibles quedan independientes.

Validación local del 23/12/2026. Contracts superó Prettier, TypeScript, ESLint, build y 1338 pruebas en 25 archivos. Web superó TypeScript, ESLint y 588 pruebas de editor-audio-tracks.test.ts y editor-workspace.test.tsx. El aviso de Babel sobre el tamaño del archivo de pruebas no impidió completar el lint. Se verificó la serialización del vínculo en el contrato del borrador.

La API superó TypeScript, ESLint y 50 pruebas E2E de production-drafts.e2e.test.ts en kinetik_test. Los dos casos nuevos verifican que el vínculo y las palabras ocultas sobreviven al guardado y la lectura, que ampliar de nuevo el clip restaura la composición original y que la API conserva el borrador ante una revisión obsoleta (409) o un vínculo sin clip (400). Los tres mensajes Internal persistence failure corresponden a errores simulados en las pruebas de creación, consulta y actualización.

splitLinkedNarration divide un clip y sus subtítulos vinculados sin añadir silencio ni mover recursos visuales. Ambos fragmentos conservan el archivo de origen y pueden desplazarse por separado. La función rechaza cortes dentro de una palabra según las marcas de transcripción y protege las correcciones manuales ambiguas. PB-024 prioriza la cadencia de la voz y el sentido del discurso. Una pregunta no determina por sí sola la duración de una pausa.

El 23/12/2026 pasaron Prettier, TypeScript, ESLint, build y las 1352 pruebas de Contracts en 25 archivos, incluidas 14 nuevas. La división se validó en el modelo de composición.

Validación de borradores del 23/12/2026. Pasaron TypeScript y ESLint de la API y las 51 pruebas E2E de production-drafts.e2e.test.ts en kinetik_test. Tras reabrir el borrador, la prueba nueva desplaza el segundo fragmento 150 ms y vuelve a guardar. Comprueba los tiempos de voz y subtítulos en los fotogramas, la continuidad previa al desplazamiento y la conservación del primer fragmento, las escenas y los recursos. Los 150 ms simulan una edición manual. Queda pendiente la escucha en el editor.

#### 12.6 (parcial) — Generación de narración en la API

GenerateNarrationUseCase comprueba la producción y el proyecto antes de sintetizar, valida que el resultado corresponda a la solicitud y guarda el audio en la producción. El registro vuelve a comprobar el acceso y conserva una clave de compatibilidad versionada.

Una vez guardado el audio, una cancelación tardía permite completar el registro. Si el registro falla, NarrationRegistrationError conserva el resultado y la causa en memoria. La recuperación automática queda pendiente.

El 23/12/2026 pasaron TypeScript, ESLint, 384 pruebas unitarias y 26 E2E de narración. Las 10 pruebas nuevas usan dobles de prueba.

En la segunda validación del 23/12/2026 pasaron TypeScript, ESLint y las 28 pruebas E2E de narración. El sintetizador de prueba entrega un WAV silencioso. FFprobe inspecciona el archivo y el almacenamiento local lo publica. La prueba recupera el resultado desde PostgreSQL, comprueba su vínculo con la producción y compara los bytes del archivo guardado con el original. Otra prueba altera un byte y verifica que se rechace el audio sin insertar registros de recurso, archivo ni resultado. Estas pruebas no ejecutan Qwen.

#### 12.6 (parcial) — Generación de subtítulos en la API

GenerateSubtitlesUseCase comprueba el acceso al audio antes de leer el archivo, solicita la transcripción por palabra y verifica que la respuesta corresponda al archivo y a las opciones solicitadas. Después aplica la segmentación semántica y registra el resultado con una clave de compatibilidad versionada.

El 23/12/2026 pasaron TypeScript, ESLint, 397 pruebas unitarias y 28 E2E de narración. Las 13 pruebas unitarias nuevas cubren, entre otros casos, audio generado e importado, silencio inicial, ausencia de voz y cancelación. Las pruebas del caso de uso simulan el transcriptor.

En la validación posterior del 23/12/2026 pasaron TypeScript, ESLint y las 32 pruebas E2E de narración con el almacenamiento local original y PostgreSQL. Las pruebas simulan los motores de voz y transcripción. El adaptador de Whisper procesa las marcas temporales simuladas y la segmentación usa los tiempos resultantes.

Dos casos verifican que el audio generado y el importado conservan al recuperar el resultado los tiempos de cada palabra y el inicio del primer subtítulo a los 150 ms. Ese valor pertenece al ejemplo de prueba. Otros dos casos verifican que se conserva la narración si no se reconoce voz y que un archivo importado alterado se rechaza antes de invocar el motor.

#### 12.6 (parcial) — Inserción vinculada en el editor

insertLinkedNarration devuelve una nueva composición con el audio completo y los subtítulos vinculados. En modo AUTO busca el primer intervalo continuo libre entre las narraciones habilitadas. La música y los límites de escena no condicionan la ubicación. Si se indica un inicio exacto y falta espacio al final, comunica los milisegundos faltantes. Un error deja intacto el borrador original.

El 23/12/2026 pasaron TypeScript, ESLint y las 599 pruebas de editor-audio-tracks.test.ts y editor-workspace.test.tsx. Los 11 casos nuevos cubren la lógica de inserción. La interfaz todavía no invoca esta operación. La selección automática de un intervalo no planifica pausas narrativas.

#### Cierre de la unidad 12.6 (23/12/2026)

Pasaron TypeScript y ESLint de Web, 112 pruebas de pistas de audio y del cliente de borradores y 51 pruebas E2E de la API de borradores. Los dos casos nuevos de Web simulan el transporte HTTP. Verifican la inserción manual y automática, la reapertura, el desplazamiento de la voz y la actualización de la revisión sin alterar la música ni las escenas.

En una comprobación temporal independiente se enviaron a la API las dos revisiones de cada composición generada por el editor. Se compararon los documentos recuperados con PostgreSQL en kinetik_test y se comprobó cuándo aparece el primer subtítulo. Ambos escenarios pasaron. Esta comprobación adicional no forma parte de la suite permanente.

### 12.7.1 — Coordinación de operaciones (23/12/2026)

NarrationOperations admite una sola operación de síntesis o subtitulado a la vez por instancia de la API. Rechaza solicitudes simultáneas y comunica la etapa que informa cada caso de uso. La cancelación de una operación en curso mantiene la reserva hasta que termina el procesamiento. Durante FINALIZING se permite completar el guardado.

La API mantiene en memoria los últimos 100 estados, incluida la operación activa. Al reiniciar se pierde ese historial. Los resultados registrados se conservan en PostgreSQL. La exposición por HTTP y los controles del editor siguen pendientes.

Pasaron TypeScript y ESLint de la API, 406 pruebas unitarias y 32 E2E de narración. Las nueve pruebas unitarias nuevas cubren la coordinación, incluida la cancelación y la separación entre producciones.

### 12.7.2 — Operaciones de narración por HTTP (23/12/2026)

La ruta base es `/productions/:productionId/narration/operations`. POST acepta la solicitud con HTTP 202 y devuelve el estado inicial con su identificador. El cuerpo incluye kind e input. La producción se indica solo en la ruta. GET /:operationId consulta el estado y POST /:operationId/cancel devuelve el estado tras solicitar la cancelación. El editor debe seguir consultando mientras el estado sea CANCELLING.

La API responde con 409 si el motor está ocupado o el proyecto está archivado. Consultar o cancelar una operación ajena a la producción devuelve 404. La reutilización explícita de resultados queda pendiente para 12.8.

Pasaron TypeScript, ESLint, 406 pruebas unitarias y 42 E2E de narración. Las 10 pruebas HTTP nuevas ejercitan el controlador y el coordinador reales con los casos de uso de generación y la comprobación de producción simulados.

### 12.7.3 — Catálogo de voces y resultados por producción (23/12/2026)

GET /narration/voices exige una finalidad de uso mediante purpose. Alejandro y Valentina están disponibles para PRIVATE_EVALUATION. La consulta COMMERCIAL devuelve una lista vacía con los perfiles actuales. La ampliación a seis voces quedó registrada en PB-025, fuera del alcance de la issue #20.

GET /productions/:productionId/narration/results devuelve resúmenes ordenados del más reciente al más antiguo, con los identificadores del audio y del archivo. Admite el filtro kind. GET /productions/:productionId/narration/results/:resultId recupera el detalle sin ejecutar los motores. Un resultado inexistente o de otra producción devuelve 404.

Pasaron TypeScript, ESLint, 406 pruebas unitarias y 50 E2E de narración en la API. Los ocho casos HTTP nuevos cubren permisos del catálogo, filtros, consultas de resultados y aislamiento por producción con PostgreSQL de prueba.

### 12.7.4 — Cliente web de narración (24/12/2026)

El cliente web usa Axios y valida con Zod las respuestas de los seis endpoints. Consulta el catálogo de voces, inicia y cancela operaciones, obtiene su estado y recupera el historial y el detalle de los resultados de cada producción. Interrumpir una consulta de estado no cancela la generación en el servidor.

Pasaron TypeScript, ESLint y las 50 pruebas de narration-api.test.ts y production-drafts-api.test.ts. Las 22 pruebas nuevas de narración simulan las respuestas HTTP. La integración con React y los controles visuales quedan pendientes.

### Decisión de interfaz y continuidad (24/12/2026)

Leer [Experiencia de creación](creation-experience.md) y los [bocetos](assets/kinetik-interface.html) antes de retomar la interfaz. PB-026 a PB-028 precisan la dirección de producto. En #20 usar Recursos y Narración en el panel existente como transición. Mantener la generación conjunta y separar el componente para reutilizarlo en la futura barra vertical. La guía, el rediseño global y la analítica ampliada no forman parte de #20. El diseño aprobado no acredita implementación.

### 12.7.5 — Seguimiento de operaciones con TanStack Query (24/12/2026)

Los hooks de React separan las voces por finalidad y los resultados por producción. Mientras la consulta está activa, el cliente pide el estado cada segundo. El seguimiento periódico se detiene ante un estado final o un error de consulta. Dejar de consultar el estado no cancela el trabajo del servidor. El inicio y la cancelación requieren acciones explícitas y no se reintentan automáticamente.

Una operación exitosa invalida el historial de la producción. Si la síntesis generó audio nuevo, también se invalidan los listados de recursos. Una respuesta tardía de cancelación no reemplaza un estado final en caché.

Pasaron TypeScript, ESLint y 56 pruebas web en tres archivos, incluidas 15 pruebas nuevas con HTTP simulado. Queda pendiente conectar estos hooks con los controles del editor y comprobar el flujo en pantalla.

### 12.7.6 — Panel de narración y primera prueba real (24/12/2026)

El panel temporal conserva el guion al alternar con Recursos. Permite elegir voz y finalidad, generar voz con subtítulos por defecto o transcribir audio existente, consultar la etapa y solicitar cancelación. La inserción busca espacio libre o respeta el cabezal. Si la narración no cabe, se puede reintentar dentro de la sesión.

TypeScript y ESLint correctos. Pasaron 623 pruebas web en cuatro archivos del panel, pistas, hooks y espacio de trabajo. Prueba privada con Alejandro y Whisper en desarrollo. La voz de 18,24 s y nueve segmentos se insertaron tras ampliar la escena de 5 a 30 s. Valoración de escucha de 9/10. Ver la entrada 24 de la bitácora y PB-024.

Queda por comprobar el guardado y la reapertura de esta pieza, la precisión de la transcripción y la sincronización durante toda la reproducción. Evaluar mostrar duración y faltante y ofrecer ampliar e insertar en una acción cuando sea compatible. No modificar escenas sin elección explícita en el editor manual. La planificación de pausas entre escenas sigue fuera de esta unidad.

### 12.7.7 — Seguimiento y ampliación de la última escena (24/12/2026)

El panel muestra el tiempo transcurrido durante la generación y mantiene la evaluación privada sin un aviso fijo junto a la voz. Ante falta de espacio, ofrece ampliar solo la última escena por el tiempo faltante e insertar con los resultados existentes. Si cambia el borrador, vuelve a comprobar la propuesta. Ampliar no resuelve el solapamiento con otra voz en el inicio elegido.

TypeScript y ESLint correctos. Pasaron 690 pruebas web en seis archivos tras simplificar el panel. La captura confirma el panel sin selector de finalidad. Quedan pendientes de confirmar el guardado y la reapertura. El selector de estilo está previsto en PB-024 y no forma parte de esta entrega.

Prueba privada de Valentina V2 del 24/12/2026. Guion de 354 caracteres, procesamiento de aproximadamente 2 min 30 s según el usuario y contador visible en 00:45. La escena pasó de 5 a 19,84 s y se observan nueve bloques de subtítulos y la narración insertada. El usuario valoró la voz y la reproducción tan favorablemente como las de Alejandro. La última captura muestra cambios sin guardar. Ver PB-024 y PB-029 para los futuros controles del panel.

### 12.7.8 — Corrección de subtítulos en la línea temporal (25/12/2026)

El bloque abre un formulario de edición. Aplicar o Enter confirma y Escape cancela. Con marcas por palabra se conserva la cantidad de palabras para mantener sus tiempos. Los bloques independientes sin marcas admiten texto libre. Las pruebas incluyen corrección, recorte reversible y desplazamiento.

TypeScript y ESLint correctos. Pasaron 639 pruebas web en cuatro archivos. Se verificó en PostgreSQL el borrador de Valentina de 19,84 s con nueve bloques vinculados. En Edge se corrigió una copia aislada del quinto bloque sin alterar inicio ni duración. En la aplicación completa se recuperó la corrección al recargar desde una copia temporal en PostgreSQL. Se interceptó el guardado para proteger el original, por lo que esta prueba no cubre el PUT real. PB-024 y PB-030 describen mejoras futuras.

### 12.7.9 - División de narración desde los subtítulos (25/12/2026)

«Dividir antes de este bloque» permite separar la voz a partir del segundo bloque vinculado. La edición del texto y la división se aplican juntas. Se conservan los tiempos y el audio original sin agregar pausas. Cada fragmento se puede mover desde el audio con sus subtítulos.

TypeScript y ESLint correctos. Pasaron 643 pruebas web en cuatro archivos. En Edge, el componente aislado con una copia del borrador de Valentina produjo dos clips y dos pistas de subtítulos de cuatro y cinco bloques al dividir antes del quinto. Se conservaron los textos y tiempos. En el editor completo, Gastón amplió la escena a 25 s, dividió antes del quinto bloque, desplazó el segundo clip desde la pista de narración y guardó el borrador. Los cinco subtítulos acompañaron el movimiento y los cuatro anteriores conservaron su posición. Queda pendiente escuchar el corte. La prueba reveló dos aspectos de uso a revisar: los fragmentos de una misma narración ocupan filas de subtítulos separadas y el arrastre solo se inicia desde el audio.

### 12.7.10 - Pausas en narración vinculada (25/12/2026)

Al insertar voz con subtítulos, el selector admite pausas automáticas según la puntuación, sin pausa adicional, valores predeterminados y segundos personalizados. Para separar frases se buscan intervalos de baja amplitud cerca de las marcas de palabra. Se añade solo el tiempo faltante y se ajustan los subtítulos. Si no hay un intervalo seguro, se omite el corte y se avisa. Los borradores anteriores no se recalculan.

En la primera escucha, los cortes basados solo en la transcripción interrumpían la primera palabra de la frase siguiente. Tras analizar la señal, Gastón confirmó con Valentina y pausas de 0,5 s que la voz se escucha bien y los subtítulos aparecen a tiempo. TypeScript y ESLint correctos. Pasaron 650 pruebas web en cuatro archivos.

### 12.7.11 - Orden y agrupación visual de pistas (27/12/2026)

Los subtítulos vinculados sin solapamiento comparten una fila encima de su pista de narración. Cada fragmento conserva su identidad y sus acciones. El menú permite seleccionar el fragmento. La presentación mantiene la música debajo de las voces y las escenas en la base. No cambia el documento guardado. Queda pendiente la reorganización manual entre categorías.

TypeScript y ESLint correctos. Pasaron 651 pruebas web en cuatro archivos. En una sesión aislada de Edge con el borrador de Valentina se comprobaron nueve bloques en una fila sobre tres clips. Al mover el segundo clip 300 ms se desplazaron solo sus tres subtítulos. Editar el quinto bloque conservó los tiempos. No se guardaron los cambios de prueba.

### 12.7.12 - Arrastre bidireccional de narración y subtítulos (27/12/2026)

Arrastrar horizontalmente desde la voz o desde uno de sus subtítulos desplaza el clip completo y los bloques vinculados. Ambas filas muestran el cambio durante el gesto. Escape cancela el desplazamiento. Un clic simple mantiene la edición de texto.

TypeScript y ESLint correctos. Pasaron 654 pruebas web en cuatro archivos. En Edge, sobre una copia del reel de Valentina, arrastrar el sexto subtítulo 400 ms desplazó los tres bloques del segundo clip y conservó los otros seis. También se comprobó la cancelación con Escape. Gastón confirmó el funcionamiento en el editor.

### 12.7.13 - Detección y reparación de desajustes (27/12/2026)

El editor compara los tiempos visibles de bloques y palabras con la proyección de las marcas guardadas sobre el clip de voz. Identifica el primer desajuste por pista vinculada y permite revisar cada pista afectada. La reparación conserva el texto, el estilo y la visibilidad cuando la correspondencia es inequívoca. No evalúa la precisión acústica de la transcripción original.

Validación de Contracts completa (1352 pruebas en 25 archivos) y de cuatro archivos web (658 pruebas). En una copia aislada del reel de Valentina en Edge, el editor detectó un adelanto simulado de 200 ms. Tras la reparación, el primer bloque volvió de 0,500 a 0,700 s y desapareció la alerta. No se guardó la simulación.

### 12.7.14 - Estilo global de subtítulos (27/12/2026)

Actualización durante 12.8.6, posterior a 8ccdab3. La edición de geometría pasa al lienzo con el estilo compartido existente. El panel conserva tipografía, tamaño y color. La apertura de borradores no altera su posición. Los perfiles orgánicos se inicializan al crear reels e historias desde el editor. Se confirmó visualmente el funcionamiento y el estilo del recuadro en el editor. El recuadro y los ocho tiradores reutilizan los componentes de selección de texto; la advertencia de zona segura se conserva por separado. La comprobación específica en ambos temas y tras guardar y reabrir queda para la validación integral. El comportamiento descrito a continuación corresponde a la versión inicial de 12.7.14.

El panel Narración permite elegir tipografía, tamaño, color, negrita, cursiva, alineación y posición antes o después de generar. Los cambios se aplican al conjunto de subtítulos, incluidas las pistas ocultas, sin modificar el audio, los tiempos ni el texto. Las nuevas inserciones heredan el estilo de las pistas existentes. Las correcciones de texto y la división siguen en la línea de tiempo.

Al desmarcar «Incluir subtítulos» se ocultan «Estilo de subtítulos», «Pausas» e «Inicio» y el botón cambia a «Generar voz». Al marcarlo nuevamente se recuperan las preferencias. La casilla controla la generación y conserva los bloques ya insertados.

Validación local de la web con TypeScript, ESLint y 663 pruebas aprobadas en cuatro archivos. El usuario probó y aprobó el estilo en un reel. En Edge se comprobó el cambio de botón y la visibilidad de las tres secciones sin alterar los nueve bloques existentes. La galería animada y el karaoke siguen como propuesta PB-029.

### 12.8.1 - Verificación interna de candidatos de narración (27/12/2026)

VerifyNarrationCandidateUseCase se registra en NarrationResourcesModule. Verifica que la producción esté activa y que el resultado coincida con el identificador, la producción, el tipo de operación y la clave esperada. Recalcula la clave a partir del resultado guardado, valida el recurso y compara el tamaño y el SHA-256 del archivo leído con los datos registrados. Respeta la cancelación.

La clave esperada debe proceder de la configuración vigente del servidor. El verificador no autoriza voces ni activa la reutilización por HTTP. Siguen pendientes el cálculo de la clave para una solicitud nueva y la integración con las operaciones.

Validación local de la API con TypeScript, ESLint y las suites de narración. Pasaron 421 pruebas unitarias en 25 archivos y 50 E2E en tres archivos. Las 15 pruebas nuevas del verificador son unitarias.

### 12.8.2 - Verificación con PostgreSQL y almacenamiento local (27/12/2026)

Se añadieron diez casos E2E para resultados de síntesis y subtítulos con archivos WAV temporales y registros de kinetik_test. Se comprueban la lectura sin duplicados ni nuevas llamadas a motores, el rechazo de archivos ausentes, truncados o alterados sin cambiar de tamaño, el aislamiento entre producciones y las claves incompatibles. La preparación de las muestras es independiente de la publicación de archivos.

Validación local de TypeScript, ESLint y 60 pruebas E2E de narración en tres archivos. La reutilización por HTTP sigue pendiente.

### 12.8.3 - Resolución de la clave esperada (27/12/2026)

ResolveNarrationQueryUseCase valida la solicitud, comprueba la producción activa y deriva la clave de compatibilidad en el servidor. Para síntesis utiliza la referencia de voz autorizada y los parámetros vigentes de Qwen. Para subtítulos verifica el recurso de audio accesible y utiliza la identidad, checksum y duración del archivo, la configuración vigente de Whisper y la versión del algoritmo de segmentación. Comparte las funciones de cálculo de claves con los casos de uso de generación y respeta la cancelación.

Los adaptadores consultan los metadatos del motor sin sintetizar ni transcribir. El comando --describe de Qwen devuelve la versión instalada, el modelo y sus parámetros. Whisper reutiliza la verificación del ejecutable y del modelo local. Los motores sin capacidad de descripción informan que no están disponibles para esta consulta. El caso de uso queda registrado en NestJS. Todavía no selecciona candidatos ni altera las operaciones HTTP.

Validación local del 27/12/2026. Qwen respondió con la versión 0.1.1, modelo Qwen/Qwen3-TTS-12Hz-0.6B-Base, revisión 5d83992436eae1d760afd27aff78a71d676296fc y parámetros CPU sin generar audio. Pasaron las 18 pruebas de Python, TypeScript, ESLint, 430 pruebas unitarias en 26 archivos y 60 E2E en tres archivos de narración. Las nueve nuevas pruebas TypeScript y la nueva prueba Python cubren la resolución de claves y la consulta de metadatos. La prueba de escritura WAV que falló por permisos en el entorno aislado pasó en la ejecución local. No se realizó una nueva síntesis ni una validación integral del monorepositorio.

La metodología de selección del modelo de asistencia según el riesgo quedó publicada en AGENTS.md mediante d837e69. Para 12.8.4 revisar el diseño con Astra (Medio) antes de implementar la integración: conservar la reserva de operación activa, la cancelación, el alcance por producción y la verificación de integridad del resultado. La regeneración explícita debe evitar reutilizar una toma anterior.

### 12.8.4 - Reutilización explícita en el coordinador (27/12/2026)

NarrationOperations admite internamente las solicitudes con reuseResultId. Reserva la operación antes de consultar la clave vigente mediante ResolveNarrationQueryUseCase y comprobar el candidato con VerifyNarrationCandidateUseCase. Si el resultado es compatible e íntegro, devuelve SUCCEEDED con el identificador existente y reused=true sin ejecutar los casos de uso de generación. Las solicitudes sin reuseResultId generan un resultado nuevo y devuelven reused=false. Durante la consulta y verificación se mantiene PREPARING y se permite cancelar. La reserva se libera cuando termina la operación, incluso si el trabajo de verificación estaba pendiente al solicitar la cancelación. Una respuesta tardía no convierte la cancelación en éxito.

Un candidato ausente, incompatible o con inconsistencias de integridad devuelve RESULT_INCOMPATIBLE, mientras que una fuente de audio no disponible devuelve SOURCE_UNAVAILABLE. Se conservan los errores específicos de los motores y se ocultan los detalles internos. Una reutilización fallida nunca inicia una generación nueva automáticamente. El controlador HTTP todavía rechaza reuseResultId. La activación pública y sus pruebas E2E corresponden a 12.8.5. No se cambiaron contratos HTTP ni persistencia.

Diseño revisado con Astra (Medio) e implementación con Sol (Alto), conforme a AGENTS.md. Validación local del 27/12/2026: TypeScript, ESLint, 449 pruebas unitarias en 26 archivos y 60 E2E de narración en tres archivos. Las 19 pruebas unitarias nuevas verifican la reutilización de voz y subtítulos, la generación normal posterior, el rechazo de resultados incompatibles, la reserva de operación y la cancelación durante la resolución o la verificación. Se amplió también la prueba de inyección de dependencias de NestJS. Las E2E existentes confirman la regresión del flujo HTTP actual. Aún no hay una prueba HTTP de reutilización exitosa.

#### Unidad 12.8.5 - Reutilización por HTTP y pruebas E2E

Se habilitó reuseResultId en el controlador de operaciones sin cambiar los contratos ni la persistencia. La reutilización explícita pasa por el mismo coordinador, resolutor de compatibilidad y verificador de integridad que la unidad anterior.

Las pruebas HTTP comprueban la respuesta 202, el estado final con reused=true y el identificador original. Se verificó con PostgreSQL y almacenamiento local de prueba que la reutilización repetida no duplica resultados, recursos ni archivos, conserva los bytes originales y no ejecuta la generación de voz o subtítulos. Sin reuseResultId, la generación sigue creando un resultado nuevo.

Se cubrieron candidatos inexistentes, ajenos o incompatibles por configuración, autorización de voz e integridad del audio; también la cancelación durante la resolución de compatibilidad, la reserva hasta finalizar la operación y la reutilización posterior. Los motores de generación se sustituyeron por dobles de prueba; esta unidad no implica una nueva ejecución real de Qwen o Whisper.

Validación local: TypeScript y ESLint correctos; 449/449 pruebas unitarias y 77/77 E2E de narración. La integración del editor y el reemplazo seguro de pistas permanecen pendientes.

#### Unidad 12.8.6 - Reutilización desde el editor

El cliente HTTP y los hooks admiten la selección explícita de un resultado guardado (8ccdab3). El panel Narración consulta resultados de la producción bajo demanda y ofrece reutilizar voz, subtítulos o ambos. También permite reutilizar voz y generar subtítulos nuevos mediante una acción expresa. Los candidatos de subtítulos se filtran por audio y archivo. La API determina la compatibilidad e integridad; un rechazo no inicia una generación nueva. La inserción utiliza el flujo existente y conserva el borrador ante fallos.

Se simplificó el panel de estilo y se incorporó la edición en el lienzo: selección, arrastre, ajuste con guías, redimensionamiento mediante los controles compartidos de texto, advertencia de zona segura y acción Reubicar. Los reels e historias nuevos reciben su perfil orgánico y las nuevas inserciones respetan la zona segura. Las pistas existentes conservan su geometría hasta que se editen. El ajuste geométrico comparte el estilo de subtítulos sin alterar tiempos, texto ni audio.

Validación local del 27/12/2026: TypeScript, ESLint, Prettier y 1479/1479 pruebas de producciones en 32 archivos antes del ajuste visual final. Después del ajuste se repitieron TypeScript, ESLint, Prettier, las 6 pruebas de subtítulos editables y 10 pruebas seleccionadas del editor, todas aprobadas (510 omitidas por filtro). Confirmación visual del usuario del comportamiento y recuadro de selección. La verificación funcional real de reutilización y regeneración corresponde a 12.8.8.

#### Unidad 12.8.7 A - Identidad de las inserciones de narración

Cada inserción nueva de voz asigna narrationInsertionId en el clip de audio. Los fragmentos conservan esa identidad al dividirse por pausas o cortes, y al reabrir el borrador. Los vínculos de subtítulos continúan apuntando a su clip concreto. Dos inserciones del mismo recurso conservan identidades independientes. El contrato permite el identificador únicamente en pistas de narración y exige que los fragmentos de una misma inserción referencien un único recurso. El campo es opcional para mantener la compatibilidad con borradores anteriores; no se deduce una identidad para clips antiguos.

Validación local del 27/12/2026: formato, lint y TypeScript de Contracts; 1356/1356 pruebas en 25 archivos. TypeScript de Web, formato y lint de los archivos modificados, 632/632 pruebas en dos archivos (112 de pistas de audio y 520 de EditorWorkspace). Sin cambios visuales. Pendiente persistir la configuración reproducible, resolver el destino, proteger ediciones concurrentes y realizar el reemplazo completo; todavía no se habilitó la regeneración desde el editor.

#### Unidad 12.8.7 B - Diseño de la regeneración (27/12/2026)

La identidad de inserción quedó publicada en 0e595e1. El diseño en docs/diagrams/editor-layout.md define la recuperación de configuración, el inicio anterior al silencio añadido, la protección de correcciones y la validación del reemplazo contra el borrador vigente. Esta etapa es documental. La regeneración continúa pendiente.

#### Unidad 12.8.7 C.1 - Contrato opcional de configuración

Se incorporó la configuración opcional por inserción de narración, validada con los clips vigentes y el recurso de origen, compatible con borradores anteriores. Se conserva al eliminar parte de una inserción y se elimina al desaparecer el último clip. Incluye referencias de origen, configuración de subtítulos y referencia inicial del montaje. Todavía no se genera desde el panel ni existe reemplazo automático. Validación local del 27/12/2026: Contracts 1363/1363 en 25 archivos, API 82/82 en dos archivos de borradores, Web 634/634 en dos archivos (114 de audio y 520 de workspace); TypeScript de los tres paquetes, formato y lint de Contracts y de los archivos web modificados. Total 2079 pruebas aprobadas.

#### Repriorización del MVP (27/12/2026)

Decisión explícita del usuario: evitar el scope creep, congelar las mejoras avanzadas del editor y medir el objetivo de reducir el tiempo activo respecto de Canva (referencia histórica: 1–2 horas por pieza). Conservar los avances probados y postergar la integración de regeneración avanzada a PB-031. La secuencia operativa es cerrar #20 con una prueba real acotada de generación, importación, subtítulos, edición, reutilización y guardado/reapertura; después #21–#24 para renderizar, revisar y exportar un reel mediante la interfaz. No exigir una nueva generación por cada prueba: aprovechar resultados compatibles y corregir solo bloqueos reales. Mantener los controles de autorización de uso de voz; las voces privadas de evaluación no se habilitan automáticamente para contenido comercial.

Tras validar el primer reel, priorizar la creación automática individual mediante una plantilla, un guion y recursos autorizados, historias y carruseles exportables y, luego, lotes pequeños de publicaciones. Posponer refinamientos del editor, animaciones de subtítulos avanzadas, formas de onda y ampliaciones del dashboard salvo bloqueos de producción. El resultado exportado, la calidad audiovisual y el tiempo activo medido son los criterios de avance.

#### Validación funcional y alcance final (28/12/2026)

El usuario confirmó en pruebas reales la generación, colocación en zona segura, reubicación, edición del recuadro compacto, reutilización explícita de voz y subtítulos y generación desde audio importado. Se acordó incorporar únicamente tres presentaciones básicas: clásico, karaoke y palabra por palabra. El tipo y el color de resaltado opcional forman parte del estilo compartido; los borradores anteriores conservan la presentación clásica. Se reutilizan los tiempos por palabra, sin sintetizar ni transcribir de nuevo, y las frases sin correspondencia fiable se muestran completas. El render definitivo se verificará desde #21; las galerías y animaciones avanzadas permanecen en PB-029.

#### Cierre de la issue #20

- 12.8. Reutilización explícita validada en uso real; la regeneración avanzada permanece en PB-031.
- 12.9. Validación completada: el usuario aprobó los tres tipos de subtítulos en uso real. Contracts 1366/1366, API 82/82, web 179/179 y 12/12 pruebas focalizadas de EditorWorkspace (508 omitidas por filtro intencional), total 1639. Formato, TypeScript y ESLint correctos.

Los commits 77afff9, 98b13a1, 7e5157d y a386ef3 incorporan recursos generados, almacenamiento de audio, validación de integridad y el esquema de resultados. El adaptador TypeORM persiste los resultados de síntesis y subtítulos. Las consultas devuelven candidatos por producción, operación y clave. Antes de reutilizarlos se debe comprobar la integridad y disponibilidad del audio.

Validación local del módulo de narración sobre la rama feature/narration-subtitles. Pasaron TypeScript y ESLint de la API y las 26 pruebas E2E de narración en dos archivos en kinetik_test. La ejecución anterior validó 374 pruebas unitarias en 21 archivos. Las tres pruebas de terminación de procesos de Qwen que fallaron en el entorno aislado pasaron en la ejecución local. La causa de la diferencia sigue sin confirmarse.

RegisterNarrationResultUseCase comprueba que la producción exista y pertenezca a un proyecto activo. Consulta el recurso y ejecuta validateNarrationResult antes de insertar el resultado. Los subtítulos admiten audio importado o generado. La síntesis requiere audio generado. Se agregaron diez pruebas unitarias y se verificó la inyección del caso de uso en NestJS.


Issue anterior: https://github.com/gastongiorgio/kinetik/issues/21

Issue activa: https://github.com/gastongiorgio/kinetik/issues/22

Siguiente issue: https://github.com/gastongiorgio/kinetik/issues/23

La issue #21 se integró en main mediante el PR #36 (e275b3b).

La integración continua del PR #36 fue aprobada.
La rama anterior fue eliminada local y remotamente.

Los recuentos de Web y POC corresponden a la validación
integral anterior. Contracts tiene una nueva validación específica.
Los recuentos de API son inventarios de validaciones anteriores.
Los totales actuales combinan estas evidencias; no representan
una nueva ejecución integral del monorepositorio.

La rama feature/narration-subtitles contiene los contratos
compartidos de narración, transcripción, segmentación,
ejecución y resultados. Qwen y Whisper ya cuentan con adaptadores locales.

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

- Administración de recursos globales, de proyecto y exclusivos de contenido.
- Filtro contextual por contenido en la biblioteca principal.
- Selección persistente e independiente de recursos para cada espacio de trabajo.
- Importación directa desde el editor con elección de ámbito.
- Incorporación múltiple desde la biblioteca al panel del editor.
- Retirada no destructiva de recursos del panel.
- Recuperación de incorporaciones fallidas sin repetir la transferencia del archivo.

La biblioteca principal, la selección del espacio de trabajo y los recursos utilizados en la composición representan responsabilidades diferentes. Quitar un recurso del panel no elimina el archivo ni las referencias existentes en la composición.

La eliminación física continúa siendo una operación explícita de la biblioteca principal, protegida por la comprobación de impacto.

Pendiente: actualización de metadatos, miniaturas reales de video, papelera, restauración y capacidades avanzadas de organización.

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

#### Organización del espacio de trabajo

- Barra superior compacta, nombre editable y regreso al contexto de Contenido.
- Guardado manual, estados de persistencia e información técnica bajo demanda.
- Biblioteca contextual y panel persistente de recursos seleccionados.
- Lienzo central proporcional con dimensiones configurables.
- Zoom del lienzo y de la línea temporal, con restablecimiento a la escala de referencia del 100 %.
- Herramientas flotantes según el elemento seleccionado.
- Panel de posición y propiedades disponible bajo demanda.
- Panel compacto de capas y panel inferior redimensionable.
- Selector cromático reutilizable con rueda, brillo, entrada hexadecimal y colores recientes.
- Notificaciones y confirmaciones contextuales.

#### Escenas y páginas

- Creación, duplicación, eliminación y reordenamiento.
- Numeración dinámica según posición.
- Identificadores independientes al duplicar contenedores.
- Conservación de contenido, duración y referencias a recursos.
- Protección contra eliminación del último contenedor.
- Alternativas de teclado para el reordenamiento.
- Conservación de la selección según identificador.
- Persistencia local de la altura del panel inferior.

#### Elementos visuales

- Incorporación de textos y formas bidimensionales.
- Incorporación de imágenes y videos compatibles mediante clic y arrastre.
- Edición de textos directamente sobre el lienzo.
- Modificación de posición, dimensiones, rotación y opacidad.
- Ajustes de color, relleno, contorno y redondeo según el tipo de forma.
- Alineación horizontal y vertical, interlineado y espaciado de letras.
- Ajustes de imagen y video: Encajar, Rellenar y Estirar.
- Redimensionamiento directo mediante ocho controladores.
- Rotación directa y desplazamiento preciso mediante teclado.
- Conservación opcional de proporciones.
- Separación entre geometría real, escala visual y controles de selección.

#### Capas

- Selección sincronizada con lienzo e inspector.
- Renombrado en línea.
- Reordenamiento mediante arrastre y teclado.
- Duplicación con identificadores independientes.
- Eliminación mediante confirmación contextual.
- Visibilidad, bloqueo y opacidad.
- Protección de elementos bloqueados y composiciones de solo lectura.

#### Tipografías

- 30 familias modernas distribuidas localmente mediante Fontsource.
- Compatibilidad con las nueve familias tradicionales existentes.
- 112 variantes tipográficas importadas.
- Licencias originales preservadas.
- Selector flotante con búsqueda y vista previa de familias.
- Normalización de variantes incompatibles.
- Carga previa de fuentes locales antes de confirmar cambios y medir textos.
- Protección contra resultados asíncronos obsoletos.
- Ajuste automático de las dimensiones del texto y conservación del estado persistido al reabrir borradores.

#### Edición temporal multipista

- Regla temporal graduada y controles de escala.
- Duración de escenas mediante edición numérica y arrastre.
- Intervalos globales independientes de las escenas.
- Desplazamiento horizontal y vertical de elementos visuales y audio.
- Creación automática de pistas y retirada de pistas vacías.
- Recortes no destructivos y controles numéricos.
- Administración contextual de pistas multimedia.
- Clasificación de audio y volumen individual.
- Representación de bloques de subtítulos existentes.
- Validación de límites temporales y compatibilidad con borradores anteriores.
- Colores e iconos diferenciados y menús contextuales compartidos.

La línea temporal es editable e incorpora un cabezal interactivo y reproducción audiovisual sincronizada.

Las miniaturas reales de escenas, páginas y videos permanecen pendientes. La fidelidad entre las fuentes del editor y el motor de renderizado deberá comprobarse durante la integración audiovisual.

#### Herramientas de zonas seguras y alineación espacial

- Márgenes configurables mediante píxeles o porcentajes.
- Reglas espaciales, guías arrastrables y extensiones contextuales.
- Alineación magnética y medición dinámica de separaciones.
- Regla general de zona segura y excepciones individuales.
- Evaluación y restricciones geométricas durante la edición.
- Ajuste de dimensiones de textos.
- Corrección proporcional y acción contextual Ajustar a los márgenes.
- Perfiles orientativos para reels, historias y carruseles.
- Sombreado opcional de los márgenes.
- Preferencias visuales persistentes e independientes de la composición.
- Reordenamiento de capas globales restaurado.

Las operaciones compartidas de evaluación y corrección constituyen una base reutilizable para la futura generación automatizada. La conexión con los trabajos de renderizado todavía no está implementada.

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
| 985f3f0 | Herramientas contextuales de inserción de textos y formas |
| 7074d50 | Actualización validada de propiedades |
| d5e33d7 | Edición de geometría |
| e75d783 | Rotación directa |
| 755eefe | Gestión avanzada de capas |
| 2da31eb | Validación de persistencia y recuperación de capas |
| 8869a9e | Política de Product Backlog y control de alcance |
| 12ffe0d | Persistencia de selección multimedia por contenido |
| d562ea2 | Operaciones REST del espacio de trabajo multimedia |
| 078c65c | Biblioteca contextual e integración multimedia persistente |
| 9ecd1c6 | Visibilidad del controlador de rotación |
| 53bb688 | Catálogo tipográfico local y medición dependiente de fuentes |
| c1d4fdc | Utilidades geométricas de zona segura |
| 99737ff | Arrastre interactivo de guías |
| 215a1db | Alineación magnética entre elementos |
| 54324ee | Medición dinámica de separaciones |
| f71fd30 | Evaluación compartida de políticas |
| 1b90cfb | Herencia de reglas de zona segura |
| c703938 | Consolidación del menú contextual |
| 181b16b | Restricciones mediante teclado y controles numéricos |
| 0884a1d | Restricciones durante transformaciones directas |
| 7fd03f0 | Adaptación de textos |
| 44857ca | Corrección proporcional compartida |
| 75bfab6 | Corrección contextual de elementos |
| d8fddd4 | Perfiles reutilizables |
| 4f29896 | Perfiles orgánicos de historias y carruseles |
| 239fc4f | Recuperación del reordenamiento global y regresiones |
| 4f98b06 | Sombreado visual opcional |
| b310468 | Consolidación documental de la issue #18 |
| ff64f32 | Integración de la issue #18 mediante PR #33 |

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
| `apps/web/src/features/productions/editor/editor-structure-panel.tsx` | Escenas, páginas, escala temporal y coordinación de pistas |
| `apps/web/src/features/productions/editor-time.ts` | Utilidades temporales y rangos de escenas |
| `apps/web/src/features/productions/editor-scene-duration.ts` | Validación y edición de duración |
| `apps/web/src/features/productions/editor-layer-timing.ts` | Operaciones temporales de elementos visuales |
| `apps/web/src/features/productions/editor-audio-tracks.ts` | Inserción, desplazamiento, recortes y volumen de audio |
| `apps/web/src/features/productions/editor-track-management.ts` | Administración de pistas |
| `apps/web/src/features/productions/editor/editor-timeline-layers.tsx` | Edición interactiva de pistas visuales |
| `apps/web/src/features/productions/editor/editor-timeline-audio.tsx` | Edición interactiva de audio |
| `apps/web/src/features/productions/editor/editor-timeline-subtitles.tsx` | Representación de subtítulos |
| `apps/web/src/features/productions/editor/editor-timeline-track-row.tsx` | Administración contextual compartida |
| `apps/web/src/features/productions/editor/editor-timeline-drop-target.ts` | Detección de destinos verticales |
| `apps/web/src/components/ui/contextual-menu-trigger.ts` | Estilos compartidos de controles contextuales |
| `apps/web/src/features/productions/editor/editor-layers-panel.tsx` | Selección y representación de capas del contenedor activo |
| `apps/web/src/features/productions/editor/editor-navigation-guard.tsx` | Protección de cambios pendientes |
| `apps/web/src/features/productions/editor/editor-revision-conflict.tsx` | Recuperación de conflictos |
| `apps/web/src/features/productions/components/production-rename-form.tsx` | Edición reutilizable del nombre |
| `apps/web/src/components/ui/color-picker.tsx` | Selector cromático reutilizable |
| `apps/web/tests/unit/productions/` | Pruebas del catálogo, estado, editor y navegación |
| `apps/web/src/features/productions/editor/editor-text-layout.ts` | Medición y ajuste de cuadros de texto |
| `apps/web/src/features/productions/editor/fonts/` | Catálogo, selector y carga de tipografías |
| `apps/web/src/features/productions/editor/editor-resource-library.tsx` | Selección de recursos desde la biblioteca |
| `apps/web/src/features/productions/editor/editor-resource-import.tsx` | Importación directa e incorporación recuperable |
| `apps/api/src/resources/` | Dominio, persistencia y operaciones de recursos multimedia |
| `packages/contracts/` | Contratos y validaciones compartidas |
| `docs/product-backlog.md` | Registro de propuestas, aplazamientos y control de alcance |
| `docs/development-journal.md` | Evidencia de desafíos técnicos, decisiones y aprendizajes |
| `docs/assets/kinetik-interface.html` | Referencia visual del editor |
| `packages/contracts/src/compositions/composition-safe-area-geometry.ts` | Geometría de zonas seguras |
| `packages/contracts/src/compositions/composition-safe-area-policy.ts` | Evaluación y corrección de políticas |
| `packages/contracts/src/compositions/composition-safe-area-profiles.ts` | Perfiles predefinidos |
| `apps/web/src/features/productions/editor/editor-safe-area-menu.tsx` | Configuración contextual general |
| `apps/web/src/features/productions/editor/editor-safe-area-panel.tsx` | Perfiles, unidades y márgenes |
| `apps/web/src/features/productions/editor/editor-safe-area-guides.tsx` | Guías interactivas y sombreado |
| `apps/web/src/features/productions/editor/editor-canvas-rulers.tsx` | Reglas espaciales |
| `apps/web/src/features/productions/editor/editor-element-snapping.ts` | Alineación magnética |
| `apps/web/src/features/productions/editor/editor-safe-area-transform.ts` | Restricciones geométricas del editor |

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

### 7.6. Línea de tiempo audiovisual

La edición multipista global está implementada.

Las escenas determinan la duración total. Los intervalos globales conservan sus posiciones absolutas cuando se modifica la estructura de escenas, siempre que el documento siga siendo válido.

Los elementos visuales y audios pueden desplazarse entre pistas compatibles. El editor evita solapamientos dentro de una misma pista y retira las pistas visuales y de audio que quedan vacías.

El cabezal interactivo, la reproducción visual, la sincronización de video y la mezcla de audio están implementados. Las transiciones se incorporarán conforme al roadmap vigente.

La edición manual y los futuros procesos automatizados compartirán el mismo documento de composición.

### 7.7. Zonas seguras y automatización

La regla general permite configurar el comportamiento de la composición sin editar las capas individualmente. Las excepciones se mantienen cuando existe una necesidad creativa.

La política estricta restringe las transformaciones incompatibles; la política de advertencia informa sin bloquear el desplazamiento y el posicionamiento libre permite ignorar los márgenes.

Los motores futuros deberán reutilizar las reglas y corregir automáticamente los problemas resolubles, conservando calidad y contenido.

Las producciones con conflictos bloqueantes no deberán exportarse como válidas. Los errores individuales no deberán detener las restantes producciones independientes del lote.

### 7.8. Evaluación incremental de motores

Conservar los motores probados en la POC como referencia de partida.

Antes de consolidar la integración audiovisual de las issues #19, #20 y #22, consultar las alternativas propuestas por el responsable del producto.

Realizar comparaciones acotadas de calidad, rendimiento, recursos, licencias, costos y compatibilidad. No repetir la POC general ni sustituir motores sin evidencia y decisión documentada.

La ocultación de la línea temporal, registrada como PB-017, está planificada dentro de la unidad 11.6 de la issue #19. La evaluación incremental de motores conserva el criterio establecido en PB-018.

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

Implementación completada, documentada e integrada en main mediante el PR #30.

Criterios de aceptación:

- [x] Crear, duplicar, eliminar y reordenar escenas y páginas.
- [x] Agregar textos, imágenes, formas y videos compatibles.
- [x] Modificar posición, dimensiones, rotación, opacidad y estilos.
- [x] Gestionar el orden y las propiedades de las capas.
- [x] Persistir los cambios y validar las composiciones.
- [x] Incorporar recursos al lienzo mediante clic y arrastre.

Plan interno ejecutado:

- [x] 8.1 — Creación de escenas y páginas.
- [x] 8.2 — Duplicación, eliminación y reordenamiento.
- [x] 8.3 — Incorporación de textos y formas.
- [x] 8.4 — Incorporación de imágenes y videos.
- [x] 8.5 — Edición de propiedades y estilos.
- [x] 8.6 — Manipulación directa en el lienzo.
- [x] 8.7 — Gestión avanzada de capas.
- [x] 8.8 — Persistencia y recuperación de borradores.
- [x] 8.9 — Integración multimedia y biblioteca contextual.
- [x] 8.10 — Catálogo tipográfico local y selector básico.
- [x] 8.11 — Validación integral de la aplicación.
- [x] 8.12.1 — Estado y continuidad.
- [x] 8.12.2 — Especificación, documentación técnica, diagramas y ADR.
- [x] 8.12.3 — Product Backlog.
- [x] 8.12.4 — Bitácora de desarrollo y aprendizajes.
- [x] 8.12.5 — README principal.
- [x] 8.12.6 — Revisión final y consolidación documental.
- [x] Pull Request, integración continua, merge y cierre de la issue.

La integración multimedia y el catálogo tipográfico básico fueron incorporaciones justificadas para completar el flujo de edición visual. No implican adelantar las capacidades avanzadas de biblioteca ni la gestión de fuentes personalizadas.

El renombrado individual de escenas y páginas queda pospuesto. Se conservan los nombres internos por compatibilidad y la interfaz muestra etiquetas derivadas de la posición.

Las miniaturas reales, los estilos de texto predefinidos y otras ampliaciones se mantienen fuera del alcance de esta rama. Consultar el Product Backlog.

No incorporar nuevas funcionalidades durante el cierre documental.

### Issue #17 — Controles temporales y pistas multimedia

Implementación funcional completada y validada localmente.

Criterios de aceptación:

- [x] Duración y orden temporal de escenas.
- [x] Intervalos de elementos multimedia.
- [x] Pistas de audio, subtítulos y superposiciones.
- [x] Recortes y niveles de audio.
- [x] Validación de límites temporales.

Plan interno ejecutado:

- [x] 9.1 — Utilidades temporales.
- [x] 9.2 — Controles temporales de escenas.
- [x] 9.3.1 — Operaciones temporales.
- [x] 9.3.2 — Representación multipista.
- [x] 9.3.3 — Desplazamiento horizontal y vertical.
- [x] 9.3.4 — Ajuste mediante extremos.
- [x] 9.3.5 — Edición numérica contextual.
- [x] 9.3.6 — Gestión de pistas multimedia.
- [x] 9.3.7 — Recortes y niveles de audio.
- [x] 9.3.8 — Validación integral.
- [x] 9.4.1 — Arquitectura, contratos y aprendizajes.
- [x] 9.4.2 — Especificación y diagramas.
- [x] 9.4.3 — README y continuidad.
- [x] 9.4.4 — Revisión documental final.
- [x] 9.5.1 — Publicación de la rama.
- [x] 9.5.2 — Pull Request.
- [x] 9.5.3 — Integración continua.
- [x] 9.5.4 — Merge y cierre mediante PR #31.

La revisión documental final verificó diez documentos, tres enlaces relativos nuevos, cuarenta referencias a archivos, codificación UTF-8, delimitadores Markdown e integridad Git. También confirmó la conservación de la POC respecto de v0.1.0.

La representación de subtítulos existentes está validada mediante pruebas automatizadas. Su comprobación visual con recursos reales permanece pendiente.

La reproducción sincronizada y la comprobación sonora del volumen corresponden a la issue #19.

### Issue #18 — Herramientas de zonas seguras

Implementación completada, validada, documentada e integrada en main mediante el PR #33. Issue cerrada.

- [x] Márgenes configurables mediante campos numéricos.
- [x] Reglas espaciales y guías arrastrables.
- [x] Alineación magnética.
- [x] Políticas ENFORCE, WARN y FREE.
- [x] Advertencias y simulación orientativa mediante perfiles y sombreado.
- [x] Exclusión de ayudas visuales del documento de composición.

La ausencia de guías en un archivo multimedia exportado deberá comprobarse durante la integración del renderizado real.

- [x] Implementación funcional hasta 10.8.3.
- [x] 10.9 — Validación integral local.
- [x] 10.10 — Confirmación documental, publicación, Pull Request, CI, merge y cierre.

### Issue #19 — Previsualización y fidelidad

Rama funcional: `feature/composition-preview`.

Criterios de aceptación:

- [x] Representar composiciones estáticas y temporales.
- [x] Incorporar reproducción, pausa y desplazamiento temporal.
- [x] Sincronizar elementos visuales y audio.
- [x] Comparar resultados representativos con HyperFrames.
- [x] Documentar tolerancias y limitaciones de fidelidad.

Plan interno aprobado:

- [x] 11.1 — Continuidad y preparación.
- [x] 11.2 — Evaluación temporal de composiciones.
- [x] 11.3 — Previsualización visual estática y temporal.
- [x] 11.4 — Controlador de reproducción.
  - [x] 11.4.1 — Reloj y estado del reproductor.
  - [x] 11.4.2 — Integración del reproductor y controles.
- [x] 11.5 — Cabezal de reproducción y desplazamiento temporal.
- [x] 11.6 — Controles de visualización y reproducción (PB-017 y PB-019).
  - [x] 11.6.1 — Mostrar y ocultar la línea temporal conservando el reproductor.
  - [x] 11.6.2 — Independizar la reproducción de las ayudas visuales.
  - [x] 11.6.3 — Sustituir el modo de vista previa independiente por la visualización en pantalla completa.
- [x] 11.7 — Reproducción sincronizada de videos.
  - [x] 11.7.1 — Utilidades de sincronización.
  - [x] 11.7.2 — Componente de video sincronizado.
  - [x] 11.7.3 — Integración en el editor y pantalla completa.
  - [x] 11.7.4 — Validación de reproducción con videos reales.
- [x] 11.8 — Reproducción y mezcla de audio.
  - [x] 11.8.1 — Evaluación de alternativas y selección de estrategia técnica.
  - [x] 11.8.2 — Utilidades de sincronización, recortes y ganancia.
  - [x] 11.8.3 — Controlador de reproducción y mezcla simultánea.
  - [x] 11.8.4 — Integración en el editor y pantalla completa.
  - [x] 11.8.5 — Validación automatizada y reproducción con recursos reales.
- [x] 11.9 — Previsualización de subtítulos existentes.
- [x] 11.10 — Robustez y rendimiento audiovisual.
- [x] 11.11 — Comparación de fidelidad con HyperFrames.
  - [x] 11.11.1 — Preparación de referencia.
  - [x] 11.11.2 — Renderizado experimental.
  - [x] 11.11.3 — Comparación audiovisual y temporal.
  - [x] 11.11.4 — Tolerancias y limitaciones.
- [x] 11.12 — Validación integral.
- [x] 11.13 — Documentación, integración y cierre.

La representación utilizada para la edición y la evaluación temporal precisa de la composición tienen responsabilidades diferentes. Ambas deben conservar el mismo documento de composición y reutilizar la interpretación de sus propiedades.

#### Avance consolidado de las unidades 11.2 y 11.3

- `a049f48`: utilidades temporales compartidas.
- `3e7a8ab`: evaluación de fotogramas visuales.
- `ec53e06`: evaluación audiovisual de composiciones.
- `727972e`: representación visual compartida.
- `5068c85`: previsualización visual estática y temporal.
- `31d0b10`: distribución con Recursos a altura completa.
- `883968b`: refinamiento de PB-015.
- `0a0113b`: integración de la previsualización en el editor.

Validaciones específicas: 111 pruebas de Contracts y 501 pruebas web aprobadas.
La comprobación integral del monorepositorio continúa pendiente para el cierre
de la issue #19.

La nueva distribución conserva Recursos a la izquierda durante toda la altura
del espacio de trabajo. El panel inferior ocupa las columnas central y derecha.

La previsualización visual utiliza el documento compartido y excluye los
controles de edición. La reproducción sincronizada de medios y subtítulos
todavía no está implementada.

Los controles de reproducción se ubican centrados encima de la línea
temporal, fuera del desplazamiento horizontal de sus pistas.

#### Avance consolidado de las unidades 11.4 y 11.5

- `a7c38f7`: controlador independiente de reproducción.
- `4dbde3c`: integración de los controles de reproducción.
- `2f80e0d`: alineación de las etiquetas de la regla temporal.
- `4add279`: refinamiento de la propuesta PB-017.
- `27c94ba`: cabezal interactivo, desplazamiento temporal, arrastre y refinamientos visuales.

La posición de reproducción permanece independiente del documento de
composición. El cabezal puede desplazarse desde la regla y desde su
cuerpo, mostrando el contenido correspondiente al instante seleccionado.

La comprobación visual confirmó el funcionamiento del arrastre y la
corrección del titileo observado durante la reproducción.

#### Avance consolidado de la unidad 11.6

- `cb21a0f`: línea temporal contraíble con reproductor persistente.
- `6cdb2bf`: preferencias de ayudas visuales independientes de la reproducción.
- `7cb2255`: visualización en pantalla completa.
- `d3bac92`: lienzo compartido entre edición y reproducción.

La reproducción mantiene las dimensiones de los paneles y la identidad del
lienzo y sus reglas. Seleccionar o arrastrar una capa pausa la reproducción
sin trasladar el cabezal al inicio de esa capa. Se conservan las
preferencias visuales y las operaciones de navegación temporal explícitas.

Se corrigió además el cierre de los menús de inserción al deshabilitar la
edición, sin desmontar los botones de herramientas.

Validaciones del 19/12/2026: Prettier, ESLint, TypeScript, 3/3 pruebas
específicas, 558/558 pruebas en tres archivos y pnpm git:check aprobados.
La comprobación manual confirmó la resolución de las inconsistencias de
distribución, parpadeo de reglas y desplazamiento del cabezal.

Al cierre de la unidad 11.6 permanecían pendientes la sincronización
de video y audio y la comparación con el motor de renderizado.
No se ejecutó una nueva validación integral del monorepositorio.

#### Decisión de alcance para la unidad 11.6

Mantener únicamente dos experiencias de visualización:

1. Reproducción integrada en el editor, conservando las preferencias de
   ayudas visuales y la distribución del espacio de trabajo.
2. Visualización limpia en pantalla completa, sin herramientas de edición
   ni ayudas visuales.

Reutilizar el controlador y la evaluación temporal existentes. Evitar
reproductores adicionales y preservar la posición de reproducción al
cambiar de presentación.

Descartar la vista previa ampliada intermedia por resultar redundante.
La previsualización audiovisual continúa siendo una capacidad central
de la issue #19.

PB-015 permanece postergada. No incorporar la contracción independiente
del panel derecho ni la personalización avanzada de paneles en esta issue.

PB-017 se incorpora como preferencia visual independiente del documento. PB-018 establece la consulta y evaluación incremental de alternativas antes de consolidar las integraciones multimedia correspondientes.

La generación de narración y subtítulos, el versionado, los trabajos persistentes de renderizado, la exportación y la automatización por lotes permanecen en sus issues y versiones correspondientes.

No incorporar miniaturas reales, transiciones avanzadas ni otras ampliaciones del editor que no resulten necesarias para cumplir los criterios de aceptación.

#### Avance consolidado de la unidad 11.7

- `1721a80`: utilidades de sincronización de video.
- `eaaa18c`: componente multimedia sincronizado.
- `2b0227c`: integración en el lienzo editable y pantalla completa.

Se utiliza la reproducción nativa mediante HTMLVideoElement,
manteniendo el reloj de composición como referencia temporal.

La evaluación audiovisual compartida determina el tiempo de origen,
incluidos los recortes y los intervalos locales y globales.

Se incorporaron mecanismos de sincronización, corrección de deriva,
espera de metadatos, manejo de errores y liberación de sesiones.

Al finalizar la unidad 11.7, los videos permanecían silenciados. Su audio original se integró posteriormente durante la unidad 11.8.
El cambio entre el editor y pantalla completa conserva la posición
del reloj, aunque puede requerir la carga de una nueva sesión nativa.

Validaciones del 19/12/2026: Prettier, ESLint, TypeScript, 4/4 pruebas
específicas de integración, 601/601 pruebas en cinco archivos y
pnpm git:check aprobados.

La reproducción manual de un reel de educación financiera de
seis escenas y 32 segundos confirmó la presentación de videos,
imágenes y textos en sus intervalos correspondientes.

Las operaciones de pausa, recorte, continuidad de elementos globales
y cambio de presentación se encuentran cubiertas por las pruebas
automatizadas. La validación de fidelidad y rendimiento integral
continúa pendiente.

La experiencia de edición manual motivó el registro de PB-020.
No incorporar estas ampliaciones a la issue #19.

#### Estrategia técnica de la unidad 11.8

Fecha de decisión: 19/12/2026.

Evaluación acotada realizada conforme a PB-018.

Los contratos audiovisuales existentes admiten ganancias
entre 0 y 4, equivalentes al intervalo de 0 % a 400 %.
El evaluador compartido proporciona los clips activos,
los tiempos de origen y las propiedades de ganancia.

Alternativas consideradas:

- HTMLAudioElement y HTMLVideoElement sin procesamiento adicional.
- Web Audio API con elementos multimedia nativos.
- AudioBufferSourceNode con audio decodificado en memoria.
- Howler.js.
- Procesamiento multimedia mediante FFmpeg.

Se selecciona Web Audio API combinada con la reproducción
multimedia nativa del navegador.

La estrategia permite conservar los elementos multimedia
existentes, aplicar ganancias superiores a la unidad y
mezclar varias fuentes simultáneamente, sin incorporar
dependencias adicionales.

Criterios de implementación:

- Conservar el reloj de composición como referencia temporal.
- Reutilizar la evaluación audiovisual compartida.
- Utilizar un AudioContext compartido por el reproductor.
- Gestionar independientemente las fuentes y sus ganancias.
- Respetar intervalos, recortes y pistas deshabilitadas.
- Incorporar música, narración, efectos y audio original de video.
- Identificar las sesiones por clip y no únicamente por recurso.
- Evitar duplicaciones sonoras entre las presentaciones.
- Gestionar la activación del audio mediante interacción del usuario.
- Liberar conexiones y sesiones multimedia cuando corresponda.
- Evitar cambios abruptos de ganancia durante la reproducción.
- Mantener las preferencias de edición independientes del audio.

No introducir normalización automática, compresión ni
limitación de ganancia que alteren silenciosamente los
valores establecidos en la composición.

La mezcla de fuentes con ganancias elevadas puede producir
distorsión. Su comportamiento deberá comprobarse durante
las validaciones de audio y fidelidad.

La sincronización temporal y la continuidad sonora fueron
validadas mediante pruebas automatizadas y una composición
real en el entorno local.

La compatibilidad entre dispositivos, las mediciones de
consumo de recursos y la fidelidad frente al render definitivo
permanecen pendientes de evaluación.

No se modifica la selección de HyperFrames como motor de
renderizado ni se repite la POC general.

Referencias técnicas:

- https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/volume
- https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/createMediaElementSource
- https://developer.mozilla.org/en-US/docs/Web/API/GainNode
- https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode
- https://github.com/goldfire/howler.js

Estado: estrategia implementada y validada en el entorno local. La fidelidad frente al render definitivo y la evaluación amplia de rendimiento permanecen pendientes.

#### Composición real para las pruebas audiovisuales

El reel de educación financiera utilizado durante la unidad
11.7 fue ampliado de 32 a 36 segundos por el responsable
del producto para las siguientes pruebas.

Configuración actual:

- Formato vertical de 1080 x 1920 píxeles.
- Frecuencia de 30 FPS.
- Seis escenas consecutivas de seis segundos.
- Cuatro recursos de video.
- Dos recursos de imagen.
- Textos superpuestos.
- Dos recursos musicales disponibles para las pruebas de audio.

Conservar el registro histórico de la validación realizada
con la composición original de 32 segundos.

La composición ampliada de 36 segundos fue utilizada
para validar la reproducción audiovisual integrada.

Se comprobó manualmente:

- Reproducción sincronizada de videos, imágenes y textos.
- Reproducción simultánea de pistas musicales.
- Reproducción del audio original de video.
- Pausa, reanudación y desplazamiento temporal.
- Reproducción en el editor y pantalla completa.
- Control independiente del volumen de las fuentes.
- Silenciamiento y reactivación de pistas.
- Persistencia de los cambios de volumen.
- Finalización de la reproducción.

El responsable del producto confirmó el funcionamiento
correcto de las operaciones comprobadas.

Un recurso vertical de video de 2160 x 3840 píxeles
presentó reproducción entrecortada. Una copia optimizada
a 1080 x 1920 permitió reproducirlo correctamente.

El original se conservó sin modificaciones.

La prueba cambió tanto la resolución como las características
de codificación. No permite atribuir el problema exclusivamente
a la resolución ni establecer un límite general de reproducción.

La calidad de previsualización no debe determinar la calidad
del resultado exportado. Evaluar posteriormente representaciones
multimedia optimizadas conforme a RNF-16, RNF-18 y RN-46.

La propuesta queda registrada en PB-021.

#### Implementación y cierre de la unidad 11.8

Componentes incorporados:

- `composition-media-playback.ts`: utilidades multimedia compartidas.
- `composition-audio-playback.ts`: evaluación de objetivos de audio.
- `composition-audio-mixer.ts`: mezclador compartido mediante Web Audio API.
- `composition-audio-controller.ts`: control de sesiones de audio.
- `use-composition-audio-playback.ts`: integración con el reloj de composición.
- `composition-video-audio.ts`: integración del audio original de video.

La reproducción reutiliza los tiempos y propiedades definidos
en el documento de composición.

Las sesiones multimedia se gestionan individualmente y
comparten el sistema de mezcla audiovisual.

No se incorporaron dependencias adicionales ni se modificó
la selección de HyperFrames como motor de renderizado.

Evidencia:

- `7a28ebd`: estrategia técnica de audio.
- `65098a3`: utilidades de sincronización.
- `782ce9b`: mezclador compartido.
- `73b1b72`: controlador de audio sincronizado.
- `0240b39`: integración de pistas de audio.
- `a55cfd8`: integración del audio original de video.

Validaciones específicas finales:

- Prettier, ESLint y TypeScript aprobados.
- 674/674 pruebas aprobadas en ocho archivos.
- Comprobaciones Git aprobadas.
- Validación manual con composición audiovisual real aprobada.

No se ejecutó una nueva validación integral del monorepositorio.

La fidelidad frente a HyperFrames, el rendimiento en diferentes
equipos y la calidad del render definitivo todavía no están
acreditados por estas comprobaciones.

Unidad 11.8 completada. Continuar con la unidad 11.9.

#### Avance consolidado de las unidades 11.9 a 11.12

- `d8786ca`: representación sincronizada de subtítulos.
- `b8452bf`: pausa al ocultar el editor.
- `be824cf`: eliminación de evaluaciones redundantes.
- `eb432bd`: liberación de sesiones multimedia retiradas.

Las validaciones específicas de robustez aprobaron 689 pruebas
en ocho archivos.

La comparación experimental con HyperFrames confirmó la
correspondencia audiovisual de una composición representativa.

Los 47 estados temporales y los 21 clips fueron verificados.
El SSIM de los 18 fotogramas comparados superó el umbral
provisional de 0,95.

La validación de audio mediante una referencia independiente
y la revisión manual fueron aprobadas.

Consultar [fidelidad de HyperFrames](integrations/hyperframes.md)
para metodología, resultados, tolerancias y limitaciones.

La validación integral del 20/12/2026 concluyó correctamente.

#### Decisión sobre autonomía de motores

El funcionamiento completamente sin conexión no es un
requisito del MVP local.

Se autorizan las descargas, instalaciones y actualizaciones
gratuitas necesarias de motores autorizados.

Se conserva la autorización expresa para generar cargos,
sustituir motores y transmitir datos del usuario o proyecto
a terceros.

Las actualizaciones se aplicarán fuera de trabajos activos
y deberán preservar la compatibilidad y el registro de versiones.

Consultar ADR-006, ADR-007 y RN-22/RN-27.

No se implementó un gestor automático de actualizaciones
durante esta issue.

### Issue #20 — Narración y subtítulos

Rama funcional: `feature/narration-subtitles`.

Criterios de aceptación:

- [ ] Importar o generar narraciones.
- [ ] Integrar transcripción con marcas temporales por palabra.
- [ ] Reutilizar la segmentación semántica validada en la POC.
- [ ] Permitir editar texto, tiempos y estilos.
- [ ] Reutilizar resultados compatibles y admitir contenido importado sin IA.

Plan interno inicial:

- [x] 12.1 — Arquitectura, evaluación y planificación técnica.
  - [x] 12.1.1 — Continuidad y preparación.
  - [x] 12.1.2 — Evaluación incremental de motores conforme a PB-018.
  - [x] 12.1.3 — Definición de estrategia de integración.
- [x] 12.2 — Contratos de narración y transcripción.
  - [x] 12.2.1 — Contratos de perfiles vocales y síntesis.
  - [x] 12.2.2 — Contratos de transcripción y segmentación.
  - [x] 12.2.3 — Contratos de ejecución y resultados.
- [x] 12.3 — Integración del motor de generación de voz.
  - [x] 12.3.1 — Catálogo vocal y resolución de referencias.
  - [x] 12.3.2 — Runtime local y script de síntesis.
  - [x] 12.3.3 — Adaptador, ejecución controlada y pruebas unitarias.
  - [x] 12.3.4 — Validación acotada con el motor real.
- [x] 12.4 — Integración del motor de transcripción.
  - [x] 12.4.1 — Verificación local del motor y comparación de métodos.
  - [x] 12.4.2 — Normalización temporal e interpretación de resultados.
  - [x] 12.4.3 — Adaptador, ejecución controlada y pruebas.
  - [x] 12.4.4 — Configuración e integración con NestJS.
  - [x] 12.4.5 — Transcripción real y regresión de la API.
- [x] 12.5 — Segmentación semántica de subtítulos.
- [x] 12.6 — Integración con recursos y composiciones.
- [x] 12.7 — Controles de generación y edición.
  - [x] 12.7.1 — Coordinación de operaciones de narración y subtítulos.
  - [x] 12.7.2 — Inicio, consulta y cancelación por HTTP.
  - [x] 12.7.3 — Catálogo de voces y consulta de resultados por producción.
  - [x] 12.7.4 — Cliente web de la API de narración.
  - [x] 12.7.5 — Seguimiento de operaciones con TanStack Query.
  - [x] 12.7.6 — Panel de narración, generación encadenada e inserción con reintento.
  - [x] 12.7.7 — Contador, ampliación con confirmación y simplificación del panel.
  - [x] 12.7.8 — Corrección individual del texto con conservación de tiempos.
  - [x] 12.7.9 - División vinculada desde un bloque de subtítulos.
  - [x] 12.7.10 - Selector único de pausas.
  - [x] 12.7.11 - Orden predeterminado y agrupación visual de pistas.
  - [x] 12.7.12 - Arrastre bidireccional de narración y subtítulos vinculados.
  - [x] 12.7.13 - Detección y reparación de desajustes de sincronización.
  - [x] 12.7.14 - Controles de estilo de subtítulos.
- [x] 12.8 - Reutilización de resultados compatibles.
  - [x] 12.8.1 — Verificación interna de candidatos de narración.
  - [x] 12.8.2 — Pruebas de integración del verificador con PostgreSQL y almacenamiento local.
  - [x] 12.8.3 — Resolución de la clave esperada a partir de la solicitud y configuración vigente.
  - [x] 12.8.4 — Integración de la resolución y verificación con las operaciones de narración.
  - [x] 12.8.5 — Reutilización por HTTP y pruebas E2E.
  - [x] 12.8.6 — Reutilización desde el editor.
  - 12.8.7 — Contratos A y C.1 implementados y validados; integración de regeneración postergada a PB-031.
  - [x] 12.8.8 - Validación funcional de reutilización explícita; regeneración postergada a PB-031.
- [x] 12.9 - Validación automatizada y pruebas reales.
- [x] 12.10 — Documentación, integración y cierre.

#### Punto de partida técnico

El modelo común ya dispone de:

- Pistas de audio con propósito NARRATION.
- Clips con referencias a recursos, recortes y ganancia.
- Pistas de subtítulos con propiedades visuales.
- Bloques y palabras con marcas temporales.
- Evaluación temporal y reproducción audiovisual sincronizadas.

Reutilizar estos contratos y capacidades siempre que sea posible.

La POC proporciona implementaciones experimentales de síntesis,
transcripción, normalización temporal y segmentación semántica.

Selecciones técnicas vigentes:

- ADR-002: Qwen3-TTS-12Hz-0.6B-Base.
- ADR-003: Whisper.cpp, modelo Small multilingüe.

Evaluar alternativas concretas antes de consolidar sus adaptadores.
No repetir la POC general ni sustituir motores sin autorización.

Las referencias vocales utilizadas durante la POC permanecen
limitadas a evaluación privada mientras no se verifiquen
sus permisos de reutilización comercial.

Conservar la política de autonomía de motores aprobada
durante la issue #19.

El plan es inicial y podrá ajustarse conforme a las necesidades
técnicas comprobadas, sin modificar el alcance oficial.

#### Resultado de la evaluación incremental de motores

Fecha: 21/12/2026.

Se conserva Qwen3-TTS-12Hz-0.6B-Base como motor principal
de síntesis de voz conforme a ADR-002.

Pocket TTS fue evaluado mediante su ejecutable nativo
para Windows, versión efectiva 3.3.0, distribuido en
la publicación etiquetada como v4.0.1.

Se comprobó su funcionamiento con la voz predeterminada
Lola y las referencias sintéticas Valentina V2 y Alejandro V1.

En una comparación corta con la misma referencia masculina
y el mismo texto se registraron los siguientes resultados:

| Métrica | Pocket TTS | Qwen3-TTS |
| --- | ---: | ---: |
| Duración del archivo WAV | 5,64 s | 4,96 s |
| Tiempo interno de generación | 1,70 s | 43,84 s |
| Tiempo externo registrado | 3,31 s | 58,22 s |

El tiempo externo de Qwen incluye la normalización de audio.
El de Pocket no la incluye. Los tiempos internos también
responden a distintas definiciones de cada motor.

La evaluación auditiva confirmó la superioridad de Qwen
en naturalidad, pronunciación y fidelidad vocal.

Pocket presenta un rendimiento prometedor, pero mostró
irregularidades perceptibles en la referencia femenina
y algunas imprecisiones fonéticas en la masculina.

No se incorpora un segundo motor de narración dentro
de la issue #20.

Se conserva Whisper.cpp Small multilingüe conforme a
ADR-003, con DTW como método predeterminado y el método
convencional como alternativa.

Faster Whisper y WhisperX fueron revisados documentalmente.
No se ejecutaron nuevos benchmarks de transcripción.
Se mantiene la selección existente por su evidencia previa
y para evitar repetir la POC general.

VoxCPM2 continúa como candidato para el diseño de voces.
Los permisos de reutilización comercial de las referencias
experimentales permanecen pendientes de verificación.

Consultar ADR-002, ADR-003, PB-018 y la bitácora.

#### Estrategia de integración de narración y subtítulos

Fecha: 21/12/2026.

La implementación se realizará conforme a ADR-002,
ADR-003 y ADR-006, manteniendo el monolito modular.

##### Responsabilidades

- Definir contratos compartidos mediante Zod.
- Concentrar la coordinación de narración y transcripción
  en un módulo funcional acotado de la API.
- Separar casos de uso, puertos y adaptadores de motores.
- Reutilizar Projects, Productions y Resources.
- Mantener los motores independientes de React y del
  modelo común de composición.
- Conservar la POC original sin modificaciones.

##### Síntesis de voz

Utilizar Qwen3-TTS-12Hz-0.6B-Base mediante un adaptador
local ejecutado desde NestJS.

Partir de los parámetros validados en ADR-002.

Preparar una implementación propia para la aplicación,
revisando el código experimental antes de reutilizarlo.

Generar archivos WAV e inspeccionar sus metadatos reales.
Aplicar la normalización sonora validada en la POC.

Mantener referencias y perfiles vocales versionados,
con procedencia, integridad y permisos de uso.

Las referencias experimentales con permisos pendientes
solo podrán utilizarse para evaluación privada.

Inicialmente ejecutar el motor por operación.
Evaluar posteriormente la conservación del modelo
en memoria cuando exista una ventaja comprobada.

##### Transcripción y segmentación

Utilizar Whisper.cpp Small multilingüe con DTW como
método predeterminado y convencional como alternativa.

Admitir narraciones generadas y recursos de audio
importados compatibles.

Reutilizar y validar la normalización de tiempos
y la segmentación semántica de la POC.

Conservar palabras y marcas temporales independientes
del estilo visual.

Mantener una segmentación común de longitud variable
para composición y exportación SRT.

No utilizar agrupaciones fijas como política automática.

##### Recursos y composición

Reutilizar MediaAssetsService, los adaptadores de
almacenamiento y la inspección multimedia existentes.

El contrato y la persistencia actuales únicamente
admiten el origen IMPORTED.

Incorporar GENERATED en la unidad 12.6 mediante
una ampliación compatible del contrato, dominio y
persistencia, incluyendo una nueva migración.

Distinguir archivos generados de importaciones externas
y registrar su procedencia.

No representar un resultado generado como importado
para evitar modificar el contrato existente.

Utilizar pistas AUDIO con propósito NARRATION y
pistas SUBTITLE para la incorporación al documento.

Transformar las marcas temporales del audio original
a tiempos globales de composición y tiempos relativos
al bloque de subtítulos conforme al contrato existente.

Respetar los recortes del audio y los límites temporales.
No extender ni recortar automáticamente la composición
sin una decisión explícita.

Aplicar los resultados mediante los mecanismos existentes
de guardado y control de revisión del borrador.

Conservar las modificaciones manuales y evitar
sobrescrituras silenciosas ante una regeneración.

##### Ejecución y disponibilidad

Ejecutar operaciones pesadas de forma asíncrona.
Aceptar los trabajos mediante HTTP 202 y permitir
consultar su estado sin bloquear el editor.

Mantener inicialmente una sola operación pesada activa
de narración o transcripción.

Utilizar un coordinador local acotado, sin introducir
todavía el sistema general de trabajos persistentes
correspondiente a la issue #21.

Gestionar estados, errores, aislamiento temporal,
límites y limpieza de resultados incompletos.

Verificar la terminación de los procesos antes de
liberar sus recursos ante una cancelación.

Las operaciones activas no se recuperarán
automáticamente después de reiniciar la aplicación.

Permitir la descarga, instalación y actualización
gratuita de componentes de los motores autorizados,
fuera de operaciones activas.

No exigir el funcionamiento sin conexión como
restricción general del producto.

No sustituir motores, generar cargos ni transmitir
datos del usuario o proyecto a terceros sin autorización.

##### Reutilización

Conservar los resultados válidos independientemente
del estado transitorio de una operación.

Registrar entradas, parámetros efectivos, versiones,
identidad de referencia, integridad y procedencia.

Reutilizar resultados compatibles según RN-19 a RN-21.

Los cambios visuales de subtítulos no invalidarán
la narración ni la transcripción compatible.

Permitir regenerar narración y subtítulos por separado.

No implementar una caché global ni deduplicación
automática entre proyectos.

##### Validación

Incorporar pruebas de contratos, casos de uso y
adaptadores simulados antes de ejecutar pruebas reales.

Comprobar audio generado, palabras, tiempos, bloques,
recortes, recursos, conflictos de revisión, reutilización
y reproducción sincronizada en el editor existente.

Validar errores, faltantes de motores y referencias
sin depender de servicios de pago.

Realizar una prueba integral con recursos reales
durante la unidad 12.9.

#### Contratos de narración y subtítulos implementados

Fecha: 21/12/2026.

| Unidad | Commit | Pruebas nuevas | Total de Contracts |
| --- | --- | ---: | ---: |
| 12.2.1 | 77614ff | 44 | 1171 |
| 12.2.2 | 71185a7 | 57 | 1228 |
| 12.2.3 | cd5f3a3 | 68 | 1296 |

Los esquemas se encuentran en `packages/contracts/src/narration/`
y se exportan desde `@kinetik/contracts`.

- Identidades vocales versionadas, referencias con checksum,
  procedencia y permisos de uso.
- Síntesis de voz, parámetros efectivos e inspección del audio.
- Transcripción con intervalos por palabra, advertencias,
  identidad de origen y del modelo, español y DTW predeterminados.
- Segmentación con cobertura completa del texto, orden y tiempos.
- Solicitudes independientes de síntesis y generación de subtítulos,
  con selección explícita de un resultado para reutilizar.
- Estados PENDING, RUNNING, CANCELLING, SUCCEEDED, FAILED y CANCELLED.
- Etapas de procesamiento sin porcentajes inventados.
- Resultados separados del estado de una operación, preparados
  para su persistencia posterior y una clave de compatibilidad SHA-256.

La síntesis admite inicialmente hasta 10.000 caracteres por
solicitud y salida WAV. Los audios sin palabras reconocidas
requieren tratamiento explícito durante la integración.

Las referencias de voz experimental continúan limitadas a
evaluación privada mientras no se acrediten sus permisos.

Los contratos no ejecutan motores, no verifican archivos ni
licencias por sí mismos y no implementan persistencia,
cancelación efectiva ni cálculo de compatibilidad.

#### Indicadores de generación y renderizado

La unidad 12.7 incorpora los indicadores acotados a narración y
subtítulos (PB-022), con etapas reales, tiempo transcurrido,
estado final y cancelación cuando esté disponible.

Mantener la edición disponible durante el procesamiento,
respetando el límite de una operación pesada simultánea.

Mostrar porcentajes únicamente cuando exista progreso medible.
En caso contrario, utilizar un indicador indeterminado.

La evolución a seguimiento general de trabajos, renderizado y
lotes se realizará según la issue #21 y el roadmap posterior,
sin anticipar toda esa infraestructura en la issue #20.

### Issue #21 — Versiones y trabajos de renderizado

La API guarda la versión del borrador, el trabajo y las reservas de archivos en una transacción. PostgreSQL limita los renders activos a uno. En la instancia local de la API, la narración y el render comparten el mismo turno. Al iniciar, un trabajo activo mantiene ocupado ese turno hasta que se resuelva su estado.

Migración CreateRenderJobs1798468800000 aplicada correctamente en las bases locales de pruebas y de desarrollo. El coordinador y las rutas de generación, consulta y cancelación quedaron implementados y validados con motores simulados. Pasaron 919 pruebas unitarias en 44 archivos y 362 E2E en 13 archivos, además de Prettier, ESLint y TypeScript. La API rechaza la generación con 503 mientras el motor no esté disponible. La #22 conectará el motor real, verificará las salidas y la detención de procesos, y conservará los resultados por intento. El reintento de una revisión guardada sin cambios reutiliza su versión y crea otro trabajo. La selección explícita de versiones históricas tras modificar el borrador no está expuesta por HTTP.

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

### Validación específica de la unidad 12.4

Fecha de cierre 22/12/2026.

| Commit | Implementación |
| --- | --- |
| `65b41c8` | Normalización temporal |
| `1adfae9` | Interpretación de JSON y reconstrucción DTW |
| `95798a1` | Ejecutor compartido de procesos locales |
| `62deb1a` | Protección ante terminación no confirmada |
| `f1f2b06` | Adaptador de transcripción e integridad del audio |
| `d1b5cc7` | Runtime local de Whisper.cpp |
| `1954fd7` | Integración con NestJS |

#### Regresión automatizada

| Suite | Resultado |
| --- | ---: |
| API unitarias | 695/695 |
| API E2E | 271/271 |
| Python Qwen | 17/17 |
| Total ejecutado | 983/983 |

Se incorporaron 215 pruebas unitarias TypeScript.

Prettier, ESLint, TypeScript y compilación NestJS aprobados.
POC intacta respecto de v0.1.0.

Contracts, Web y POC conservan sus últimas validaciones.

#### Transcripción real

Audio generado previamente con Qwen3-TTS y Valentina V2.
Duración de 7280 ms. Entrada PCM16 mono a 24000 Hz.
Conversión temporal mediante FFmpeg a PCM16 mono y 16000 Hz.

Whisper.cpp 1.9.6, modelo Small multilingüe, CPU y ocho hilos.

| Métrica | DTW | Convencional |
| --- | ---: | ---: |
| Procesamiento | 4,97 s | 4,16 s |
| Palabras | 17 | 17 |
| Inicio | 280 ms | 0 ms |
| Final | 7280 ms | 7280 ms |
| Advertencias | 1 | 2 |

Transcripción adicional mediante NestJS en 4,80 s.

- DTW como método predeterminado.
- Método convencional disponible explícitamente.
- Coincidencia textual entre ambos métodos.
- Integridad SHA-256 del audio y modelo verificada.
- Contratos y limpieza de temporales aprobados.
- Registro simultáneo de Qwen y Whisper verificado.

#### Limitaciones pendientes

- Posibles errores ortográficos del reconocimiento.
- Diferencias entre el guion original y el texto reconocido.
- Validación auditiva y visual de sincronización en el editor.
- Evaluación con narraciones extensas.
- Segmentación semántica implementada en dcc0f52.
- Persistencia, endpoints y controles web pendientes.

### Validación específica de la unidad 12.3

Fecha: 21/12/2026.

| Unidad | Commit | Resultado |
| --- | --- | --- |
| 12.3.1 | `3653a44` | Catálogo vocal |
| 12.3.2 | `0a0b861` | Runtime Python |
| 12.3.3-A | `3d99559` | Adaptador Qwen |
| 12.3.3-B | `4c99652` | Ejecución controlada |
| 12.3.3-B | `e73e4b7` | Integración NestJS |
| 12.3.4 | Validación local | Generación real aprobada |

#### Pruebas automatizadas

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 1296 |
| API unitarias | 480 |
| API E2E | 271 |
| Web | 1528 |
| Runtime Python | 17 |
| Total aplicación | 3592 |
| POC | 188 |
| Total acumulado | 3780 |

Regresión ejecutada en esta unidad: 768/768.
Se incorporaron 83 pruebas TypeScript y 17 Python.
Prettier, ESLint, TypeScript y compilación aprobados.
POC intacta respecto de v0.1.0.

Contracts, Web y POC conservan sus últimas validaciones.

#### Generación real con Valentina V2

| Métrica | Resultado |
| --- | ---: |
| Caracteres | 116 |
| Procesamiento | 68,18 s |
| Duración | 7,28 s |
| RTF | 9,37 |
| Tamaño | 341,3 KiB |
| Sonoridad integrada | -15,8 LUFS |
| Pico real | -1,5 dBTP |
| Rango de sonoridad | 3,9 LU |

WAV PCM 16 bits, mono, 24000 Hz.
Contrato, SHA-256 y FFprobe aprobados.
Evaluación auditiva manual satisfactoria en entonación,
fluidez y claridad de pronunciación.

#### Limitaciones pendientes

- Referencias restringidas a evaluación privada.
- Validar narraciones largas y timeout de 600 segundos.
- Evaluar reutilización del modelo en memoria según PB-018.
- Verificar cancelación durante síntesis real y en CI.
- Sin límite estricto de memoria RAM.
- Pruebas Python independientes de pnpm.
- Persistencia, endpoints y controles web pendientes.
- Indicadores de progreso previstos en 12.7 según PB-022.

### Validación específica de la unidad 12.2

Fecha: 21/12/2026. Commit verificado: `cd5f3a3`.

- Contracts: 1296/1296 pruebas aprobadas en 24 archivos.
- 169 pruebas nuevas respecto de la issue #19.
- Prettier, ESLint, TypeScript y compilación: aprobados.
- Comprobaciones Git: aprobadas.
- Integridad del directorio poc/ respecto de v0.1.0: aprobada.

No se repitieron las suites de API, Web y POC en esta unidad.
El inventario acumulado actual es de 3492 pruebas de aplicación
y 3680 incluyendo las 188 de la POC anteriormente validadas.

### Validación integral de la issue #19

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

### Validación web histórica de la issue #18

Validación ejecutada el 18 de diciembre de 2026.

- 1296 pruebas aprobadas de 1296.
- 33 archivos de pruebas aprobados.
- 462 pruebas de EditorWorkspace.
- Formato, análisis estático, tipado y compilación aprobados.

Las comprobaciones manuales confirmaron los perfiles, las restricciones, el sombreado y el reordenamiento global de capas.

### Validación integral de la issue #18

Ejecutada el 18/12/2026 sobre `4f98b06`.

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 1016 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 1296 |
| Total de la aplicación | 2980 |

- `validate:contracts`: aprobado.
- `validate:api`: aprobado.
- `validate:web`: aprobado.
- `git:check:poc`: aprobado.
- `git:check`: aprobado.
- Directorio de trabajo limpio al finalizar.

El registro final confirma directamente las 1296 pruebas web. El inventario de Contracts procede de la validación específica de perfiles y el de API de los registros anteriores.

La POC permanece intacta. Sus pruebas no se ejecutaron nuevamente.

La compilación web registró 971,45 kB de JavaScript minificado y 289,64 kB comprimidos mediante gzip. El CSS alcanzó 305,84 kB y 57,82 kB comprimidos. La advertencia de tamaño del bundle continúa como deuda técnica, sin impedir la compilación.

Cierre verificado el 18/12/2026:

- Pull Request #33 integrado.
- Commit documental: `b310468`.
- Commit de integración: `ff64f322d6a2e36b721d7c1e7a693b3cf0febce0`.
- CI del Pull Request: aprobada, ejecución 50292875550.
- CI posterior al merge: aprobada, ejecución 50294010913.
- Issue #18 cerrada.
- Rama feature/safe-area-tools eliminada local y remotamente.

Referencias:

- https://github.com/gastongiorgio/kinetik/pull/33
- https://github.com/gastongiorgio/kinetik/actions/runs/50292875550
- https://github.com/gastongiorgio/kinetik/actions/runs/50294010913

La evidencia de cierre no implica una nueva ejecución local de las suites.

### Validación integral de la issue #17

Ejecutada el 16 de diciembre de 2026 sobre el commit `f58bcb2`.

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 900 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 1140 |
| Total de la aplicación | 2708 |

- `validate:contracts`: aprobado.
- `validate:api`: aprobado.
- `validate:web`: aprobado.
- `git:check:poc`: aprobado.
- Integridad del diff de la rama: aprobada.
- Directorio de trabajo limpio al finalizar.

El registro final confirma directamente las 1140 pruebas web. Los demás recuentos corresponden al inventario acumulado.

La POC permanece intacta respecto de v0.1.0. Sus pruebas no se ejecutaron nuevamente.

La issue #17 fue integrada mediante el PR #31, commit `fd20592`. La CI de la base `f57f3fd` fue aprobada en la ejecución 49948846981.

### Validación integral de la issue #16

Ejecutada el 15 de diciembre de 2026 sobre el commit funcional `53bb688`.

| Suite | Inventario acumulado |
| --- | ---: |
| Contracts | 890 |
| API unitarias | 397 |
| API E2E | 271 |
| Web | 724 |
| Total de la aplicación | 2282 |

Resultado del procedimiento:

- `validate:contracts`: aprobado.
- `validate:api`: aprobado.
- `validate:web`: aprobado.
- `git:check:poc`: aprobado.
- `git:check`: aprobado.
- Duración total registrada: 00:02:04.
- Directorio de trabajo limpio al finalizar.

El registro final disponible confirma las 724 pruebas web y la finalización satisfactoria del procedimiento completo. Los recuentos de Contracts y API corresponden al inventario acumulado de las validaciones anteriores; sus resúmenes individuales no están incluidos en el extracto final de terminal.

La POC permanece intacta respecto de v0.1.0. Sus 188 pruebas previamente validadas o inventariadas no fueron ejecutadas nuevamente en esta validación de aplicación.

La CI del PR #30 fue aprobada en la ejecución 49533689856. La CI posterior al merge fue aprobada en la ejecución 49534269999. La issue #16 está cerrada.

### Validación integral histórica de la issue #15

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

- El bundle JavaScript supera el umbral de advertencia de Vite de 500 kB; medición del 15/12/2026: 866,83 kB minificados y 261,15 kB comprimidos con gzip. El CSS alcanza 289,36 kB y 55,28 kB con gzip. La compilación finalizó correctamente.
- La optimización mediante división de código se evaluará en una unidad apropiada, sin ocultar la advertencia.
- Evaluar posteriormente la reducción de subconjuntos tipográficos distribuidos y su carga diferida, según los alfabetos admitidos y las necesidades reales.
- La fidelidad tipográfica se comprobó visualmente en la composición representativa; falta una evaluación universal de estilos y tipografías.
- La correspondencia visual y temporal con HyperFrames está validada para la composición representativa; no se garantiza equivalencia universal.
- La reproducción y mezcla de audio superaron la comparación experimental; la integración del render definitivo permanece pendiente.
- No existe todavía renderizado ni exportación desde el flujo web.
- No existe todavía producción por lotes en la aplicación.
- Las miniaturas reales de composiciones y videos están pendientes.
- Repetir la comprobación visual del arrastre con escenas y páginas que tengan contenido distinguible.
- La reducción de la duración total se restringe cuando dejaría elementos globales fuera de los límites del contenido.
- La interacción táctil de reordenamiento y el historial de deshacer y rehacer quedan pendientes.
- Las operaciones de actualización de proyectos y recursos están pendientes.
- La validación móvil integral está pendiente.
- La comprobación sonora del volumen y la representación temporal de subtítulos existentes fueron aprobadas.
- El rediseño de la paleta del tema claro está registrado en el Product Backlog.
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

La issue #21 se integró en main mediante el PR #36 (e275b3b).

La rama feature/multimedia-generation parte de ese commit.
La API comprueba la versión y las reservas del trabajo, calcula la duración y los fotogramas y copia los recursos activos a un directorio temporal por intento. Verifica tamaño y SHA-256 durante la copia. Pasaron Prettier, ESLint, TypeScript y las pruebas seleccionadas de API (193 unitarias y 41 E2E).

Los adaptadores pasaron Prettier, ESLint, TypeScript y 168 pruebas unitarias seleccionadas. La prueba local independiente generó un MP4 H.264/AAC de 360 × 640 a 30 fps (60 fotogramas, 2 s). Se comprobó el cambio de escena, el resaltado de palabras y el tono entre 250 y 1750 ms.

La API integra el motor local con los trabajos persistentes. El 28/12/2026 pasaron Prettier, ESLint, TypeScript, 938 pruebas unitarias (47 archivos) y 363 E2E (13 archivos). Una prueba E2E explícita con recursos sintéticos generó por HTTP un MP4 H.264/AAC de 1080 × 1920, 30 fps, 60 fotogramas, 2 s y 814123 bytes. Se verificaron el cambio de imagen a video, texto, karaoke y audio de prueba, además de la integridad por SHA-256, la cancelación de un segundo intento y la conservación del primero. La evidencia no sustituye la prueba de un reel con voz real prevista en #24.

Cada intento conserva su MP4 y manifiesto de integridad en el almacenamiento gestionado, fuera de la biblioteca. Solo el estado COMPLETED habilita su uso como resultado válido. Ante una terminación no confirmada se preservan las reservas y recursos temporales. El motor se habilita configurando las cuatro rutas absolutas documentadas en apps/api/README.md. La reproducción, confirmación, rechazo y exportación desde la interfaz corresponden a #23.

La issue #22 se integró mediante el PR #37 (fc2f0aa). En la rama feature/production-review-export se incorporó la API de revisión y exportación. La migración AddRenderReviews1798555200000 añade decisión creativa, notas y fecha por trabajo completado. GET /productions/:id/render-jobs consulta el historial; GET /jobs/:id/result reproduce el MP4 con rangos; PUT /jobs/:id/review confirma o rechaza; GET /jobs/:id/export descarga el resultado exacto aprobado tras verificar SHA-256. Los trabajos incompletos, los archivos ausentes y los resultados no aprobados se tratan explícitamente. La revisión no modifica la versión ni el MP4. La migración no se revierte si contiene revisiones.

El 29/12/2026 pasaron Prettier, ESLint, TypeScript, 1375 pruebas de contratos (26 archivos), 938 unitarias de API (47 archivos), la migración en la base de pruebas y 364 E2E (13 archivos), incluida generación Full HD real, reproducción y exportación mediante rangos, cancelación y conservación del resultado anterior.

La integración web incorpora Generar video y Resultados en la barra superior, seguimiento del trabajo y cancelación, historial de generaciones, reproducción del MP4, confirmación/rechazo y descarga del resultado aprobado. Se conservan los resultados anteriores y sus referencias. Se verificaron los cinco criterios de aceptación de #23 mediante implementación y pruebas locales; el usuario comprobó generación, reproducción y descarga en VLC. Prettier, ESLint, TypeScript y 1666 pruebas Web en 47 archivos aprobados.

La prueba manual detectó recorte de texto común en el MP4 por sustitución de Arial por otra fuente en el render. Se registran las fuentes locales seleccionadas y sus variantes para conservar las métricas del editor; el proceso de HyperFrames desactiva telemetría mediante su entorno propio. Tras corregirlo pasaron Prettier, ESLint, TypeScript, 940 unitarias de API en 47 archivos y 32 E2E focalizadas del repositorio de borradores, incluida una comprobación del texto Arial completo en el MP4 Full HD real (825997 bytes) y cancelación con conservación del resultado anterior. El usuario confirmó que el texto se ve correctamente. Las 364 E2E integrales de API se ejecutaron antes de esta corrección; CI del PR aún pendiente.

El PR #38 se integró en main (6bf6e1b) el 29/12/2026 con CI aprobado tanto en el PR como en main. La rama de #23 se eliminó.

#### Corrección PB-033 — Edición de subtítulos con cambios de cantidad de palabras

En la rama fix/subtitle-text-editing se incorporó retimeSubtitleWords en Contracts y editLinkedSubtitleText en sync-narration-subtitles.ts. La edición conserva el intervalo exterior de las palabras, mantiene las marcas de coincidencias y redistribuye las del fragmento corregido en milisegundos enteros mediante una estimación proporcional a la longitud. Cuando hace falta, utiliza el intervalo de una palabra vecina; las entradas excepcionalmente largas utilizan anclas de prefijo/sufijo para acotar el coste. Al editar una pista vinculada, actualiza el vínculo en coordenadas del audio de origen, conserva palabras ocultas y la transcripción registrada, y proyecta los bloques de nuevo. No regenera audio ni requiere migraciones, cambios de esquema o rediseño.

Se verificaron 1387 pruebas Contracts (27 archivos), 943 unitarias API (47 archivos) y 641 Web focalizadas (3 archivos), además de Prettier, ESLint y TypeScript de los tres paquetes. Las pruebas cubren cambios de cardinalidad, límites, correcciones previas, guardado/reapertura, movimiento, recorte y división, y el HTML de render para los tres modos. El usuario corrigió manualmente el subtítulo que originó el defecto, generó otra versión del reel, la aprobó y descargó correctamente. El primer render de prueba no sustituye la validación integral de #24. La alineación exacta con el guion y la voz mediante una nueva estimación acústica se mantiene en PB-023; los nuevos tiempos son estimados, no medidas de una nueva transcripción. El CI de la rama de corrección aún debe ejecutarse.

Continuar #27 y #24. El futuro asistente de creación guiada reutilizará el flujo de producción.

PB-029, PB-031 y PB-032 quedan fuera del alcance inmediato.

### Antecedentes técnicos

El adaptador de f649ac1 se registra en NarrationResourcesModule mediante NARRATION_RESULT_REPOSITORY. Así, NarrationModule se puede inicializar sin PostgreSQL para probar los motores por separado. La prueba de inyección utiliza un DataSource simulado. Las seis pruebas de register-narration-result.e2e.test.ts verifican la persistencia y recuperación con audio generado, la aceptación de subtítulos sobre audio importado y el rechazo de síntesis sobre ese audio, checksum incorrecto, audio de otra producción, proyecto archivado e inserción duplicada. Cada prueba usa un punto de restauración dentro de una transacción con esquema aislado.

appendNarrationSubtitles en packages/contracts crea una pista SUBTITLE a partir de un clip AUDIO de propósito NARRATION ya presente. Valida la producción y el archivo de origen, conserva las pistas previas y respeta la duración de la composición. Los bloques usan tiempos globales y las palabras usan tiempos relativos al bloque. Las palabras parcialmente audibles conservan el texto completo y solo se muestran durante su intersección con el clip.

Pasaron Prettier, TypeScript, ESLint, build y 1329 pruebas de Contracts en 25 archivos, incluidas 15 nuevas. La validación posterior de la sincronización se detalla al inicio del documento.

Qwen3-TTS y Whisper.cpp están integrados en NarrationModule.
Ambos motores admiten configuración independiente y opcional.

La síntesis y transcripción reales fueron verificadas mediante
NestJS con configuración temporal y sin modificar el archivo .env.

Mantener Whisper.cpp Small multilingüe y DTW como opción
predeterminada, conservando el método convencional.

Preservar los resultados locales existentes para pruebas posteriores.
No repetir la generación de narraciones cuando exista audio compatible.

Reutilizar componentes y modelos disponibles, sin modificar
la POC ni duplicar pesos descargados innecesariamente.

No incorporar Pocket TTS ni el diseño automático de voces
dentro del alcance funcional de la issue #20.

Mantener la POC original sin modificaciones.

Conservar las tres restricciones de autonomía de motores:
autorización expresa para generar cargos, sustituir motores
o transmitir datos del usuario o proyecto a terceros.

Mantener PB-015, PB-020 y PB-021 postergadas.
Priorizar el historial de deshacer y rehacer antes de
introducir operaciones automáticas de edición.

No adelantar la infraestructura general de trabajos
persistentes correspondiente a la issue #21.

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
