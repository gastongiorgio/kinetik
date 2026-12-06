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