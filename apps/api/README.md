# Kinetik API

Backend y API REST de Kinetik, desarrollado con NestJS y TypeScript como parte del monorepositorio administrado mediante pnpm Workspaces.

## Estado de implementación

La infraestructura del backend y los módulos básicos de Projects y Productions están implementados.

Actualmente proporciona configuración validada del entorno, conexión con PostgreSQL, infraestructura de migraciones, comprobación de disponibilidad y pruebas automatizadas.

Projects permite crear, listar y consultar proyectos. Productions permite crear, listar, filtrar, consultar y renombrar producciones de reel, historia y carrusel. El contrato común de composición multimedia está implementado en `@kinetik/contracts` e integrado con la persistencia de borradores de Productions. La API permite crear, consultar y actualizar composiciones mediante JSONB y control de revisión.

La biblioteca multimedia y la selección persistente de recursos por producción están implementadas mediante Resources. La edición visual modifica documentos de composición validados. El procesamiento audiovisual definitivo, las versiones históricas, los lotes y el despliegue cloud permanecen pendientes.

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

### Configuración multimedia

| Variable | Valor predeterminado | Restricción |
| --- | --- | --- |
| `MEDIA_MAX_IMPORT_BYTES` | `536870912` (512 MiB) | Entero entre 1 y 536870912 bytes. |
| `MEDIA_STORAGE_ROOT` | `kinetik-data` dentro del directorio personal del usuario | Ruta absoluta opcional; no se admite la raíz del sistema de archivos. |

Configurar los valores efectivos en `apps/api/.env`, no en `.env.example`. Reiniciar el backend después de modificar la configuración.

El endpoint `GET /assets/capabilities` comunica el límite efectivo. Las pruebas E2E utilizan un límite independiente de 1 MiB y almacenamiento temporal aislado.

### Configuración opcional de narración

| Variable | Uso |
| --- | --- |
| `QWEN_PYTHON_PATH` | Intérprete Python compatible |
| `VOICE_REFERENCES_ROOT` | Directorio de referencias vocales |

Ambas rutas deben ser absolutas.

La API puede iniciarse sin estas variables.
El adaptador real se habilita cuando ambas están configuradas.

NarrationModule registra el catálogo vocal y el proveedor
SPEECH_SYNTHESIZER. El modelo se carga bajo demanda.

El runtime requiere el script runtime/qwen/synthesize.py,
FFmpeg y las dependencias compatibles de Qwen3-TTS.

La integración actual es interna. Los endpoints,
la persistencia y los controles web permanecen pendientes.

Consultar [Integración de Qwen3-TTS](../../docs/integrations/qwen-tts.md).

### Configuración opcional de transcripción

| Variable | Uso |
| --- | --- |
| `WHISPER_CLI_PATH` | Ejecutable local de Whisper.cpp |
| `WHISPER_MODEL_PATH` | Modelo Small multilingüe |
| `FFMPEG_PATH` | Ejecutable local de FFmpeg |

Las tres rutas deben ser absolutas.

NarrationModule registra el proveedor AUDIO_TRANSCRIBER.
La API puede iniciarse sin configurar Whisper.

La síntesis y la transcripción se habilitan independientemente.
Los motores se ejecutan bajo demanda.

La configuración predeterminada utiliza español, DTW y CPU.
El método convencional está disponible explícitamente.

La transcripción conserva los tiempos por palabra, los metadatos
del motor y las advertencias de normalización temporal.

La integración actual es interna. Los endpoints y la persistencia
de resultados permanecen pendientes.

Consultar [Integración de Whisper.cpp](../../docs/integrations/whisper-cpp.md).

### Configuración opcional de renderizado MP4

Configurar cuatro rutas absolutas en apps/api/.env (no versionado):

| Variable | Uso |
| --- | --- |
| `FFMPEG_PATH` | Ejecutable local de FFmpeg, compartido con la transcripción |
| `FFPROBE_PATH` | Ejecutable local de FFprobe |
| `RENDER_HYPERFRAMES_CLI` | Archivo bin/hyperframes.mjs de la instalación autorizada |
| `RENDER_FONT_ROOT` | Directorio @fontsource de la aplicación web |

FFmpeg y FFprobe deben estar disponibles en PATH para HyperFrames.
Se puede utilizar la instalación local verificada de la POC y
apps/web/node_modules/@fontsource. Reiniciar la API tras configurar las
variables. Si falta alguna ruta, la solicitud de generación responde 503.

