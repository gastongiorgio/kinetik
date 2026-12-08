# Migraciones de base de datos

Este directorio contiene las migraciones versionadas del esquema PostgreSQL de Kinetik.

## Convenciones

- Las migraciones utilizan JavaScript ESM.
- Los nombres de archivos incluyen una marca temporal y una descripción en inglés.
- Cada migración implementa los métodos `up()` y `down()`.
- Los cambios del esquema deben ser explícitos y revisables.
- Las migraciones aplicadas no deben modificarse retroactivamente.

## Seguridad

La sincronización automática del esquema está deshabilitada.

Las migraciones deben verificarse en la base de datos de pruebas antes de aplicarse sobre la base de desarrollo.

Las operaciones destructivas requieren una revisión previa y, cuando corresponda, una copia de seguridad.

Las migraciones no deben contener credenciales, rutas personales ni datos privados.

## Configuración

Las opciones de conexión y los DataSource se encuentran en `apps/api/src/database/`.

Las bases de datos de desarrollo y pruebas utilizan usuarios y credenciales independientes, pero comparten las mismas migraciones.

TypeORM registra las migraciones ejecutadas en la tabla `migrations`.

## Migraciones implementadas

| Migración | Responsabilidad |
| --- | --- |
| `1796601600000-CreateProjects.js` | Creación de la tabla de proyectos. |
| `1796735291529-CreateProductions.js` | Creación de la tabla de producciones. |

Ambas migraciones se encuentran aplicadas en desarrollo y pruebas, según la validación del 8 de diciembre de 2026.

### Tabla productions

| Campo | Tipo | Restricción |
| --- | --- | --- |
| `id` | UUID | Clave primaria. |
| `project_id` | UUID | Referencia obligatoria a `projects.id`. |
| `name` | VARCHAR(120) | Obligatorio; no vacío según `btrim`. |
| `content_type` | VARCHAR(8) | REEL, STORY o CAROUSEL. |
| `created_at` | TIMESTAMPTZ(3) | Obligatorio. |
| `updated_at` | TIMESTAMPTZ(3) | Obligatorio; no anterior a `created_at`. |

Restricciones e índices:

- `PK_productions`.
- `FK_productions_project_id`, con `ON DELETE RESTRICT`.
- `CHK_productions_name`.
- `CHK_productions_content_type`.
- `CHK_productions_dates`.
- `IDX_productions_project_id`.

La reversión elimina la tabla `productions`; revisar previamente el impacto sobre los datos.

Las restricciones de escritura relacionadas con proyectos archivados pertenecen al dominio y los casos de uso.

Las tablas de composiciones, borradores, versiones, recursos y trabajos se incorporarán incrementalmente.

Consultar el estado de las migraciones mediante `pnpm db:status` y `pnpm db:status:test`.
