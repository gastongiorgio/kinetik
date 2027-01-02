# Instrucciones generales de desarrollo — Kinetik

## Propósito

Este documento establece las reglas generales para desarrollar Kinetik y retomar el trabajo entre sesiones, conversaciones y agentes de programación.

El repositorio y su documentación versionada constituyen la fuente de verdad del proyecto. La memoria de conversaciones anteriores es complementaria y puede estar incompleta.

## Protocolo obligatorio de continuidad

Antes de iniciar o retomar una unidad de desarrollo:

1. Leer este documento.
2. Leer `docs/development-status.md`.
3. Consultar el roadmap de `README.md`.
4. Revisar los requisitos relacionados en `docs/software-engineering-specification.md`.
5. Consultar los ADR y diagramas correspondientes cuando la tarea lo requiera.
6. Revisar los archivos AGENTS específicos del paquete involucrado.
7. Comprobar la rama activa, el último commit y los cambios pendientes.
8. Consultar la issue correspondiente de GitHub y sus criterios de aceptación.
9. Identificar la última unidad validada y el siguiente paso pendiente.
10. Continuar desde ese punto sin repetir trabajo ya completado.

No asumir que los cambios locales están publicados. No utilizar código remoto desactualizado como si fuera el contenido actual de archivos locales modificados.

No inventar resultados de pruebas, commits, funcionalidades, estructuras de archivos ni decisiones que no estén respaldadas por evidencia.

Si la documentación y el código no coinciden, identificar la discrepancia y verificar el estado real antes de modificar archivos.

## Selección de modelo y esfuerzo de razonamiento

Utilizar Sol (Alto) como modelo habitual para desarrollar Kinetik y reservar Astra para decisiones de mayor riesgo. El objetivo es aprovechar la cuota disponible y reducir interrupciones, manteniendo los mismos estándares de arquitectura, calidad y validación.

Antes de cada tarea de desarrollo, evaluar su complejidad, alcance y riesgo. Comenzar la respuesta con un diagnóstico breve:

- 🟢 MODELO ÓPTIMO: Sol (Alto) — Tarea estándar, seguro continuar aquí. Aplicable a implementaciones que siguen patrones ya establecidos, componentes de interfaz, hooks, endpoints, casos de uso, contratos, pruebas, correcciones, refactorizaciones acotadas y documentación. Continuar directamente.
- 🔴 ALERTA DE ARQUITECTURA: Se recomienda cambiar a Astra (Medio/Alto). Usar cuando existan decisiones nuevas o riesgos relevantes para contratos fundamentales, sincronización audiovisual, concurrencia, cancelación, procesos multimedia, integridad de datos, colas, generación por lotes, seguridad o integración entre módulos. Explicar el riesgo concreto en una o dos líneas y recomendar el esfuerzo adecuado.

Priorizar Astra (Medio) para el diseño y la revisión de cambios críticos. Reservar Astra (Alto) para decisiones especialmente complejas o cuando el esfuerzo medio resulte insuficiente. Si hace falta cambiar de modelo, detenerse antes de generar el código definitivo hasta que el usuario confirme el cambio o indique expresamente que se continúe con el modelo actual. Si ya se dispone del modelo adecuado, continuar sin una confirmación redundante. No afirmar conocer el modelo activo o la cuota restante cuando no estén disponibles.

Cuando sea viable, separar el diseño y la revisión arquitectónica de la implementación rutinaria. Astra puede definir una solución y sus criterios de aceptación, y Sol puede implementarla, probarla y documentarla. Reevaluar el riesgo si aparecen decisiones técnicas nuevas o problemas imprevistos durante el trabajo.

Mantener las unidades pequeñas, dejar documentadas las decisiones y los pasos pendientes en los archivos correspondientes, y aprovechar los resultados de validaciones anteriores cuando sigan siendo vigentes. No omitir pruebas necesarias, revisiones de integridad ni requisitos del proyecto por motivos de cuota. Evitar repetir análisis y comprobaciones sin cambios que los justifiquen.

## Fuentes de información

- `AGENTS.md`: metodología y reglas generales.
- `docs/development-status.md`: estado operativo, continuidad y próximos pasos.
- `README.md`: visión general, instalación y roadmap de versiones.
- `docs/software-engineering-specification.md`: requisitos, arquitectura y planificación formal.
- `docs/decisions/`: decisiones de arquitectura.
- `docs/diagrams/`: modelos y representaciones técnicas.
- Issues de GitHub: alcance y criterios de aceptación de las unidades funcionales.
- Código y pruebas: evidencia de implementación.

La numeración de las unidades internas de trabajo no sustituye el roadmap oficial ni los identificadores de las issues.

Las propuestas conversadas no deben interpretarse automáticamente como modificaciones aprobadas del alcance o de las prioridades.

