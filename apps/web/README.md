# Kinetik Web

Aplicación web de Kinetik, desarrollada con React y TypeScript como parte de un monorepositorio administrado mediante pnpm Workspaces.

Su objetivo es proporcionar una interfaz de trabajo común para edición visual, generación, automatización y producción individual o por lotes de contenido multimedia.

## Estado de implementación

La infraestructura, los workspaces de Projects y Contenido, la biblioteca multimedia, la edición visual compartida y la edición temporal multipista están implementados. Las issues #16 y #17 están integradas. La issue #18 incorpora las herramientas de zonas seguras y alineación espacial, validadas localmente.

Consultar las [instrucciones generales](../../AGENTS.md) y el [estado de continuidad](../../docs/development-status.md) antes de retomar una unidad de desarrollo.

Actualmente incluye un sistema de diseño compartido, navegación tipada y contextual, temas claro y oscuro persistentes, gestión básica de proyectos y producciones y comunicación HTTP con el backend mediante contratos Zod compartidos.

Las funcionalidades de producción multimedia se incorporarán incrementalmente. Los espacios de trabajo pendientes identifican explícitamente su estado de implementación.

## Stack tecnológico

| Tecnología | Versión |
| --- | --- |
| Node.js | 24 |
| React | 19.3.1 |
| TypeScript | 6.0.2 |
| Vite | 8.4.1 |
| Tailwind CSS | 4.3.5 |
| shadcn/ui | 4.24.1 |
| Radix UI | 1.8.2 |
| Lucide React | 1.88.0 |
| Geist Variable | 5.3.0 |
| TanStack Router | 1.171.0 |
| TanStack Router Plugin | 1.170.1 |
| TanStack Query | 5.108.5 |
| Axios | 1.22.0 |
| Zod | 4.6.7 |
| ESLint | 10.16.0 |
| Prettier | 3.10.2 |
| Vitest | 5.1.2 |
| React Testing Library | 16.3.3 |
| Testing Library DOM | 10.4.2 |
| Jest DOM | 8.0.0 |
| User Event | 14.6.14 |
| jsdom | 31.0.1 |

Las tecnologías previstas que todavía no son necesarias para las funcionalidades actuales se incorporarán incrementalmente.

Las versiones exactas de las dependencias se administran mediante `package.json` y el archivo de bloqueo compartido del monorepositorio.

## Estructura

| Archivo o directorio | Responsabilidad |
| --- | --- |
| `src/main.tsx` | Punto de entrada de React y proveedores globales. |
| `src/App.tsx` | Página de inicio. |
| `src/index.css` | Estilos globales y sistema de diseño. |
| `src/router.ts` | Configuración y creación del router. |
| `src/routeTree.gen.ts` | Árbol de rutas generado automáticamente. |
| `src/routes/` | Declaraciones y configuración de las rutas. |
| `src/pages/` | Componentes visuales de las páginas. |
| `src/components/layout/` | Estructura compartida, breadcrumb e indicador de conexión. |
| `src/features/projects/` | Consultas, componentes y selección persistente de proyectos. |
| `src/features/productions/` | Consultas y componentes de producciones. |
| `../../packages/contracts/` | Contratos Zod compartidos. |
| `src/components/theme/` | Controles relacionados con el tema visual. |
| `src/components/ui/` | Componentes reutilizables de interfaz. |
| `src/components/errors/` | Componentes para estados de error. |
| `src/theme/` | Contexto, proveedor y persistencia del tema. |
| `src/lib/api/` | Cliente HTTP y operaciones de acceso a la API. |
| `src/lib/utils.ts` | Utilidades compartidas. |
| `public/` | Recursos públicos estáticos. |
| `tests/unit/` | Pruebas unitarias y de componentes. |
| `tests/setup.ts` | Configuración compartida de pruebas. |
| `vite.config.ts` | Configuración de Vite, Vitest y proxy HTTP. |
| `eslint.config.mjs` | Configuración de análisis estático. |
| `components.json` | Configuración de shadcn/ui. |
| `coverage/` | Informes generados de cobertura de código. |

## Instalación

Ejecutar desde la raíz del repositorio:

```powershell
pnpm install --frozen-lockfile
```

Las dependencias se administran mediante pnpm Workspaces. No se mantiene un archivo de bloqueo independiente para el frontend.

## Desarrollo

Iniciar el frontend desde la raíz del repositorio:

```powershell
pnpm dev:web
```

El servidor de desarrollo estará disponible en `http://127.0.0.1:5173`.