POST /productions/:id/generate acepta expectedRevision y devuelve 202.
GET /jobs/:id consulta el estado; POST /jobs/:id/cancel solicita cancelación.
Cada intento completado no eliminado conserva result.mp4 y manifest.json en el directorio
productions/<productionId>/renders/<jobId> de MEDIA_STORAGE_ROOT.
El manifiesto vincula versión, hash de composición, tamaño, SHA-256,
fotogramas y perfil. La API de revisión y exportación ofrece:

- GET /productions/:id/render-jobs: historial por producción, versión, resultado y decisión.
- GET /jobs/:id/result: reproducción MP4 de trabajos COMPLETED con rangos de bytes.
- PUT /jobs/:id/review: decisión APPROVED o REJECTED y notas opcionales.
- GET /jobs/:id/export: descarga de un MP4 aprobado, previa verificación SHA-256.
- DELETE /jobs/:id/result: elimina solo el MP4 y manifiesto administrados de un resultado rechazado (204). Los resultados en otros estados no son elegibles (409); un trabajo inexistente devuelve 404. Una eliminación parcial conserva una intención persistente y devuelve un error reintentable.

La decisión se vincula al trabajo y su versión exacta. Cada trabajo tiene un número de generación estable por contenido, independiente de la versión. El historial visible conserva intentos no eliminados e identifica archivos no disponibles. La eliminación persiste primero deletion_requested_at para evitar cambios de revisión concurrentes y después deleted_at al completar la remoción; el registro permanece para trazabilidad y numeración. Durante la eliminación no se permite aprobar, revisar o abrir el resultado. El reintento de una eliminación completada es idempotente; no afecta borradores, recursos originales ni copias externas. Aplicar las migraciones 1798555200001 y 1798555200002 tanto en desarrollo como en pruebas; la reversión de la segunda se bloquea cuando ya existe una intención de eliminación.
El cliente debe consultar el estado del resultado; un trabajo completado
con archivos ausentes o alterados no permite aprobar ni exportar ese archivo.

La prueba E2E real es opcional en CI sin motores instalados. Para ejecutarla,
configurar las cuatro variables de entorno y KINETIK_REAL_RENDER_TEST=1,
utilizando exclusivamente la base de datos de pruebas.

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
| GET | `/productions/:id/resources` | Consultar la selección persistente del espacio de trabajo. |
| POST | `/productions/:id/resources` | Incorporar uno o varios recursos compatibles. |
| DELETE | `/productions/:id/resources/:assetId` | Retirar una asociación sin eliminar el archivo. |
| POST | `/assets` | Importar un recurso mediante multipart. |
| GET | `/assets` | Listar recursos disponibles según ámbito y filtros. |
| GET | `/assets/capabilities` | Consultar el límite efectivo de importación. |
| GET | `/assets/:id` | Consultar los metadatos actuales o históricos. |
| GET | `/assets/:id/content` | Entregar contenido multimedia por streaming HTTP. |
| GET | `/assets/:id/deletion-impact` | Consultar borradores afectados y token de confirmación. |
| DELETE | `/assets/:id` | Ejecutar una eliminación confirmada o reintentar una pendiente. |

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

### Recursos multimedia

El módulo Resources separa dominio, aplicación, persistencia, almacenamiento, inspección y presentación HTTP. `MediaAsset` identifica el recurso lógico y `AssetFile` identifica su contenido físico. La implementación actual conserva una identidad de archivo por recurso y no sobrescribe sus bytes.

La importación recibe una petición multipart con un campo `metadata` que contiene JSON validado mediante `mediaAssetUploadMetadataSchema`, y un único campo binario `file`. Los metadatos incluyen nombre, nombre original del archivo, ámbito, descripción y licencia cuando corresponda.

La API admite los siguientes ámbitos:

- `GLOBAL`: recurso compartido entre proyectos.
- `PROJECT`: recurso asociado a un proyecto.
- `PRODUCTION`: recurso exclusivo de una producción perteneciente al proyecto indicado.

Las escrituras requieren un proyecto activo cuando corresponda. Los listados admiten `projectId`, `productionId`, `mediaType` y `search`. Un listado sin contexto devuelve recursos globales; con proyecto incluye globales y propios del proyecto; con producción incorpora también los exclusivos de esa producción. Los recursos no disponibles quedan excluidos del listado.

#### Formatos e inspección

| Tipo | Formatos admitidos |
| --- | --- |
| Imagen | PNG, JPEG y WebP estáticos. |
| Video | MP4 con H.264 y AAC opcional. |
| Audio | MP3, WAV con variantes PCM admitidas y M4A con AAC. |