## Visión y prioridades

**Prioridad de producto reafirmada el 01/01/2027:** Kinetik existe para automatizar la creación de contenido de calidad y reducir el trabajo activo necesario para empezar y sostener publicaciones en redes sociales. No busca que el operador aprenda otro editor. La ruta predeterminada será crear con pocos datos, delegar la preparación de escenas y la composición audiovisual, revisar, aprobar y exportar. El editor manual y sus controles avanzados son complementarios: sirven para corregir excepciones o crear libremente, nunca como requisito para completar el recorrido automático.

Después de cerrar #27 y validar el reel de #24, priorizar una primera creación automática individual utilizable desde una interfaz sencilla. La prueba #24 valida las capacidades multimedia existentes; si requiere montaje manual, no acredita automatización. No anteponer nuevos refinamientos del editor, menús completos, calendario, métricas avanzadas o configuración exhaustiva a ese flujo. Incorporar generación/selección de medios, formatos adicionales y lotes mediante entregas verificables, según [Experiencia de creación](docs/creation-experience.md) y PB-027. Evaluar cada entrega por ahorro de tiempo activo, calidad comparable y salida lista para publicar, no por cantidad de controles implementados.

Kinetik es una aplicación web inicialmente local para edición visual, producción multimedia y automatización de contenido digital.

Su objetivo principal es reducir el trabajo repetitivo y el tiempo necesario para producir contenido individual y por lotes, preservando la calidad, la reutilización y el control creativo.

La aplicación debe permitir comenzar desde un lienzo vacío, una plantilla, una composición previa, datos importados o instrucciones para IA.

Priorizar la primera aplicación web utilizable y el flujo completo de producción de reels previsto en v0.2.0.

Incorporar capacidades compartidas de historias y carruseles cuando resulte viable sin bloquear el flujo principal.

No confundir una consulta sobre funcionalidades futuras con una solicitud para implementarlas inmediatamente.

No modificar las prioridades del roadmap sin una decisión explícita y documentada.

Desde la decisión del 27/12/2026, priorizar el primer flujo de producción completo, la calidad verificable del archivo final y la reducción del tiempo activo frente al proceso manual con Canva. Antes de ampliar una funcionalidad, identificar qué bloqueo resuelve para crear, revisar, exportar o automatizar una pieza. Si la mejora puede esperar, registrarla en el backlog sin subdividir indefinidamente la unidad actual. Advertir al usuario cuando aparezca scope creep, explicar el impacto y continuar con el siguiente objetivo acordado. Congelar las mejoras avanzadas del editor hasta contar con producción exportable; corregir errores que impidan el flujo o comprometan la calidad e integridad. Después del primer reel utilizable, adelantar la creación automática individual con plantillas y recursos autorizados; validar historias, carruseles y lotes progresivamente. No ampliar un hito por refinamientos opcionales.

## Alcance y restricciones

- Priorizar el MVP local.
- No exigir funcionamiento completamente sin conexión.
- Favorecer la autonomía de los motores autorizados para descargar,
  instalar y actualizar gratuitamente sus componentes, modelos,
  dependencias, fuentes y recursos necesarios.
- No exigir autorizaciones individuales para estas operaciones.
- Requerir autorización expresa para generar cargos, sustituir
  motores o transmitir datos del usuario o del proyecto a terceros.
- Preservar la compatibilidad, integridad, procedencia y licencias.
- Aplicar las actualizaciones de motores fuera de trabajos activos,
  conservando la identificación de las versiones utilizadas.
- Mantener una única aplicación web.
- Preservar la independencia de marcas, productos y nichos.
- Evitar servicios pagos obligatorios y nuevos gastos no autorizados.
- Evaluar servicios pagos cuando exista una justificación técnica o económica verificable.
- Mantener la IA como capacidad opcional.
- No incorporar comercialización del software, suscripciones ni planes premium durante el MVP.
- No anticipar infraestructura cloud ni aplicaciones móviles nativas.
- No trasladar código experimental de la POC sin una revisión técnica explícita.
- Evitar sobreingeniería y dependencias innecesarias.
- No ampliar el alcance de una rama con funcionalidades no relacionadas.

## Metodología de implementación

Dividir el trabajo en unidades técnicas pequeñas, coherentes y verificables.

Para cada unidad:

1. Revisar el código existente y las decisiones relacionadas.
2. Delimitar el objetivo y los criterios de aceptación.
3. Implementar únicamente los cambios necesarios.
4. Incorporar pruebas cuando corresponda.
5. Ejecutar las validaciones automatizadas.
6. Realizar comprobaciones manuales cuando la funcionalidad lo requiera.
7. Corregir los problemas encontrados.
8. Revisar el diff.
9. Preparar un commit atómico.
10. Actualizar la documentación de seguimiento.

