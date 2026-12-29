# Organización conceptual del editor visual

La [distribución aprobada el 24/12/2026](../creation-experience.md) y sus [bocetos](../assets/kinetik-interface.html) guían la evolución del editor.

Esquema funcional de paneles y responsabilidades, no un mockup final. La dirección Graphite Blue se mantiene.

```mermaid
flowchart TB
    subgraph DESKTOP["Escritorio — prioridad del MVP"]
        TOP["Proyecto, formato, guardado, herramientas de visualización y generación"]
        subgraph WORK["Área de edición"]
            direction LR
            LEFT["Recursos, contenido y plantillas"]
            CANVAS["Lienzo, selección y reproducción"]
            RIGHT["Capas y propiedades contextuales"]
        end
        TOP --> CANVAS
        LEFT --> CANVAS
        CANVAS --> RIGHT
        CANVAS --> TIME["Escenas / páginas, capas y pistas"]
    end
    subgraph MOBILE["Adaptación táctil progresiva"]
        MT["Barra compacta"]
        MC["Lienzo con zoom y desplazamiento"]
        MP["Paneles desplegables: recursos y propiedades"]
        MM["Escenas y timeline adaptable"]
        MT --> MC
        MC --> MP
        MC --> MM
    end
```

## Estado de implementación

La estructura compartida de la aplicación contiene navegación lateral, marca enlazada a Inicio, breadcrumb contextual, indicador de conexión y selector de tema.

Projects y Productions disponen de workspaces funcionales para gestionar sus registros.

El contrato compartido de composición ya representa el lienzo, las transformaciones, elementos visuales, páginas, escenas, capas, pistas globales, referencias multimedia y configuración de zonas seguras.

Las coordenadas se expresan en píxeles del lienzo real y los tiempos en milisegundos enteros, independientemente del viewport. La modalidad del documento determina si corresponde presentar páginas estáticas o una organización temporal.

La biblioteca multimedia, la selección persistente de recursos y la edición visual están implementadas. El lienzo permite insertar, seleccionar y transformar elementos compatibles, editar textos y ajustar fondo, dimensiones y zoom. Las herramientas flotantes y las propiedades bajo demanda acompañan la selección.

La integración de borradores, el guardado manual, la protección de cambios y la recuperación de conflictos están implementados.

El panel inferior permite crear, duplicar, eliminar y reordenar escenas y páginas, y conserva una altura configurable. El panel de capas permite selección, orden, duplicación, visibilidad, bloqueo, opacidad y eliminación contextual. Las composiciones temporales disponen de una línea de tiempo multipista editable. La reproducción sincronizada permanece pendiente.

En composiciones temporales, Generar video permite iniciar un trabajo desde el borrador, consultar su progreso y solicitar cancelación. Resultados abre un diálogo centrado con historial a la izquierda, reproducción del archivo generado en el centro y metadatos y estado de revisión a la derecha. La revisión permite rechazar o aprobar y descargar; los resultados previos se conservan. El resultado es independiente del borrador editable.

### Distribución actual

```mermaid
flowchart TB
    NAV["Navegación lateral plegable"]
    TOP["Breadcrumb, conexión y tema"]
    BAR["Nombre, guardado, zona segura, herramientas visuales, Resultados y Generar video"]

    subgraph WORK["Área principal del editor"]
        direction LR
        LEFT["Recursos seleccionados, biblioteca e importación"]
        CENTER["Lienzo proporcional y zoom"]
        RIGHT["Capas y propiedades bajo demanda"]
    end

    STRUCTURE["Panel inferior redimensionable: páginas o línea temporal multipista"]
    TOOLS["Herramientas flotantes: inserción, estilos y tipografía"]

    NAV --- TOP
    TOP --> BAR
    BAR --> CENTER
    LEFT --- CENTER
    CENTER --- RIGHT
    CENTER --- STRUCTURE
    TOOLS -.-> CENTER
```

La navegación mantiene su preferencia de expansión y la posición de sus iconos. Las preferencias visuales no modifican el documento multimedia.

### Organización temporal implementada

