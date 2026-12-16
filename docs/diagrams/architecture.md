# Arquitectura lógica y dependencias

Diseño objetivo del monolito modular. La infraestructura web, los módulos básicos de Projects y Productions y el contrato común de composición están implementados. Los restantes módulos y adaptadores se incorporarán por unidades funcionales.

```mermaid
flowchart TD
    WEB["React / Vite: interfaz y editor"] -->|REST| HTTP["NestJS: controladores"]
    WEB -.-> CONTRACTS["Contratos compartidos TypeScript / Zod"]
    HTTP -.-> CONTRACTS
    HTTP --> APP["Casos de uso por módulo"]
    APP --> DOMAIN["Dominio: reglas y modelo de composición"]
    APP --> PORTS["Puertos de persistencia, archivos y ejecución"]
    INFRA["Infraestructura: repositorios y adaptadores"] -. implementa .-> PORTS
    INFRA --> DB[("PostgreSQL / TypeORM")]
    INFRA --> STORAGE["Almacenamiento gestionado"]
    INFRA --> EXEC["Procesos multimedia y proveedores autorizados"]
```

## Alcance implementado

```mermaid
flowchart LR
    WEB["React / Vite"]
    HTTP["NestJS / REST"]
    APP["Casos de uso"]
    DOMAIN["Dominio"]
    PORTS["Contratos de repositorio"]
    INFRA["Repositorios TypeORM"]
    DB[("PostgreSQL")]
    CONTRACTS["Contratos Zod: Projects, Productions, Composition y ProductionDraft"]

    WEB -->|Axios / TanStack Query| HTTP
    WEB -.-> CONTRACTS
    HTTP -.-> CONTRACTS
    HTTP --> APP
    APP --> DOMAIN
    APP --> PORTS
    INFRA -. implementa .-> PORTS
    INFRA --> DB
```

Projects y Productions utilizan esta organización por capas.

El paquete de contratos compartidos incorpora `CompositionDocument`, independiente de la persistencia y los motores multimedia. El contrato está disponible para ambas aplicaciones e integrado con la persistencia de borradores del backend. El editor visual y temporal utiliza este mismo contrato para editar y validar las composiciones.

La persistencia de borradores utiliza PostgreSQL y JSONB con control de revisión. El almacenamiento multimedia y el editor de composición están integrados. La coordinación de motores, la reproducción sincronizada y el renderizado desde el flujo web permanecen pendientes.

Consultar la [documentación de contratos compartidos](../../packages/contracts/README.md) para conocer el modelo efectivamente implementado.

## Criterios de interpretación

- Projects y Content gestionan proyectos, identidad, contexto y planificación.
- Production y Processing gestionan composición, borradores, versiones, trabajos y lotes.
- Library y Configurations gestionan recursos, plantillas, perfiles y configuraciones; Tools y Delivery gestionan capacidades, diagnóstico y exportación.
- Los adaptadores de infraestructura implementan los puertos definidos por las necesidades de aplicación/dominio. Las flechas hacia infraestructura representan relaciones de implementación, no una dependencia del dominio respecto de NestJS, TypeORM o motores.
- El editor y los renderizadores interpretan un contrato común. No incorporar un worker autónomo ni adaptadores cloud hasta que sean necesarios.

## Trazabilidad

[Especificación vigente](../software-engineering-specification.md) · §§ 07–08, 11; RNF-05/10/14; [ADR-004](../decisions/004-composition-model.md), [ADR-006](../decisions/006-provider-integration.md), [ADR-007](../decisions/007-deployment-strategy.md).
