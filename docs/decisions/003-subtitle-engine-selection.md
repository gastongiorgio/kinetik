# ADR-003: Selección del motor de transcripción y subtítulos

## Estado

Aceptado.

## Fecha

2026-12-04.

## Contexto

Kinetik necesita generar subtítulos sincronizados automáticamente a partir de narraciones y archivos de audio.

La solución debe funcionar localmente, sin servicios externos, sin GPU dedicada y sin costes recurrentes de procesamiento.

Debe proporcionar marcas temporales por palabra que permitan implementar diferentes estilos visuales de subtítulos, manteniendo la sincronización independiente del motor de renderizado.

## Entorno de evaluación

- Sistema operativo: Windows x64.
- Hilos de procesamiento: 8.
- Procesamiento mediante CPU.
- GPU desactivada.

## Tecnología seleccionada

- Motor: Whisper.cpp.
- Versión: 1.9.6.
- Distribución: b5907, Windows x64.
- Modelo: Whisper Small multilingüe.
- Archivo: ggml-small.bin.
- Tamaño aproximado: 465 MiB.
- Licencia del motor y modelo: MIT.
- Idioma predeterminado: español.

El modelo y los ejecutables se almacenan localmente dentro del directorio kinetik-data, excluido del repositorio Git.

## Métodos de sincronización evaluados

### Convencional

Utiliza la segmentación por palabras proporcionada por Whisper.cpp mediante los parámetros -ml 1 y -sow.

Ventajas:

- Menor consumo de memoria.
- Menor tiempo de procesamiento.
- Implementación relativamente sencilla.
- Compatible con Flash Attention.

Limitaciones:

- Puede generar segmentos vacíos.
- Puede asignar duraciones muy cortas o iguales a cero.
- Requiere correcciones temporales en determinados casos.

### Dynamic Time Warping (DTW)

Utiliza las marcas temporales experimentales de los tokens proporcionadas por Whisper.cpp.

Las palabras se reconstruyen agrupando los tokens correspondientes. El inicio de visualización se deriva de la marca temporal del primer token y el final del inicio de la siguiente palabra.

Ventajas:

- Buena sincronización audiovisual percibida.
- Intervalos de visualización más adecuados en las pruebas.
- Menor necesidad de correcciones temporales.

Limitaciones:

- Mayor consumo de memoria.
- Requiere desactivar Flash Attention.
- Las marcas temporales son estimaciones experimentales.
- Los intervalos derivados no representan necesariamente
  los límites acústicos exactos de cada palabra.

## Resultados experimentales

### Rendimiento de Whisper.cpp

| Audio | Duración | Convencional | DTW |
| --- | ---: | ---: | ---: |
| Alejandro | 7,92 s | 3,45 s | 3,84 s |
| Valentina | 29,04 s | 5,87 s | 6,29 s |

### Pico de memoria física observado

Benchmark realizado con la narración larga de Valentina.

| Método | Memoria | Tiempo externo |
| --- | ---: | ---: |
| Convencional | 779,59 MiB | 6,3 s |
| DTW | 954,47 MiB | 6,7 s |

La memoria fue observada mediante PeakWorkingSet64, consultando el proceso cada 50 milisegundos.

La medición es aproximada y no incluye el consumo total del sistema ni de otros motores de Kinetik.

### Evaluación audiovisual

Se realizaron comparaciones con las voces Alejandro y Valentina, utilizando subtítulos individuales y subtítulos estilo karaoke con grupos de dos o tres palabras.

Ambos métodos fueron aprobados mediante evaluación visual y auditiva manual.

DTW presentó cambios de resaltado percibidos como más rápidos, aunque no se determinó objetivamente una superioridad acústica.

### Validación temporal

En la narración larga de Valentina se reconocieron 78 palabras con ambos métodos.

El método convencional produjo algunos intervalos de duración inferior a un fotograma de video a 30 FPS, incluido un intervalo de duración cero.

Los intervalos de visualización derivados de DTW presentaron una duración mínima de 100 ms en esta prueba.

## Decisión

Se selecciona Whisper.cpp con el modelo Small multilingüe como motor de transcripción de Kinetik.

Se conservarán ambos métodos de sincronización:

- DTW como método predeterminado.
- Convencional como método alternativo seleccionable.

Ambos métodos utilizarán el mismo ejecutable y modelo, sin duplicar dependencias ni pesos.

El usuario podrá regenerar únicamente los subtítulos mediante otro método sin regenerar la narración ni los recursos visuales.

