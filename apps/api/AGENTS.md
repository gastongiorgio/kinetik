# Instrucciones de desarrollo — Kinetik API

## Fuente de verdad

- Consultar `docs/software-engineering-specification.md` desde la raíz del repositorio.
- Consultar el README del backend para conocer la infraestructura implementada.
- Respetar los requisitos, decisiones de arquitectura y convenciones documentadas.
- No introducir cambios de arquitectura o dependencias sin justificación.
- Diferenciar las funcionalidades implementadas de las funcionalidades previstas.

## Stack tecnológico

- Node.js 24.
- NestJS 12 con Express.
- TypeScript 6 con ESM y NodeNext.
- PostgreSQL 17.
- TypeORM.
- Zod.
- pnpm Workspaces.
- Vitest y Supertest.
- ESLint y Prettier.

## Arquitectura

- Mantener un monolito modular.
- Organizar el código por módulos funcionales.
- Separar las responsabilidades de controladores, servicios, dominio e infraestructura cuando corresponda.
- Mantener el dominio independiente de frameworks y tecnologías de persistencia.
- Aplicar puertos y adaptadores cuando corresponda.
- Utilizar inyección de dependencias.
- Evitar abstracciones innecesarias.
- Priorizar la implementación incremental de funcionalidades utilizables.
- No trasladar código experimental de la POC sin revisar su responsabilidad, calidad y adecuación a la arquitectura.

## Persistencia

- Utilizar PostgreSQL y TypeORM.
- Mantener las opciones de conexión centralizadas.
- Mantener bases de datos y usuarios independientes para desarrollo y pruebas.
- Utilizar migraciones versionadas.
- Mantener deshabilitadas la sincronización automática, la eliminación automática del esquema y la ejecución automática de migraciones.
- Verificar las migraciones en la base de datos de pruebas antes de aplicarlas en desarrollo.
- No modificar retroactivamente migraciones ya aplicadas.
- Revisar las operaciones destructivas y realizar copias de seguridad cuando corresponda.

## API REST

- Mantener contratos HTTP explícitos y consistentes.
- Utilizar códigos de estado HTTP adecuados.
- Validar los datos recibidos.
- No exponer detalles internos, credenciales ni información sensible en las respuestas.
- Mantener la comprobación de disponibilidad mediante `GET /health`.
- No representar como disponibles servicios que no hayan sido comprobados.

## Convenciones

- Escribir identificadores de código en inglés.
- Escribir comentarios y documentación en español.
- Utilizar extensiones `.js` en importaciones relativas ESM.
- Mantener el tipado estricto.
- Evitar el uso innecesario de `any`.
- No incluir credenciales, secretos ni rutas personales en Git.
- No incorporar servicios externos sin autorización.

## Dependencias

- Utilizar pnpm Workspaces y el archivo de bloqueo compartido.
- Consultar las versiones disponibles y sus requisitos de compatibilidad antes de incorporar dependencias.
- Utilizar versiones estables y exactas para las nuevas dependencias.
- Respetar la antigüedad mínima de publicación configurada en `pnpm-workspace.yaml`.
- No desactivar las políticas de seguridad ni introducir excepciones sin una justificación y aprobación explícitas.
- No actualizar dependencias ajenas a la unidad de trabajo sin necesidad.

## Pruebas

- Mantener el código funcional en `src/`.
- Organizar las pruebas unitarias en `tests/unit/`.
- Organizar las pruebas de integración en `tests/integration/` cuando se incorporen.
- Organizar las pruebas E2E en `tests/e2e/`.
- Incorporar pruebas para cada comportamiento nuevo o modificado.
- Mantener las pruebas unitarias independientes de servicios externos.
- Utilizar exclusivamente la base de datos de pruebas para las pruebas E2E.
- No ejecutar operaciones de prueba sobre datos reales de desarrollo.
- Ejecutar las validaciones antes de registrar cambios.

## Validación

Ejecutar desde la raíz del repositorio:

`pnpm format:api`

`pnpm validate:api`

Para comprobar el monorepositorio completo:

`pnpm check`

Mantener las operaciones repetitivas agrupadas mediante scripts de pnpm.

No considerar una funcionalidad validada hasta obtener los resultados de las comprobaciones correspondientes.

## Metodología de trabajo

- Dividir el desarrollo en unidades técnicas pequeñas, coherentes y verificables.
- Priorizar funcionalidades utilizables sobre infraestructura innecesaria.
- Mantener el alcance de cada rama y evitar incorporar funcionalidades no relacionadas.
- Cuando los cambios se proporcionen como instrucciones manuales, indicar comandos de PowerShell compatibles con el entorno de desarrollo.
- Proporcionar comandos explícitos de creación de directorios y archivos nuevos.
- Proporcionar el contenido completo de los archivos que deban crearse o modificarse manualmente.
- Evitar sobrescribir archivos existentes accidentalmente.
- Mantener actualizada la documentación correspondiente.

## Control de versiones

- Trabajar con GitHub Flow.
- Crear ramas por funcionalidad o unidad de trabajo.
- Realizar commits atómicos mediante Conventional Commits en inglés.
- Validar y revisar los cambios antes de preparar un commit.
- Incorporar archivos mediante rutas explícitas.
- No utilizar `git add .`.
- No ejecutar `git add`, `git commit`, `git push` ni `git pull` automáticamente.
- Conservar la POC v0.1.0 funcional e independiente.