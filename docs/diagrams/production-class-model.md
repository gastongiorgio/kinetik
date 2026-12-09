# Modelo conceptual de clases: producción

Modelo de responsabilidades, no representación de clases TypeORM ni compromiso de implementación simultánea.

```mermaid
classDiagram
    Project "1" --> "0..1" BrandProfile
    Project "1" --> "0..*" BuyerPersona
    Project "1" --> "0..*" Campaign
    Project "1" --> "0..*" Series
    Project "1" --> "0..*" Publication
    Project "1" --> "0..*" Production
    Project "1" --> "0..*" ProductionBatch
    BuyerPersona "0..1" <-- "0..*" Publication
    Campaign "0..1" <-- "0..*" Publication
    Series "0..1" <-- "0..*" Publication
    Publication "0..1" <-- "0..*" Production
    ProductionBatch "0..1" <-- "0..*" Production
    Production "1" --> "0..1" ProductionDraft
    Production "1" --> "0..*" ProductionVersion
    ProductionVersion "0..1" <-- "0..*" ProductionVersion : origen
    ProductionDraft --> CompositionDocument : editable
    ProductionVersion --> CompositionDocument : snapshot
    CompositionDocument "1" --> "0..*" Scene
    CompositionDocument "1" --> "0..*" Track
    Scene "1" --> "0..*" LayerElement
    Track "1" --> "0..*" TrackItem
    Template "1" --> "1..*" TemplateVersion
    TemplateVersion ..> CompositionDocument : cuando aplique
    ProductionVersion "1" --> "0..*" ProductionOutput
    ProductionVersion "1" --> "0..*" Review
    ProductionVersion "1" --> "0..*" Export
    class ProductionDraft {
        revision
        composition
    }
    class ProductionVersion {
        versionNumber
        draftRevision
        configSnapshot
        hash
    }
    class CompositionDocument {
        schemaVersion
        format
        canvas
        timingProfile
    }
```

## Alcance implementado

Las entidades de dominio Project, Production y ProductionDraft y sus repositorios están implementados.

Production identifica una pieza mediante UUID, proyecto asociado, nombre, tipo de contenido y fechas.

Los casos de uso permiten crear, listar, filtrar, consultar y cambiar el nombre de una producción. Las operaciones de escritura requieren un proyecto activo.

CompositionDocument está implementado como contrato TypeScript/Zod compartido, no como entidad TypeORM.

El documento distingue modalidades STATIC y TEMPORAL. Las páginas estáticas y las escenas temporales reutilizan elementos visuales; los documentos temporales incorporan además video y pistas globales de audio, subtítulos y superposiciones.

Las cardinalidades del diagrama son conceptuales. El contrato concreto exige al menos una página o escena y admite colecciones de capas y pistas vacías.

ProductionDraft almacena CompositionDocument, el identificador de producción, la revisión y las fechas. Su persistencia JSONB está implementada con un único borrador por producción y control optimista de concurrencia. ProductionVersion, ProductionBatch y las restantes entidades multimedia representan capacidades previstas.

Consultar [@kinetik/contracts](../../packages/contracts/README.md) para conocer las estructuras y validaciones efectivamente implementadas.

## Criterios de interpretación

- BrandProfile y el contexto creativo pueden ser valores JSONB; no implican tablas separadas. Campaign/Series y su precedencia se precisarán al implementar.
- Las cardinalidades de pertenencia opcional a campaña, serie y lote son orientativas; el modelo físico se decide por módulo. Un lote contiene un único formato del mismo proyecto.
- Scene representa conceptualmente la organización del contenido. El contrato implementado distingue CompositionPage y CompositionScene. TrackItem representa contenido temporal global; sus propiedades y cardinalidades dependen del tipo de pista y de la modalidad.
- El borrador tiene revisión de concurrencia; el snapshot de versión no se modifica. Una plantilla es reutilizable y su origen no obliga a mantener una dependencia viva.
- Review y Export identifican las salidas exactas. No existe aprobación formal obligatoria antes del render.

## Trazabilidad

[Especificación vigente](../software-engineering-specification.md) · §§ 03, 05, 07–08 y 10; RN-01–06/31–38/42; [ADR-004](../decisions/004-composition-model.md).
