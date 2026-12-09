# Kinetik API

Backend y API REST de Kinetik, desarrollado con NestJS y TypeScript como parte del monorepositorio administrado mediante pnpm Workspaces.

## Estado de implementación

La infraestructura del backend y los módulos básicos de Projects y Productions están implementados.

Actualmente proporciona configuración validada del entorno, conexión con PostgreSQL, infraestructura de migraciones, comprobación de disponibilidad y pruebas automatizadas.

Projects permite crear, listar y consultar proyectos. Productions permite crear, listar, filtrar, consultar y renombrar producciones de reel, historia y carrusel. El contrato común de composición multimedia está implementado en `@kinetik/contracts` e integrado con la persistencia de borradores de Productions. La API permite crear, consultar y actualizar composiciones mediante JSONB y control de revisión.

La biblioteca, el procesamiento multimedia, las versiones históricas, los lotes y el despliegue cloud permanecen pendientes.

## Stack tecnológico

- Node.js 24
- NestJS 12
- Express
- TypeScript 6
- PostgreSQL 17
- TypeORM
- Zod
- Vitest
- Supertest
- ESLint
- Prettier

## Estructura

| Directorio | Responsabilidad |
| --- | --- |
| `src/` | Código fuente de la aplicación. |
| `src/config/` | Configuración y validación de variables de entorno. |
| `src/database/` | Opciones de persistencia y DataSource de desarrollo y pruebas. |
| `src/health/` | Comprobación de disponibilidad del backend y PostgreSQL. |
| `src/projects/` | Dominio, aplicación, persistencia y API REST de proyectos. |
| `src/productions/` | Dominio, aplicación, persistencia y API REST de producciones. |
| `../../packages/contracts/` | Contratos Zod y tipos compartidos. |
| `tests/unit/` | Pruebas unitarias. |
| `tests/e2e/` | Pruebas de extremo a extremo. |
| `../../database/migrations/` | Migraciones versionadas del esquema PostgreSQL. |

## Instalación

Ejecutar desde la raíz del monorepositorio:

```powershell
pnpm install --frozen-lockfile
```

Las dependencias se administran mediante pnpm Workspaces. No se mantiene un archivo de bloqueo independiente para el backend.

## Configuración del entorno

Crear un archivo `.env` dentro de `apps/api/` utilizando `.env.example` como plantilla.

Crear un archivo `.env.test` utilizando `.env.test.example` como plantilla.

Completar las credenciales correspondientes a cada instalación local de PostgreSQL.

Las variables se cargan mediante ConfigModule y se validan con Zod antes de iniciar la aplicación.

Los archivos `.env` y `.env.test` son privados y no deben incorporarse al control de versiones.

Las pruebas E2E utilizan variables de entorno independientes de la configuración local.

## Base de datos

Kinetik utiliza PostgreSQL y TypeORM.

### Entorno de desarrollo

- Host: `127.0.0.1`.
- Puerto: `5432`.
- Base de datos: `kinetik`.
- Usuario: `kinetik_app`.
- Archivo de configuración: `.env`.

### Entorno de pruebas

- Host: `127.0.0.1`.
- Puerto: `5432`.
- Base de datos: `kinetik_test`.
- Usuario: `kinetik_test`.
- Archivo de configuración: `.env.test`.

Los usuarios de desarrollo y pruebas no deben tener permisos de conexión sobre la base de datos del otro entorno.

La aplicación valida que las pruebas automatizadas utilicen exclusivamente la configuración de persistencia destinada a pruebas.

### Configuración inicial de PostgreSQL

Estas instrucciones se aplican a instalaciones nuevas. No volver a crear usuarios o bases de datos que ya existan.

Iniciar una sesión administrativa mediante `psql`:

```powershell
psql -h 127.0.0.1 -p 5432 -U postgres -d postgres
```

Crear los usuarios de aplicación sin privilegios administrativos:

```sql
CREATE ROLE kinetik_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;

CREATE ROLE kinetik_test LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
```

Asignar contraseñas independientes mediante los comandos interactivos de `psql`:

```text
\password kinetik_app
\password kinetik_test
```

Crear las bases de datos correspondientes:

```sql
CREATE DATABASE kinetik OWNER kinetik_app ENCODING 'UTF8';

CREATE DATABASE kinetik_test OWNER kinetik_test ENCODING 'UTF8';
```

Restringir los permisos de conexión:

```sql
REVOKE CONNECT ON DATABASE kinetik FROM PUBLIC;
REVOKE CONNECT ON DATABASE kinetik_test FROM PUBLIC;

GRANT CONNECT ON DATABASE kinetik TO kinetik_app;
GRANT CONNECT ON DATABASE kinetik_test TO kinetik_test;
```