Para habilitar la comunicación con la API, iniciar el backend desde otra terminal:

```powershell
pnpm dev:api
```

La configuración de PostgreSQL y del backend se encuentra documentada en [Kinetik API](../api/README.md).

La vista previa de la aplicación compilada utiliza `http://127.0.0.1:4173`.

Ambos servidores de Vite utilizan puertos fijos y están restringidos a la interfaz loopback.

El frontend puede iniciar y mantener su navegación aunque el backend no esté disponible.

## Navegación

La aplicación utiliza TanStack Router mediante rutas basadas en archivos.

### Rutas disponibles

| Ruta | Módulo |
| --- | --- |
| `/` | Inicio |
| `/projects` | Proyectos |
| `/resources` | Biblioteca de recursos |
| `/productions` | Contenido |
| `/productions/$productionId/editor` | Editor de contenido |
| `/templates` | Plantillas |
| `/tools` | Herramientas |
| `/settings` | Configuración |

Las rutas inexistentes muestran una página de error 404 con una opción para regresar al inicio.

La estructura principal se comparte mediante la ruta raíz y el componente `AppShell`.

Los enlaces del menú lateral utilizan la información de navegación del router para representar el estado activo.

### Inicio operativo

Accesos rápidos para crear contenido, abrir proyectos e importar archivos. Filtro global por proyecto. Cuatro módulos de datos reales: resumen, seguir editando, videos recientes y proyectos activos. Las listas muestran inicialmente dos registros y permiten ampliar la consulta con «Ver todos». Los videos conducen al trabajo específico dentro del editor mediante jobId; los contenidos y proyectos abren sus registros.

«Personalizar» abre un menú superpuesto para mostrar, ocultar y reordenar módulos o restablecer el valor predeterminado. Las preferencias se guardan en localStorage (kinetik.dashboard.layout.v1); los módulos ocultos no consultan datos propios. Cada módulo representa carga, error y ausencia de registros de forma independiente. El resumen mantiene una fila completa y las tarjetas adaptan sus columnas al ancho disponible, sin modificar el orden elegido al plegar el menú lateral.

Los videos rechazados se pueden eliminar con confirmación explícita desde Resultados; los aprobados conservan su descarga. Las etiquetas Reel N y equivalentes usan números de generación estables por contenido. La disponibilidad efectiva del MP4 se verifica al abrirlo; eliminar el resultado no modifica la composición ni los recursos originales. Miniaturas generales, calendario y métricas sociales se abordarán por separado.

### Navegación contextual

El componente `WorkspaceBreadcrumb` representa el módulo y proyecto efectivos mediante un contexto compartido. Los segmentos anteriores y la flecha permiten regresar a niveles funcionales explícitos.

La marca Kinetik funciona como enlace a Inicio sin recargar toda la aplicación.

| Ruta | Contexto |
| --- | --- |
| `/projects` | Workspace de proyectos y recuperación de selección persistida. |
| `/projects?projectId=UUID` | Selección contextual de proyecto. |
| `/projects?projectId=null` | Listado sin selección. |
| `/productions` | Workspace general. |
| `/productions?projectId=UUID` | Filtro inicial de proyecto. |
| `/productions?projectId=UUID&intent=create` | Creación con proyecto preseleccionado y foco inicial cuando está activo. |

Los identificadores inválidos se ignoran. El workspace contempla proyectos inexistentes y permite cambiar manualmente los filtros.

### Generación del árbol de rutas

TanStack Router genera automáticamente `src/routeTree.gen.ts` a partir del contenido de `src/routes/`.

Este archivo se mantiene versionado para permitir las comprobaciones de TypeScript desde un repositorio recién clonado.

No debe modificarse manualmente.

Se encuentra excluido de las comprobaciones de ESLint y de las operaciones de Prettier.

Después de incorporar o modificar rutas, iniciar Vite para actualizar el árbol generado antes de ejecutar las validaciones.

## Diseño e interfaz

Kinetik utiliza Graphite Blue como identidad visual y Hybrid Studio como variante clara, con superficies grises diferenciadas, menú lateral oscuro y acciones azules.

La prioridad del MVP es una experiencia de producción multimedia completa en la PC. Las interfaces se diseñarán de manera responsive y accesible desde el inicio, evitando dependencias exclusivas de ratón, hover o tamaños fijos de pantalla. La adaptación táctil progresiva no exige completar la validación móvil integral durante el MVP.

El sistema de diseño utiliza Tailwind CSS, shadcn/ui, Radix UI, Lucide y la tipografía Geist Variable.

