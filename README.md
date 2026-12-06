# Kinetik

Plataforma modular de generación, automatización y procesamiento de contenido multimedia.

## Descripción

Kinetik busca simplificar la producción de contenido audiovisual mediante motores multimedia, plantillas parametrizables y herramientas de automatización.

La aplicación está orientada al procesamiento local, la reutilización de recursos y configuraciones y la revisión de los resultados antes de su exportación.

El proyecto utiliza un monorepositorio que contiene una prueba de concepto multimedia independiente, una aplicación web y una API REST.

## Objetivos

- Reducir el trabajo manual en la producción multimedia.
- Generar reels, historias y carruseles.
- Integrar motores de procesamiento mediante adaptadores.
- Facilitar la reutilización de recursos y configuraciones.
- Priorizar el procesamiento local.
- Proporcionar una interfaz accesible y personalizable.
- Mantener una arquitectura extensible y mantenible.

## Estado del proyecto

La validación técnica de la prueba de concepto (POC) `v0.1.0` se encuentra finalizada, con sus capacidades y limitaciones documentadas.

La infraestructura inicial de la aplicación web está implementada. El próximo hito es `v0.2.0`, primera aplicación web utilizable para la producción de reels.

### Infraestructura implementada

- Monorepositorio administrado mediante pnpm Workspaces.
- API REST desarrollada con NestJS.
- Configuración del entorno validada mediante Zod.
- Persistencia con PostgreSQL y TypeORM.
- Bases de datos independientes para desarrollo y pruebas.
- Infraestructura de migraciones versionadas.
- Aplicación web desarrollada con React, TypeScript y Vite.
- Sistema de diseño Graphite Blue mediante Tailwind CSS y shadcn/ui.
- Temas claro y oscuro con persistencia local.
- Navegación tipada mediante TanStack Router.
- Estructura compartida de navegación y espacios de trabajo.
- Comunicación HTTP mediante Axios y TanStack Query.
- Validación de respuestas de la API mediante Zod.
- Indicador de disponibilidad del backend y PostgreSQL.
- Pruebas automatizadas y scripts centralizados de desarrollo y validación.
- Política de antigüedad mínima de publicación de dependencias.

Los módulos funcionales de producción multimedia todavía no están integrados en la aplicación web. Sus espacios de trabajo iniciales permiten navegar entre los módulos previstos.

### Validación técnica

Última validación integral: 6 de diciembre de 2026.

| Suite | Pruebas aprobadas |
| --- | ---: |
| POC: pruebas unitarias | 112 |
| POC: pruebas de integración | 76 |
| Backend: pruebas unitarias | 34 |
| Backend: pruebas E2E | 6 |
| Frontend: pruebas unitarias y de componentes | 29 |
| Total | 257 |

La validación integral incluye comprobaciones de formato, análisis estático, tipado, compilación y pruebas según la configuración de cada paquete.

Las 24 pruebas de navegador de la POC fueron aprobadas durante su última ejecución registrada y no se incluyen en las 257 pruebas de la validación integral actual.

### Prueba de concepto

La POC `v0.1.0` permanece funcional e independiente dentro del monorepositorio.

- 16 de 16 POC ejecutadas y evaluadas.
- 188 pruebas de Node.js aprobadas: 112 unitarias y 76 de integración.
- 24 pruebas de navegador aprobadas en la última ejecución de su suite (POC-013).
- Inventario de la POC: 212 casos en 20 archivos de pruebas.
- TypeScript sin errores.

### Capacidades validadas en la POC

- Configuración multimedia JSON y validación mediante Zod.
- Renderizado vertical HD y Full HD con HyperFrames.
- Preparación de imágenes y videos mediante Sharp, FFmpeg y FFprobe.
- Síntesis de voz local con Qwen3-TTS.
- Transcripción y marcas temporales por palabra con Whisper.cpp.
- Segmentación semántica automática compartida por la exportación SRT y la composición experimental.
- Posicionamiento y personalización de títulos; márgenes de zona segura configurables en experimentos.
- Transiciones Cut y Fade; Dissolve y Slide validadas experimentalmente, incluida la superposición de dos segmentos de video.
- Mezcla de narración y música, reutilización explícita de recursos y exportación sin recodificar video compatible.
- Cancelación de un árbol controlado de procesos en Windows, eliminación del resultado parcial y preservación del original.

