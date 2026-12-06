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
- `tests/unit/`: pruebas unitarias.
- `tests/e2e/`: pruebas de extremo a extremo.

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

### Gestión del esquema

La sincronización automática, la eliminación automática del esquema y la ejecución automática de migraciones están deshabilitadas.

El esquema de la base de datos se administrará mediante migraciones versionadas.

## Pruebas automatizadas

Las pruebas unitarias no requieren una conexión con PostgreSQL.

Las pruebas E2E requieren que el servidor PostgreSQL esté disponible y que la base de datos de pruebas esté correctamente configurada.

Las pruebas automatizadas no deben utilizar ni modificar los datos reales de Kinetik.

## Arquitectura

El backend se desarrolla como un monolito modular, siguiendo las decisiones establecidas en la especificación de ingeniería de Kinetik.

La persistencia utiliza PostgreSQL y TypeORM, con configuraciones independientes para desarrollo y pruebas.

Los módulos funcionales y las migraciones de base de datos se incorporarán incrementalmente.

## Documentación

Consultar la [especificación de ingeniería de software](../../docs/software-engineering-specification.md).

## Licencia

Proyecto privado. Sin licencia de distribución pública.