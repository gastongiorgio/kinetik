# Modelo conceptual de clases: recursos y ejecución

Responsabilidades de archivos, configuraciones y operaciones reutilizables; los nombres son conceptuales.

```mermaid
classDiagram
    Project "0..1" <-- "0..*" MediaAsset
    Project "0..1" <-- "0..*" GenerationConfig
    GenerationConfig "0..1" <-- "0..*" MediaAsset
    MediaAsset "1" --> "0..*" AssetFile
    ProductionVersion "1" --> "0..*" AssetUsage
    AssetUsage "0..*" --> "0..1" AssetFile
    ProductionVersion "1" --> "0..*" ProductionJob
    BatchExecution "0..1" <-- "0..*" ProductionJob
    ProductionJob "0..1" <-- "0..*" ToolExecution
    GenerationConfig "0..1" <-- "0..*" ToolExecution
    ToolExecution "0..1" <-- "0..*" ToolExecution : reutilizada
    ToolExecution "1" --> "0..*" ExecutionFile
    ExecutionFile "0..*" --> "0..1" AssetFile
    WorkflowDefinition ..> BatchExecution : snapshot cuando aplique
    ProviderCapability ..> ModelDescriptor
    ToolExecution ..> ProviderCapability : capacidad registrada
    class AssetFile {
        storageKey
        checksum
        technicalMetadata
    }
    class ToolExecution {
        providerKey
        providerVersion
        configSnapshot
        inputHash
        status
    }
```

## Criterios de interpretación

- MediaAsset es la identidad lógica; AssetFile identifica bytes. El histórico puede sobrevivir a la eliminación física mediante metadatos y referencias anulables.
- Una ejecución independiente puede no tener ProductionJob ni GenerationConfig. Un resultado generado no necesita guardarse como recurso reutilizable.
- Las salidas finales de ProductionVersion son independientes de la biblioteca. El uso pasado no bloquea el borrado; la reserva activa sí.
- El proveedor, modelo y configuración efectivos se conservan como evidencia, no como dependencia de un descriptor mutable.
- Los flujos y capacidades se amplían según necesidad sin exigir una clase persistida por cada concepto.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · §§ 07–08, 09 y 10; RN-07–14/19–27/39–44; [ADR-006](../decisions/006-provider-integration.md).
