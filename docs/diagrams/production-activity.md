# Actividad de producción individual y por lotes

El editor y su vista previa son la revisión previa al render definitivo; no existe una aprobación previa formal separada.

```mermaid
flowchart TD
    A["Crear pieza o lote de un formato"] --> B["Preparar borradores y recursos autorizados"]
    B --> C["Editar y previsualizar composición"]
    C -->|Modificar o importar| B
    C -->|Seleccionar piezas y generar| D["Validar revisiones y capturar snapshots"]
    D -->|Incompatibilidad o conflicto| C
    D -->|Autorización válida| E["Ejecutar trabajos pesados secuencialmente"]
    E -->|Error o interrupción| F["Informar y preservar resultados válidos"]
    F -->|Corregir o reintentar explícitamente| C
    E -->|Salida técnicamente válida| G["Visualizar resultado exacto"]
    G -->|Corregir| C
    G -->|Confirmar y exportar| H["Exportar archivos de la versión"]
```

## Criterios de interpretación

- Un lote permite revisar, editar y seleccionar cada pieza; los cambios colectivos preservan personalizaciones compatibles.
- Preparar voz, imágenes y otros recursos puede requerir operaciones autorizadas antes del render final. No renderizar definitivamente sin acción explícita sobre revisiones concretas.
- En los lotes, los fallos independientes permiten continuar o detenerse según política y gravedad. El flujo representa una pieza o selección, no el estado agregado de todo el lote.
- Confirmar al exportar es válido. Los resultados históricos no se sobrescriben.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · §§ 02, 05 y 09; RN-04–06/15/31–35/43; [ADR-005](../decisions/005-production-workflow.md).
