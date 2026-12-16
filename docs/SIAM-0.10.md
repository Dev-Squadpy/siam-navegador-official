# Siam 0.10 · Personalización y compatibilidad

Siam implementa su propia interfaz sobre Electron/Chromium. Las opciones se inspiran en patrones publicados por otros navegadores; no incorpora su marca, código de interfaz ni sus motores.

## Qué se puede configurar

Personalizar → Diseña tu espacio contiene Studio (clásico flexible), Flow (vertical, compacto), Crystal (claro/cristal) y Siam GX (neón/gamer). Elegir un preset cambia su apariencia, distribución y, en GX, activa efectos sintetizados a volumen bajo. Las preferencias de privacidad se conservan.

Puedes colocar accesos en izquierda/derecha/abajo, direcciones arriba/abajo, pestañas verticales en ambos lados u horizontales abajo; cambiar dimensiones y redondeado; activar expansión al enfocar, acabado de cristal y transiciones. No hay barras flotantes ni un editor libre de componentes por arrastre. Los paneles Chromium recalculan sus límites con el área de contenido.

Los temas pueden seguir al sistema o al horario del equipo (dos horas de cambio, incluso cruzando medianoche). Los colores HEX propios prevalecen; restáuralos para ver los colores de los temas. El acento por página lee únicamente meta[name=theme-color] y acepta #RRGGBB, no analiza capturas ni envía datos a servidores.

Los sonidos propios, fondos raster, música local y GLSL limitado siguen disponibles. La edición gamer es una configuración de Siam, no Opera GX. No controla RGB de periféricos ni promete límites duros de CPU/RAM/ancho de banda. Suspender destruye el WebContents de una pestaña normal inactiva y la recarga al volver: pierde formularios no guardados e historial de navegación de esa pestaña. La sesión/cookies del espacio siguen presentes. Privadas, audio, cargas y vista dividida se excluyen.

Los espacios ya usan directorios de perfil y sesiones independientes; no comparten cookies como simples grupos visuales. Los favoritos se reordenan con Subir/Bajar y mantienen carpetas/tamaños. Un buscador propio puede ser predeterminado y tener una palabra clave de 1–12 letras/números; `wiki gatos` usa el motor con clave `wiki`.

## Temas externos

En la sección de importación puedes cargar ZIP/XPI o manifest.json. Debe haber un solo manifiesto, en la raíz o en una carpeta. Chrome y Firefox comparten parte del formato theme.colors/theme.images; se convierten los colores compatibles y una imagen de fondo. Las imágenes del marco pasan al inicio, no son una réplica exacta. Solo se aceptan colores HEX de seis cifras o RGB en array y raster PNG/JPEG/WebP. Las imágenes se validan por cabecera y no se cargan por URL.

Los mods GX usan mod.payload. Se convierten los colores HSL de la primera variante oscura (o clara), una imagen estática/primer fotograma y la primera variante de efectos TYPING_LETTER, CLICK, TAB_INSERT, IMPORTANT_CLICK y LEVEL_UPGRADE. No se ejecutan shaders GX, estilos web, JavaScript ni permisos. Vídeos, música multicapa, cursores GX e integración RGB no se importan; la revisión muestra esas limitaciones. La música se puede cargar por separado en Siam. Los temas Siam JSON conservan su importación/exportación propia.

Los archivos se procesan en memoria; no se extraen al disco. Límite de paquete 10 MB, 256 entradas, 3 MB por recurso descomprimido y 12 MB en total. Se rechazan rutas relativas que suben carpetas, duplicados, manifiestos múltiples y código/permisos de extensión declarados. Solo se descomprimen tipos de recursos de apariencia admitidos, en bloques de entrada limitados. El fondo admite 2 MB, los efectos 250 KB y la reproducción se corta a 5 segundos. La importación no comprueba firmas de XPI ni procedencia: solo convierte recursos revisados por el usuario. No descargues ni redistribuyas recursos sin respetar sus licencias.

Chrome Web Store, Opera Add-ons y las extensiones ejecutables Firefox no se instalan. Electron admite un subconjunto de APIs Chromium y solo extensiones desempaquetadas en sesiones persistentes; no da compatibilidad universal. Los mods CSS/JS de Zen y Floorp dependen de otra interfaz y otro motor. No se anuncian como compatibles.

## Sitios, anuncios y red

