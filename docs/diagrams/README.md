# Diagramas de ingeniería de Kinetik

Diagramas conceptuales de la especificación v1.6. Cada fuente Markdown contiene un bloque Mermaid que puede visualizarse en GitHub. La [especificación de ingeniería](../software-engineering-specification.md) y los ADR vigentes establecen las reglas normativas. Los diagramas no acreditan funcionalidades implementadas ni fijan el esquema físico de la base de datos.

| Diagrama | Sección de la especificación |
| --- | --- |
| [Arquitectura lógica](architecture.md) | 11 |
| [Modalidades de despliegue](deployment.md) | 02 / 11 |
| [Clases de producción](production-class-model.md) | 07–08 |
| [Clases de recursos](resource-class-model.md) | 07–08 |
| [ER conceptual de contenido](content-er-model.md) | 10 |
| [ER conceptual de medios](media-er-model.md) | 10 |
| [Actividad de producción](production-activity.md) | 09 |
| [Secuencia de generación](generation-sequence.md) | 09 / 11 |
| [Estados de trabajo](job-states.md) | 09 |
| [Revisión y evaluación](review-states.md) | 09 |
| [Organización del editor](editor-layout.md) | 13 |

## Mantenimiento

Editar el archivo Markdown correspondiente cuando cambie una decisión o relación. Revisar la representación en GitHub, la correspondencia con requisitos y ADR, y los enlaces relativos antes de integrar. No duplicar los bloques Mermaid en la especificación.

Los nueve PNG técnicos de la edición v1.5 se conservan temporalmente en `docs/assets/` como referencias históricas; no son diagramas vigentes. El wireframe inicial también es histórico. Las referencias visuales Graphite Blue y del editor, y el esquema del launcher local, se mantienen separados de los diagramas técnicos. No incorporar datos reales, marcas privadas ni secretos en nuevos diagramas. No es necesario añadir una dependencia de renderizado al monorepositorio para mantener estas fuentes.