Estas operaciones deben realizarse mediante una cuenta administrativa, no mediante los usuarios de la aplicación.

Si `psql` no está disponible en el PATH, utilizar el cliente SQL incluido en la instalación de PostgreSQL.

Completar las contraseñas correspondientes en los archivos privados de configuración. No escribir contraseñas reales en ejemplos, scripts versionados ni documentación.

### Configuración de persistencia

Las opciones de conexión de TypeORM se centralizan en `src/database/database.options.ts`.

La aplicación NestJS y las herramientas de migración utilizan estas opciones compartidas.

Los DataSource utilizados por las herramientas de migración son:

- `src/database/data-source.ts`: conexión de desarrollo.
- `src/database/data-source-test.ts`: conexión de pruebas.

Cada DataSource valida explícitamente el entorno y el destino de la conexión correspondiente.

### Gestión del esquema

La sincronización automática, la eliminación automática del esquema y la ejecución automática de migraciones están deshabilitadas.

El esquema de la base de datos se administra mediante migraciones versionadas.

Las migraciones se almacenan en `database/migrations/`, dentro de la raíz del monorepositorio.

Se utiliza JavaScript ESM para las migraciones y TypeScript para el código de la aplicación.

TypeORM registra las migraciones ejecutadas en la tabla `migrations`.

Las migraciones se ejecutan utilizando transacciones y deben verificarse en la base de datos de pruebas antes de aplicarse sobre la base de desarrollo.

### Flujo de trabajo de migraciones

1. Crear una migración con un nombre descriptivo en inglés.
2. Implementar las operaciones `up()` y `down()`.
3. Revisar el código y las operaciones SQL correspondientes.
4. Consultar las migraciones pendientes en la base de datos de pruebas.
5. Aplicar las migraciones en la base de datos de pruebas.
6. Ejecutar las validaciones automatizadas.
7. Verificar la reversión cuando sea posible.
8. Aplicar nuevamente las migraciones en pruebas y validar el estado final.
9. Aplicar las migraciones sobre la base de desarrollo mediante una operación explícita.

Ejemplo de creación:

```powershell
pnpm db:create ../../database/migrations/CreateProjects
```

La ruta se interpreta desde `apps/api/`, porque la CLI se ejecuta dentro del paquete del backend.

Las migraciones ya aplicadas no deben modificarse retroactivamente.

Las operaciones destructivas requieren una revisión previa y, cuando corresponda, una copia de seguridad de los datos.

Consultar también la [documentación de migraciones](../../database/migrations/README.md).

## Servidor local

Iniciar desde la raíz del repositorio:

```powershell
pnpm dev:api
```

El servidor escucha por defecto en `http://127.0.0.1:3000` y está restringido a la interfaz loopback.

El puerto se obtiene de la configuración validada del entorno.

PostgreSQL debe estar disponible para completar la inicialización del backend.

## API REST

### Endpoints disponibles

| Método | Ruta | Responsabilidad |
| --- | --- | --- |
| GET | `/` | Comprobación básica del servidor. |
| GET | `/health` | Comprobación de disponibilidad del backend y PostgreSQL. |
| POST | `/projects` | Crear proyecto. |
| GET | `/projects` | Listar proyectos. |
| GET | `/projects/:id` | Consultar proyecto. |
| POST | `/productions` | Crear producción. |
| GET | `/productions` | Listar producciones. |
| GET | `/productions?projectId=UUID` | Filtrar por proyecto. |
| GET | `/productions/:id` | Consultar producción. |
| PATCH | `/productions/:id` | Cambiar nombre de producción. |
| POST | `/productions/:id/draft` | Crear borrador de composición. |
| GET | `/productions/:id/draft` | Consultar borrador de composición. |
| PUT | `/productions/:id/draft` | Actualizar el borrador con control de revisión. |

### GET /

Devuelve HTTP 200 con el texto `Hello World!`.

Este endpoint corresponde a la comprobación inicial del servidor y no constituye una operación funcional del dominio.

### GET /health

Comprueba que el DataSource esté inicializado y ejecuta una consulta `SELECT 1` mediante TypeORM.

La consulta no modifica datos ni depende de tablas funcionales de Kinetik.

#### Servicio disponible

Código HTTP 200.

```json
{
  "status": "ok",
  "database": "up"
}
```

#### Base de datos no disponible

Código HTTP 503.

```json
{
  "status": "error",
  "database": "down"
}
```