```mermaid
flowchart TB
    RULER["Regla temporal y escala"]
    SUBTITLE["Pistas de subtítulos"]
    VISUAL["Pistas visuales: imágenes, videos, textos y formas"]
    SCENES["Fila de escenas: estructura y duración total"]
    AUDIO["Pistas de audio: narración, música y efectos"]
    CONTROLS["Duración total y controles de zoom"]

    RULER --- SUBTITLE
    SUBTITLE --- VISUAL
    VISUAL --- SCENES
    SCENES --- AUDIO
    AUDIO --- CONTROLS
```

Las pistas globales utilizan intervalos absolutos. Las escenas determinan la duración total y no contienen habitualmente los elementos visuales temporales del editor.

La reorganización de pistas y los recortes respetan los límites de composición, los fragmentos disponibles de los recursos y las restricciones de edición.

Los elementos se diferencian mediante colores e iconos. Los controles contextuales mantienen una apariencia discreta y se muestran con mayor contraste durante la interacción.

El diagrama representa la organización funcional de las categorías, no una cantidad fija de pistas.

### Herramientas espaciales implementadas

La barra superior reúne la visibilidad de guías y reglas, la alineación magnética y el acceso al menú general de zona segura.

Las excepciones individuales y las advertencias se presentan en las propiedades contextuales de cada elemento.

El panel derecho conserva su responsabilidad sobre la organización de capas, sin repetir permanentemente la configuración de zona segura.

Las guías y el sombreado se representan sobre el lienzo como ayudas de visualización independientes del documento de composición.

Las reglas espaciales, las medidas de separación y los indicadores de alineación se actualizan durante las interacciones del editor.

### Evolución prevista

La edición directa, las transformaciones y las operaciones estructurales están implementadas en la issue #16. Los controles temporales multipista están implementados en la issue #17. Las zonas seguras operativas y la alineación espacial están implementadas en la issue #18. La reproducción sincronizada, las miniaturas y la fidelidad de render se abordarán conforme a las issues siguientes.

La línea de tiempo incorporará un cabezal de reproducción, desplazamiento temporal de la vista previa y controles de reproducción audiovisual. Las transiciones se podrán gestionar desde la separación entre escenas cuando se implemente esa capacidad.

La automatización y la edición manual compartirán el mismo documento de composición. Las funcionalidades avanzadas se incorporarán progresivamente, sin imponer complejidad innecesaria ni adelantar unidades del roadmap.

La evaluación geométrica de zonas seguras está implementada y validada localmente. Su utilización en generación automática y la fidelidad del resultado exportado deberán verificarse durante la integración del renderizador.

La identidad Graphite Blue y su variante clara Hybrid Studio guían la implementación incremental. La fidelidad definitiva a las referencias se refinará conforme evolucione el editor.

## Propuesta de interacción para narración y subtítulos (12.7.6)

Diseño aprobado el 24/12/2026, de implementación progresiva. Aplica a composiciones temporales. Los controles no deben estrechar el lienzo ni ocultar el cabezal de reproducción.

### Crear desde el panel izquierdo