Los colores, superficies, bordes, estados y demás valores compartidos se definen mediante variables CSS en `src/index.css`.

### Estructura principal

- Menú lateral con navegación entre módulos, plegable en escritorio.
- Persistencia de la preferencia de navegación mediante `kinetik.sidebar.collapsed.v1`.
- Iconos de posición y tamaño estables al contraer o expandir.
- Identidad visual y logotipo de Kinetik enlazados a Inicio.
- Barra superior con navegación contextual.
- Indicador de disponibilidad del backend.
- Selector de tema.
- Área de trabajo correspondiente a la ruta activa.

Los componentes deben vincularse con funcionalidades reales y representar explícitamente los estados pendientes de implementación.

Los workspaces utilizan distribuciones compartidas en `src/components/layout/workspace-layout.css`. La variante de escritorio prioriza el aprovechamiento del viewport y los desplazamientos internos. En ventanas pequeñas se conserva una distribución adaptable.

Las tarjetas seleccionables, los formularios contextuales y los controles compactos se reutilizan cuando corresponde. Evitar encabezados, bordes y contenedores que no aporten información o funcionalidad.

### Temas

La aplicación implementa los temas claro y oscuro.

El tema predeterminado es oscuro.

La preferencia se almacena en `localStorage` mediante la clave `kinetik.theme`.

El tema se aplica antes de montar la aplicación React y se mantiene durante la navegación y las recargas.

El proveedor de temas se encuentra integrado en la estructura compartida de la aplicación.

### Referencia visual

Abrir los [bocetos navegables de Kinetik](../../docs/assets/kinetik-interface.html) en un navegador local para consultar la distribución aprobada y alternar entre los temas claro y oscuro.

El [esquema del editor de producciones](../../docs/diagrams/editor-layout.md) complementa la referencia visual mediante una descripción conceptual de su organización. La implementación se realizará incrementalmente, vinculando los componentes de la interfaz con funcionalidades reales. Los bocetos ilustran el diseño previsto.

Las funcionalidades relacionadas con suscripciones, planes premium y comercialización de la aplicación quedan fuera del alcance actual.

La base visual utiliza variables semánticas para superficies, bordes, selección, degradados, sombras, radios y dimensiones. Los valores efectivos se mantienen en `src/index.css`.

La referencia clara definitiva todavía no está versionada. Se refinarán proporciones, densidad, encabezados, contraste y fidelidad respecto de las referencias conforme evolucione el editor.

## Comunicación HTTP

La comunicación con el backend utiliza Axios y TanStack Query.

### Cliente HTTP

El cliente Axios se configura de forma centralizada en `src/lib/api/client.ts`.

| Configuración | Valor |
| --- | --- |
| URL base | `/api` |
| Timeout HTTP | 5000 ms |
| Formato esperado | JSON |

Las operaciones de acceso a la API deben utilizar el cliente compartido y validar las respuestas mediante Zod cuando corresponda.

### Proxy de desarrollo

Vite reenvía las peticiones dirigidas al prefijo `/api` hacia `http://127.0.0.1:3000`.

El prefijo se elimina antes de reenviar la petición.

Ejemplo:

```text
Frontend: GET /api/health
Backend:  GET /health
```

La comunicación mediante el proxy mantiene las peticiones del navegador en el mismo origen durante el desarrollo.

La configuración actual utiliza el puerto predeterminado del backend y no constituye un despliegue de producción.

### Estado del servidor

TanStack Query administra las consultas asíncronas y sus estados.

El `QueryClientProvider` se configura en el punto de entrada de React para proporcionar acceso al cliente desde toda la aplicación.

El estado del servidor no debe duplicarse innecesariamente en el estado global del cliente.

### Indicador de conexión

El componente `ConnectionStatus` comprueba la disponibilidad del backend mediante `GET /api/health`.

La respuesta exitosa debe cumplir el contrato validado por Zod:

```json
{
  "status": "ok",
  "database": "up"
}
```

| Estado | Significado |
| --- | --- |
| Comprobando conexión | Todavía no se obtuvo un resultado de la consulta inicial. |
| Conectado | El backend respondió correctamente y PostgreSQL está disponible. |
| Servicio no disponible | La petición falló o la respuesta recibida no es válida. |

La comprobación se realiza periódicamente cada 10 segundos mientras la aplicación está visible.

No se realizan reintentos inmediatos después de un fallo.

Las consultas pueden ejecutarse aunque el navegador no tenga acceso a Internet, debido a que la aplicación se comunica con un servicio local.

