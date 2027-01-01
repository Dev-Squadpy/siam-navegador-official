## 0.35.1

- Resumen independiente en la nueva pestaña, catálogo de inicio, filtros declarativos en Android, limpieza de enlaces en Rust y Perplexity. [Detalles y compatibilidad](docs/RELEASE-0.35.1.md).

## 0.22.0

## 0.26.0

- Notch al borde, selector de actividades, capa flotante opcional en Windows y tamaño independiente del GIF en Android.

## 0.25.0

- Diez utilidades en la isla, ajustes rápidos y protección de publicaciones existentes en GitHub Actions.

## 0.24.0

- Isla lateral, 71 herramientas locales, fondos de hasta 8 MB, calendario semanal, notas y clima.

## 0.23.0

- Fondos GIF nativos en Android, progreso de descarga, nuevos acabados y tipografías para la isla.

- La isla se activa por defecto en perfiles nuevos y ofrece un botón de ayuda con IA.
- Las páginas en Android tienen una cápsula nativa con carga, temporizador y acciones de navegación.
- Preparación de un ZIP de código fuente y documentación de publicación.

## 0.21.0

- Islas superior e inferior con expansión animada, progreso de descargas y temporizador en vivo.
- Acciones rápidas de privacidad y conteos separados entre pestañas normales y privadas.
- Corrección del borrado de historial local y de la recuperación de pestañas tras el borrado de datos.

## 0.20.1

- El nombre accesible del selector móvil incluye el número de pestañas.

## 0.20.0

- Edición y ocultación de accesos desde el inicio.
- Panel rápido para widgets, superficies, columna, fuentes y perfil.
- Modo simple, islas de actividad y lectura opcional de música en Windows.
- Botón de IA configurable y elección de conversión desde la descarga.
- Primer inicio con foto, ecosistema y revisión de extensiones de perfiles Chromium.

## 0.18.0

- Menú compacto y personalización rápida en PC y Android.
- Servicios para Proton, URnetwork, clientes oficiales y redes sociales.
- Hábitos, concentración y cálculo de fechas sin conexión; calendario mensual.
- Filtrado de dominios Android, guardado de ICS/copias cifradas y apertura de apps instaladas.
- Windows portable, APK, investigación y fuentes en docs/GITHUB-INTEGRATIONS.md.

## 0.17.0

- Sesión privada Android en un proceso y directorio WebView por sesión; limpieza al cerrar y recuperación de archivos abandonados. Sin marcadores, descargas ni autocompletado en privado.
- Ajustes divididos en ocho pantallas, sin vista acumulada. La búsqueda muestra accesos a categorías.
- Menú con categorías Navegar, Personalizar, Herramientas y Privacidad; accesos directos a temas, barras, fondos y rendimiento.
- Los accesos incluidos se pueden quitar desde Organizar; desaparecen del inicio y la columna y la elección se conserva por espacio.
- La demostración web rechaza el modo privado en lugar de simular una sesión aislada. Regresión de aislamiento y reapertura en Electron.
- Instalador Windows x64 y APK Android 10+ 0.17, con límites de verificación documentados.

## 0.16.0

- Primera aplicación Android por APK: inicio personalizable y navegación interna con System WebView, búsqueda, recarga, marcadores, descargas confirmadas y selección de archivos locales.
- Barra de navegación Android con colores y posición superior/inferior del inicio; canal de mensajes separado de las páginas web y políticas de URL/recursos verificadas.
- Compilación Windows/Android local y verificación de firma del APK. Alcance y limitaciones documentados en docs/ANDROID.md.

## 0.15.0

- Inicio sin frase bajo el logo, accesos circulares y contraste adaptado para texto y logos monocromos. Ambas ediciones siguen sin wallpaper por defecto.
- Ajustes por categoría con búsqueda y carga al abrirlos; pantalla de distribución con barras clásica, laterales amplias/compactas, inferior, flotante, dock y notch. Preferencias y menú adaptados a móvil.
- Optimización visual, reducción de efectos y suspensión explícita de páginas inactivas con exclusiones para pestañas protegidas.
- Paquetes nativos para las cuatro plataformas, verificación por SHA-256 y publicación del conjunto completo desde un borrador sin depender de los artefactos de Actions.

## 0.14.0

- Inicio compacto, accesos sin recuadros y widgets opcionales; columna ajustable con modos de iconos y borde.
- Fondos, GIF, degradados animados, colores, transparencia, bordes y sonidos; apariencia independiente o copiada entre espacios.
- Favicons reales compartidos entre pestañas, historial, favoritos y sugerencias.
- Importación selectiva de múltiples perfiles; contraseñas CSV revisables hacia la bóveda cifrada.
- Taller local de vídeo, audio, imágenes, PDF, anotación, redacción y archivos comprimidos; descargas mediante yt-dlp.
- Biblioteca de investigación y exportación; Molly con motores intercambiables, memoria local y extracción mediante Scrapling opcional.
- DNS cifrado estricto, diagnóstico de privacidad y utilidades de texto, JSON y hashes.
- Guías de configuración y límites en docs/RELEASE-0.14.md, docs/INTEGRATIONS.md, docs/MEDIA.md y docs/RESEARCH.md.