El endpoint utiliza la cabecera `Cache-Control: no-store` para evitar el almacenamiento de respuestas de disponibilidad.

Las respuestas no incluyen credenciales, configuraciones internas ni detalles de excepciones.

La comprobación se limita actualmente a la disponibilidad del backend y PostgreSQL. No verifica los motores multimedia ni otros servicios.

Si PostgreSQL no está disponible durante la inicialización del backend, el servidor puede no llegar a aceptar conexiones HTTP.

Actualmente no se establece un timeout independiente para la consulta de salud en el backend.

### Comprobación manual

Con el servidor iniciado:

```powershell
Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:3000/health"
```

La respuesta esperada con PostgreSQL disponible contiene `status: ok` y `database: up`.

### Projects

Los contratos se definen en `@kinetik/contracts`. La creación devuelve HTTP 201; el listado y la consulta devuelven HTTP 200. Los identificadores inválidos producen HTTP 400 y los proyectos inexistentes HTTP 404. La edición y el archivado de proyectos mediante la API permanecen pendientes.

### Productions

`POST /productions` recibe `projectId`, `name` y `contentType`. Los tipos admitidos son REEL, STORY y CAROUSEL.

`GET /productions` admite un filtro opcional `projectId`. Un UUID válido sin producciones asociadas devuelve una lista vacía.

`PATCH /productions/:id` recibe `name`. No permite modificar el tipo de contenido ni el proyecto asociado.

| Código HTTP | Resultado |
| --- | --- |
| 200 | Consulta o cambio de nombre satisfactorio. |
| 201 | Producción creada. |
| 400 | Identificador, filtro o solicitud inválidos. |
| 404 | Producción o proyecto asociado inexistente, según la operación. |
| 409 | Proyecto asociado archivado. |

La creación y el cambio de nombre requieren un proyecto activo. Las consultas de producciones existentes de proyectos archivados permanecen disponibles.

Las respuestas incluyen `id`, `projectId`, `name`, `contentType`, `createdAt` y `updatedAt`. Los controladores validan entradas y respuestas mediante los contratos compartidos y serializan fechas en ISO 8601.

Los endpoints funcionales de Projects y Productions utilizan `Cache-Control: no-store`.

### Persistencia de producciones

La migración `1796735291529-CreateProductions.js` crea la tabla `productions`, con identificador UUID, proyecto obligatorio, nombre de hasta 120 caracteres, tipo de contenido y fechas.

La clave foránea utiliza `ON DELETE RESTRICT`. Existen restricciones de nombre no vacío, tipo de contenido y coherencia de fechas, además de un índice sobre `project_id`.

### Borradores de producción

Cada producción admite cero o un borrador editable. Crear una producción no implica crear automáticamente un borrador.

| Método | Solicitud | Respuesta satisfactoria |
| --- | --- | --- |
| POST | `composition` | HTTP 201 |
| GET | Sin cuerpo | HTTP 200 |
| PUT | `composition`, `expectedRevision` | HTTP 200 |

Los tres endpoints utilizan `/productions/:id/draft` y devuelven `productionId`, `composition`, `revision`, `createdAt` y `updatedAt`. Las fechas se serializan en ISO 8601 y las respuestas satisfactorias utilizan `Cache-Control: no-store`.

La creación comienza en la revisión 1. La actualización reemplaza el documento completo e incrementa la revisión, incluso cuando la composición no cambia. El tipo de contenido debe coincidir con el de la producción. Las historias admiten cambios entre modalidades STATIC y TEMPORAL mediante documentos completos compatibles.

| HTTP | Código específico | Situación |
| --- | --- | --- |
| 400 | — | Identificador o solicitud inválidos. |
| 400 | DRAFT_CONTENT_TYPE_MISMATCH | Tipo de contenido incompatible. |
| 404 | — | Producción, proyecto asociado o borrador inexistente, según la operación. |
| 409 | PROJECT_ARCHIVED | Escritura en un proyecto archivado. |
| 409 | DRAFT_ALREADY_EXISTS | La producción ya tiene un borrador. |
| 409 | DRAFT_REVISION_CONFLICT | La revisión esperada no coincide. |
| 409 | DRAFT_REVISION_EXHAUSTED | Se alcanzó el límite de revisiones. |
| 500 | — | Error interno inesperado. |

Las solicitudes inválidas por el esquema del cuerpo incluyen errores con rutas de propiedades. Los errores internos no exponen detalles de persistencia.

Ante un conflicto de revisión, recuperar el documento actual y resolver las diferencias antes de volver a guardar. No reemplazar cambios ajenos automáticamente.

### Persistencia de borradores

