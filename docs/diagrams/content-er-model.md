# Modelo entidad–relación conceptual: contenido

Relaciones de la línea base y ampliaciones previstas. No es un esquema físico ni una migración.

```mermaid
erDiagram
    projects ||--o{ buyer_personas : contiene
    projects ||--o{ publications : contiene
    projects ||--o{ productions : contiene
    projects ||--o{ campaigns : agrupa
    projects ||--o{ series : agrupa
    projects ||--o{ production_batches : agrupa
    buyer_personas o|--o{ publications : orienta
    campaigns o|--o{ publications : agrupa
    series o|--o{ publications : agrupa
    publications o|--o{ productions : origina
    production_batches o|--o{ productions : agrupa
    productions ||--o| production_drafts : tiene
    productions ||--o{ production_versions : conserva
    production_versions o|--o{ production_versions : precede
    production_versions ||--o{ production_outputs : identifica
    production_versions ||--o{ reviews : recibe
    production_versions ||--o{ exports : entrega
```

## Relación física implementada

```mermaid
erDiagram
    projects ||--o{ productions : contiene

    projects {
        uuid id PK
    }

    productions {
        uuid id PK
        uuid project_id FK
        varchar name
        varchar content_type
        timestamptz created_at
        timestamptz updated_at
    }
```

El diagrama abreviado muestra la relación implementada y los campos de Productions. Se omiten los restantes atributos de Projects.

La clave foránea es obligatoria y utiliza `ON DELETE RESTRICT`. La migración física incorpora restricciones de nombre, tipo y fechas, además de un índice sobre `project_id`.

Las restantes entidades del diagrama conceptual todavía no están implementadas.

El contrato de composición multimedia `CompositionDocument` está disponible en `packages/contracts`. Su implementación no introduce entidades TypeORM, columnas JSONB ni migraciones.

La persistencia de borradores, el control de revisión y los snapshots históricos se incorporarán mediante unidades funcionales posteriores. El esquema físico permanece limitado a los módulos implementados.

## Criterios de interpretación

- Los identificadores, campos, restricciones y cardinalidades nuevas se concretarán en migraciones TypeORM por módulo. Campañas, series y lotes son ampliaciones conceptuales.
- Validar pertenencia al mismo proyecto y formato homogéneo de cada lote.
- Borrador único por producción, control de revisión, numeración de versiones única por producción y orden de archivos único por versión.
- Composición y contexto flexibles mediante JSONB validado y versionado; relaciones importantes e integridad verificables.
- La identidad y autorización cloud se diseñarán antes de desplegar, fuera del MVP local. No se propone un esquema de usuarios todavía.

## Trazabilidad

[Especificación vigente](../software-engineering-specification.md) · § 10; RN-01–06/31/38/42; [ADR-004](../decisions/004-composition-model.md).