## 0.13.0

- Barra de herramientas compacta con accesos adicionales bajo «Más».
- Fondos GIF y carga local de fuentes, cursores e icono de interfaz; recursos incluidos en mods visuales.
- Colores e iconos temporales por pestaña desde el menú contextual.
- Viewports de móvil, tableta y escritorio con ajuste visual y restablecimiento.
- Pruebas de validación de archivos y viewport; notas de alcance en docs/RELEASE-0.13.md.

# 0.12.0 · Pestañas y control

Interfaz minimalista y marcas originales locales; árbol/acordeón, búsqueda, pins protegidos, recuperación de cierres, sesiones y recarga periódica. Bóveda cifrada con CSV por perfil, extensiones MV3 locales limitadas y exportables, compartir HTTPS temporal con aprobación por acción, permisos administrados, pausa/lectura de agentes y procedencia de fuentes. CLI de escritorio. [Detalles y límites](docs/SIAM-0.12.md).

# 0.11.0

- Escritorio con herramientas propias, marcas originales incluidas y tarjetas locales.
- Inspector, código fuente, DOM/lector, buscar, zoom, imprimir, HTML/PDF, capturas y menú contextual de enlaces/imágenes/vídeos.
- Notas, agenda ICS, RSS/Atom, paneles web, accesos a correo y rutinas locales.
- Mosaico de cuatro páginas, pestañas fijadas y pilas con nombre durante la sesión.
- Traducción externa con consentimiento y transferencia cifrada manual de colecciones.
- Corrige una carrera al volver a Inicio durante la carga y limpia la sesión privada incluso después de destruir su vista.

# 0.10.0

- Estudio modular, presets Flow/Crystal/Studio/Siam GX, colores y temas por sistema/horario.
- Importación revisable de recursos de apariencia Chrome, Firefox y Opera GX.
- Estilos por sitio, oscurecimiento, bloqueo de dominios, WebRTC por TCP.
- Favicons en memoria, suspensión y audio por pestaña, orden de favoritos y palabras clave.

# 0.9.1

- Sonidos locales por evento o en grupo, preescucha, eliminación y persistencia en perfil/mods.
- Validación de tipos, cabeceras y tamaño; límite de duración y concurrencia al reproducir.

# Siam 0.9.0

- Inicio revisado: mejor jerarquía de búsqueda, tarjetas de favoritos y personalización por secciones.
- Diagnósticos de compilación/GPU en CI y recuperación comprobada a fondos CSS cuando el runner Intel no expone WebGL; compilación GLSL obligatoria en las otras variantes.
- macOS Intel incluido también en la matriz de validación continua.

- Integra marca del gato orbital y colección Cósmico/Glaciar/Supernova/Eclipse Dorado.
- Añade editor GLSL limitado, compilación real, diagnósticos y runtime aislado con hashes CSP.
- Música ambiental incluida y carga de audio local persistente sin autoplay.
- Icono propio para distribución y pruebas de shaders, aislamiento y reproducción real.

# Siam 0.8.0

- Nuevo nombre visible Siam; conserva perfiles y compatibilidad con Bruma 0.7.
- Estudio de apariencia, fondos animados/locales, pestañas verticales y agrupación por sitio.
- Accesos laterales, sonidos sintetizados, atajos editables, buscadores HTTPS propios y mods JSON limitados a apariencia.
- Pruebas de validación adversa y de personalización persistente con Electron.
- Logos finales y publicación de los paquetes todavía pendientes.

# Cambios

## 0.7.2

- La extracción cosmética usa un mundo JavaScript aislado. Una página que sustituye sus funciones globales no puede alterar esa lectura; se cubre con una prueba de escritorio.
- Las compilaciones nuevas sustituyen a las anteriores todavía en curso; los archivos se suben a una release borrador antes de publicar. No se añaden permisos de GitHub.

## 0.7.1

- Se limitan cantidad y longitud de clases/ids antes de pasar datos del documento al proceso principal para el filtrado cosmético. Se evita copiar toda la lista de nodos a un array sin transferir identificadores excesivamente largos.

## 0.7.0

- Rediseño basado en estudio de Zen, Firefox/Acorn y NN/G: inicio con búsqueda y favoritos, dos barras compactas, menú para herramientas y sin tarjetas promocionales ni barra lateral permanente. Nuevo tema Claro y conservación del tema guardado.
- Seis buscadores seleccionables y persistentes para inicio y dirección, con ajuste administrable.
- EasyList se suma a EasyPrivacy: bloqueo real de solicitudes de publicidad y CSS de ocultación en el documento principal, sin scriptlets. Excepciones y desactivación retiran los estilos al recrear las vistas.
- Adaptador para Cloudflare WARP gratuito instalado por separado: controles con consentimiento, verificación HTTPS del túnel y caducidad. No instala el servicio ni acepta términos, no ofrece selección de país y no se activa automáticamente. Integración externa pendiente de validación manual con clientes reales.
- Pruebas de buscadores, publicidad/CSS, estados VPN, teclado y accesibilidad de las cuatro paletas. Se conservan las suites de permisos, descargas, perfiles, políticas y Tor.

