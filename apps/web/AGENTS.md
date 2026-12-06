# Instrucciones de desarrollo — Kinetik Web

## Fuente de verdad

Este paquete contiene el frontend de Kinetik y forma parte de un monorepositorio administrado mediante pnpm Workspaces.

Consultar `../../docs/software-engineering-specification.md` antes de introducir cambios de arquitectura o funcionalidades.

Consultar el README del frontend para conocer las tecnologías, convenciones y funcionalidades implementadas.

## Tecnologías

- React.
- TypeScript en modo estricto.
- Vite.
- Tailwind CSS.
- shadcn/ui y Radix UI.
- Lucide React.
- TanStack Router.
- TanStack Query.
- Axios.
- Zod.
- Vitest y React Testing Library.
- ESLint y Prettier.

Incorporar las dependencias adicionales aprobadas en la especificación únicamente cuando sean necesarias.

## Convenciones de código

- Utilizar identificadores de código en inglés.
- Redactar comentarios y documentación en español.
- Utilizar componentes funcionales de React.
- Respetar las reglas de los hooks.
- Evitar el uso innecesario de `any`.
- Utilizar importaciones de tipos cuando corresponda.
- Utilizar el alias `@/` para acceder al código fuente cuando corresponda.
- Mantener responsabilidades claramente separadas.
- Evitar abstracciones prematuras.
- Considerar accesibilidad y diseño adaptable.
- Mantener las comprobaciones de TypeScript, ESLint y Fast Refresh.
- No desactivar reglas de análisis estático para ocultar problemas de implementación.

## Diseño e interfaz

- Utilizar la identidad visual Graphite Blue.
- Respetar los temas claro y oscuro.
- Utilizar las variables semánticas del sistema de diseño.
- Evitar colores hardcodeados cuando exista una variable semántica apropiada.
- Reutilizar los componentes de interfaz existentes.
- Mantener la interfaz en español.
- Utilizar etiquetas accesibles y controles adecuados para cada interacción.
- Representar explícitamente los estados de carga, error, ausencia de datos y disponibilidad.
- No presentar datos ficticios como información real.
- No incorporar controles sin una funcionalidad implementada, salvo que su estado pendiente esté indicado explícitamente.

La referencia visual del editor se encuentra en `../../docs/assets/kinetik-editor-reference.webp`.

Construir la interfaz incrementalmente, incorporando controles vinculados con funcionalidades reales.

Priorizar una experiencia de producción multimedia optimizada para escritorio.

No incorporar funcionalidades de comercialización, suscripciones ni planes premium durante el desarrollo del MVP.

## Navegación

- Utilizar TanStack Router mediante rutas basadas en archivos.
- Mantener las declaraciones de rutas dentro de `src/routes/`.
- Separar las declaraciones de rutas de los componentes visuales cuando corresponda.
- Mantener la estructura compartida mediante `AppShell`.
- Utilizar rutas técnicas en inglés y etiquetas visibles en español.
- No modificar manualmente `src/routeTree.gen.ts`.
- Mantener el árbol generado versionado y excluido de ESLint y Prettier.
- Actualizar el árbol de rutas antes de ejecutar las validaciones cuando se modifique la navegación.
- Mantener el tratamiento de rutas inexistentes.

## Temas

- Utilizar el proveedor de temas compartido.
- Mantener la persistencia de la preferencia del usuario.
- Verificar la apariencia de los componentes en ambos temas.
- Evitar proveedores de temas duplicados dentro de las páginas.

## Comunicación HTTP y estado

- Utilizar el cliente Axios compartido en `src/lib/api/client.ts`.
- Utilizar rutas relativas al prefijo `/api`.
- Mantener el proxy de Vite para la comunicación local durante el desarrollo.
- Validar las respuestas de la API mediante Zod cuando corresponda.
- Utilizar TanStack Query para administrar el estado del servidor.
- No duplicar el estado del servidor en el estado global del cliente.
- Mantener las claves de consulta consistentes.
- Contemplar los estados de carga, error, éxito y recuperación.
- Utilizar mecanismos de cancelación cuando corresponda.
- No representar una conexión exitosa cuando la última comprobación haya fallado.
- No sustituir respuestas reales por datos ficticios en el código funcional.

## Arquitectura

El frontend se comunica con el backend mediante API REST.

No acceder directamente a PostgreSQL, al sistema de archivos local ni a los motores de procesamiento multimedia desde los componentes React.

La orquestación de operaciones pesadas corresponde al backend.

Mantener los contratos compartidos separados de las implementaciones cuando se incorpore el paquete de contratos.

Priorizar la implementación incremental de funcionalidades utilizables.

## Seguridad y privacidad

- No incluir credenciales ni secretos en el frontend.
- No incorporar rutas personales absolutas al repositorio.
- No registrar información sensible en la consola.
- Validar las entradas del usuario y respetar los contratos de la API.
- No incorporar servicios externos sin autorización.
- Respetar las restricciones de acceso local de la aplicación.

## Dependencias

- Utilizar pnpm Workspaces y el archivo de bloqueo compartido.
- Consultar las versiones disponibles y sus requisitos de compatibilidad antes de incorporar dependencias.
- Utilizar versiones estables y exactas para las nuevas dependencias.
- Respetar la antigüedad mínima de publicación configurada en `pnpm-workspace.yaml`.
- No desactivar las políticas de seguridad ni introducir excepciones sin una justificación y aprobación explícitas.
- Evitar dependencias innecesarias y actualizaciones ajenas a la unidad de trabajo.

## Pruebas

- Utilizar Vitest y React Testing Library.
- Organizar las pruebas dentro de `tests/unit/`.
- Incorporar pruebas automatizadas junto con las funcionalidades correspondientes.
- Priorizar comprobaciones sobre comportamientos observables por el usuario.
- Utilizar historiales independientes en memoria para las pruebas de navegación.
- Utilizar clientes de TanStack Query independientes en las pruebas.
- Simular las peticiones HTTP cuando corresponda.
- Mantener las pruebas de componentes independientes del backend y PostgreSQL.
- Limpiar los recursos y restaurar las simulaciones después de cada prueba.
- No ocultar errores de consola de forma indiscriminada.

## Validación

Ejecutar desde la raíz del repositorio:

`pnpm format:web`

`pnpm validate:web`

Para comprobar el monorepositorio completo:

`pnpm check`

Mantener las validaciones agrupadas mediante scripts de pnpm.

Complementar las pruebas automatizadas con comprobaciones visuales y funcionales cuando se modifique la interfaz.

## Metodología de trabajo

- Dividir el desarrollo en unidades técnicas pequeñas, coherentes y verificables.
- Evitar ampliar el alcance de una rama con funcionalidades no relacionadas.
- Cuando los cambios se proporcionen como instrucciones manuales, indicar comandos de PowerShell compatibles con el entorno de desarrollo.
- Proporcionar comandos explícitos de creación de directorios y archivos nuevos.
- Proporcionar el contenido completo de los archivos que deban crearse o modificarse manualmente.
- Evitar sobrescribir archivos existentes accidentalmente.
- Mantener actualizada la documentación correspondiente.

## Control de versiones

- Trabajar con GitHub Flow.
- Crear ramas por funcionalidad o unidad de trabajo.
- Mantener commits atómicos por unidad técnica coherente.
- Utilizar Conventional Commits en inglés.
- Validar y revisar los cambios antes de preparar un commit.
- Incorporar archivos mediante rutas explícitas.
- No utilizar `git add .`.
- No ejecutar automáticamente `git add`, `git commit`, `git push` ni `git pull`.
- No modificar la POC sin una necesidad explícita y justificada.