La migración `1796772900000-CreateProductionDrafts.js` crea `production_drafts`, con `production_id` como clave primaria y foránea, `composition` de tipo JSONB, `revision` de tipo INTEGER y fechas TIMESTAMPTZ(3).

La inserción utiliza ON CONFLICT sobre la clave primaria para impedir duplicados. La actualización condiciona la escritura a la revisión esperada en una única operación de PostgreSQL. Las revisiones válidas abarcan desde 1 hasta 2147483647.

Los proyectos archivados permiten consultas, pero no creación ni actualización de borradores. La coordinación transaccional con un futuro archivado concurrente deberá abordarse al implementar esa operación.

La disponibilidad física de recursos, sus permisos, la fidelidad del renderizado y el tamaño máximo adecuado de las solicitudes HTTP requieren validaciones posteriores. Los borradores no representan versiones históricas ni resultados renderizados.

## Comunicación con el frontend

Durante el desarrollo, la aplicación web utiliza el proxy de Vite para acceder a la API REST.

La petición `/api/health` del frontend se reenvía a `/health` en NestJS.

El frontend realiza comprobaciones periódicas de disponibilidad mediante Axios y TanStack Query.

No se requiere habilitar CORS para esta comunicación mediante el proxy local.

La configuración actual no constituye un despliegue de producción.

## Comandos

Ejecutar desde la raíz del repositorio.

| Comando | Descripción |
| --- | --- |
| `pnpm dev:api` | Iniciar el servidor en desarrollo. |
| `pnpm build:api` | Compilar el backend. |
| `pnpm start:api` | Ejecutar el backend compilado. |
| `pnpm validate:api` | Ejecutar todas las validaciones del backend. |
| `pnpm test:api` | Ejecutar las pruebas unitarias. |
| `pnpm test:api:e2e` | Ejecutar las pruebas de extremo a extremo. |
| `pnpm format:api` | Aplicar el formato de código. |
| `pnpm check` | Ejecutar las validaciones generales del monorepositorio. |

### Comandos de base de datos

| Comando | Descripción |
| --- | --- |
| `pnpm db:create ../../database/migrations/NombreMigracion` | Crear una migración JavaScript ESM. |
| `pnpm db:status` | Consultar las migraciones de desarrollo. |
| `pnpm db:migrate` | Ejecutar las migraciones pendientes en desarrollo. |
| `pnpm db:revert` | Revertir la última migración ejecutada en desarrollo. |
| `pnpm db:status:test` | Consultar las migraciones de pruebas. |
| `pnpm db:migrate:test` | Ejecutar las migraciones pendientes en pruebas. |
| `pnpm db:revert:test` | Revertir la última migración ejecutada en pruebas. |

Los comandos que necesitan un DataSource compilan previamente el backend para utilizar la configuración actualizada.

## Pruebas automatizadas

El backend utiliza Vitest y Supertest.

Las pruebas unitarias no requieren una conexión con PostgreSQL.

Las pruebas E2E requieren que el servidor PostgreSQL esté disponible y que la base de datos de pruebas esté correctamente configurada.

Las pruebas automatizadas no deben utilizar ni modificar los datos reales de Kinetik.

El comando `pnpm check` no ejecuta ni revierte migraciones sobre la base de desarrollo.

### Inventario de pruebas

Última validación local de la API: 8 de diciembre de 2026, commit `f4a97ef`.

| Suite | Pruebas aprobadas |
| --- | ---: |
| Configuración del entorno | 24 |
| Opciones de persistencia | 7 |
| AppController | 1 |
| HealthService | 3 |
| Projects: dominio | 10 |
| Projects: casos de uso | 10 |
| Productions: dominio | 31 |
| Productions: casos de uso | 33 |
| ProductionDraft: dominio | 42 |
| ProductionDraft: casos de uso | 40 |
| Subtotal unitarias | 201 |
| E2E existentes | 85 |
| ProductionDraft: persistencia E2E | 26 |
| ProductionDraft: endpoints E2E | 44 |
| Subtotal E2E | 155 |
| Total | 356 |

Las pruebas de HealthService comprueban una conexión disponible, un DataSource no inicializado y un fallo durante la consulta.

Las pruebas E2E verifican la configuración de pruebas, la conexión real con PostgreSQL, las restricciones de modificación automática del esquema y las respuestas HTTP del endpoint de salud.

El escenario E2E de indisponibilidad de PostgreSQL utiliza un fallo simulado de la consulta para evitar detener el servicio de base de datos.

## Arquitectura

El backend se desarrolla como un monolito modular, siguiendo las decisiones establecidas en la especificación de ingeniería de Kinetik.

