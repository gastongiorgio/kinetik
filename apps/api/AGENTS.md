# Instrucciones de desarrollo — Kinetik API

## Fuente de verdad

- Consultar `docs/software-engineering-specification.md` desde la raíz del repositorio.
- Respetar los requisitos, decisiones de arquitectura y convenciones documentadas.
- No introducir cambios de arquitectura o dependencias sin justificación.

## Stack tecnológico

- Node.js 24.
- NestJS 12 con Express.
- TypeScript 6 con ESM y NodeNext.
- pnpm Workspaces.
- Vitest y Supertest.
- ESLint y Prettier.
- PostgreSQL y TypeORM como tecnologías de persistencia previstas.

## Arquitectura

- Mantener un monolito modular.
- Organizar el código por módulos funcionales.
- Mantener el dominio independiente de frameworks y tecnologías de persistencia.
- Aplicar puertos y adaptadores cuando corresponda.
- Utilizar migraciones versionadas y mantener deshabilitada la sincronización automática del esquema.
- Evitar abstracciones innecesarias.

## Convenciones

- Escribir identificadores de código en inglés.
- Escribir comentarios y documentación en español.
- Utilizar extensiones `.js` en importaciones relativas ESM.
- Mantener el tipado estricto.
- No incluir credenciales, secretos ni rutas personales en Git.
- No incorporar servicios externos sin autorización.

## Pruebas

- Mantener el código funcional en `src/`.
- Organizar las pruebas unitarias en `tests/unit/`.
- Organizar las pruebas de integración en `tests/integration/`.
- Organizar las pruebas E2E en `tests/e2e/`.
- Incorporar pruebas para cada comportamiento nuevo o modificado.
- Ejecutar las validaciones antes de registrar cambios.

## Control de versiones

- Trabajar con GitHub Flow.
- Crear ramas por funcionalidad o unidad de trabajo.
- Realizar commits atómicos mediante Conventional Commits en inglés.
- Incorporar archivos mediante rutas explícitas.
- No utilizar `git add .`.
- No ejecutar git add, commit, push o pull automáticamente.
- Conservar la POC v0.1.0 funcional e independiente.