La consulta también se actualiza al recuperar el foco de la ventana.

Los errores tienen prioridad sobre los datos previamente almacenados en la caché, evitando representar una conexión exitosa después de una comprobación fallida.

La recuperación del servicio se detecta mediante nuevas comprobaciones sin requerir una recarga manual.

El indicador no representa la disponibilidad de los motores multimedia.

## Workspaces funcionales

### Projects

Permite crear, listar, consultar y seleccionar proyectos. La selección utiliza `kinetik.selectedProjectId` y las funciones compartidas de `project-selection.ts`.

Desde el proyecto seleccionado se puede consultar sus producciones o iniciar una nueva. La creación requiere un proyecto activo.

### Contenido (Productions)

Permite crear, listar, filtrar, seleccionar, consultar y renombrar producciones de tipo REEL, STORY y CAROUSEL.

La selección utiliza `kinetik.selectedProductionId`. Los proyectos archivados mantienen disponibles sus consultas, pero no admiten creación ni cambio de nombre de producciones asociadas.

TanStack Query administra consultas, mutaciones, caché e invalidación de listados. Los formularios conservan sus valores ante errores.

La interfaz utiliza las denominaciones Contenido, Mis contenidos, Crear contenido y Editor, manteniendo los identificadores técnicos de Productions.

El catálogo incorpora tarjetas seleccionables, búsqueda normalizada por nombre, filtros por proyecto y tipo, ordenamiento y formulario de creación contextual.

El nombre del contenido se modifica mediante edición en línea. El editor se abre mediante doble clic en la tarjeta o mediante la acción Abrir editor.

La creación de registros de producción no implica generación multimedia.

El contrato común de composición multimedia está implementado en `@kinetik/contracts`. Proporciona estructuras compartidas para representar lienzos, páginas, escenas, elementos visuales, pistas globales, recursos y zonas seguras.

El backend dispone de persistencia de borradores con control de revisión mediante la API REST. El frontend integra las consultas y mutaciones necesarias para cargar, crear y actualizar estos documentos.

### Editor visual compartido

El editor se organiza mediante una barra superior compacta, un catálogo contextual de recursos, un lienzo central, un inspector de propiedades y un panel inferior de estructura.

#### Estado y persistencia

- `create-initial-composition.ts`: creación inicial del documento según el formato.
- `editor-state.ts`: estado transitorio, selección y reducer.
- `production-editor-page.tsx`: sesión de edición, integración de borradores y coordinación del guardado.
- `editor-navigation-guard.tsx`: protección de cambios pendientes.
- `editor-revision-conflict.tsx`: recuperación de conflictos entre revisiones.

El guardado es manual. Se distingue entre cambios pendientes, guardado en curso, éxito, error y bloqueo. Los errores no deben ocultar la existencia de modificaciones locales pendientes.

Las revisiones de concurrencia no constituyen un historial de versiones inmutables.

#### Lienzo y propiedades

El lienzo mantiene las dimensiones reales del documento independientemente del viewport. Los controles de zoom del lienzo y de la línea temporal permiten restablecer la escala de referencia al 100 %.

El inspector permite modificar el formato, las dimensiones y el color de fondo del lienzo. El nombre del contenido, el ancho y el alto utilizan edición en línea.

El componente `src/components/ui/color-picker.tsx` permite elegir colores mediante una rueda cromática, ajustar el brillo, introducir valores hexadecimales y reutilizar colores recientes. La vista previa del color no modifica el documento hasta confirmar la elección.

Las preferencias visuales, el zoom y la selección no modifican la composición persistida.

#### Distribución y estructura

- `editor-workspace.tsx`: coordinación visual y panel inferior redimensionable.
- `editor-canvas.tsx`: representación proporcional, selección y manipulación directa de elementos.
- `editor-resource-panel.tsx`: recursos seleccionados, búsqueda, filtros y retirada no destructiva.
- `editor-resource-library.tsx`: selección múltiple desde la biblioteca.
- `editor-resource-import.tsx`: importación contextual y recuperación de incorporaciones fallidas.
- `editor-text-layout.ts` y `fonts/`: medición tipográfica, catálogo, selector y carga de fuentes.
- `editor-properties-panel.tsx`: propiedades contextuales.
- `editor-structure-panel.tsx` y `editor-layers-panel.tsx`: operaciones estructurales y gestión contextual de capas.

El panel inferior conserva su altura preferida en `localStorage` mediante `kinetik.editor.structureHeight.v1`. Puede redimensionarse mediante arrastre o teclado y restablecerse mediante doble clic.