- Alternar entre Recursos y Narración en el encabezado del panel actual. Mantener el ancho, la altura y los filtros de Recursos. Conservar el guion y la selección de voz de la producción al cambiar de pestaña durante la sesión. En pantallas pequeñas, usar un panel desplegable.
- Mostrar el guion con contador y el selector de voz. Mantener la evaluación privada sin un aviso fijo debajo de la voz. No pedir elegir una finalidad sin voces comerciales disponibles. Mantener los controles de autorización de la API. Si falta una voz, ofrecer importar audio.
- Evolución prevista en PB-024. Entre Guion y Voz, ofrecer «Estilo de narración» con selección automática y ajuste opcional cuando el montaje admita perfiles. Agrupar los ajustes personalizados con el perfil.
- Dentro de Estilo de subtítulos, antes de la tipografía, mostrar Tipo de subtítulo: Clásico, Karaoke o Palabra por palabra. Actualizar la muestra y mostrar el color de resaltado con el selector cromático compartido solo para karaoke. Aplicar al reel al seleccionar, sin regenerar voz ni transcripción. Las frases sin tiempos compatibles permanecen completas. La galería y el resto de animaciones quedan en PB-029.
- Activar Subtítulos por defecto. La acción principal es «Generar voz y subtítulos». Si se desactiva, cambia a «Generar voz». Mostrar una opción de escucha previa solo cuando exista una muestra autorizada para ese perfil y versión.
- Al escribir un guion, mostrar u ocultar las tres secciones juntas según «Incluir subtítulos», conservando sus valores y los bloques existentes. Al transcribir audio importado, mostrar las tres. Usar secciones plegadas con el mismo diseño y sin párrafos de ayuda permanentes. El orden es «Estilo de subtítulos», «Pausas» e «Inicio». Conservar los mensajes de progreso, error y recuperación cuando correspondan.
- El estilo se configura desde Narración antes o después de generar y se comparte entre todas las pistas de subtítulos de la producción. La edición del texto y la división permanecen en el menú contextual.
- «Estilo de subtítulos» conserva la muestra, la familia, el tamaño y el color. Los reels y las historias nuevos reciben su perfil orgánico. La primera inserción con zona activa se centra dentro de los márgenes, cerca del borde inferior. Las siguientes heredan el estilo compartido.
- Con la reproducción pausada, seleccionar una frase permite mover y redimensionar todas las pistas de subtítulos. Las esquinas escalan el texto. El recuadro azul, los tiradores circulares blancos y los tiradores laterales alargados son los mismos que utiliza el texto común. Al cruzar la zona segura se muestra una advertencia independiente del recuadro y se ofrece «Reubicar». Escape cancela el gesto. La operación no cambia tiempos, palabras ni enlaces de narración.
- En «Inicio» ofrecer «Primer espacio libre» como ubicación inicial y «Desde el cabezal» para respetar un instante exacto. Capturar la posición al iniciar la solicitud. No seguir el cabezal durante la generación.
- Ofrecer «Usar audio existente» sin exigir un guion ni elegir una voz. Desde el menú de un audio de la biblioteca, «Usar como narración» abre el mismo flujo con el recurso seleccionado. Si ya hay un clip de narración seleccionado, generar sus subtítulos sin duplicar la voz. Mantener independiente la inserción de música.

### Generar y colocar

Una acción inicia la síntesis, obtiene el audio y, si corresponde, solicita la transcripción y segmentación. Esperar el resultado de cada paso antes de iniciar el siguiente. Insertar voz y subtítulos vinculados como un cambio del borrador actual, sin guardar automáticamente ni sobrescribir las ediciones hechas durante la espera.

Mostrar la etapa real, el tiempo transcurrido y la cancelación en el panel. Al volver a Recursos, conservar un indicador compacto en la pestaña Narración. No mostrar porcentajes estimados. Solicitar cancelación detiene el encadenamiento. Distinguir «Cancelando» de «Cancelado» y respetar el guardado final. Un error de consulta permite volver a consultar la misma operación.

- Al finalizar, comprobar la producción de origen y el borrador vigente. Si el usuario cambió de producción, conservar el resultado en su historial sin modificar la producción abierta.
- Buscar un intervalo continuo libre de otras narraciones habilitadas. Respetar el tiempo elegido y los silencios del archivo. No vincular la voz al inicio de escena ni mover recursos visuales o música. La planificación contextual de pausas pertenece a PB-024.
- Si el audio no cabe, conservarlo en el historial. Para un inicio explícito, mostrar cuánto tiempo falta y ofrecer «Buscar espacio libre». Si no hay un intervalo suficiente, conservar el borrador sin truncar la voz ni alargar escenas automáticamente.
- Si se generó la voz pero falló la transcripción, ofrecer «Reintentar subtítulos» o «Insertar solo voz». El reintento usa el audio existente. Si no se detectó voz, explicar el resultado y permitir elegir otro audio.

### Volver a generar (diseño futuro, PB-031)

Decisión del 27/12/2026: se conserva el diseño y los contratos opcionales de 12.8.7 A y C.1. La integración de este comportamiento queda postergada hasta contar con el primer flujo de producción exportable. No forma parte del cierre inmediato de #20.

