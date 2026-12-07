# Estados técnicos de trabajo

Se conservan los seis estados de la especificación. Las transiciones describen resultados técnicos, no aceptación creativa.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> RUNNING: iniciar
    PENDING --> CANCELLED: cancelar antes de iniciar
    PENDING --> INTERRUPTED: reconciliar al reiniciar
    RUNNING --> COMPLETED: salida validada
    RUNNING --> FAILED: error y terminación verificada
    RUNNING --> CANCELLED: detención confirmada
    RUNNING --> INTERRUPTED: reinicio y verificación
    COMPLETED --> [*]
    FAILED --> [*]
    CANCELLED --> [*]
    INTERRUPTED --> [*]
```

## Criterios de interpretación

- No se reabren estados terminales. Reintentar crea otro trabajo vinculado al snapshot pertinente.
- La solicitud de cancelación es distinta de la confirmación de detención. Si no se confirma, conservar protección y registrar el error; no declarar cancelación falsa.
- Reconciliar trabajos no terminales tras reiniciar verificando actividad y recursos. No reanudar silenciosamente.
- Pausas y prioridades de lotes son conceptos de orquestación, no nuevos estados técnicos individuales. La política y el progreso agregado se definen al implementar lotes.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · §§ 05 y 09; RN-15–18/35/43; RF-11/39.