### Producción representativa

| Indicador | Resultado |
| --- | --- |
| Resolución / duración / FPS | 1080 × 1920 / 30 s / 30 |
| Fotogramas | 900 |
| Escenas | 5 (imágenes y videos) |
| Títulos / bloques semánticos | 5 / 14 |
| Formato | MP4, H.264 High y AAC LC |
| Integridad | Decodificación correcta; flujo de video conservado tras la mezcla |
| Evaluación audiovisual local | Aprobada con observación sobre el volumen de narración |

Las capacidades multimedia corresponden a módulos y experimentos de la POC, no a una aplicación web integrada. La medición de CPU del renderizado fue no concluyente y las mediciones de rendimiento no establecen requisitos mínimos de hardware. La comprobación en plataformas sociales y los permisos de los recursos utilizados permanecen pendientes.

Consultar [producción representativa y rendimiento](docs/integrations/representative-production.md) para conocer las condiciones, los resultados y las limitaciones de la validación.

## Stack tecnológico

### Aplicación web

| Área | Tecnologías implementadas |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Navegación | TanStack Router |
| Estado del servidor | TanStack Query |
| Comunicación HTTP | Axios |
| Backend | Node.js, NestJS, Express |
| Base de datos | PostgreSQL, TypeORM |
| Interfaz | Tailwind CSS, shadcn/ui, Lucide, Geist |
| Validación | Zod |
| Testing | Vitest, React Testing Library, Supertest, jsdom |
| Calidad de código | ESLint, Prettier |
| Gestión de dependencias | pnpm Workspaces |
| Control de versiones | Git, GitHub |

TanStack Table, TanStack Form, Zustand y Playwright forman parte de las tecnologías previstas y se incorporarán cuando las funcionalidades correspondientes lo requieran.

### Motores y herramientas de la POC

| Área | Tecnologías |
| --- | --- |
| Entorno | Node.js, TypeScript, TSX, pnpm Workspaces |
| Composición visual | HyperFrames |
| Animaciones | GSAP |
| Multimedia | FFmpeg, FFprobe, Sharp |
| Síntesis de voz | Qwen3-TTS |
| Transcripción | Whisper.cpp |
| Validación | Zod |
| Testing | Node.js Test Runner, node:assert/strict, pruebas HTML de navegador |

Los motores seleccionados y sus condiciones de adopción se documentan en los ADR correspondientes.

## Arquitectura

La aplicación se desarrolla como un monolito modular con arquitectura por capas dentro de un monorepositorio administrado mediante pnpm Workspaces.

La comunicación entre el frontend y el backend utiliza una API REST. La persistencia relacional corresponde a PostgreSQL mediante TypeORM.

La arquitectura prevista contempla la integración de motores multimedia mediante adaptadores, el almacenamiento local de archivos y paquetes compartidos cuando resulten necesarios.

### Estructura del repositorio

| Directorio | Responsabilidad |
| --- | --- |
| `apps/api/` | Backend y API REST. |
| `apps/web/` | Aplicación web. |
| `database/migrations/` | Migraciones versionadas de PostgreSQL. |
| `docs/` | Especificación de ingeniería, decisiones y documentación técnica. |
| `poc/` | Prueba de concepto multimedia independiente. |

### Comunicación entre componentes

```mermaid
flowchart LR
    Web["React / Vite"]
    Proxy["Proxy HTTP de Vite"]
    API["NestJS / REST"]
    DB[("PostgreSQL")]

    Web -->|Axios / TanStack Query| Proxy
    Proxy -->|HTTP| API
    API -->|TypeORM| DB
```

Durante el desarrollo, la aplicación web utiliza peticiones relativas al prefijo `/api`. El proxy de Vite las reenvía al backend local.

El frontend y el backend están restringidos a la interfaz loopback.

## Requisitos del entorno

- Node.js 24.
- pnpm 12.16.1.
- PostgreSQL 17.
- Git.
- Herramientas multimedia y dependencias adicionales según las necesidades de la POC.