- Después de insertar una narración, el botón principal pasa a «Volver a generar». Un clic repite la generación con el mismo guion u origen, voz, idioma, estilo, subtítulos, pausas y opciones aplicables. Recuperar la configuración al reabrir el borrador. Para una voz generada, forzar una toma nueva aunque haya un resultado compatible en caché.
- Reemplazar en el mismo inicio todos los fragmentos de la generación elegida y sus subtítulos vinculados, incluso si las pausas los dividieron. Identificar el conjunto por su inserción, nunca solo por el archivo de origen. Respetar los demás recursos y narraciones. Si hay varias y el destino no es inequívoco, pedir elegir una. «Agregar otra narración» es una acción separada.
- Mantener la versión anterior hasta validar el resultado completo, su sincronización y el espacio disponible. Aplicar el reemplazo en un único cambio del borrador. Si falla, se cancela o no cabe, conservar la anterior. Ofrecer ampliar cuando corresponda. Avisar antes de sobrescribir correcciones manuales o cambios realizados durante la espera.
- Ofrecer «Regenerar solo subtítulos» con el audio existente y «Recalcular pausas» desde el original sin sintetizar otra vez ni sumar pausas anteriores. Si falla la transcripción de una toma nueva, permitir reintentarla sin repetir la síntesis.

#### Identidad y reemplazo de una inserción (12.8.7)

- Cada inserción nueva de narración conserva en sus clips un identificador estable (narrationInsertionId), inicializado con el UUID del primer clip. Los cortes lo copian incluso cuando se agregan pausas. Los subtítulos siguen apuntando al clip concreto mediante narrationLink.clipId. El recurso identifica el audio y puede compartirse entre inserciones independientes.
- Los borradores previos conservan los campos originales. Sin identidad persistida, evitar deducir el conjunto a partir del audio, del resultado o de la cercanía temporal. Requerir una selección explícita de alcance antes de reemplazar fragmentos ambiguos.
- Para la siguiente etapa, persistir la configuración reproducible por inserción. Al iniciar la operación, capturar destino y estado de referencia. Construir y validar el reemplazo en memoria contra el borrador vigente. Si cambió el destino o hay correcciones manuales, advertir antes de sustituir. Preservar los recursos compartidos y los cambios ajenos. Aplicar un único cambio tras verificar duración, espacio, vínculos y sincronización. Cancelar o fallar conserva la versión anterior.

#### Diseño de regeneración (12.8.7 B, pendiente de implementación)

**Configuración por inserción**

- Incorporar a la composición temporal una lista opcional narrationInsertions. Cada entrada tiene versión de esquema, narrationInsertionId único, origen, opciones de subtítulos y pausas, inicio de colocación y referencia del montaje inicial. Un registro exige al menos un clip de narración de esa inserción. Permitir clips antiguos sin registro. Conservar el registro al cortar, mover o eliminar parte de una inserción y retirarlo cuando desaparezca su último clip. No persistir estados transitorios de generación.
- Distinguir voz sintetizada de audio elegido de la biblioteca, aunque el archivo haya sido generado previamente. Guardar audioAssetId y assetFileId, además de speechResultId para voz sintetizada. Recuperar el guion, perfil, versión y propósito de output.input mediante getNarrationResult en la producción vigente. Comprobar tipo, producción, identificadores, archivo y checksum contra el recurso y el resultado. Revalidar la autorización de uso vigente. Si falta el resultado o la voz, informar y permitir configurar otra toma explícitamente. No elegir otra voz automáticamente.
- Guardar la opción de subtítulos, idioma y método efectivos, el identificador del resultado de transcripción y la pausa elegida (AUTO o milisegundos, incluido cero) cuando correspondan. Conservar el estilo global vigente del borrador, incluidas posición y escala. Capturar las opciones al iniciar y transportarlas por síntesis, transcripción, reintento y ampliación. Escribir la configuración junto con la inserción exitosa. La selección de resultados guardados también debe conservar los identificadores reales.
- Guardar el inicio que devolvió prepareNarrationPlacement antes de sumar leadMs. Registrar el montaje generado por fragmento (clip, pista, inicio, origen, duración y ganancia) y las pistas de subtítulos vinculadas. Comparar el texto y los tiempos actuales con la proyección de narrationLink y sus grupos originales. Para detectar cambios que alteran también el vínculo, conservar una huella versionada del contenido inicial de los vínculos y bloques, excluyendo el estilo global. Si falta una referencia fiable, pedir revisión antes de sobrescribir. Evitar duplicar audio o transcripciones completas.
- Si todos los fragmentos se desplazaron juntos, trasladar el inicio por el mismo delta, siempre que siga siendo válido. Ante recortes, eliminaciones, movimientos parciales, cambios de pista o ganancias incompatibles, mostrar el alcance y el inicio propuesto antes de reemplazar. Un inicio negativo o ambiguo requiere elección explícita. La duración incluye el silencio final. No acumular silencios al repetir la operación.

