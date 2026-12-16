# Taller local: descargar, convertir y editar

Abre **Menú → Descargar y convertir**, o entra desde **Descargas → Abrir taller de descargas y conversión**. El taller está disponible en el escritorio Electron, en una pestaña normal. La demostración web no lee archivos locales ni descarga vídeos.

## Vídeo por enlace

Pega una URL HTTP/HTTPS, pulsa **Ver formatos**, selecciona resolución y MP4/WebM o **Solo audio · MP3**. También puedes usar la dirección de la página actual. Siam descarga a un espacio temporal, prepara el formato elegido y pregunta dónde guardar el resultado. Puedes cancelar desde la lista de operaciones.

El motor es **yt-dlp**, el mismo utilizado por [yoinks de Pablo Stanley](https://github.com/pablostanley/yoinks). La interfaz es propia de Siam: no incorpora la terminal Ink ni copia su marca. La compatibilidad con YouTube, X, Instagram, Threads, TikTok y otros extractores depende del sitio, la versión del motor, la red y los permisos sobre el contenido. Se verificó el flujo con un vídeo local propio; no se acreditan todos los sitios de terceros.

**Preparar motor de vídeo** instala la versión fijada en `core/media-tools.cjs`, desde la release oficial de yt-dlp, comprobando su SHA-256 antes de habilitar el ejecutable. No hace falta Python. Se utiliza una instalación existente si está disponible. No se importan cookies ni contraseñas, ni se admiten DRM, directos o listas completas. Elige contenido que tengas derecho a conservar.

Los perfiles administrados desactivan este motor de red externo; sus descargas habituales mantienen las políticas existentes. El taller se desactiva en pestañas privadas y ventanas Tor para evitar procesos y conexiones fuera de esos límites.

## Convertir antes de guardar una descarga

Activa **Preparar las próximas descargas para convertir antes de guardar**. La siguiente descarga normal se guarda en una carpeta temporal privada y abre el taller. Elige el formato final y pulsa **Convertir y guardar**, o **Guardar original sin convertir**. La opción es temporal, no queda activada al reiniciar y no se aplica a descargas privadas.

Sin activar esta opción, las descargas conservan su diálogo de guardado habitual. Los originales seleccionados desde el equipo nunca se sobrescriben: si eliges su misma ruta como destino, Siam solicita otro nombre.

## Archivos locales y arrastre

Usa **Elegir archivos**, arrástralos a la zona del taller o mantén **Shift** al soltarlos sobre la interfaz de Siam. **Option/Alt** al soltar muestra las opciones avanzadas. Este gesto pertenece a la interfaz del navegador: no es una extensión global del Finder/Explorador ni intercepta arrastres dentro de sitios web.

| Entrada                        | Salidas y herramientas                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Imágenes compatibles con Sharp | PNG, JPG, WebP, AVIF, TIFF, GIF y PDF; calidad, tamaño máximo, anotaciones y zonas de redacción                           |
| Vídeo                          | MP4, WebM, MKV, GIF y formatos de audio; resolución máxima, recorte por segundos, velocidad y quitar sonido               |
| Audio                          | MP3, M4A, WAV, FLAC y Ogg; recorte, velocidad y eliminación de metadatos                                                  |
| PDF                            | PDF aplanado, PNG/JPG de una página o ZIP de páginas PNG; selección/orden de páginas, resolución, anotaciones y redacción |
| ZIP, TAR y TAR.GZ/TGZ          | Conversión entre ZIP, TAR y TAR.GZ; compresión, listado y extracción individual con diálogo de destino                    |
| Varios archivos                | Crear ZIP; unir imágenes y PDF en un documento nuevo                                                                      |

Los códecs de entrada disponibles dependen del motor. Las imágenes animadas se exportan como imagen fija. Los formatos se ofrecen como conjunto compatible, no como garantía de conversión entre cualquier par de tipos. Una recodificación no garantiza reducir el tamaño de todos los originales.

## Anotación y redacción

Elige **Redactar zona**, **Marcar zona** o **Añadir texto** en la vista previa. Arrastra para dibujar un rectángulo o usa el botón **Añadir zona central** sin ratón. Puedes cambiar el color, escribir una nota y deshacer anotaciones. Las marcas PDF pertenecen a la página visible.

Las zonas negras se aplican a los píxeles del resultado. **Los PDF se reconstruyen completamente como páginas rasterizadas**, sin el texto original, adjuntos, formularios, enlaces o capas ocultas: una redacción no es un rectángulo colocado sobre texto recuperable. Esto elimina el texto seleccionable y puede cambiar el tamaño/calidad del documento. Se muestra esta consecuencia antes de exportar. Revisa visualmente el resultado y conserva el original si necesitas seguir editándolo.

Las imágenes y los PDF convertidos eliminan los metadatos del original. En vídeo/audio puedes elegir conservarlos mediante las opciones avanzadas. La creación de archivos comprimidos no elimina metadatos incrustados en cada archivo contenido.

## Procesamiento y límites

La conversión, PDF, anotación y archivos comprimidos funcionan localmente, sin servicios de subida. Solo el análisis/descarga de una URL y la preparación explícita de yt-dlp requieren red. No se abren automáticamente los resultados.

- Hasta 30 archivos en el taller, 50 operaciones registradas y dos trabajos simultáneos.
- Vídeo/audio: hasta 2 GB; imágenes: hasta 40 MB y 40 millones de píxeles; PDF: hasta 100 MB y 50 páginas.
- PDF: hasta 200 ppp y 4096 píxeles por lado al rasterizar. Las redacciones no conservan los bytes del documento original.
- ZIP/TAR: hasta 1000 archivos y 128 MB de contenido sin comprimir. Se rechazan rutas que escapan del archivo y enlaces TAR. TAR usa archivos regulares con nombres de hasta 100 bytes; no admite extensiones PAX/GNU especiales.
- Los registros son de sesión. **Limpiar archivos temporales** elimina las descargas preparadas; no borra los originales elegidos desde disco ni los resultados guardados. El cierre normal también elimina los temporales del taller; tras un cierre abrupto puede ser necesaria la limpieza del directorio temporal del sistema.

## Desarrollo y distribución

Requiere Node.js 24 y las dependencias fijadas en `package-lock.json`: Sharp, PDF.js, `@napi-rs/canvas`, pdf-lib, fflate y FFmpeg. Se prefiere FFmpeg del sistema; `ffmpeg-static` es el respaldo incluido. Los archivos nativos y el ejecutable se extraen de ASAR mediante `electron-builder.yml`.

`SIAM_FFMPEG_PATH` y `SIAM_YTDLP_PATH` permiten rutas absolutas de motores instalados. Se conservan la verificación TLS y el proxy del entorno. Cuando hay una CA de plataforma se usa la compatibilidad `no-certifi` de yt-dlp para respetar el almacén SSL del sistema y sus variables de confianza; nunca se desactiva la validación de certificados.

```sh
npm ci
node node_modules/electron/install.js
npm run build
npm test
npm run test:media
npm run package:dir
```

`test:media` prepara yt-dlp verificado si falta, usa un MP4 generado por la propia prueba y ejercita la interfaz completa, conversión, accesibilidad, arrastre nativo, descarga temporal, guardado final y restricciones privadas. No necesita cuentas de terceros. `npm run test:desktop` lo incluye.

Las descargas de sitios reales en esta nube siguen sujetas a la política de red: deben permitirse tanto el dominio del sitio como sus destinos de medios/CDN. No se amplía automáticamente la lista de dominios para todos los extractores de yt-dlp.

Los avisos de FFmpeg, libvips, Canvas/Skia y las demás dependencias se reúnen en `THIRD_PARTY_NOTICES.txt`. FFmpeg/libvips conservan sus licencias y referencias de código fuente; la integración no cambia sus condiciones de distribución. No se publican instaladores ni releases al ejecutar las pruebas.
