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

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · § 10; RN-07–14/19–27; RF-15–24/39.