#### Edición visual implementada

- Creación, duplicación, eliminación y reordenamiento de escenas y páginas.
- Numeración dinámica y protección del último contenedor.
- Inserción de textos, formas 2D, imágenes y videos compatibles.
- Incorporación multimedia mediante clic y arrastre.
- Edición directa de textos sobre el lienzo.
- Estilos tipográficos, color, alineación, interlineado y espaciado.
- Relleno, contorno y redondeo de formas.
- Desplazamiento, redimensionamiento y rotación directa.
- Ajustes multimedia Encajar, Rellenar y Estirar.
- Controles numéricos y desplazamiento mediante teclado.
- Gestión de capas: renombrado, orden, duplicación, visibilidad, bloqueo, opacidad y eliminación.
- Herramientas flotantes y propiedades bajo demanda.

#### Catálogo tipográfico

Se incorporan 30 familias modernas mediante Fontsource y se conserva la compatibilidad con nueve familias tradicionales.

El catálogo contiene 112 variantes importadas. Las versiones se fijan mediante el manifiesto y el lockfile; las licencias se conservan en `public/font-licenses/`.

El selector flotante proporciona búsqueda y vista previa de cada familia.

Se normalizan las variantes incompatibles y se utiliza `document.fonts` antes de recalcular dimensiones con fuentes locales.

Se descartan solicitudes asíncronas obsoletas y se conserva la tipografía anterior ante fallos de carga durante un cambio.

La equivalencia tipográfica con el motor de renderizado permanece pendiente.

#### Edición temporal multipista

Las escenas determinan la estructura y duración total del contenido temporal. Los elementos visuales utilizan pistas globales con intervalos absolutos, independientes de las escenas.

La línea temporal presenta regla graduada, escenas proporcionales, pistas de subtítulos, pistas visuales y pistas de audio. La cantidad de pistas se adapta al contenido.

Las operaciones de edición incluyen:

- Duración de escenas mediante controles numéricos y arrastre.
- Desplazamiento horizontal y vertical de elementos visuales y audio.
- Reorganización entre pistas compatibles.
- Creación y eliminación automática de pistas según necesidad.
- Recortes no destructivos con validación del fragmento original.
- Ajustes numéricos de duración desde el menú de tres puntos de los clips; el inicio se modifica mediante arrastre. Los clips de audio conservan el ajuste de volumen.
- Renombrado, activación y eliminación contextual de pistas.
- Clasificación de audio y volumen individual de clips.
- Representación de intervalos de subtítulos existentes. Los clips de texto muestran su contenido, truncado cuando falta espacio, con el nombre de capa como alternativa si está vacío.

La conversión de capas locales permite normalizar borradores temporales anteriores. No modifica directamente la revisión persistida.

Los componentes de la línea temporal utilizan operaciones de edición independientes de la interfaz, validan el documento resultante y conservan los archivos multimedia originales.

La selección visual del lienzo continúa vinculada a la escena activa hasta incorporar una evaluación temporal sincronizada.

#### Zonas seguras y alineación espacial

La barra de visualización permite mostrar u ocultar guías y reglas, activar la alineación magnética y acceder al menú contextual de configuración de zona segura.

El menú reúne los perfiles de márgenes, la activación, la regla general, las medidas numéricas y el sombreado opcional. Las propiedades individuales se encuentran en el menú de tres puntos de la barra contextual del elemento.

Las reglas disponibles son:

- Respetar los márgenes.
- Advertir si excede los límites.
- Posicionamiento libre.
- Usar regla general, disponible en cada elemento.

Las restricciones se aplican a las operaciones geométricas implementadas. El ajuste de textos utiliza su medición real y conserva el contenido textual. Los conflictos se indican mediante avisos contextuales y estados visuales en el panel de capas.

La acción Ajustar a los márgenes utiliza las operaciones de corrección compartidas. Cuando no es posible una corrección válida, se conserva el elemento y se informa el conflicto.

Las guías pueden desplazarse directamente sobre el lienzo. La alineación magnética utiliza referencias del lienzo, las zonas seguras y otros elementos, con indicadores de separación durante la interacción.

Las preferencias de visualización permanecen separadas del documento de composición y se conservan localmente.

El sombreado representa las áreas exteriores a los márgenes configurados. No reproduce de forma exacta las interfaces de las plataformas sociales.

Se restauró el reordenamiento de capas globales desde el panel derecho, manteniendo las propiedades visuales y los intervalos temporales de los elementos.

