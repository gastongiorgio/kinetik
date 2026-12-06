# Kinetik Web

Aplicación web de Kinetik, desarrollada con React y TypeScript como parte de un monorepositorio administrado mediante pnpm Workspaces.

Su objetivo es proporcionar una interfaz de trabajo para la generación, automatización, edición y procesamiento de contenido multimedia.

## Stack tecnológico

| Tecnología | Versión |
| --- | --- |
| Node.js | 24 |
| React | 19.3.1 |
| TypeScript | 6.0.2 |
| Vite | 8.4.1 |
| ESLint | 10.16.0 |
| Prettier | 3.10.2 |
| Vitest | 5.1.2 |
| React Testing Library | 16.3.3 |
| Testing Library DOM | 10.4.2 |
| Jest DOM | 8.0.0 |
| User Event | 14.6.14 |
| jsdom | 31.0.1 |

## Estructura

- `src/`: código fuente de la aplicación.
- `src/App.tsx`: componente principal.
- `src/main.tsx`: punto de entrada de React.
- `src/index.css`: estilos globales.
- `src/App.css`: estilos iniciales de la aplicación.
- `public/`: recursos públicos estáticos.
- `tests/unit/`: pruebas unitarias y de componentes.
- `tests/setup.ts`: configuración compartida de pruebas.
- `vite.config.ts`: configuración de Vite y Vitest.
- `eslint.config.mjs`: configuración de análisis estático.
- `coverage/`: informes generados de cobertura de código.

## Instalación

Ejecutar desde la raíz del repositorio:

```bash
pnpm install
```

Las dependencias se administran mediante pnpm Workspaces. No se mantiene un archivo de bloqueo independiente para el frontend.

## Desarrollo

Ejecutar desde la raíz del repositorio:

```bash
pnpm --filter @kinetik/web run dev
```

El servidor de desarrollo estará disponible en `http://127.0.0.1:5173`.

La vista previa de la aplicación compilada utiliza `http://127.0.0.1:4173`.

Ambos servidores utilizan puertos fijos y están restringidos a la interfaz loopback.

## Comandos

Todos los comandos se ejecutan desde la raíz del repositorio.

| Comando | Descripción |
| --- | --- |
| `pnpm --filter @kinetik/web run dev` | Iniciar el servidor de desarrollo. |
| `pnpm --filter @kinetik/web run build` | Comprobar los tipos y compilar la aplicación. |
| `pnpm --filter @kinetik/web run preview` | Previsualizar la aplicación compilada. |
| `pnpm --filter @kinetik/web run typecheck` | Comprobar los tipos de TypeScript. |
| `pnpm --filter @kinetik/web run lint` | Ejecutar ESLint. |
| `pnpm --filter @kinetik/web run format` | Aplicar el formato de código. |
| `pnpm --filter @kinetik/web run format:check` | Comprobar el formato de código. |
| `pnpm --filter @kinetik/web run test` | Ejecutar las pruebas automatizadas. |
| `pnpm --filter @kinetik/web run test:watch` | Ejecutar las pruebas en modo observación. |
| `pnpm --filter @kinetik/web run test:cov` | Generar informes de cobertura. |
| `pnpm --filter @kinetik/web run validate` | Ejecutar todas las validaciones del frontend. |

## Pruebas automatizadas

El frontend utiliza Vitest como ejecutor de pruebas, React Testing Library para comprobar componentes y jsdom para simular el entorno del navegador.

Las pruebas utilizan importaciones explícitas de las funciones proporcionadas por Vitest.

Jest DOM proporciona comprobaciones adicionales sobre los elementos de la interfaz. User Event está disponible para simular interacciones del usuario.

La limpieza de los componentes renderizados se realiza automáticamente después de cada prueba mediante la configuración compartida.

Las pruebas de componentes no requieren iniciar el backend ni PostgreSQL.

## Cobertura de código

La cobertura se genera mediante el proveedor V8.

Los informes están disponibles en formato de texto, HTML y LCOV.

El informe HTML se genera en `coverage/index.html`.

No se establece inicialmente un porcentaje mínimo obligatorio. La estrategia de cobertura evolucionará junto con las funcionalidades de la aplicación.

Los informes generados no deben incorporarse al control de versiones.

## Arquitectura

El frontend utiliza componentes funcionales de React y TypeScript en modo estricto.

La comunicación con el backend se realizará mediante una API REST.

La navegación, la gestión del estado, los contratos compartidos y el sistema de diseño se incorporarán incrementalmente según la especificación de ingeniería de software.

El procesamiento multimedia y la ejecución de operaciones pesadas corresponden al backend.

## Diseño e interfaz

Kinetik utiliza Graphite Blue como identidad visual de referencia y contempla los temas claro y oscuro.

La interfaz está orientada principalmente al trabajo desde equipos de escritorio.

El objetivo visual y funcional del editor de producciones se encuentra documentado en la siguiente imagen:

![Referencia visual del editor de Kinetik](../../docs/assets/kinetik-editor-reference.webp)

La implementación se realizará incrementalmente, vinculando los componentes de la interfaz con funcionalidades reales.

La referencia visual representa el objetivo del producto y no el estado actual de implementación.

Las funcionalidades relacionadas con suscripciones, planes premium y comercialización de la aplicación quedan fuera del alcance actual.

## Seguridad y privacidad

No almacenar credenciales, secretos ni configuraciones privadas del backend en el código del frontend.

No acceder directamente a PostgreSQL, al sistema de archivos local ni a los motores de procesamiento multimedia.

La comunicación con los servicios locales debe realizarse mediante los mecanismos definidos por la arquitectura de Kinetik.

## Documentación

- [Especificación de ingeniería de software](../../docs/software-engineering-specification.md).
- [Instrucciones de desarrollo](./AGENTS.md).
- [Referencia visual del editor](../../docs/assets/kinetik-editor-reference.webp).

## Licencia

Software propietario. Sin licencia de distribución pública.