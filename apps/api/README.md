# Kinetik API

Backend y API REST de Kinetik, desarrollado con NestJS y TypeScript como parte del monorepositorio administrado mediante pnpm Workspaces.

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

- `src/`: código fuente de la aplicación.
- `src/config/`: configuración y validación de variables de entorno.
- `src/database/`: opciones de persistencia y DataSource de desarrollo y pruebas.
- `tests/unit/`: pruebas unitarias.
- `tests/e2e/`: pruebas de extremo a extremo.
- `../../database/migrations/`: migraciones versionadas del esquema PostgreSQL.

## Instalación

Las dependencias se administran desde la raíz del monorepositorio mediante `pnpm install`.

No se mantiene un archivo de bloqueo independiente para el backend.

## Comandos

Ejecutar los siguientes comandos desde la raíz del repositorio.

| Comando | Descripción |
| --- | --- |
| `pnpm dev:api` | Iniciar el servidor en desarrollo. |
| `pnpm build:api` | Compilar el backend. |
| `pnpm start:api` | Ejecutar el backend compilado. |
| `pnpm validate:api` | Ejecutar todas las validaciones del backend. |
| `pnpm --filter @kinetik/api run format` | Aplicar el formato de código. |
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

## Configuración del entorno

Crear un archivo `.env` dentro de `apps/api/` utilizando `.env.example` como plantilla.

Completar las credenciales correspondientes a la instalación local de PostgreSQL.

Las variables se cargan mediante ConfigModule y se validan con Zod antes de iniciar la aplicación.

Los archivos `.env` y `.env.test` son privados y no deben incorporarse al control de versiones.

Las pruebas E2E utilizan variables de entorno independientes de la configuración local.

## Servidor local

El servidor escucha por defecto en `http://127.0.0.1:3000`.

El endpoint inicial `GET /` permite verificar el funcionamiento básico de la aplicación.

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

Crear el archivo `.env.test` utilizando `.env.test.example` como plantilla y completar la contraseña del usuario de pruebas.

Los usuarios de desarrollo y pruebas no deben tener permisos de conexión sobre la base de datos del otro entorno.

La aplicación valida que las pruebas automatizadas utilicen exclusivamente la configuración de persistencia destinada a pruebas.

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

## Pruebas automatizadas

Las pruebas unitarias no requieren una conexión con PostgreSQL.

Las pruebas E2E requieren que el servidor PostgreSQL esté disponible y que la base de datos de pruebas esté correctamente configurada.

Las pruebas automatizadas no deben utilizar ni modificar los datos reales de Kinetik.

El comando `pnpm check` no ejecuta ni revierte migraciones sobre la base de desarrollo.

## Arquitectura

El backend se desarrolla como un monolito modular, siguiendo las decisiones establecidas en la especificación de ingeniería de Kinetik.

La persistencia utiliza PostgreSQL y TypeORM, con configuraciones independientes para desarrollo y pruebas.

La infraestructura de migraciones está centralizada y los cambios del esquema se incorporarán junto con los módulos funcionales correspondientes.

## Documentación

Consultar la [especificación de ingeniería de software](../../docs/software-engineering-specification.md).

## Licencia

Proyecto privado. Sin licencia de distribución pública.