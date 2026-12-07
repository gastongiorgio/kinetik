# Modalidades de despliegue

Dos instalaciones autónomas posibles de la misma aplicación web. Solo la modalidad local forma parte de la entrega y aceptación del MVP.

```mermaid
flowchart TB
    subgraph LOCAL["Local — MVP Windows"]
        LWEB["Navegador en PC"] -->|localhost| LAPI["NestJS / frontend local"]
        LAPI --> LDB[("PostgreSQL local")]
        LAPI --> LF["Archivos gestionados locales"]
        LAPI --> LE["Procesos multimedia del equipo"]
        LE --> LF
    end
    subgraph CLOUD["Cloud — evaluación posterior al MVP"]
        CW["Navegador PC / celular / tablet"] -->|HTTPS| CF["Frontend web alojado"]
        CW -->|HTTPS y sesión autorizada| CA["API NestJS remota"]
        CA --> CD[("PostgreSQL gestionado")]
        CA --> CS["Almacenamiento durable"]
        CA --> CJ["Coordinación durable de trabajos"]
        CJ --> CE["Procesamiento remoto"]
        CE --> CS
    end
```

## Criterios de interpretación

- No existe una conexión operativa obligatoria entre ambas instalaciones. Cloud funciona sin una PC personal encendida.
- La edición y previsualización pueden aprovechar el dispositivo cliente; la calidad final depende del contrato de composición y perfil de exportación, no del viewport.
- HTTPS, autenticación, autorización en servidor, aislamiento, cargas, límites y recuperación son requisitos previos a habilitar acceso cloud.
- Las operaciones remotas autorizadas no dependen de que permanezca abierto el navegador. No se presupone sincronización automática entre instalaciones.
- No se seleccionan plataformas ni se garantizan gratuidad, paridad de rendimiento o disponibilidad de motores. Evaluar condiciones de uso y costos después de validar el MVP local.

## Trazabilidad

[Especificación v1.6](../software-engineering-specification.md) · §§ 02, 11, 13 y 15; EP-24/25; [ADR-007](../decisions/007-deployment-strategy.md).
