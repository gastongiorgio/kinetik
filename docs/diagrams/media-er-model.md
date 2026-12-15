# Modelo entidad–relación conceptual: medios y trabajos

Relaciones de la línea base de medios y ejecución, con la futura coordinación de lotes.

```mermaid
erDiagram
    projects o|--o{ generation_configs : delimita
    projects o|--o{ media_assets : delimita
    generation_configs o|--o{ media_assets : origina
    media_assets ||--o{ asset_files : contiene
    production_versions ||--o{ asset_usages : registra
    asset_files o|--o{ asset_usages : referencia
    production_versions ||--o{ production_jobs : ejecuta
    batch_executions o|--o{ production_jobs : agrupa
    production_jobs o|--o{ tool_executions : coordina
    generation_configs o|--o{ tool_executions : configura
    tool_executions o|--o{ tool_executions : reutiliza
    tool_executions ||--o{ execution_files : registra
    asset_files o|--o{ execution_files : referencia
```

## Criterios de interpretación

- `batch_executions` representa una ampliación conceptual, no una tabla implementada.
- Las referencias históricas hacia archivos y configuraciones editables pueden quedar nulas. Conservar hashes y snapshots de procedencia.
- Los binarios se almacenan fuera de PostgreSQL; `storage_key` es lógico y no obliga al dominio a conocer rutas físicas.
- La relación de ejecución final y salidas exactas se resolverá inequívocamente en el esquema físico. No hay cascada desde biblioteca a salidas finales.
- Coordinar reservas, intención de borrado y reconciliación entre BD y almacenamiento. La reutilización exige integridad, compatibilidad y existencia.

## Submodelo físico implementado en v0.2.0

La issue #14 incorpora `media_assets` y `asset_files`. La issue #16 agrega `production_resources` como selección persistente del espacio de trabajo.

```mermaid
erDiagram
    projects o|--o{ media_assets : delimita
    productions o|--o{ media_assets : delimita
    media_assets ||--|| asset_files : identifica
    productions ||--o{ production_resources : selecciona
    media_assets ||--o{ production_resources : integra

    production_resources {
        uuid production_id PK, FK
        uuid asset_id PK, FK
        timestamptz added_at
    }
```

La relación actual entre MediaAsset y AssetFile es uno a uno. El modelo conceptual anterior admite una evolución futura hacia múltiples identidades de archivo por recurso.

Los ámbitos GLOBAL, PROJECT y PRODUCTION se verifican mediante restricciones relacionales. Una referencia compuesta garantiza que la producción pertenezca al proyecto indicado.

Los borradores referencian archivos mediante identificadores en su JSONB.

La relación `production_resources` tiene clave primaria compuesta y dos claves foráneas ON DELETE CASCADE.

No constituye una tabla de usos del documento. Retirar una asociación no modifica borradores ni archivos.

No existe todavía una tabla de usos históricos ni claves foráneas individuales para las referencias JSONB.

La eliminación conserva metadatos y disponibilidad histórica. Las reservas activas, configuraciones de generación, versiones y trabajos permanecen pendientes.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · § 10; RN-07–14/19–27; RF-15–24/39.
