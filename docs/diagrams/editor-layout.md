# Organización conceptual del editor visual

Esquema funcional de paneles y responsabilidades, no un mockup final. La dirección Graphite Blue se mantiene.

```mermaid
flowchart TB
    subgraph DESKTOP["Escritorio — prioridad del MVP"]
        TOP["Proyecto, formato, guardado y generación"]
        subgraph WORK["Área de edición"]
            direction LR
            LEFT["Recursos, contenido y plantillas"]
            CANVAS["Lienzo, selección y reproducción"]
            RIGHT["Inspector de propiedades y zonas seguras"]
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

El lienzo interactivo, la biblioteca multimedia, el inspector de propiedades y los controles visuales de escenas, capas y timeline permanecen pendientes. La existencia de los contratos no implica que estas interfaces estén implementadas.

La evaluación geométrica de zonas seguras y la fidelidad entre la previsualización y el render deberán validarse durante su integración operativa.

La identidad Graphite Blue y su variante clara Hybrid Studio guían la implementación incremental. La fidelidad definitiva a las referencias se refinará conforme evolucione el editor.

## Criterios de interpretación

- Los paneles cambian de distribución, no el modelo de composición. En escritorio se mantiene la dirección visual aprobada.
- La resolución de salida, coordenadas y tiempos son independientes del viewport. Los controles táctiles y alternativas numéricas se diseñan progresivamente.
- La vista previa es editable; la generación definitiva requiere acción explícita. Guías y simulación de controles no se exportan.
- La paridad funcional móvil se valida después del MVP local. Este esquema no exige completar la interfaz avanzada ni el acceso cloud en v0.2.
- El wireframe PNG de v1.5 es histórico; no determina el alcance actual.

## Trazabilidad

[Especificación vigente](../software-engineering-specification.md) · § 13; RF-08/29/30/43; RNF-13/16/17/18; EP-24.
