# Kinetik API

Backend y API REST de Kinetik, desarrollado con NestJS y TypeScript como parte del monorepositorio administrado mediante pnpm Workspaces.

## Stack tecnológico

- Node.js 24
- NestJS 12
- Express
- TypeScript 6
- Vitest
- Supertest
- ESLint
- Prettier

## Estructura

- `src/`: código fuente de la aplicación.
- `tests/unit/`: pruebas unitarias.
- `tests/e2e/`: pruebas de extremo a extremo.

## Instalación

Las dependencias se administran desde la raíz del monorepositorio mediante `pnpm install`.

No se mantiene un archivo de bloqueo independiente para el backend.

## Comandos

Ejecutar los siguientes comandos desde la raíz del repositorio.

| Comando | Descripción |
| --- | --- |
| `pnpm --filter @kinetik/api run start:dev` | Iniciar el servidor en desarrollo. |
| `pnpm --filter @kinetik/api run build` | Compilar el backend. |
| `pnpm --filter @kinetik/api run start:prod` | Ejecutar el backend compilado. |
| `pnpm --filter @kinetik/api run validate` | Ejecutar todas las validaciones del backend. |
| `pnpm --filter @kinetik/api run format` | Aplicar el formato de código. |

## Configuración del entorno

Crear un archivo `.env` dentro de `apps/api/` utilizando `.env.example` como plantilla.

Completar las credenciales correspondientes a la instalación local de PostgreSQL.

Las variables se cargan mediante ConfigModule y se validan con Zod antes de iniciar la aplicación.

El archivo `.env` es privado y no debe incorporarse al control de versiones.

Las pruebas E2E utilizan variables de entorno independientes de la configuración local.

## Servidor local

El servidor escucha por defecto en `http://127.0.0.1:3000`.

El endpoint inicial `GET /` permite verificar el funcionamiento básico de la aplicación.

## Arquitectura

El backend se desarrolla como un monolito modular, siguiendo las decisiones establecidas en la especificación de ingeniería de Kinetik.

La integración con PostgreSQL, TypeORM y los módulos funcionales se realizará incrementalmente.

## Documentación

Consultar la [especificación de ingeniería de software](../../docs/software-engineering-specification.md).

## Licencia

Proyecto privado. Sin licencia de distribución pública.