#### Capacidades pendientes

Las miniaturas reales de escenas, páginas y videos, los estilos predeterminados, las fuentes personalizadas, el historial de deshacer y rehacer y la validación táctil integral permanecen pendientes.

La edición temporal multipista de la issue #17 está implementada. La reproducción sincronizada, el cabezal de reproducción y la fidelidad frente al render definitivo se abordarán en las unidades posteriores.

La generación e importación de subtítulos, la generación de narraciones y las transiciones entre escenas permanecen pendientes. El rediseño de la paleta del tema claro está registrado en el Product Backlog.

El guardado automático, el historial de versiones, la generación y la exportación permanecen pendientes.

### Biblioteca de recursos

La ruta `/resources` proporciona un espacio de trabajo para importar, organizar, buscar, filtrar, seleccionar, previsualizar y eliminar recursos multimedia.

#### Importación

Abrir el formulario Importar recurso, seleccionar un archivo, definir su nombre y elegir el ámbito de almacenamiento. La descripción y la información de licencia son opcionales.

El formulario consulta `GET /assets/capabilities` para mostrar el límite de importación efectivo y rechazar archivos demasiado grandes antes de transmitirlos. Si no puede verificar la configuración, impide iniciar la transferencia y permite reintentar la consulta.

El progreso distingue el envío de bytes del procesamiento posterior del servidor. Alcanzar el 100 % de transferencia no implica que la importación haya terminado. La confirmación se recibe después de la inspección y persistencia.

#### Ámbitos y filtros

- Biblioteca global: muestra los recursos compartidos entre proyectos.
- Biblioteca de proyecto: incluye los globales y los propios del proyecto seleccionado, sin incluir recursos de otros proyectos.
- Recursos exclusivos de producción: disponibles en la biblioteca principal mediante el filtro de contenido y en el editor.

El panel del editor representa una selección persistente independiente del catálogo y de las referencias del borrador.

La biblioteca contextual permite seleccionar varios recursos. La importación directa permite elegir ámbito y agrega el archivo al panel, no automáticamente al lienzo.

Quitar del panel no elimina archivos ni capas.

Si falla la asociación después de importar, puede reintentarse sin repetir la transferencia. La eliminación física continúa en Biblioteca.

La búsqueda admite el nombre del recurso y del archivo original. Los filtros permiten seleccionar imágenes, videos y audios. Una importación confirmada ajusta el contexto del catálogo y selecciona el recurso.

#### Previsualización

Las imágenes utilizan miniaturas con carga diferida de los archivos originales gestionados. La previsualización de imágenes transparentes utiliza un fondo que permite distinguir su canal alfa.

Audio y video utilizan el componente compartido `MediaPlayer`, con controles personalizados sobre los elementos multimedia del navegador, sin descargar previamente el archivo completo mediante Axios. El navegador puede solicitar rangos de bytes para la reproducción.

En escritorio, el catálogo ocupa la columna izquierda desde la parte superior. Las acciones de importación y recuperación se alinean arriba a la derecha, con la previsualización y los detalles inmediatamente debajo.

El panel de detalle presenta las propiedades habituales, el ámbito, la descripción y la licencia. Los identificadores, SHA-256 y demás información técnica avanzada se mantienen accesibles bajo demanda.

La reproducción depende de las capacidades del navegador. No existen todavía miniaturas optimizadas de video, proxies de edición ni garantías de reproducción universal.

#### Eliminación

La confirmación informa los borradores afectados y advierte que el borrado de la copia gestionada es definitivo. El archivo original externo no se modifica.

Los recursos eliminados desaparecen del catálogo, pero conservan sus metadatos históricos. La consulta por ID permite recuperar información y retomar eliminaciones pendientes. Se recuerda localmente el identificador de la última eliminación iniciada; esto no constituye un listado completo de operaciones pendientes ni una papelera de reciclaje.

#### Estado de consultas

TanStack Query administra las consultas, la separación de cachés por contexto y filtros, la invalidación de listados y la actualización de detalles después de las mutaciones.

Ante una respuesta fallida se vuelve a consultar el estado persistido cuando corresponde. Las importaciones y eliminaciones no se reintentan automáticamente. Una transferencia interrumpida puede haber sido procesada por el servidor.

El timeout específico de importación es de 120 segundos. No constituye un límite de duración de los videos.

## Comandos

Todos los comandos se ejecutan desde la raíz del repositorio.