La selección del método será independiente del estilo de subtítulos.

## Implementación

El módulo de subtítulos se implementa en TypeScript y reutiliza las utilidades existentes para ejecutar procesos externos y analizar archivos multimedia.

Componentes:

- subtitles.schema.ts: contrato de datos y validación con Zod.
- transcribe-audio.ts: preparación del audio y ejecución de Whisper.
- normalize-timestamps.ts: reconstrucción y normalización temporal.
- export-subtitles.ts: exportación de JSON, SRT y TXT.
- generate-subtitles.ts: coordinación mediante CLI.

Se establece una duración mínima de visualización de 34 ms, como referencia para videos de 30 FPS.

Las duraciones originales inferiores a 100 ms generan advertencias.

Las correcciones temporales quedan registradas en el resultado normalizado y se conservan los archivos originales de Whisper cuando la generación finaliza correctamente.

## Resultados del módulo integrado

| Audio y método | Palabras | Tiempo total | Duración mínima | Advertencias |
| --- | ---: | ---: | ---: | ---: |
| Alejandro DTW | 17 | 4,44 s | 100 ms | 0 |
| Valentina DTW | 78 | 7,02 s | 100 ms | 0 |
| Valentina convencional | 78 | 5,92 s | 34 ms | 18 |

Las transcripciones normalizadas de Valentina fueron idénticas para ambos métodos.

Se verificó mediante SHA256 que el intento de generación sobre un directorio existente no modifica los archivos previos.

TypeScript compila correctamente.

Las 17 pruebas automatizadas de regresión fueron aprobadas:

- 3 pruebas de configuración de plantillas.
- 8 pruebas de normalización temporal.
- 6 pruebas de exportación de subtítulos.

## Consecuencias

Positivas:

- Transcripción local sin costes por solicitud.
- Reconocimiento satisfactorio del español en los audios evaluados.
- Buen reconocimiento de cifras y porcentajes.
- Procesamiento más rápido que la duración de los audios probados.
- Consumo de memoria inferior a 1 GiB en el benchmark realizado.
- Posibilidad de alternar entre ambos métodos.
- Formato común independiente de HyperFrames y Remotion.

Limitaciones:

- Whisper puede cometer errores de reconocimiento.
- La puntuación y representación numérica pueden diferir del texto original.
- La sincronización temporal no es exacta.
- Los intervalos DTW pueden extenderse durante silencios.
- La normalización temporal puede desplazar algunas marcas.
- Los resultados se evaluaron con un conjunto reducido de audios.
- Las generaciones fallidas pueden perder sus registros debido a la limpieza del directorio de salida.

## Evolución futura

Durante el desarrollo de la aplicación se contempla:

- Selección del método de sincronización desde la interfaz.
- Regeneración independiente de subtítulos.
- Conservación de resultados alternativos por narración.
- Edición manual del texto y las marcas temporales.
- Comparación con el guion original cuando esté disponible.
- Configuración de palabras por bloque.
- Estilos tradicionales, karaoke e individuales.
- Personalización de tipografías, colores y animaciones.
- Integración con HyperFrames y Remotion.

Estas funcionalidades no forman parte de la implementación actual de la POC-010.

## Referencias

- https://github.com/ggml-org/whisper.cpp
- https://github.com/ggml-org/whisper.cpp/releases/tag/b5907
- https://github.com/openai/whisper
- https://huggingface.co/ggerganov/whisper.cpp
- https://github.com/openai/whisper/blob/main/LICENSE

## Aclaración de vigencia — 2026-12-07

Se conservan Whisper.cpp Small multilingüe, DTW como método predeterminado y el método convencional como alternativa seleccionable. Los grupos de dos o tres palabras descritos anteriormente corresponden a pruebas experimentales; no representan la política automática vigente.

Tras el cierre de POC-013 y POC-016, RF-10 y RN-20 de la [especificación de ingeniería](../software-engineering-specification.md) establecen la segmentación semántica común de longitud variable como comportamiento predeterminado de los subtítulos generados automáticamente. Debe preservar texto, orden y marcas temporales por palabra y utilizarse tanto en SRT como en composición, incluidos futuros estilos de resaltado. Los cambios exclusivamente visuales no invalidan la transcripción ni los bloques compatibles. La configuración de cantidades fijas de palabras indicada en la evolución futura no sustituye este requisito. Consultar [ADR-005](005-production-workflow.md) y [ADR-006](006-provider-integration.md).
