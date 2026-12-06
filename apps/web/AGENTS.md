# Instrucciones de desarrollo de Kinetik Web

## Contexto

Este paquete contiene el frontend de Kinetik y forma parte de un monorepositorio administrado mediante pnpm Workspaces.

Consultar `../../docs/software-engineering-specification.md` antes de introducir cambios de arquitectura o funcionalidades.

## Tecnologías

- React.
- TypeScript en modo estricto.
- Vite.
- ESLint.
- Prettier.

Incorporar las dependencias adicionales aprobadas en la especificación únicamente cuando sean necesarias.

## Convenciones de código

- Utilizar identificadores de código en inglés.
- Redactar comentarios y documentación en español.
- Utilizar componentes funcionales de React.
- Respetar las reglas de los hooks.
- Evitar el uso innecesario de `any`.
- Utilizar importaciones de tipos cuando corresponda.
- Mantener responsabilidades claramente separadas.
- Evitar abstracciones prematuras.
- Considerar accesibilidad y diseño adaptable.
- No duplicar el estado del servidor en el estado global del cliente.

## Diseño e interfaz

Utilizar la identidad visual Graphite Blue y contemplar los temas claro y oscuro.

La referencia visual del editor se encuentra en `../../docs/assets/kinetik-editor-reference.webp`.

Construir la interfaz incrementalmente, incorporando controles vinculados con funcionalidades reales.

Priorizar una experiencia de producción multimedia optimizada para escritorio.

No incorporar funcionalidades de comercialización, suscripciones ni planes premium durante el desarrollo del MVP.

## Arquitectura

El frontend se comunica con el backend mediante API REST.

No acceder directamente a PostgreSQL, al sistema de archivos local ni a los motores de procesamiento multimedia desde los componentes React.

La orquestación de operaciones pesadas corresponde al backend.

Mantener los contratos compartidos separados de las implementaciones cuando se incorpore el paquete de contratos.

## Seguridad y privacidad

- No incluir credenciales ni secretos en el frontend.
- No incorporar rutas personales absolutas al repositorio.
- No registrar información sensible en la consola.
- Validar las entradas del usuario y respetar los contratos de la API.

## Validación

Ejecutar desde la raíz del repositorio:

`pnpm --filter @kinetik/web run format`

`pnpm --filter @kinetik/web run validate`

Mantener las validaciones agrupadas mediante scripts de pnpm.

Incorporar pruebas automatizadas junto con las funcionalidades correspondientes.

## Control de versiones

- Mantener commits atómicos por unidad técnica coherente.
- Utilizar Conventional Commits en inglés.
- Validar los cambios antes de preparar un commit.
- No ejecutar automáticamente `git add`, `git commit`, `git push` ni `git pull`.
- No modificar la POC sin una necesidad explícita y justificada.