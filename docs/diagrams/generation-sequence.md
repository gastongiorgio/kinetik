# Secuencia de generación, seguimiento y cancelación

Flujo objetivo inicial local de una producción. La cola persistente de lotes y ejecución remota son ampliaciones según roadmap.

```mermaid
sequenceDiagram
    actor U as Operador
    participant W as Web / editor
    participant A as API NestJS
    participant D as PostgreSQL
    participant C as Coordinador
    participant M as Adaptadores / motores
    participant S as Almacenamiento
    U->>W: Editar y previsualizar
    U->>W: Generar explícitamente
    W->>A: Solicitar render de revisión concreta
    A->>D: Validar revisión y registrar snapshot / reserva
    alt Revisión inválida, conflicto u ocupado
        A-->>W: Error accionable
    else Trabajo autorizado
        A->>C: Programar ejecución registrada
        A-->>W: 202 y jobId
        C->>D: Registrar RUNNING
        C->>S: Verificar entradas y reutilización
        C->>M: Ejecutar etapas necesarias
        opt Consulta de progreso
            W->>A: GET /jobs/:id
            A->>D: Consultar estado
            A-->>W: Estado y progreso medible
        end
        opt Solicitud de cancelación
            W->>A: POST /jobs/:id/cancel
            A->>C: Solicitar cancelación
            C->>M: Detener operación y descendientes pertinentes
            M-->>C: Confirmación o limitación
        end
        alt Salida válida y completa
            C->>S: Verificar y conservar salidas
            C->>D: Registrar COMPLETED y liberar reserva
        else Cancelación confirmada
            C->>D: Registrar CANCELLED y liberar reserva
        else Error o terminación no confirmada
            C->>D: Registrar error y conservar protección si procede
        end
        W->>A: Consultar estado
        A->>D: Leer resultado registrado
        A-->>W: Estado y resultado disponible
    end
```

## Criterios de interpretación

- La API registra el trabajo pendiente antes de programar la ejecución y responder 202. Si el motor no está disponible devuelve 503 antes de reservar. Tras un reinicio, se reconcilia el trabajo activo sin reanudarlo automáticamente. La respuesta 202 no implica finalización.
- La cancelación compite con la finalización; no declarar CANCELLED sin confirmar detención. Si el proceso sigue activo, mantener protección y comunicar la limitación.
- El error terminal FAILED y la liberación de recursos requieren reconciliación segura; la interrupción por reinicio se trata conforme a RN-18.
- Cerrar el navegador no equivale a cancelar. En cloud futuro la ejecución deberá ser durable e independiente de sesión.
- La confirmación creativa y exportación exacta ocurren después de visualizar la salida, fuera de esta secuencia.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · §§ 05, 09 y 11; RN-04/15–26/32–35; [ADR-005](../decisions/005-production-workflow.md).
