# Instrucciones de desarrollo — Kinetik Web

## Fuente de verdad

Este paquete contiene el frontend de Kinetik y forma parte de un monorepositorio administrado mediante pnpm Workspaces.

Leer primero `../../AGENTS.md` y `../../docs/development-status.md` para recuperar las instrucciones generales, el estado operativo y la unidad pendiente.

Consultar `../../docs/software-engineering-specification.md` antes de introducir cambios de arquitectura o funcionalidades.

Consultar el README del frontend para conocer las tecnologías, convenciones y funcionalidades implementadas. Consultar `../../docs/decisions/` y `../../docs/diagrams/`; la especificación vigente y los ADR prevalecen sobre referencias históricas.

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

- Utilizar la identidad visual Graphite Blue y su variante clara Hybrid Studio.
- Respetar los temas claro y oscuro.
- Utilizar las variables semánticas del sistema de diseño.
- Evitar colores hardcodeados cuando exista una variable semántica apropiada.
- Reutilizar los componentes de interfaz existentes.
- Mantener la interfaz en español.
- Usar etiquetas breves y claras en los menús. Evitar textos explicativos permanentes bajo los controles. Reservar la ayuda para funciones complejas y conservar los avisos de estado, errores y riesgos relevantes cuando correspondan.
- Usar la misma presentación e interacción para secciones desplegables del mismo nivel.
- Utilizar etiquetas accesibles y controles adecuados para cada interacción.
- Representar explícitamente los estados de carga, error, ausencia de datos y disponibilidad.
- No presentar datos ficticios como información real.
- No incorporar controles sin una funcionalidad implementada, salvo que su estado pendiente esté indicado explícitamente.

La referencia visual principal del editor se encuentra en `../../docs/assets/kinetik-interface.html`. Mantenerla como objetivo visual y funcional a largo plazo. El esquema de `../../docs/diagrams/editor-layout.md` describe las responsabilidades de cada panel. Abrir el HTML en un navegador local para consultar la distribución aprobada.

Construir la interfaz incrementalmente, incorporando controles vinculados con funcionalidades reales.

### Patrones visuales consolidados

- Reutilizar las distribuciones compartidas de workspace y las variables semánticas.
- Priorizar el espacio disponible para el contenido; evitar títulos y contenedores redundantes.
- Mantener estable la posición de los iconos de navegación al plegar la barra lateral.
- Conservar la selección, el foco y los valores de formularios durante interacciones que no deban descartarlos.
- Reutilizar tarjetas seleccionables y formularios contextuales.
- Utilizar edición mediante lápiz para valores editables existentes.
- Confirmar mediante Enter o check y cancelar mediante Escape o cruz cuando corresponda.
- Reutilizar el selector cromático para propiedades de color.
- Separar las vistas previas transitorias de las modificaciones confirmadas.
- No convertir preferencias visuales en propiedades del documento multimedia.
- Mostrar información técnica bajo demanda.
- Verificar físicamente los controles del editor en el navegador; las pruebas unitarias no sustituyen las comprobaciones visuales.

Priorizar una experiencia de producción multimedia completa y optimizada para escritorio durante el MVP local. Diseñar interfaces responsive y accesibles desde el inicio: evitar dependencias exclusivas de hover, ratón o teclado; utilizar controles táctiles cuando corresponda y adaptar paneles y navegación progresivamente. Mantener independientes el tamaño del lienzo y el zoom de la vista previa; no reducir la calidad de salida según el dispositivo.

La validación móvil integral y el despliegue cloud autónomo se evaluarán después de completar y validar el MVP local. Mantener una única aplicación web; no implementar una aplicación móvil nativa ni acceso dependiente de una PC personal encendida. No incorporar autenticación remota, servicios cloud o infraestructura específica de alojamiento por anticipado.

No incorporar funcionalidades de comercialización, suscripciones ni planes premium durante el desarrollo del MVP.

La variante clara utiliza superficies grises diferenciadas y navegación lateral oscura. Su referencia visual definitiva todavía no está versionada.

Mantener `src/index.css` como fuente de verdad de colores, degradados, dimensiones, sombras y estados compartidos. No duplicar paletas por módulo.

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

### Navegación contextual