Los estilos CSS se guardan por origen HTTP(S), máximo 16 sitios y 16 KB por regla. Se insertan como estilos locales en el documento principal y se pueden retirar sin recargar. Se rechazan @reglas, URLs, image-set, comentarios, escapes y construcciones ejecutables; no hay descargas ni JavaScript. No se aplican a iframes. Los mods de apariencia no pueden cambiar estos estilos, permisos, red ni dominios bloqueados. Las reglas son locales y no se sincronizan.

Oscurecer páginas invierte colores y revierte imágenes/vídeos; puede alterar sitios ya oscuros. No se presenta como una transformación semántica perfecta.

Los dominios propios (hasta 128) se suman al bloqueo integrado y respetan su interruptor/excepciones. No admite scripts, reglas remotas ni expresiones arbitrarias. Las solicitudes ya completadas requieren recarga. Ningún bloqueador garantiza eliminar todos los anuncios ni saltar publicidad servida como contenido de primera parte.

Los favicons se detectan en el documento con rutas resueltas por Chromium, incluidos `rel="icon"`, SVG y Apple Touch Icons; se priorizan resoluciones adecuadas y se consulta `/favicon.ico` como último recurso. El evento `page-favicon-updated` y una lectura periódica acotada detectan cambios. Los iconos de CDN deben estar declarados por la página: Chromium comprueba su política `img-src` y contenido mixto antes de descargarlos con la misma sesión y sus filtros. Se rechazan redirecciones, credenciales en URLs y protocolos distintos de HTTP/HTTPS. No se contactan servicios de agregación ni se precargan iconos al mostrar favoritos.

Las descargas se limitan a 64 KB, con un límite de espera de ocho segundos para las descargas de cada actualización. PNG/ICO se validan antes de decodificar (hasta 512 px; ICO limitado a 16 entradas). SVG se rasteriza como imagen en una ventana desechable con sandbox, CSP que bloquea scripts de página, sin preload ni acceso a la red; una rutina fija en un mundo aislado convierte la imagen con Canvas. La interfaz recibe únicamente PNG de 32–64 px. La caché de memoria está acotada a 256 entradas con caducidad de un día. Solo se guardan en el perfil los iconos de marcadores y del historial activado; las pestañas privadas/Tor no consultan ni alimentan la caché normal y eliminan su caché al cerrarse. Pestañas, marcadores, historial y accesos existentes reutilizan el mismo icono por URL exacta. Los recursos locales de marca se conservan como respaldo para los accesos predefinidos. La demostración web no inspecciona documentos de otros orígenes: la detección corresponde al escritorio Electron.

WebRTC usa disable_non_proxied_udp por defecto: favorece TCP/relay y evita UDP fuera del proxy; puede afectar videollamadas. Tor lo impone. WARP conserva el cliente oficial, DNS cifrado solicitado al conectar, verificación HTTPS temporal y consentimiento para cambios del equipo. No hay VPN propia ni kill switch. Las pruebas no afirman haber configurado el cliente WARP real en esta nube.

## Fuentes consultadas

- [Vivaldi: temas, colores, redondeado y horarios](https://help.vivaldi.com/desktop/appearance-customization/browser-themes/).
- [Vivaldi: posiciones y edición de barras](https://help.vivaldi.com/desktop/appearance-customization/edit-toolbars/).
- [Zen: modo compacto, espacios y vista dividida](https://zen-browser.app/).
- [Floorp: espacios, contenedores y paneles](https://floorp.app/).
- [Safari](https://www.apple.com/safari/) y [Arc](https://arc.net/): referencias de diseño, no código copiado. La web de Arc anuncia su retirada el 22 de diciembre de 2026.
- [Opera GX: documentación oficial de mods](https://github.com/opera-gaming/gxmods) y [manifiesto de plantilla](https://github.com/opera-gaming/gxmods/blob/main/documentation/Mod_Template/manifest.json).
- [Electron: límites de extensiones](https://www.electronjs.org/docs/latest/api/extensions) y [WebContents, WebRTC y throttling](https://www.electronjs.org/docs/latest/api/web-contents).

Las pruebas de núcleo y escritorio cubren conversión, límites de archivos, rechazo de rutas/código, horarios, estilos reversibles, WebRTC, bloqueo por dominio, favicons, alineación de WebContents, suspensión y audio. La publicación exige pruebas en Windows, Linux y ambas arquitecturas macOS. Se conservan los límites gráficos y de firma descritos en las notas de release.
