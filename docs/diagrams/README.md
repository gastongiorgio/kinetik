# Diagramas de ingeniería de Kinetik

Diagramas conceptuales incorporados en la especificación v1.6 y conservados como representación del diseño objetivo en la edición vigente. Cada fuente Markdown contiene un bloque Mermaid que puede visualizarse en GitHub. La [especificación de ingeniería](../software-engineering-specification.md) y los ADR vigentes establecen las reglas normativas. Los diagramas no acreditan funcionalidades implementadas ni fijan el esquema físico de la base de datos.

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

## Estado de implementación

Projects y Productions básicos están implementados mediante capas de dominio, aplicación, persistencia y presentación HTTP.

El modelo común de composición está implementado mediante contratos TypeScript y Zod en `packages/contracts`. Los diagramas de composición conservan su carácter conceptual y no representan literalmente todas las propiedades del contrato.

Los borradores y su control de revisión están implementados. La biblioteca multimedia básica incorpora recursos persistidos, archivos gestionados, inspección, almacenamiento y servicios de importación, consulta y eliminación. Las versiones históricas, trabajos, lotes y exportación continúan representando capacidades previstas. Los diagramas conceptuales no implican la existencia de todas las clases, tablas o servicios correspondientes.

El editor visual y temporal multipista está implementado. Los diagramas correspondientes distinguen las capacidades disponibles de la reproducción sincronizada, la automatización y el renderizado previstos.

Consultar los README de las aplicaciones, la [documentación de contratos compartidos](../../packages/contracts/README.md) y las migraciones para conocer el estado efectivo de implementación.

## Mantenimiento

Editar el archivo Markdown correspondiente cuando cambie una decisión o relación. Revisar la representación en GitHub, la correspondencia con requisitos y ADR, y los enlaces relativos antes de integrar. No duplicar los bloques Mermaid en la especificación.

Los PNG técnicos de la edición v1.5 corresponden a referencias históricas y no forman parte del inventario actual de archivos versionados. El wireframe inicial también es histórico. Las referencias visuales Graphite Blue y del editor, y el esquema del launcher local, se mantienen separados de los diagramas técnicos. No incorporar datos reales, marcas privadas ni secretos en nuevos diagramas. No es necesario añadir una dependencia de renderizado al monorepositorio para mantener estas fuentes.