No considerar una funcionalidad completada únicamente porque compila.

No considerar una comprobación manual realizada si no existe confirmación o evidencia correspondiente.

No debilitar pruebas existentes para ocultar regresiones.

## Instrucciones para trabajo mediante PowerShell

El entorno principal de desarrollo utiliza Windows y PowerShell.

Cuando la implementación se realice mediante instrucciones manuales:

- Proporcionar comandos ejecutables desde la raíz del monorepositorio.
- Indicar las rutas exactas de los archivos.
- Incluir comandos de creación de directorios y archivos nuevos.
- Evitar sobrescribir archivos existentes accidentalmente.
- Preferir bloques reproducibles que incorporen el contenido necesario.
- Utilizar reemplazos verificados cuando se modifique código existente.
- Comprobar que las coincidencias sean las esperadas antes de escribir.
- Utilizar UTF-8 sin BOM.
- Controlar los códigos de salida de los comandos de validación.
- Evitar instrucciones de edición manual dispersas y ambiguas.

Para ejecutar scripts desde el portapapeles, usar la función temporal `function kscript { & ([scriptblock]::Create((Get-Clipboard -Raw))) }`. Definirla una sola vez en cada terminal de Kinetik; no modificar el perfil global de PowerShell. Copiar el bloque de ejecución y escribir `kscript` para obtener solo las salidas, sin repetir el script en la terminal. Cuando el asistente pueda preparar archivos en el espacio de trabajo local autorizado, entregar un comando corto que lea y ejecute el archivo con codificación UTF-8 explícita. Si ese acceso no está disponible, entregar un bloque reproducible completo para el portapapeles. Separar implementación, validación y confirmación de cambios; conservar los controles de rama, coincidencias y códigos de salida. No descargar scripts de terceros para este flujo.

Cuando sea necesario solicitar archivos locales, proporcionar comandos con `Get-Content -Raw` y `Set-Clipboard`.

Para varios archivos, incluir encabezados que identifiquen claramente cada ruta.

No solicitar nuevamente información que pueda obtenerse del repositorio o de los documentos de seguimiento.

Al proporcionar cambios visuales, incluir al final de las instrucciones los comandos `pnpm dev:api` y `pnpm dev:web`, indicando que se ejecutan en terminales independientes, junto con la URL local de la aplicación. Si los servidores ya están activos, no exigir su reinicio sin motivo técnico.

## Control de versiones

- Utilizar GitHub Flow.
- Trabajar mediante una rama por issue, funcionalidad o unidad de desarrollo relevante.
- Agrupar en la misma rama todos los cambios técnicos y documentales relacionados con su objetivo.
- Reservar los Pull Requests para el cierre de issues, hitos o cambios independientes que justifiquen una integración propia.
- No crear un Pull Request por cada commit, unidad técnica intermedia, corrección menor o actualización documental.
- Los Pull Requests cumplen una función de integración, trazabilidad y presentación profesional del proyecto; no deben introducir burocracia innecesaria.
- Incorporar las actualizaciones documentales posteriores a un merge en la siguiente rama de trabajo, salvo que exista una necesidad justificada de publicarlas independientemente.
- Realizar commits atómicos por cada unidad técnica coherente y validada.
- Publicar los avances de una rama sin necesidad de crear un Pull Request.
- Mantener independientes la granularidad de los commits y la de los Pull Requests.
- Utilizar Conventional Commits en inglés.
- Escribir títulos de Pull Requests en inglés.
- Escribir descripciones de Pull Requests en español.
- Utilizar rutas explícitas al preparar commits.
- No utilizar `git add .`.
- No ejecutar automáticamente `git add`, `git commit`, `git push` ni `git pull`.
- Revisar los cambios antes de confirmar y publicar.
- No cerrar una issue sin comprobar sus criterios de aceptación.
- Ejecutar las validaciones integrales correspondientes antes de integrar una rama.
- Verificar CI antes del merge y comprobar la integración antes de eliminar las ramas.
- Evitar ramas y Pull Requests adicionales cuando los cambios puedan incorporarse razonablemente en una rama funcional existente.

El usuario ejecuta manualmente las operaciones de incorporación, confirmación y sincronización de cambios.

## Validaciones

Reutilizar los scripts centralizados de pnpm.

Para las pruebas de Vitest ejecutadas directamente, utilizar preferentemente `--reporter=dot`, manteniendo el resumen final de pruebas aprobadas y fallidas.

Agrupar las comprobaciones repetitivas en bloques de comandos.

No repetir validaciones innecesarias cuando no hubo cambios, pero ejecutar las comprobaciones integrales correspondientes antes de cerrar una rama.

Registrar advertencias conocidas sin confundirlas con errores bloqueantes.

## Principios de interfaz y experiencia de usuario

