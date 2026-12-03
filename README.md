# Kinetik

Plataforma modular de generación, automatización y procesamiento
de contenido multimedia.

## Descripción

Kinetik busca simplificar la producción de contenido audiovisual
mediante la integración de motores multimedia, plantillas
parametrizables y herramientas de automatización.

Su arquitectura modular permite integrar diferentes tecnologías,
reutilizar recursos y configurar procesos de generación de
manera flexible.

## Objetivos

- Reducir el trabajo manual en la producción multimedia.
- Generar reels, historias y carruseles.
- Integrar motores de procesamiento mediante adaptadores.
- Facilitar la reutilización de recursos y configuraciones.
- Priorizar el procesamiento local.
- Proporcionar una interfaz accesible y personalizable.
- Mantener una arquitectura extensible y mantenible.

## Estado del proyecto

Actualmente en desarrollo de la prueba de concepto (PoC).

Versión objetivo: `v0.1.0`

## Stack tecnológico previsto

| Área | Tecnologías |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, NestJS |
| Base de datos | PostgreSQL, TypeORM |
| Estado y formularios | TanStack, Zustand |
| Comunicación HTTP | Axios |
| Interfaz | Tailwind CSS, shadcn/ui |
| Validación | Zod |
| Multimedia | FFmpeg, FFprobe, Sharp |
| Testing | Vitest, Playwright |
| Gestión de dependencias | pnpm Workspaces |
| Control de versiones | Git, GitHub |

Los motores de animación e inteligencia artificial se
seleccionarán mediante pruebas de concepto y evaluaciones
de compatibilidad, rendimiento y calidad.

## Arquitectura

- Monorepo mediante pnpm Workspaces.
- Monolito modular con arquitectura por capas.
- Comunicación mediante API REST.
- Integración de motores mediante adaptadores.
- Persistencia relacional y almacenamiento de archivos local.

## Roadmap

- [ ] v0.1.0 — Prueba de concepto.
- [ ] v0.1.x — Herramienta multimedia CLI.
- [ ] v0.2.0 — Aplicación web y generación de reels.
- [ ] v0.3.0 — Proyectos y publicaciones.
- [ ] v0.4.0 — Biblioteca y herramientas independientes.
- [ ] v0.5.0 — Generación de historias.
- [ ] v0.6.0 — Generación de carruseles.
- [ ] v0.7.0 — Estabilización y launcher.
- [ ] v1.0.0 — MVP.

## Documentación

- [Especificación de ingeniería de software](docs/software-engineering-specification.md)
- [Integración de FFmpeg y FFprobe](docs/integrations/ffmpeg.md)
- [Integración de Remotion](docs/integrations/remotion.md)
- [Integración de HyperFrames](docs/integrations/hyperframes.md)
- [ADR-001 — Selección del motor visual](docs/decisions/001-visual-engine-selection.md)
- [Configuración de plantillas multimedia](docs/integrations/template-configuration.md)

## Licencia

Proyecto privado en desarrollo. Actualmente no se concede
una licencia de distribución o reutilización del código.