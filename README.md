# Kinetik

Plataforma modular de generación, automatización y procesamiento de contenido multimedia.

## Descripción

Kinetik busca simplificar la producción de contenido audiovisual mediante motores multimedia, plantillas parametrizables y herramientas de automatización.

La aplicación está orientada al procesamiento local, la reutilización de recursos y configuraciones y la revisión de los resultados antes de su exportación.

## Objetivos

- Reducir el trabajo manual en la producción multimedia.
- Generar reels, historias y carruseles.
- Integrar motores de procesamiento mediante adaptadores.
- Facilitar la reutilización de recursos y configuraciones.
- Priorizar el procesamiento local.
- Proporcionar una interfaz accesible y personalizable.
- Mantener una arquitectura extensible y mantenible.

## Estado del proyecto

En desarrollo de la prueba de concepto (POC), con versión objetivo `v0.1.0`.

Última validación técnica: 5 de diciembre de 2026.

- POC-001 a POC-011 completadas técnicamente.
- POC-012 a POC-016 pendientes.
- 188 casos de prueba aprobados en la última línea base: 95 unitarios, 69 de integración y 24 de navegador.
- TypeScript sin errores.

### Capacidades validadas

- Configuración multimedia JSON y validación mediante Zod.
- Renderizado de composiciones verticales con HyperFrames.
- Preparación de imágenes y videos mediante Sharp, FFmpeg y FFprobe.
- Síntesis de voz local con Qwen3-TTS.
- Transcripción y marcas temporales por palabra con Whisper.cpp.
- Posicionamiento y personalización de títulos.
- Transiciones Cut, Fade, Dissolve y Slide.
- Superposición experimental de dos segmentos de video.

Las capacidades corresponden a módulos y experimentos de la POC, no a una aplicación web integrada. La publicación de contenido requiere verificar las licencias y los permisos de los recursos utilizados.

### Validaciones pendientes de la POC

| ID | Alcance |
| --- | --- |
| POC-012 | Mezcla de narración y música. |
| POC-013 | Composición vertical y zonas seguras parametrizables. |
| POC-014 | Reutilización de recursos compatibles y cancelación segura. |
| POC-015 | Rendimiento y estabilidad en el equipo de referencia. |
| POC-016 | Exportación y revisión de un reel representativo integrado. |

La POC se limita a resolver incertidumbres técnicas. Las ampliaciones de funcionalidades que no sean necesarias para su cierre se trasladarán al backlog del MVP o a versiones posteriores.

## Stack tecnológico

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

### Stack previsto para la aplicación web

| Área | Tecnologías |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, NestJS |
| Base de datos | PostgreSQL, TypeORM |
| Estado y formularios | TanStack, Zustand |
| Comunicación HTTP | Axios |
| Interfaz | Tailwind CSS, shadcn/ui |
| Validación | Zod |
| Testing | Vitest, React Testing Library, Supertest, Playwright |
| Gestión de dependencias | pnpm Workspaces |
| Control de versiones | Git, GitHub |

Los motores seleccionados y sus condiciones de adopción se documentan en los ADR correspondientes.

## Arquitectura

Arquitectura prevista para el MVP:

- Monorepo mediante pnpm Workspaces.
- Monolito modular con arquitectura por capas.
- Comunicación mediante API REST.
- Integración de motores mediante adaptadores.
- Persistencia relacional y almacenamiento de archivos local.

## Verificación

Desde la raíz del repositorio, con las dependencias y herramientas de la POC instaladas:

| Comando | Responsabilidad |
| --- | --- |
| `pnpm doctor` | Diagnóstico del entorno. |
| `pnpm typecheck` | Verificación de tipos de TypeScript. |
| `pnpm test` | Pruebas unitarias y de integración. |
| `pnpm test:unit` | Pruebas unitarias. |
| `pnpm test:integration` | Pruebas de integración. |
| `pnpm test:browser` | Apertura de las pruebas de navegador. |

Los resultados de navegador se verifican visualmente. Las validaciones de renderizado se registran por separado de las pruebas automatizadas.

Consultar el [catálogo de pruebas y validación técnica](poc/tests/README.md) para conocer los requisitos de ejecución, los casos verificados y las limitaciones.

## Roadmap

- [ ] v0.1.0 — Prueba de concepto.
- [ ] v0.1.x — Aprovechamiento de la CLI y plantillas iniciales.
- [ ] v0.2.0 — Primera aplicación web utilizable y generación de reels.
- [ ] v0.3.0 — Proyectos y publicaciones.
- [ ] v0.4.0 — Biblioteca y herramientas independientes.
- [ ] v0.5.0 — Generación de historias.
- [ ] v0.6.0 — Generación de carruseles.
- [ ] v0.7.0 — Estabilización y launcher.
- [ ] v1.0.0 — MVP.

La v0.2.0 constituye el primer hito de uso mediante interfaz web. El aprovechamiento de la CLI no exige ampliar la POC antes de iniciar ese desarrollo.

## Documentación

- [Especificación de ingeniería de software](docs/software-engineering-specification.md)
- [Catálogo de pruebas y validación técnica](poc/tests/README.md)
- [Integración de FFmpeg y FFprobe](docs/integrations/ffmpeg.md)
- [Integración de Remotion](docs/integrations/remotion.md)
- [Integración de HyperFrames](docs/integrations/hyperframes.md)
- [Integración de Qwen3-TTS](docs/integrations/qwen-tts.md)
- [Integración de Whisper.cpp](docs/integrations/whisper-cpp.md)
- [Configuración de plantillas multimedia](docs/integrations/template-configuration.md)
- [ADR-001 — Selección del motor visual](docs/decisions/001-visual-engine-selection.md)
- [ADR-002 — Selección del motor de voz](docs/decisions/002-tts-engine-selection.md)
- [ADR-003 — Selección del motor de subtítulos](docs/decisions/003-subtitle-engine-selection.md)

## Licencia

Proyecto privado en desarrollo. Actualmente no se concede una licencia de distribución o reutilización del código.