El contenido se identifica mediante inspección de bytes y metadatos, no exclusivamente por extensión o MIME declarado. Sharp valida y decodifica imágenes estáticas dentro de los límites establecidos. FFprobe inspecciona los flujos audiovisuales con límites de tiempo y salida. Esta inspección no acredita la decodificación completa de todos los fotogramas ni la compatibilidad universal con navegadores.

#### Almacenamiento e integridad

Los archivos HTTP temporales se reciben en disco mediante Multer. El servicio prepara una copia gestionada, calcula SHA-256 durante la transferencia, inspecciona el contenido y publica el archivo mediante una operación exclusiva. Los originales externos permanecen intactos.

Las claves de almacenamiento utilizan identificadores generados por la aplicación. Los archivos reutilizables se ubican bajo `library/`; los exclusivos de producción, bajo `productions/{productionId}/resources/`. Las rutas físicas no forman parte del contrato HTTP.

La publicación utiliza enlaces físicos dentro del almacenamiento gestionado y requiere un sistema de archivos compatible. El directorio raíz debe estar bajo control del operador. La implementación comprueba rutas y archivos gestionados, pero no constituye aislamiento frente a procesos locales hostiles.

La persistencia registra los metadatos, las relaciones y la identidad del archivo en PostgreSQL. Se contempla limpieza compensatoria ante fallos de importación. Una interrupción abrupta puede requerir reconciliación posterior; no existe todavía un proceso general de recuperación automática de archivos huérfanos.

#### Entrega HTTP

`GET /assets/:id/content` devuelve los bytes gestionados con el MIME detectado, `Accept-Ranges: bytes` y control de caché. Admite rangos individuales cerrados, abiertos y de sufijo, respuestas HTTP 206, rechazo de rangos inválidos con HTTP 416 y consulta de cabeceras mediante HEAD.

La API verifica disponibilidad y coincidencia del tamaño registrado. No recalcula SHA-256 en cada reproducción.

#### Eliminación y recuperación

Consultar primero `GET /assets/:id/deletion-impact` para identificar borradores referenciados y obtener el token de confirmación. La eliminación recibe `confirmationToken` como parámetro de consulta y vuelve a comprobar el impacto actual.

El ciclo de disponibilidad es `AVAILABLE` → `DELETION_PENDING` → `DELETED`. El servicio registra la intención antes de eliminar los bytes y conserva los metadatos históricos después de completar la operación. Si la eliminación física falla, puede reintentarse mediante una nueva consulta de impacto.

No existe papelera ni restauración de bytes eliminados. La coordinación con reservas de trabajos activos, el histórico de versiones y la independencia de las salidas finales se completarán en las unidades funcionales correspondientes.

#### Respuestas de error

| HTTP | Significado |
| --- | --- |
| 400 | Identificador, metadatos o solicitud inválidos. |
| 404 | Recurso, contexto o archivo inexistente. |
| 409 | Proyecto archivado, conflicto de estado, archivo cambiado o confirmación desactualizada. |
| 410 | Contenido de un recurso no disponible. |
| 413 | Archivo superior al límite configurado. |
| 415 | Formato o códec no admitido. |
| 416 | Rango de contenido inválido. |
| 422 | Archivo vacío, inválido o no verificable. |
| 503 | Herramienta de inspección no disponible. |

### Selección multimedia del espacio de trabajo

La biblioteca, la selección persistente de un contenido y las referencias de la composición son independientes.

Incorporar recursos al espacio de trabajo no crea elementos en el lienzo. Retirarlos no elimina archivos, referencias ni modifica la revisión del borrador.

Las tres operaciones devuelven HTTP 200, `Cache-Control: no-store` y un objeto `{ "assetIds": [...] }` con los identificadores UUID de los recursos disponibles asociados.

GET admite contenidos de proyectos archivados. Las escrituras requieren un proyecto activo.

POST recibe un objeto con una lista no vacía de identificadores UUID. Se validan producción, disponibilidad y compatibilidad de los ámbitos GLOBAL, PROJECT y PRODUCTION antes de persistir las asociaciones.

No se crean asociaciones duplicadas ni incorporaciones parciales ante una selección inválida.

DELETE retira exclusivamente la asociación indicada y es idempotente.

Los errores se expresan mediante HTTP 400, 404 o 409 según la estructura, existencia o conflicto de estado.

La tabla `production_resources` registra `production_id`, `asset_id` y `added_at`, con clave primaria compuesta y claves foráneas ON DELETE CASCADE.

La migración `1797252000000-CreateProductionResources.js` inicializa las selecciones a partir de referencias compatibles de borradores existentes.