La persistencia utiliza PostgreSQL y TypeORM, con configuraciones independientes para desarrollo y pruebas.

La infraestructura de migraciones está centralizada. Projects, Productions y ProductionDraft cuentan con entidades de persistencia y migraciones versionadas, aplicadas en desarrollo y pruebas.

El módulo Health separa la responsabilidad HTTP del controlador y la comprobación de disponibilidad realizada por el servicio.

Los motores multimedia y las operaciones de procesamiento se integrarán incrementalmente mediante los mecanismos definidos en la especificación de ingeniería.

### Módulos funcionales implementados

Projects y Productions se organizan en capas de dominio, aplicación, infraestructura de persistencia y presentación HTTP.

Los casos de uso dependen de contratos de repositorio. Las implementaciones TypeORM se proporcionan mediante inyección de dependencias.

Productions consulta la existencia y el estado del proyecto asociado para validar las operaciones de escritura.

Los contratos compartidos protegen la estructura de solicitudes y respuestas; el dominio y las restricciones SQL mantienen las reglas e integridad correspondientes.

Las pruebas E2E verifican persistencia, restricciones SQL y operaciones HTTP de ambos módulos. Los escenarios de errores internos utilizan fallos simulados.

### Responsabilidades previstas

- Separar dominio, casos de uso, persistencia e infraestructura según necesidad, con puertos y adaptadores sin abstracciones prematuras.
- Utilizar PostgreSQL para relaciones e integridad y JSONB validado y versionado para composiciones, contexto y configuraciones; definir entidades y migraciones por unidad funcional.
- Gestionar binarios fuera de la BD mediante claves de almacenamiento y rutas configurables. Verificar integridad, preservar originales y salidas finales independientes y reconciliar fallos entre almacenamiento y BD.
- Extender la persistencia de borradores y el control de revisión ya implementados con snapshots históricos inmutables, recuperación de conflictos desde el editor y migraciones explícitas de documentos.
- Separar orquestación de trabajos de HTTP. Preparar recursos antes de renderizar, exigir generación explícita de revisiones previsualizables y mantener estado, cancelación efectiva, reutilización compatible y recuperación. Una operación pesada activa inicialmente; incorporar lotes secuenciales cuando corresponda.
- Integrar capacidades multimedia e IA mediante adaptadores con selección explícita, registro de procedencia, autorización de costos y transferencias privadas y sin sustitución silenciosa de proveedor.

Estas responsabilidades son objetivos de implementación, no servicios ya disponibles.

### Portabilidad y despliegue

El MVP se ejecutará y validará localmente en Windows. El dominio no debe depender de rutas físicas, procesos de Windows ni proveedores concretos. La implementación inicial de almacenamiento y ejecución será local; las interfaces se definirán al necesitarlas. Las particularidades del sistema operativo pertenecen a infraestructura.

Después del MVP se evaluará un despliegue cloud autónomo con PostgreSQL remoto, almacenamiento durable y procesamiento adecuado, sin una PC personal encendida. La API conservará sus contratos; la autenticación, autorización, HTTPS, aislamiento, cuotas y gestión de sesiones deberán implementarse y validarse antes de habilitar acceso remoto. No introducir ahora servicios cloud, workers distribuidos ni dependencias específicas de alojamiento. Consultar [ADR-007](../../docs/decisions/007-deployment-strategy.md).

## Seguridad

- Validar las variables de entorno antes de iniciar la aplicación.
- Restringir el servidor a la interfaz loopback.
- Mantener las configuraciones privadas fuera del repositorio.
- Separar los entornos de desarrollo y pruebas.
- Utilizar usuarios de base de datos sin privilegios administrativos.
- Evitar exponer información interna en las respuestas HTTP.
- Administrar los cambios de esquema mediante migraciones explícitas.
- Respetar las políticas de seguridad de dependencias del monorepositorio.

## Documentación

- [Documentación general de Kinetik](../../README.md).
- [Especificación de ingeniería de software](../../docs/software-engineering-specification.md).
- [Migraciones de base de datos](../../database/migrations/README.md).
- [Diagramas de ingeniería](../../docs/diagrams/README.md).
- [Contratos compartidos y modelo de composición](../../packages/contracts/README.md).
- [Modelo de composición](../../docs/decisions/004-composition-model.md).
- [Flujo de producción](../../docs/decisions/005-production-workflow.md).
- [Integración de proveedores](../../docs/decisions/006-provider-integration.md).
- [Instrucciones de desarrollo](./AGENTS.md).

## Licencia

Software propietario. Sin licencia de distribución pública.
