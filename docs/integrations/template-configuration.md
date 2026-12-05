# Configuración de plantillas multimedia

## Objetivo

Permitir la generación de diferentes producciones multimedia mediante plantillas reutilizables y configuraciones externas, sin modificar el código fuente de las composiciones.

## Tecnologías

- TypeScript.
- Zod 4.6.7.
- HyperFrames 0.10.8.
- GSAP 3.15.0.
- Node.js Test Runner.
- FFprobe.

## Arquitectura de la integración

El flujo de procesamiento se divide en las siguientes etapas:

1. Lectura del archivo JSON.
2. Conversión de su contenido a datos JavaScript.
3. Validación mediante Zod.
4. Adaptación de los datos al motor visual.
5. Personalización de la composición.
6. Renderizado del video.
7. Inspección de metadatos multimedia.

Los contratos de configuración permanecen independientes del motor visual para facilitar futuras integraciones.

## Componentes implementados

| Componente | Responsabilidad |
| --- | --- |
| motion-test.schema.ts | Definición y validación del contrato. |
| load-motion-test-config.ts | Lectura y validación de archivos JSON. |
| [load-motion-test-config.test.ts](../../poc/tests/integration/config/load-motion-test-config.test.ts) | Pruebas automatizadas de integración. |
| index.html | Declaración de variables y estructura visual. |
| animation.js | Personalización y animaciones. |
| render-video.ts | Adaptación y ejecución de HyperFrames. |
| render-hyperframes-test.ts | Orquestación de la prueba. |

## Parámetros admitidos

- title: texto de 1 a 30 caracteres.
- subtitle: texto de 1 a 50 caracteres.
- backgroundColor: color hexadecimal de seis dígitos.
- accentColor: color hexadecimal de seis dígitos.
- barHeights: cuatro números enteros entre 0 y 240.

Los límites corresponden a la plantilla experimental Motion Test.

## Integración con HyperFrames

Las variables se declaran mediante el atributo data-composition-variables.

El adaptador convierte el arreglo barHeights en cuatro variables numéricas independientes y envía la configuración mediante los argumentos --variables y --strict-variables.

La composición recupera las variables mediante globalThis.__hyperframes.getVariables().

Los elementos visuales se localizan dentro del contenedor principal de la composición y se entregan directamente a GSAP para construir las animaciones.

## Ejecución

### Configuración predeterminada

```powershell
pnpm run render:hyperframes:test
```

### Configuración alternativa

```powershell
pnpm run render:hyperframes:test configs/motion-test-alternative.json
```

### Configuración inválida

```powershell
pnpm run render:hyperframes:test configs/motion-test-invalid.json
```

La configuración inválida debe ser rechazada antes de iniciar el motor visual, con código de salida 1.

### Pruebas automatizadas

```powershell
pnpm --filter "@kinetik/poc" exec tsx --test tests/integration/config/load-motion-test-config.test.ts
```

## Resultados

- Dos configuraciones válidas procesadas correctamente.
- Una configuración inválida rechazada.
- Seis errores de validación detectados.
- Tres pruebas automatizadas exitosas.
- Dos videos generados mediante una misma plantilla.
- Verificación visual satisfactoria de ambas configuraciones.

Características del renderizado alternativo:

| Métrica | Resultado |
| --- | --- |
| Resolución | 720 x 1280 |
| Duración | 10 segundos |
| FPS | 30 |
| Fotogramas | 300 |
| Formato | MP4 |
| Códec | H.264 |
| Tiempo de procesamiento | 17,48 segundos |
| Tiempo interno del motor | 15,0 segundos |
| Tamaño | 177245 bytes |
| Fotogramas reutilizados | 213 de 300 |

## Incidencias resueltas

Durante la integración se detectaron errores relacionados con la recepción de variables y la localización de elementos HTML durante el renderizado.

La integración se corrigió mediante el acceso a la API desde el contexto global y la búsqueda de elementos dentro del contenedor de la composición.

La causa interna exacta de los errores no fue determinada.

Se mantuvieron las opciones de renderizado estricto para evitar la generación silenciosa de resultados incorrectos.

## Limitaciones actuales

- Plantilla experimental específica.
- Resolución, duración y FPS fijos.
- Sin recursos de audio o video externos.
- Sin catálogo dinámico de plantillas.
- Sin interfaz de usuario.
- Sin producción por lotes validada.
- Cobertura de pruebas limitada al flujo principal.
- Ajuste visual de textos extensos pendiente de validar.
- Una advertencia de lint pendiente de revisión.

## Conclusión

La prueba demuestra que es posible separar los datos de una producción de su implementación visual y generar múltiples variantes mediante una misma plantilla.

Esta integración constituye la base técnica para el sistema de plantillas reutilizables de Kinetik.