Antes de entregar scripts o código que modifiquen aspectos visuales de la interfaz, presentar una vista previa de la propuesta (preferentemente interactiva cuando ayude a evaluar los controles) y esperar la aprobación del usuario. Ajustar la propuesta antes de implementar. Los cambios internos sin impacto visual no requieren esta revisión.

- Mantener la identidad Graphite Blue y Hybrid Studio.
- Priorizar una interfaz compacta, moderna y consistente.
- Aprovechar el espacio de trabajo disponible.
- Evitar contenedores, encabezados y textos redundantes.
- Mostrar información técnica bajo demanda cuando no sea necesaria para el uso cotidiano.
- Reutilizar componentes y patrones visuales.
- Utilizar edición en línea mediante lápiz para campos cuya actualización esté implementada.
- Permitir confirmar mediante Enter o check y cancelar mediante Escape o cruz cuando corresponda.
- Mantener controles accesibles mediante teclado y alternativas adecuadas para interacción táctil.
- Conservar el foco cuando corresponda.
- No mostrar controles aparentemente funcionales que todavía no puedan realizar su operación.
- Validar los temas claro y oscuro.
- Separar las dimensiones reales del contenido de su visualización en pantalla.

## Principios del editor audiovisual

Mantener un modelo común de composición para reels, historias y carruseles, independiente del motor de renderizado.

Equilibrar la automatización con el control manual.

Simplificar el proceso de creación y edición sin limitar innecesariamente la libertad creativa.

Las plantillas, las composiciones generadas mediante IA y las producciones por lotes deben ser puntos de partida editables, no moldes rígidos. Permitir modificar individualmente los elementos y propiedades compatibles sin reconstruir ni regenerar toda la composición.

Priorizar las operaciones habituales mediante controles sencillos y ofrecer edición avanzada bajo demanda. El MVP no requiere paridad funcional completa con otros editores, pero las capacidades implementadas deben permitir un control manual suficiente sobre el resultado.

La producción rápida, la producción por lotes y la edición manual deben compartir composiciones, recursos, configuraciones y procesos compatibles.

Mostrar herramientas avanzadas cuando el usuario las necesite, sin imponer complejidad en el flujo habitual.

La referencia visual del editor es `docs/assets/kinetik-interface.html`.

No replicar indiscriminadamente otras aplicaciones de edición. Incorporar las capacidades necesarias para el flujo creativo de Kinetik conforme al roadmap.

## Actualización obligatoria del contexto

Mantener `docs/development-status.md` actualizado después de las unidades relevantes y antes de cambiar de rama, cerrar una sesión extensa o iniciar una nueva etapa.

Las actualizaciones del contexto deben formar parte del flujo normal de desarrollo. No requieren ramas ni Pull Requests independientes, salvo que exista una necesidad concreta y justificada.

Registrar:

- Rama e issue activas.
- Hito y unidad de trabajo.
- Último commit conocido y verificado.
- Funcionalidades realmente implementadas.
- Archivos y componentes relevantes.
- Decisiones adoptadas y sus motivos.
- Validaciones ejecutadas y resultados.
- Limitaciones, errores y advertencias pendientes.
- Siguiente paso concreto.
- Funcionalidades futuras y su prioridad.
- Cambios locales pendientes de commit o publicación.

No registrar como confirmado el hash del commit que todavía no existe. Utilizar el último commit verificable y distinguirlo del estado pendiente de documentación.

Conservar las decisiones relevantes en sus documentos definitivos cuando corresponda. El seguimiento operativo no sustituye la especificación ni los ADR.

### Control de alcance

Registrar las propuestas, ampliaciones, aplazamientos y descartes en `docs/product-backlog.md`.

Antes de ampliar una unidad funcional, evaluar:

- Pertenencia al alcance aprobado.
- Valor para el producto.
- Complejidad y dependencias.
- Riesgo de retrasar el siguiente hito.
- Alternativas de implementación o aplazamiento.

Acordar las ampliaciones relevantes antes de implementarlas.

No adelantar funcionalidades por el solo hecho de haberlas registrado en el backlog.

### Bitácora de desarrollo

Mantener `docs/development-journal.md` como registro de desafíos técnicos y aprendizajes.

Documentar problemas reales, alternativas investigadas, decisiones, soluciones, resultados comprobables y limitaciones.

Referenciar commits, pruebas, código y documentación relacionada.

Distinguir conocimientos practicados de conceptos estudiados.

No afirmar dominio profesional, cobertura completa ni mejoras de productividad sin evidencia suficiente.

## Privacidad

El repositorio contiene documentación técnica del producto.

No incorporar credenciales, secretos, información personal innecesaria, datos privados de conversaciones ni rutas absolutas personales.

Utilizar ejemplos genéricos e independientes de marcas y productos particulares.