La persistencia utiliza un contrato de repositorio y una implementación TypeORM.

La importación y la asociación son operaciones independientes. Si la primera tiene éxito y la segunda falla, el frontend permite reintentar la asociación sin transferir nuevamente el archivo.

La eliminación física permanece en la biblioteca principal y requiere comprobar su impacto.

### Consultas del dashboard operativo

GET /dashboard/:module admite summary, drafts, jobs o projects. Cada consulta es independiente, con projectId opcional (UUID), limit de 1 a 50 (3 por defecto) y offset no negativo (0 por defecto, hasta siete dígitos). Las listas devuelven items y hasMore; summary devuelve conteos activos de proyectos, contenidos, trabajos en proceso y resultados aprobados según el alcance. Las producciones y aprobaciones no equivalen a publicaciones en redes. Los trabajos eliminados se excluyen de los resultados y del cálculo del último trabajo del borrador. Las consultas no leen ni verifican físicamente todos los MP4; la disponibilidad se comprueba con las operaciones de resultado. No hay métricas externas ni datos simulados.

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

Los archivos de pruebas E2E se ejecutan secuencialmente porque comparten una misma base de datos PostgreSQL. Esto evita que las modificaciones temporales de una suite interfieran con las consultas de otra.

Las pruebas unitarias conservan su ejecución paralela.

Las pruebas automatizadas no deben utilizar ni modificar los datos reales de Kinetik.

El comando `pnpm check` no ejecuta ni revierte migraciones sobre la base de desarrollo.

### Inventario de pruebas

Línea base histórica de validación de la API: 9 de diciembre de 2026, código del commit `e28939d`.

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
| Resources: configuración del entorno | 15 |
| Resources: dominio | 43 |
| Resources: almacenamiento local | 53 |
| Resources: inspección multimedia | 30 |
| Resources: casos de uso | 55 |
| Subtotal unitarias | 397 |
| E2E existentes | 85 |
| ProductionDraft: persistencia E2E | 26 |
| ProductionDraft: endpoints E2E | 44 |
| Resources: persistencia E2E | 50 |
| Resources: referencias de borradores E2E | 8 |
| Resources: endpoints E2E | 38 |
| Subtotal E2E | 251 |
| Total | 648 |

Las pruebas de HealthService comprueban una conexión disponible, un DataSource no inicializado y un fallo durante la consulta.

Las pruebas E2E verifican la configuración de pruebas, la conexión real con PostgreSQL, las restricciones de modificación automática del esquema y las respuestas HTTP del endpoint de salud.

El escenario E2E de indisponibilidad de PostgreSQL utiliza un fallo simulado de la consulta para evitar detener el servicio de base de datos.

#### Validación de la issue #16

La validación de aplicación del 15/12/2026 sobre `53bb688` completó correctamente `validate:api`.

| Suite | Inventario acumulado |
| --- | ---: |
| API unitarias | 397 |
| API E2E | 271 |
| Total | 668 |

Las ampliaciones comprueban composiciones, integridad relacional, persistencia, ámbitos, incorporación múltiple y retirada de asociaciones.

El extracto final de aquella validación no contiene los resúmenes individuales de API. La issue #16 se integró posteriormente mediante el PR #30.

#### Estabilización de las pruebas E2E

Después de integrar la issue #17 se detectó una interferencia potencial entre suites E2E que compartían PostgreSQL.

La configuración secuencial de Vitest aprobó dos ejecuciones locales consecutivas de 271 pruebas en 10 archivos.

El inventario de pruebas permanece sin cambios.

#### Validación de narración — Issue #20

Validación local del 21/12/2026 sobre `e73e4b7`.

| Suite | Pruebas aprobadas |
| --- | ---: |
| API unitarias | 480 |
| API E2E | 271 |
| Runtime Python independiente | 17 |
| Total | 768 |

Se incorporaron 83 pruebas TypeScript y 17 Python.

Se verificaron catálogo, permisos, resultados,
configuración, aislamiento, cancelación y limpieza.

La síntesis real desde NestJS se validó adicionalmente
con Valentina V2 para evaluación privada.

## Arquitectura

El backend se desarrolla como un monolito modular, siguiendo las decisiones establecidas en la especificación de ingeniería de Kinetik.

La persistencia utiliza PostgreSQL y TypeORM, con configuraciones independientes para desarrollo y pruebas.

La infraestructura de migraciones está centralizada. Projects, Productions, ProductionDraft y Resources cuentan con entidades de persistencia y migraciones versionadas. La relación production_resources fue verificada en desarrollo y pruebas.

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