**Destino y cambio del borrador**

1. Resolver la inserción desde el clip seleccionado o desde narrationLink.clipId. Si hay una sola candidata inequívoca, ofrecerla directamente. Con varias, pedir elección. Recoger todos los clips de esa inserción, incluso en otras pistas u ocultos, y únicamente los subtítulos vinculados a esos clips. Los borradores sin configuración siguen siendo editables. Exigir selección y configuración explícitas si faltan datos. «Agregar otra narración» conserva el flujo de inserción y crea una identidad nueva.
2. Capturar producción, sesión de edición, identificador de solicitud, configuración, destino y su contenido al iniciar. Mantener el montaje vigente durante toda la generación. Para una voz nueva enviar la solicitud de síntesis sin reuseResultId. Si falla solo la transcripción, conservar la nueva toma en memoria para reintentar con el mismo destino y opciones. Ignorar entregas tardías, duplicadas, canceladas o de otra sesión.
3. Construir un candidato puro a partir del estado actual. Excluir temporalmente los clips y vínculos objetivo del cálculo de espacio. Conservar las demás pistas, recursos compartidos, orden, visibilidad, ganancia y estilo compatibles. Usar el inicio fijo y comprobar los solapamientos con otras voces. Si falta duración al final, ofrecer ampliar la última escena y validar otra vez al confirmar. No desplazar otras narraciones ni truncar la toma. Mantener la identidad de inserción y renovar de forma coherente los identificadores de clips, bloques y enlaces que cambien.
4. Si hay correcciones manuales o cambios del destino durante la espera, mostrar qué se perdería y pedir confirmación vinculada al estado revisado. Si el destino desapareció o cambió de origen, invalidar la operación. Recalcular contra los cambios ajenos. Una confirmación anterior pierde validez al cambiar su alcance o el plan de ampliación.
5. Verificar dentro del reductor, contra el estado vigente, que la sesión, operación y referencia del borrador siguen siendo válidas. Si cambió la referencia, volver a planificar antes de aplicar. Validar el documento temporal, los vínculos, la sincronización y la duración. Aplicar pistas, configuración y posible ampliación en una sola transición. No despachar una composición calculada antes de una espera sin comprobarla. Ante fallo o cancelación mantener el borrador y los resultados guardados. Mantener la revisión optimista existente al guardar.

**Acciones independientes y pruebas**

- «Regenerar solo subtítulos» conserva el audio, sus cortes, pausas y ganancias. Transcribir la fuente una vez y proyectar sobre cada fragmento visible en el tiempo de origen. «Recalcular pausas» usa el audio y la transcripción original sin alinear, mide silencios y reconstruye el montaje desde el inicio de colocación. No sumar pausas ya aplicadas. Si se requieren datos ausentes, explicar qué acción explícita permite recuperarlos.
- Probar dos inserciones del mismo recurso, cortes sucesivos, eliminación del primer y del último clip, voz sin subtítulos, audio importado, reapertura, borradores anteriores y referencias ausentes. Verificar que el estilo vigente sobrevive, que la repetición no desplaza el inicio y que se conserva el texto corregido hasta confirmar.
- Cubrir cancelación en cada etapa, reintento sin nueva síntesis, cambio de producción, entregas duplicadas, edición propia y ajena durante la espera, conflicto de espacio, ampliación obsoleta y rechazo del contrato. En cada fallo comprobar que no se aplicó un reemplazo parcial.

### Corregir desde la línea de tiempo