Los requisitos específicos de FFmpeg, HyperFrames, Qwen3-TTS, Whisper.cpp y otros motores se encuentran en sus respectivas guías de integración.

## Instalación y configuración

Ejecutar desde la raíz del repositorio:

```powershell
pnpm install --frozen-lockfile
```

Configurar las bases de datos PostgreSQL de desarrollo y pruebas siguiendo las instrucciones del [backend](apps/api/README.md).

Crear los archivos privados de configuración cuando todavía no existan:

```powershell
Copy-Item -LiteralPath apps/api/.env.example -Destination apps/api/.env
Copy-Item -LiteralPath apps/api/.env.test.example -Destination apps/api/.env.test
```

Completar las credenciales correspondientes a cada entorno.

No sobrescribir archivos de configuración existentes ni incorporar credenciales al repositorio.

## Desarrollo local

Iniciar el backend desde una terminal:

```powershell
pnpm dev:api
```

Iniciar el frontend desde otra terminal:

```powershell
pnpm dev:web
```

| Servicio | Dirección |
| --- | --- |
| Aplicación web | http://127.0.0.1:5173 |
| API REST | http://127.0.0.1:3000 |
| Comprobación de salud | http://127.0.0.1:3000/health |

El indicador de conexión de la aplicación web refleja la disponibilidad del backend y su acceso a PostgreSQL.

Para detener los servicios, utilizar `Ctrl + C` en sus respectivas terminales.

## Diseño e interfaz

Kinetik utiliza el sistema de diseño Graphite Blue, con temas claro y oscuro.

La interfaz incorpora navegación lateral, una barra superior compartida y espacios de trabajo independientes para cada módulo.

El objetivo visual y funcional del editor se encuentra disponible en la [referencia de diseño](docs/assets/kinetik-editor-reference.webp).

La referencia representa la interfaz objetivo del producto y no el estado actual de implementación.

## Verificación

Todos los comandos se ejecutan desde la raíz del repositorio.

### Validaciones generales

| Comando | Responsabilidad |
| --- | --- |
| `pnpm check` | Validaciones generales y comprobaciones de Git. |
| `pnpm validate` | Validaciones del backend, frontend y POC. |
| `pnpm typecheck` | Verificación de tipos de los paquetes. |
| `pnpm validate:api` | Validación completa del backend. |
| `pnpm validate:web` | Validación completa del frontend. |
| `pnpm validate:poc` | Tipado y pruebas automatizadas de la POC. |
| `pnpm test:api` | Pruebas unitarias del backend. |
| `pnpm test:api:e2e` | Pruebas E2E del backend. |
| `pnpm test:web` | Pruebas automatizadas del frontend. |
| `pnpm format:api` | Aplicar el formato de código del backend. |
| `pnpm format:web` | Aplicar el formato de código del frontend. |

Las pruebas E2E requieren una base de datos de pruebas correctamente configurada. Las pruebas del frontend no requieren iniciar el backend.

### Prueba de concepto

| Comando | Responsabilidad |
| --- | --- |
| `pnpm poc` | Iniciar la POC. |
| `pnpm doctor` | Diagnóstico del entorno multimedia. |
| `pnpm test` | Pruebas unitarias y de integración de la POC. |
| `pnpm test:unit` | Pruebas unitarias de la POC. |
| `pnpm test:integration` | Pruebas de integración de la POC. |
| `pnpm test:browser` | Apertura de las pruebas de navegador. |
| `pnpm render:test` | Prueba de renderizado. |
| `pnpm render:hyperframes:test` | Prueba de renderizado con HyperFrames. |

Los resultados de navegador se verifican visualmente. Las validaciones de renderizado se registran por separado de las pruebas automatizadas.

Consultar el [catálogo de pruebas y validación técnica](poc/tests/README.md) para conocer los requisitos de ejecución, los casos verificados y las limitaciones.

### Control de versiones

| Comando | Responsabilidad |
| --- | --- |
| `pnpm git:check` | Consultar el estado, diferencias resumidas y últimos commits. |
| `pnpm git:sync` | Actualizar referencias remotas y consultar el estado local. |
| `pnpm git:check:poc` | Comprobar que la POC permanece intacta respecto de `v0.1.0`. |

