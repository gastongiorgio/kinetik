# Revisión de producción y evaluación de configuraciones

Se distinguen dos ciclos: confirmación de la salida exacta y evaluación de una configuración reutilizable.

```mermaid
flowchart TD
    subgraph PRODUCTION["Producción"]
        D["Borrador editable y previsualizable"] -->|Generar explícitamente| G["Snapshot y trabajo"]
        G -->|Salida válida| R["Resultado exacto disponible"]
        G -->|Fallo| D
        R -->|Corregir o rechazar| D
        R -->|Confirmar, también al exportar| A["Versión confirmada"]
        A --> E["Exportación exacta"]
        A -->|Crear nuevo borrador| D
    end
    subgraph CONFIG["Configuración reutilizable"]
        N["No probada / experimental"] -->|Resultado evaluable| V["Evaluación creativa"]
        V -->|Aceptar| P["Aprobada"]
        V -->|Rechazar| X["Rechazada"]
        P -->|Crear variante| N
        X -->|Crear variante| N
    end
```

## Criterios de interpretación

- Las cajas del flujo de producción son hitos de interacción, no nuevos estados persistidos obligatorios.
- La vista previa del borrador constituye la revisión previa; no se exige un registro de aprobación antes de renderizar.
- La confirmación posterior corresponde a la versión, orden y hash de sus archivos exactos. Puede combinarse con exportar.
- Una nueva variante de configuración requiere evaluación propia; no altera evidencia previa. Las notas son opcionales.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · §§ 05 y 09; RN-03–08/32; RF-07–09/13/14/22; [ADR-005](../decisions/005-production-workflow.md).
