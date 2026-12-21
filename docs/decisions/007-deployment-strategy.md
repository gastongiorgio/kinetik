# ADR-007 — Estrategia de despliegue local y cloud autónomo

## Estado

Aceptada como decisión de diseño. MVP local prioritario; implementación cloud diferida hasta después de completar y validar el MVP local.

## Fecha

2026-12-07.

## Contexto

Kinetik se desarrolla inicialmente como aplicación web local para Windows. Se desea conservar la posibilidad de utilizarla posteriormente desde el navegador de una computadora, celular o tablet, incluso cuando no se disponga de una computadora personal encendida.

La necesidad inmediata es completar y validar todas las funcionalidades del MVP en la PC. El acceso móvil remoto no es un requisito de cierre del MVP local. La eventual comercialización del software es una decisión futura independiente de su uso privado y de los derechos de uso comercial del contenido producido.

## Alternativas consideradas

- Aplicación exclusivamente local sin preparación para otros despliegues.
- Acceso remoto dependiente de una computadora personal que actúe como servidor de procesamiento.
- Aplicaciones independientes de escritorio y móviles nativas.
- Una única aplicación web con dos despliegues autónomos, local y cloud, y responsabilidades portables.

## Decisión

Adoptar una única base de código React, NestJS y PostgreSQL con dos modalidades de despliegue autónomas:

| Modalidad | Responsabilidades |
| --- | --- |
| Local | Frontend, API, PostgreSQL, almacenamiento gestionado y coordinación de motores en el equipo anfitrión. Acceso mediante localhost. Conectividad para la ejecución, descarga, instalación y actualización de componentes de los motores autorizados. Posibilidad de uso sin Internet cuando estén disponibles todas las dependencias; no es un requisito obligatorio. |
| Cloud | Frontend alojado, API, PostgreSQL, almacenamiento gestionado y capacidad de procesamiento remota independientes de equipos personales. Acceso autenticado por HTTPS desde navegadores compatibles. Operaciones ligeras en el cliente cuando convenga; procesamiento pesado en infraestructura remota adecuada. |

No se contempla una modalidad híbrida que dependa de una PC personal encendida, ni una aplicación móvil nativa. El consumo autorizado de un proveedor externo desde la instalación local no constituye esa modalidad híbrida. No se exige sincronización automática entre instalaciones ni funcionamiento cloud offline.

## Preparación durante el MVP local

- Mantener el monolito modular y los contratos compartidos. Separar dominio, casos de uso e infraestructura; no incorporar microservicios, colas distribuidas ni servicios cloud por anticipado.
- Introducir límites de responsabilidad para almacenamiento y procesamiento cuando los módulos los necesiten. Usar implementaciones locales iniciales, claves de almacenamiento gestionadas y rutas configurables; evitar que la lógica de negocio o el navegador dependan de rutas físicas de Windows.
- Mantener PostgreSQL y migraciones TypeORM, con configuración externa al código. Almacenar binarios fuera de la BD. Verificar integridad y reconciliación entre registros y archivos; conservar salidas autónomas.
- Coordinar procesos externos mediante NestJS y separar su ejecución de HTTP para permitir un worker remoto futuro si se justifica. La cola local de lotes no requiere infraestructura distribuida.
- Diseñar las interfaces de forma responsive y accesible, con controles que no dependan exclusivamente de hover, ratón o teclado. Adaptar paneles y controles táctiles progresivamente sin reducir la composición o calidad por tamaño de pantalla. La validación integral desde celulares y tablets se realizará después del MVP local.
- Controlar revisiones del borrador y snapshots autorizados para evitar sobrescrituras silenciosas y facilitar la futura edición entre sesiones y dispositivos.

La preparación consiste en decisiones de diseño, contratos y pruebas del comportamiento local que aporten valor a los módulos. No exige implementar adaptadores remotos, autenticación cloud, alojamiento, sincronización multidispositivo ni capacidad de render remoto antes de validar v1.0.

## Condiciones para una futura implementación cloud

Antes de habilitar el acceso por Internet, implementar y validar autenticación, autorización del lado servidor, aislamiento de proyectos, datos, archivos y trabajos, HTTPS, gestión segura de sesiones y credenciales, límites de acceso a objetos y recursos, cuotas y respaldo/restauración de BD y archivos. No exponer directamente la instalación local a LAN o Internet.

Los trabajos remotos autorizados deberán mantener estado durable y continuar aunque se cierre el navegador; al volver, recuperar estado y resultados. La desconexión no autoriza nuevos trabajos ni reintentos de operaciones interrumpidas o pagas. Gestionar transferencias de archivos, integridad, fallos y reintentos seguros. Detectar conflictos entre sesiones sin sobrescribir cambios ni snapshots.

La misma composición y perfil deben conservar resolución, contenido, formato y calidad equivalentes con motores compatibles. Adaptar la experiencia al dispositivo; no degradar salidas ni sustituir motores silenciosamente. Medir fluidez, latencia, transferencias, tiempo de procesamiento y recursos; no garantizar tiempos idénticos ni igualdad binaria entre motores.

## Infraestructura y costos

Después de completar y validar el MVP local, evaluar alternativas gratuitas de alojamiento web, API, PostgreSQL, almacenamiento y procesamiento compatibles con el uso previsto. La evaluación incluirá límites de cómputo y duración de trabajos, persistencia, disponibilidad, transferencia, almacenamiento, licencias, privacidad, costos y capacidad de procesar publicaciones individuales y lotes representativos.

No se selecciona ahora ningún proveedor, plan ni arquitectura física cloud. No asumir que un servicio gratuito soportará renderizado audiovisual o modelos locales pesados, ni que admite cualquier uso comercial. Si las alternativas gratuitas no resultan viables, informar las limitaciones sin introducir gastos ni reducir funcionalidades o calidad automáticamente.

Si se decide comercializar Kinetik, evaluar por separado infraestructura de pago, escalabilidad, operación, seguridad y condiciones de distribución. No incorporar esa comercialización al alcance actual.

## Consecuencias y validación

La portabilidad reduce el acoplamiento al equipo y facilita una futura ejecución multidispositivo. A cambio, exige límites claros entre servicios, almacenamiento y ejecución. Se evita construir abstracciones o implementaciones remotas innecesarias antes de contar con un caso de uso funcional local.

EP-24: preparación responsive, táctil y de contratos desde v0.2. EP-25: implementación y validación cloud posteriores al MVP local. CP-045/046 se amplían según los entornos disponibles; CP-047–051 corresponden a la validación cloud futura. El MVP local se acepta por su flujo completo en PC, no por el despliegue remoto.

## Referencias

- [Especificación de ingeniería v1.6](../software-engineering-specification.md): RF-43–46; RN-45–50; RNF-08/10/17–19; HU-24/38–40; CP-045–051; EP-24/25; decisiones consolidadas ADR-23–25.
- [ADR-004 — Modelo común de composición](004-composition-model.md).
- [ADR-005 — Flujo de producción](005-production-workflow.md).
- [ADR-006 — Integración por capacidades](006-provider-integration.md).

La numeración de los archivos ADR es independiente de los identificadores del registro consolidado de decisiones de la especificación.