Las operaciones `git add`, `git commit`, `git push` y `git pull` se realizan explícitamente después de revisar los cambios correspondientes.

## Seguridad y privacidad

- Restringir los servicios locales a la interfaz loopback.
- Mantener las credenciales y configuraciones privadas fuera del repositorio.
- Utilizar bases de datos y usuarios independientes para desarrollo y pruebas.
- Mantener deshabilitada la sincronización automática del esquema PostgreSQL.
- Administrar las dependencias mediante un único archivo de bloqueo.
- Fijar versiones exactas para las nuevas dependencias.
- Exigir una antigüedad mínima de publicación de 24 horas mediante `minimumReleaseAge` y `minimumReleaseAgeStrict`.
- No incorporar excepciones a las políticas de seguridad sin una revisión y justificación explícitas.
- No incorporar servicios externos sin autorización.
- Revisar las licencias de los motores y recursos multimedia antes de su utilización comercial.

La política de dependencias reduce determinados riesgos de la cadena de suministro, pero no reemplaza la revisión de dependencias, vulnerabilidades y licencias.

## Roadmap

- [x] v0.1.0 — Validación técnica de la prueba de concepto.
- [ ] v0.1.x — Aprovechamiento opcional de la CLI y plantillas iniciales.
- [ ] v0.2.0 — Primera aplicación web utilizable y generación de reels.
  - [x] Infraestructura inicial del monorepositorio.
  - [x] Backend, persistencia y migraciones.
  - [x] Frontend, sistema de diseño y navegación.
  - [x] Comunicación entre frontend y backend.
  - [ ] Implementación del primer flujo funcional de producción de reels.
- [ ] v0.3.0 — Proyectos y publicaciones.
- [ ] v0.4.0 — Biblioteca y herramientas independientes.
- [ ] v0.5.0 — Generación de historias.
- [ ] v0.6.0 — Generación de carruseles.
- [ ] v0.7.0 — Estabilización y launcher.
- [ ] v1.0.0 — MVP.

La v0.2.0 constituye el primer hito de uso mediante interfaz web. El aprovechamiento de la CLI no exige ampliar la POC antes de iniciar ese desarrollo. Las mejoras y limitaciones se gestionan en el backlog de la especificación de ingeniería.

## Documentación

### Aplicación

- [Backend y API REST](apps/api/README.md)
- [Aplicación web](apps/web/README.md)
- [Migraciones de base de datos](database/migrations/README.md)
- [Especificación de ingeniería de software](docs/software-engineering-specification.md)
- [Referencia visual del editor](docs/assets/kinetik-editor-reference.webp)

### Validación e integraciones multimedia

- [Catálogo de pruebas y validación técnica](poc/tests/README.md)
- [Producción representativa y rendimiento](docs/integrations/representative-production.md)
- [Ejecución, reutilización y cancelación de procesos](docs/integrations/process-management.md)
- [Integración de FFmpeg y FFprobe](docs/integrations/ffmpeg.md)
- [Integración de Remotion](docs/integrations/remotion.md)
- [Integración de HyperFrames](docs/integrations/hyperframes.md)
- [Integración de Qwen3-TTS](docs/integrations/qwen-tts.md)
- [Integración de Whisper.cpp](docs/integrations/whisper-cpp.md)
- [Configuración de plantillas multimedia](docs/integrations/template-configuration.md)

### Decisiones de arquitectura

- [ADR-001 — Selección del motor visual](docs/decisions/001-visual-engine-selection.md)
- [ADR-002 — Selección del motor de voz](docs/decisions/002-tts-engine-selection.md)
- [ADR-003 — Selección del motor de subtítulos](docs/decisions/003-subtitle-engine-selection.md)

Los recursos privados, archivos generados e informes detallados del entorno permanecen fuera del repositorio. Las mediciones documentadas corresponden a resultados experimentales, no a garantías generales de rendimiento.

## Licencia

Proyecto de software propietario en desarrollo. Actualmente no se concede una licencia de distribución o reutilización del código.