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

## Primera entrega individual de la issue #21

La entrada de generación identifica la producción y la revisión guardada que el usuario autorizó. Guardar o previsualizar un borrador no crea trabajos. El servidor vuelve a leer la revisión bajo bloqueo y rechaza una revisión obsoleta antes de reservar recursos. La versión conserva el documento validado, su número por producción, la revisión de origen y la huella de las entradas efectivas. El perfil de salida ya forma parte del documento. Si cambia una entrada efectiva se crea otra versión. Un reintento conserva la versión original y añade un trabajo con otro identificador tras revalidar sus recursos.

La implementación agrupa en una transacción la reserva exclusiva, la comprobación de archivos disponibles, la versión y el trabajo pendiente. La API devuelve 202 una vez confirmado el registro. La ejecución local comparte la exclusión con narración. Un segundo pedido ocupado se rechaza. El borrado de archivos consulta las mismas reservas bajo bloqueo. Las referencias históricas conservan metadatos sin impedir la eliminación cuando deja de haber usos activos.

El progreso es un porcentaje entero o nulo cuando no puede medirse. Solo una salida verificada alcanza el 100 %. Al cancelar se registra la solicitud. Si la detención es incierta el trabajo sigue activo con un código de error y conserva las reservas. La recuperación al iniciar verifica la ausencia de procesos antes de marcar la interrupción. El cierre y la liberación se confirman juntos. Cada intento usa su propio destino para preservar resultados anteriores.

La issue #21 incorpora los contratos, la inmutabilidad persistente, la exclusión compartida y el coordinador HTTP. La recuperación interrumpe un trabajo pendiente. Un trabajo en ejecución solo se libera si el adaptador confirma que el proceso terminó. Se conserva STOP_UNCONFIRMED ante incertidumbre. La generación está deshabilitada hasta conectar el motor de la #22. Los adaptadores deberán devolver verified únicamente con salida válida y procesos detenidos, failed solo con detención confirmada y uncertain cuando no exista esa certeza. La verificación con procesos y archivos reales corresponde a #22.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · §§ 05 y 09; RN-15–18/35/43; RF-11/39.