## 0.6.1

- La versión de la interfaz se obtiene de `package.json`, para que el pie y Acerca de coincidan con el instalador. Incluye todas las funciones de 0.6.0.

## 0.6.0

- Ventana Tor temporal en otro proceso, con inicio de un Tor instalado o conexión a un proxy Tor local administrado por el usuario.
- Verificación HTTPS de salida Tor antes de navegar, progreso, reconexión y bloqueo cuando falla. SOCKS5 sin conexión directa de respaldo, sin excepción de loopback y con resolución local de Chromium bloqueada; política WebRTC sin UDP directo y QUIC desactivado.
- Sin historial, restauración, preferencias persistentes, DNS del sistema ni llamadas a Ollama en la ventana Tor. Las ventanas normales conservan su comportamiento.
- Pruebas de SOCKS local, subrecursos, loopback, caída del proxy, aislamiento de perfil y ciclo de vida del proceso gestionado. La verificación de salida se simula en las pruebas automatizadas; la red Tor real y las fugas en equipos limpios siguen pendientes.
- Workflow de prerelease privada con instaladores/portables de Linux, Windows y macOS y SHA-256 tras pruebas; paquetes sin firma ni notarización. Finales LF fijados para corregir el fallo de formato de CI Windows.
- Guías Tor, descarga e instalación y roadmap con estados explícitos. Tor debe instalarse por separado; Bruma no es Tor Browser.

## 0.5.0

- Selector visual para crear y abrir espacios con nombre y tema inicial.
- Perfiles de Electron separados por directorio y proceso; el espacio Principal conserva sus rutas anteriores.
- Cookies, almacenamiento, marcadores, permisos, preferencias y acciones independientes por espacio.
- Vista dividida de dos pestañas con enfoque, geometría adaptable y ocultamiento de ambas vistas durante diálogos.
- Vaciado explícito del almacén de cookies persistentes al cerrar.
- Pruebas reales de creación, aislamiento, reinicio y paneles en Linux.

No añade anonimato de red, Tor ni separación de usuarios del sistema operativo. La disposición dividida es temporal.

## 0.4.0

- Políticas locales verificadas al arrancar: orígenes permitidos, ajustes bloqueados y denegación de descargas, aplicadas en el proceso principal.
- Protocolo de propuestas tipadas con alcances de navegación/apariencia, aprobación explícita, caducidad y rechazo de reintentos.
- Selección explícita de texto al cuadro del asistente, sin transmisión automática.
- Registro temporal de operaciones sin direcciones ni mensajes.
- Lector interactivo de terminal con enlaces numerados y navegación hacia atrás.
- Pruebas de controles reales en Electron y de navegación interactiva con un servidor local.

Los proveedores de IA siguen siendo locales; sus respuestas no ejecutan herramientas automáticamente. El resto de las integraciones pendientes continúa en ROADMAP.md.

## 0.3.0

- Motor Ghostery con una copia local de EasyPrivacy: reglas de red, excepciones de lista y filtros por dominio/tipo de recurso.
- Excepciones por origen desde Privacidad, con persistencia en el perfil normal y separación temporal en pestañas privadas.
- Comprobación SHA-256 al cargar, respaldo básico identificado en la interfaz y prueba de integridad dentro del paquete.
- Script para actualizar la copia desde un commit upstream exacto, sin redirecciones y con límites de tamaño/tiempo.
- Atribución y licencias de filtros incluidas, bytes preservados entre plataformas y documentación de mantenimiento.
- Pruebas de reglas, integridad y bloqueo efectivo mediante un servidor local de Electron.

No añade descargas automáticas de listas, filtrado cosmético, scriptlets ni actualizaciones de aplicación.

## 0.2.0

- Historial local optativo con retención configurable, búsqueda y borrado.
- Restauración opcional de hasta 50 pestañas normales; exclusión de pestañas privadas.
- Carpetas de marcadores, búsqueda, filtrado y cambio de carpeta.
- Permisos por origen para cámara, micrófono, ubicación y notificaciones, denegados por defecto y separados en privado.
- Descargas HTTP/HTTPS con elección de destino, progreso, cancelación y limpieza del registro temporal.
- Pantalla de error de carga visible con reintento; TLS continúa verificándose.
- Perfil de aplicación empaquetada en el directorio del usuario y bloqueo de segunda instancia del mismo perfil.
- Empaquetado Linux/Windows/macOS, recopilación de licencias y pruebas del paquete; workflow manual de firma con credenciales obligatorias.
- CI en tres sistemas operativos, Dependabot y pruebas de accesibilidad/teclado; mejoras de contraste y aislamiento de diálogos.

No incluye actualizador automático, gestor de contraseñas, bloqueador completo, Tor, otros motores ni proveedores cloud de IA. Los instaladores firmados necesitan identidades de distribución; no se han publicado como parte de este cambio.
