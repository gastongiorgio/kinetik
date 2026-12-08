# Instrucciones de desarrollo — Kinetik API

## Fuente de verdad

- Consultar `docs/software-engineering-specification.md` desde la raíz del repositorio.
- Consultar el README del backend para conocer la infraestructura implementada.
- Consultar `docs/decisions/` y `docs/diagrams/` desde la raíz del repositorio. La especificación vigente y los ADR prevalecen sobre los diagramas históricos.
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

## Alcance y portabilidad

- Priorizar completar y validar el MVP local en la PC; mantener acceso local por loopback.
- Preparar contratos portables y límites de almacenamiento y ejecución cuando los módulos los necesiten; implementar únicamente los adaptadores locales necesarios.
- No acoplar el dominio a rutas absolutas, archivos físicos, herramientas de Windows, proveedores ni alojamiento específico. Encapsular particularidades del sistema operativo en infraestructura.
- Diferir cloud autónomo, autenticación remota, almacenamiento remoto, workers distribuidos y servicios de alojamiento hasta después del MVP local. No implementar acceso remoto dependiente de una PC personal encendida ni una app móvil nativa.
- No contratar servicios ni introducir gastos, proveedores o infraestructura anticipada. La comercialización del software queda fuera del MVP.

## Persistencia

- Utilizar PostgreSQL y TypeORM.
- Mantener las opciones de conexión centralizadas.
- Mantener bases de datos y usuarios independientes para desarrollo y pruebas.
- Utilizar migraciones versionadas.
- Mantener deshabilitadas la sincronización automática, la eliminación automática del esquema y la ejecución automática de migraciones.
- Verificar las migraciones en la base de datos de pruebas antes de aplicarlas en desarrollo.
- No modificar retroactivamente migraciones ya aplicadas.
- Revisar las operaciones destructivas y realizar copias de seguridad cuando corresponda.
- Diseñar entidades y migraciones por funcionalidad; utilizar JSONB validado y versionado para documentos de composición y configuración cuando corresponda.
- Mantener binarios fuera de PostgreSQL, con claves de almacenamiento gestionadas, integridad verificable, originales externos intactos y salidas finales independientes de la biblioteca.
- Coordinar operaciones de archivos y BD mediante reserva, intención y reconciliación; no asumir atomicidad entre ambos sistemas.
- Controlar revisiones de borradores para detectar escrituras concurrentes; preservar snapshots y versiones históricas inmutables. No bloquear el borrado de recursos por uso histórico; advertir impacto y proteger usos activos.

## Módulos funcionales y contratos

- Mantener Projects y Productions como módulos diferenciados.
- Reutilizar los esquemas Zod y tipos de `@kinetik/contracts`.
- Consultar `packages/contracts/README.md` para conocer el contrato común de composición, sus unidades, reglas y limitaciones.
- Validar solicitudes y respuestas mediante los contratos correspondientes.
- Mantener las reglas de negocio en dominio y casos de uso.
- Conservar la pertenencia obligatoria de cada producción a un proyecto.
- Impedir la creación y el cambio de nombre de producciones asociadas a proyectos archivados, manteniendo sus consultas.
- Incorporar la persistencia de borradores, la integración del contrato de composición existente y las versiones multimedia incrementalmente.
- No confundir una producción persistida con un resultado multimedia generado.

## API REST

- Mantener contratos HTTP explícitos y consistentes.
- Utilizar códigos de estado HTTP adecuados.
- Validar los datos recibidos.
- No exponer detalles internos, credenciales ni información sensible en las respuestas.
- Mantener la comprobación de disponibilidad mediante `GET /health`.
- No representar como disponibles servicios que no hayan sido comprobados.

## Composición y procesamiento

- Reutilizar `CompositionDocument` y `compositionDocumentSchema` como contrato común versionado e independiente del motor. No duplicar sus estructuras ni sus validaciones internas.
- Separar la validación estructural y semántica del documento de las validaciones operativas de recursos, pertenencia al proyecto, disponibilidad, integridad y compatibilidad de procesamiento.
- No interpretar la validez del documento como autorización de generación ni como garantía de que pueda renderizarse.
- No modificar snapshots históricos cuando desaparezcan los archivos referenciados.
- No ejecutar código arbitrario recibido o generado por IA.
- Separar preparación de recursos y vista previa del render definitivo. Exigir una acción explícita sobre la revisión previsualizable seleccionada; no crear una aprobación previa redundante.
- Desacoplar la ejecución de operaciones pesadas de la atención HTTP; responder 202 cuando se acepte un trabajo asíncrono y ofrecer consulta de estado. No declarar finalizado un trabajo antes de validar sus salidas.
- Mantener una operación pesada activa inicialmente; incorporar trabajos persistentes y lotes homogéneos secuenciales cuando se implementen. Respetar selecciones, revisiones, dependencias y políticas de error.
- Verificar cancelación efectiva y procesos descendientes antes de liberar recursos; detectar interrupciones y exigir acción explícita para recuperar cuando corresponda.
- Reutilizar etapas solo si coinciden entradas, parámetros relevantes, versiones e integridad; permitir regeneración selectiva. Mantener segmentación semántica común de subtítulos para SRT y composición.
- Seleccionar motores y proveedores según capacidad y preferencia autorizada; informar faltantes, sin fallback silencioso, descargas, gastos ni transmisión de datos privados no autorizados.
- Registrar procedencia, versiones, configuración efectiva y resultados sin secretos; revisar licencias antes del uso correspondiente. Exportar resultados exactos confirmados sin sobrescribirlos ni regenerarlos innecesariamente.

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
- Incorporar pruebas de reglas de negocio, conflictos de revisión, contratos, integridad de almacenamiento y recuperación conforme se implementen; utilizar recursos aislados y adaptadores simulados cuando corresponda.
- Complementar las pruebas de procesamiento con salidas reales, comprobaciones de integridad y revisión audiovisual cuando sea necesario. No presentar validaciones futuras como ejecutadas.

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
- Proporcionar el contenido completo de los archivos de código que deban crearse o modificarse manualmente. Para documentación existente, utilizar preferentemente comandos PowerShell verificables, separados por archivo. Indicar siempre la ruta exacta y evitar sustituciones manuales dispersas.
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