| Comando | Descripción |
| --- | --- |
| `pnpm dev:web` | Iniciar el servidor de desarrollo. |
| `pnpm build:web` | Comprobar los tipos y compilar la aplicación. |
| `pnpm preview:web` | Previsualizar la aplicación compilada. |
| `pnpm format:web` | Aplicar el formato de código. |
| `pnpm test:web` | Ejecutar las pruebas automatizadas. |
| `pnpm test:web:watch` | Ejecutar las pruebas en modo observación. |
| `pnpm test:web:cov` | Generar informes de cobertura. |
| `pnpm validate:web` | Ejecutar todas las validaciones del frontend. |
| `pnpm --filter @kinetik/web run typecheck` | Comprobar los tipos de TypeScript. |
| `pnpm --filter @kinetik/web run lint` | Ejecutar ESLint. |
| `pnpm --filter @kinetik/web run format:check` | Comprobar el formato de código. |

## Pruebas automatizadas

El frontend utiliza Vitest como ejecutor de pruebas, React Testing Library para comprobar componentes y jsdom para simular el entorno del navegador.

Las pruebas utilizan importaciones explícitas de las funciones proporcionadas por Vitest.

Jest DOM proporciona comprobaciones adicionales sobre los elementos de la interfaz. User Event permite simular interacciones del usuario.

La limpieza de los componentes renderizados se realiza automáticamente después de cada prueba mediante la configuración compartida.

Las pruebas de navegación utilizan historiales en memoria.

Las pruebas que utilizan TanStack Query disponen de clientes independientes y simulan las respuestas HTTP o las operaciones de acceso a la API.

Las pruebas de componentes no requieren iniciar el backend ni PostgreSQL.

Las pruebas de Resources simulan las respuestas HTTP y verifican la integración del formulario, las consultas, los controles de reproducción, los filtros, la eliminación, la recuperación y los límites de importación. jsdom no realiza una reproducción audiovisual real.

La importación y reproducción de imágenes, audio WAV y videos MP4 se verificaron adicionalmente mediante uso manual de la aplicación local.

### Inventario de pruebas

Última validación web integral: 02/01/2027, rama `test/first-reel-validation` sobre la base `6fcfcd2`.