Seleccionar un clip o bloque abre sus propiedades en el panel derecho. Mantener disponibles los ajustes de texto, tiempos y estilo, y las acciones de división y resincronización. Conservar correcciones compatibles y avisar ante ambigüedades. Al mover o recortar la voz se actualizan solo sus subtítulos vinculados.

«Pausas» se aplica al insertar la narración con subtítulos. Arrastrar horizontalmente desde un subtítulo vinculado o desde la narración mueve el clip de voz y todos sus subtítulos. Se previsualizan juntos y Escape cancela el cambio. Un clic simple abre la edición del texto. Para desplazar solo una frase, aislarla primero mediante divisiones.

Orden predeterminado desde 12.7.11, de abajo hacia arriba: escenas, música de fondo, narración, subtítulos vinculados y recursos visuales. Los fragmentos vinculados sin solapamiento comparten una fila sobre su pista de voz. El menú permite administrar cada fragmento por separado. Al implementar el orden manual entre categorías, conservar la distribución elegida al insertar otros recursos.
Ante un desajuste, la línea de tiempo marca el clip y, cuando existe, el bloque afectado. «Ir al problema» sitúa el cabezal en el instante esperado. El arrastre queda bloqueado para el fragmento afectado. «Sincronizar automáticamente» restaura los tiempos de la pista seleccionada si se pueden conservar las correcciones. Si faltan bloques o la correspondencia es ambigua, se indica que hace falta una revisión manual. PB-030 propone dibujar la forma de onda del recurso en cada clip de audio para facilitar la edición.

### Edición vinculada de voz y subtítulos

PB-033: al corregir el texto de un bloque, se permiten inserciones, eliminaciones, uniones y separaciones de palabras. Las marcas nuevas son estimadas dentro del intervalo existente. Las coincidencias conservan sus tiempos siempre que sea posible. En una pista vinculada se actualiza la copia editable de las marcas en coordenadas del audio de origen y se proyectan los bloques actuales; los recortes y desplazamientos posteriores conservan la corrección sin modificar la transcripción registrada. Si el vínculo es ambiguo o el texto no cabe en los milisegundos disponibles, se rechaza la edición sin cambios parciales.

Al dividir antes de un bloque vinculado posterior al primero, usar el punto medio del intervalo entre bloques o el límite compartido. Conservar las correcciones y los tiempos originales. Si el corte atraviesa una palabra, rechazar el cambio completo. Dividir no agrega silencio.

Criterios para las siguientes entregas de PB-024

- Al mover, recortar o cambiar la velocidad desde cualquiera de las dos pistas, ajustar el fragmento vinculado y sus palabras a partir de los tiempos del audio original. Mantener independientes los demás recursos.
- Permitir corregir el texto, redistribuir líneas y cambiar el estilo sin cortar la voz. Mostrar qué fragmento se modificará antes de arrastrar.
- Permitir ocultar los subtítulos en la reproducción y la exportación sin borrar sus datos. Mantenerlos sincronizados mientras estén ocultos y recuperarlos sin volver a transcribir.

### Comprobaciones visuales previstas

Probar ambos temas, navegación por teclado, foco al alternar pestañas, panel estrecho y línea de tiempo plegada. Verificar el inicio a mitad de escena, la reproducción durante una generación, la cancelación, la falta de espacio y la recuperación de un resultado sin repetir la síntesis.

## Criterios de interpretación

- Los paneles cambian de distribución, no el modelo de composición. En escritorio se mantiene la dirección visual aprobada.
- La resolución de salida, coordenadas y tiempos son independientes del viewport. Los controles táctiles y alternativas numéricas se diseñan progresivamente.
- La vista previa es editable; la generación definitiva requiere acción explícita. Guías y simulación de controles no se exportan.
- La paridad funcional móvil se valida después del MVP local. Este esquema no exige completar la interfaz avanzada ni el acceso cloud en v0.2.
- El wireframe PNG de v1.5 es histórico; no determina el alcance actual.

## Trazabilidad

[Especificación vigente](../software-engineering-specification.md) · § 13; RF-08/29/30/43; RNF-13/16/17/18; EP-24.