- Reutilizar `WorkspaceBreadcrumb` y su contexto compartido.
- Mostrar nombres reales de entidades obtenidos mediante las consultas correspondientes.
- Mantener enlaces explícitos para regresar a niveles funcionales anteriores.
- Normalizar parámetros de navegación antes de utilizarlos en consultas.
- Conservar el logotipo y nombre Kinetik como enlace a Inicio.
- No duplicar consultas únicamente para representar el breadcrumb.
- Extender la jerarquía conforme se implementen nuevos niveles funcionales.

## Temas

- Utilizar el proveedor de temas compartido.
- Mantener la persistencia de la preferencia del usuario.
- Verificar la apariencia de los componentes en ambos temas.
- Evitar proveedores de temas duplicados dentro de las páginas.

## Comunicación HTTP y estado

- Utilizar el cliente Axios compartido en `src/lib/api/client.ts`.
- Utilizar rutas relativas al prefijo `/api`.
- Mantener el proxy de Vite para la comunicación local durante el desarrollo. No fijar hosts locales en componentes; concentrar la configuración de comunicación en la infraestructura HTTP.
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

Reutilizar los contratos de `@kinetik/contracts`, manteniéndolos separados de las implementaciones visuales y de acceso a la API.

Priorizar la implementación incremental de funcionalidades utilizables.

## Editor y flujo de producción

- Reutilizar `CompositionDocument` y sus esquemas de `@kinetik/contracts` para representar el contenido editable. Consultar `../../packages/contracts/README.md` para conocer las convenciones y validaciones implementadas.
- Mantener independientes las modalidades estáticas y temporales, reutilizando los componentes visuales compartidos. No introducir modelos de composición incompatibles por formato.
- Mantener las coordenadas y dimensiones en píxeles del lienzo real y los tiempos en milisegundos enteros. La conversión a coordenadas de pantalla y fotogramas corresponde a los consumidores.
- Respetar el orden de páginas, escenas, capas y pistas establecido por el documento. No mantener propiedades redundantes de orden o duración que puedan generar inconsistencias.
- Diferenciar un documento válido de una composición operativamente lista para renderizar. Representar los recursos faltantes, los conflictos de zona segura y las limitaciones de procesamiento cuando se implementen sus comprobaciones.
- Separar estado transitorio del editor e historial de edición del estado del servidor y los borradores persistidos. No introducir estado global sin necesidad; mantener revisiones y tratar conflictos sin sobrescribir cambios silenciosamente.
- Mantener una vista previa editable representativa de la composición antes del render final; mostrar limitaciones, recursos faltantes y diferencias conocidas. Guardar o editar no debe disparar automáticamente el render definitivo.
- Permitir generación explícita de las revisiones seleccionadas, individual o por lote homogéneo. La revisión ocurre en el editor, sin aprobación formal previa adicional. Mantener estado de trabajos y errores independiente de la sesión del componente.
- Permitir importación de medios externos, edición, reutilización y regeneración selectiva mediante contratos de API. No exponer rutas de archivos del servidor ni ejecutar motores pesados desde React.
- Conservar dimensiones, orden, tiempos y configuración de salida independientemente del dispositivo. Las guías de zona segura, reglas y controles simulados son exclusivos del editor.
- Revisar y confirmar el resultado exacto para exportar; no sustituir archivos ni proveedores automáticamente. No iniciar gastos, descargas ni transferencias privadas sin autorización.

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
- Verificar comportamientos de edición, guardado, conflictos, selección de lotes y autorización de render cuando se implementen.
- Utilizar preferentemente `--reporter=dot` en las ejecuciones directas de Vitest.
- Mantener la cobertura de selección, protección de cambios, recuperación de conflictos y preferencias visuales.
- Complementar pruebas de componentes con comprobaciones visuales de diseño adaptable, controles táctiles, accesibilidad, ambos temas y fidelidad de vista previa según la funcionalidad. No considerar jsdom una validación real del navegador móvil.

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
- Proporcionar el contenido completo de los archivos de código que deban crearse o modificarse manualmente. Para documentación existente, utilizar preferentemente comandos PowerShell verificables, separados por archivo. Indicar siempre la ruta exacta y evitar sustituciones manuales dispersas.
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