Se aprobaron 1681 pruebas en 47 archivos, incluidas 523 de EditorWorkspace, además de formato, ESLint, TypeScript y compilación. El primer reel completo de 20 s fue validado manualmente desde la interfaz hasta la descarga y reproducción externa (ver #24 en el estado de continuidad).

Las pruebas de edición temporal comprueban intervalos, desplazamientos, recortes, administración de pistas, compatibilidad de borradores y controles de audio. Estas pruebas no equivalen a validar la reproducción audiovisual ni la salida renderizada.

La cobertura funcional incluye consultas de borradores, composiciones iniciales, estado del editor, navegación, guardado, conflictos de revisión, selección, zoom, dimensiones, selector cromático, panel inferior redimensionable, navegación plegable y los workspaces de gestión.

El inventario siguiente se conserva como línea base histórica de Resources: 9 de diciembre de 2026, código del commit `e28939d`. No corresponde a la distribución actual de las 1681 pruebas.

| Suite | Pruebas aprobadas |
| --- | ---: |
| App | 2 |
| Button | 5 |
| Theme | 6 |
| Router | 12 |
| ConnectionStatus | 5 |
| Projects: cliente HTTP | 9 |
| Projects: hooks | 5 |
| Projects: workspace | 12 |
| Productions: cliente HTTP | 21 |
| Productions: hooks | 19 |
| Productions: workspace | 25 |
| Integración y navegación contextual | 13 |
| Resources: cliente HTTP | 37 |
| Resources: hooks | 18 |
| Resources: workspace | 25 |
| Total | 214 |

Las pruebas verifican el renderizado inicial, las interacciones de componentes, la persistencia del tema, la navegación, los estados de error y la disponibilidad del backend.

Las pruebas del indicador simulan las peticiones HTTP y verifican la recuperación mediante una actualización explícita de la consulta.

La comunicación real mediante el proxy y la actualización periódica del indicador se verifican manualmente en el navegador.

## Cobertura de código

La cobertura se genera mediante el proveedor V8.

Los informes están disponibles en formato de texto, HTML y LCOV.

El informe HTML se genera en `coverage/index.html`.

No se establece inicialmente un porcentaje mínimo obligatorio. La estrategia de cobertura evolucionará junto con las funcionalidades de la aplicación.

Los informes generados no deben incorporarse al control de versiones.

## Arquitectura

El frontend utiliza componentes funcionales de React y TypeScript en modo estricto.

Las declaraciones de rutas se mantienen separadas de los componentes visuales cuando corresponda.

La estructura compartida de la interfaz se administra mediante el componente `AppShell`.

El acceso a la API REST se centraliza en el cliente HTTP.

Los contratos de Projects, Productions, Composition y Resources se encuentran en `@kinetik/contracts`. El editor reutiliza `CompositionDocument` como representación compartida del contenido editable, manteniendo separado su estado transitorio. Los mecanismos adicionales de gestión del estado se incorporarán cuando las funcionalidades correspondientes lo requieran.

El procesamiento multimedia y la ejecución de operaciones pesadas corresponden al backend.

### Editor y estado de producción previstos

- Utilizar un modelo de composición compartido, independiente del renderizador, con escenas o páginas, capas y pistas temporales según formato. Mantener separadas las dimensiones del lienzo y la escala de visualización.
- Permitir edición desde cero, plantillas, producciones previas y datos importados. Integrar recursos, texto, animaciones, narración, subtítulos y zonas seguras progresivamente.
- Mostrar una vista previa editable representativa antes de autorizar el render definitivo. La preparación de recursos intermedios es una operación distinta; no iniciar render final automáticamente al editar o guardar.
- Diferenciar estado de servidor (TanStack Query), estado transitorio del editor e historial de cambios, y borradores persistidos. Incorporar Zustand u otros mecanismos aprobados solo cuando aporten valor. Guardar revisiones y tratar conflictos de edición sin pérdida silenciosa de cambios.
- Preparar lotes homogéneos, permitir revisar y editar cada pieza, aplicar cambios colectivos a selecciones y renderizar únicamente las revisiones seleccionadas mediante acción explícita. Consultar estado y resultados desde la API; revisar y exportar la versión exacta.

### Acceso multidispositivo previsto

La aplicación será una única web, sin aplicación móvil nativa. La distribución de controles podrá adaptarse mediante paneles, zoom y controles táctiles, sin modificar composición, tiempos, resolución ni calidad de exportación. Evitar fijar direcciones de servicios locales en componentes; mantener el cliente HTTP centralizado y los contratos independientes del despliegue.

El acceso desde celulares y tablets mediante un despliegue cloud autónomo se evaluará después de completar y validar el MVP local. No dependerá de una PC personal encendida. La autenticación remota, continuidad de trabajos, transferencias y equivalencia funcional y de calidad deberán validarse en esa etapa. No incorporar infraestructura cloud ni comercialización durante el MVP.

## Pendientes técnicos

- Optimizar la división del bundle. En `53bb688`, Vite produjo JavaScript de 866,83 kB minificados (261,15 kB gzip) y CSS de 289,36 kB (55,28 kB gzip). La compilación finalizó correctamente con la advertencia no bloqueante de 500 kB.
- Evaluar subconjuntos tipográficos y carga diferida.
- Comprobar fidelidad tipográfica entre editor y renderizador.
- Refinar la fidelidad visual, las proporciones y la densidad del workspace.
- Incorporar la referencia visual clara definitiva.
- Extender la navegación contextual con los futuros niveles del editor.
- Completar progresivamente las validaciones de accesibilidad y diseño responsive.
- Diferenciar estado de servidor, estado transitorio del editor y borradores persistidos.

## Seguridad y privacidad

- No almacenar credenciales, secretos ni configuraciones privadas del backend en el código del frontend.
- No acceder directamente a PostgreSQL, al sistema de archivos local ni a los motores de procesamiento multimedia.
- Utilizar los mecanismos de comunicación definidos por la arquitectura de Kinetik.
- Validar las respuestas recibidas desde la API.
- No incorporar servicios externos sin autorización.
- Respetar las políticas de seguridad de dependencias del monorepositorio.

## Documentación

- [Documentación general de Kinetik](../../README.md).
- [Backend y API REST](../api/README.md).
- [Especificación de ingeniería de software](../../docs/software-engineering-specification.md).
- [Instrucciones de desarrollo](./AGENTS.md).
- [Referencia visual del editor](../../docs/assets/kinetik-interface.html).
- [Organización del editor](../../docs/diagrams/editor-layout.md).
- [Contratos compartidos y modelo de composición](../../packages/contracts/README.md).
- [Modelo de composición](../../docs/decisions/004-composition-model.md).
- [Flujo de producción](../../docs/decisions/005-production-workflow.md).
- [Estrategia de despliegue](../../docs/decisions/007-deployment-strategy.md).

## Licencia

Software propietario. Sin licencia de distribución pública.
