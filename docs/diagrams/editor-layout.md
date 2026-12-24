# Organización conceptual del editor visual

La [distribución aprobada el 24/12/2026](../creation-experience.md) y sus [bocetos](../assets/kinetik-interface.html) guían la evolución del editor.

Esquema funcional de paneles y responsabilidades, no un mockup final. La dirección Graphite Blue se mantiene.

```mermaid
flowchart TB
    subgraph DESKTOP["Escritorio — prioridad del MVP"]
        TOP["Proyecto, formato, guardado y herramientas de visualización"]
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

### Distribución actual

```mermaid
flowchart TB
    NAV["Navegación lateral plegable"]
    TOP["Breadcrumb, conexión y tema"]
    BAR["Nombre, guardado, zona segura y herramientas visuales"]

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

## Criterios de interpretación

- Los paneles cambian de distribución, no el modelo de composición. En escritorio se mantiene la dirección visual aprobada.
- La resolución de salida, coordenadas y tiempos son independientes del viewport. Los controles táctiles y alternativas numéricas se diseñan progresivamente.
- La vista previa es editable; la generación definitiva requiere acción explícita. Guías y simulación de controles no se exportan.
- La paridad funcional móvil se valida después del MVP local. Este esquema no exige completar la interfaz avanzada ni el acceso cloud en v0.2.
- El wireframe PNG de v1.5 es histórico; no determina el alcance actual.

## Trazabilidad

[Especificación vigente](../software-engineering-specification.md) · § 13; RF-08/29/30/43; RNF-13/16/17/18; EP-24.
