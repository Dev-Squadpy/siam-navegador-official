# Siam 0.17 · Privado y ajustes separados

Android incorpora una sesión privada en un proceso y directorio WebView propios. El cierre termina ese proceso y limpia sus archivos, sin tocar las cookies del modo normal. Los archivos de una sesión interrumpida se limpian al iniciar. Descargas, marcadores y autocompletado están desactivados en privado.

En Windows se conservan las sesiones Chromium temporales. La regresión de escritorio ahora abre la opción desde el menú y comprueba que una sesión nueva no reutilice cookies ni almacenamiento local de otra cerrada. La demostración web rechaza esta función: una página alojada en otro navegador no puede crear por sí misma una sesión incógnita real.

## Configuración

Cada categoría tiene su pantalla; la búsqueda ofrece enlaces a secciones. El menú se divide en Navegar, Personalizar, Herramientas y Privacidad, con accesos directos a temas, barras, fondos y rendimiento. Se conservan las nueve disposiciones y la adaptación móvil. No se incluye wallpaper predeterminado.

Los enlaces iniciales se quitan desde **Organizar → Accesos incluidos**. Desaparecen del inicio y la columna y la elección se conserva por espacio. La restauración de esos accesos no modifica tus propios marcadores.

## Distribución y verificación

- Windows x64: `Siam-0.17.0-win-x64.exe`, instalador NSIS sin firma Authenticode.
- Android 10+: `Siam-0.17.0-android.apk`, firmado con la misma clave de proyecto que 0.16 y verificado con `apksigner`.
- Pruebas de lógica: 106 aprobadas, dos omitidas por dependencias o permisos del entorno. Pruebas Java de URL, recursos y limpieza de sesiones aprobadas.
- Revisión de interfaz en Chromium, incluyendo ajuste móvil. El arranque del paquete Electron queda bloqueado por el acceso del sandbox a la carpeta de compilación en este entorno; no se desactivó el sandbox.
- Pendiente instalar en un Android físico y verificar el ciclo completo de incógnito y la actualización desde 0.16. Los paquetes siguen siendo alfa.

La compilación local Java emitió un error de acceso al cerrar el archivo SDK `android.jar`, después de generar las clases y con salida 0. El APK final pasó las comprobaciones de recursos, alineación, versión y firma; esta entrega no equivale a una compilación Android certificada en CI.

## VPN: revisión del 6 de diciembre de 2026

La comprobación real del PC devuelve `unavailable`: WARP no está instalado. Las pruebas de lógica comprueban que una conexión CLI sin salida `warp=on`/`plus`, un modo solo DNS, una desconexión o una verificación caducada nunca se presentan como túnel verificado. No se instaló un servicio ni se cambió la conexión del equipo.

Android no integra un túnel ni controla una VPN del sistema. El cliente oficial WARP para Android requiere su propia configuración y autorización del perfil VPN. No se comprobó en un teléfono. Las instrucciones del modo de escritorio y la prueba de salida siguen la [documentación oficial de Cloudflare](https://developers.cloudflare.com/warp-client/get-started/linux/); [configuración oficial Android](https://developers.cloudflare.com/warp-client/get-started/android/).

## Bloqueador: revisión del 6 de diciembre de 2026

Las pruebas del motor de escritorio comprueban reglas de red, excepciones, integridad de listas, bloqueo de rastreadores y ocultación CSS de anuncios. Junto con VPN, son 12 pruebas aprobadas. La navegación integrada de Electron no se pudo ejecutar en este entorno por el bloqueo de su sandbox; no hay una certificación actual de Windows, Linux y macOS en dispositivos reales.

Android no contiene el motor EasyList/EasyPrivacy. El ajuste compartido del inicio no activa un filtro de solicitudes en System WebView. Esta limitación se conserva en el APK: no debe interpretarse el icono compartido como una protección de anuncios activa. La vista web tampoco filtra solicitudes del navegador anfitrión.

[Descargas y estado](../README.md#descargar-e-instalar) · [Android](ANDROID.md) · [Historial](../CHANGELOG.md)
