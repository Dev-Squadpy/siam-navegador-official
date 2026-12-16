# Siam para Android

La edición Android 0.22 empaqueta el inicio, las islas y la personalización de Siam. La navegación interna usa Android System WebView. Requiere Android 10 o posterior y un WebView actualizado.

## Disponible en esta alfa

- Inicio, accesos circulares, temas, colores, fondos locales, widgets y configuración del espacio compartidos con la interfaz web. No se instala un wallpaper predeterminado.
- Navegación dentro de la aplicación, búsqueda, atrás/adelante, recarga y vuelta al inicio. La barra de la página adopta los colores y la posición superior/inferior elegidos; dock y barra flotante usan un contorno redondeado.
- Configuración del primer inicio con foto, tema, ecosistema de servicios y proveedor de IA. Personalización simplificada y dos islas opcionales para las actividades del inicio. La integración con el audio de otras aplicaciones está disponible en Windows.
- Cápsula durante la navegación para pedir ayuda a la IA, ver el progreso de carga y el temporizador, recargar o abrir las pestañas. La posición sigue el ajuste de la isla. El modo privado oculta la cápsula.
- Marcadores añadidos desde el menú de la página y conservados en el inicio.
- Compartir enlaces mediante el selector de Android y descargas HTTP/HTTPS con confirmación hacia Descargas.
- Selección explícita de archivos para personalizar el inicio. La aplicación solo declara permiso de Internet.

## Alcance

Las pantallas del inicio conservan sus disposiciones de escritorio; la barra nativa de una página tiene sus controles adaptados al ancho del celular. Esta primera edición no replica las columnas de pestañas de Electron en las páginas web.

El modo privado abre una actividad en el proceso `:incognito`, con un sufijo WebView aleatorio y un directorio independiente por sesión. No comparte cookies con el modo normal, desactiva autocompletado, marcadores y descargas, evita capturas de esa actividad y termina su proceso al cerrar. La limpieza elimina el directorio privado cuando ya no está bloqueado; al iniciar se reintenta limpiar una sesión interrumpida. Esto no ofrece anonimato de red ni borrado forense del almacenamiento.

Los espacios del inicio separan preferencias y colecciones, pero las páginas normales comparten el almacén normal de cookies del sistema WebView de esta aplicación: no se ofrecen como perfiles de navegación aislados. No se ha portado la bóveda de escritorio, extensiones, Tor, WARP, importación de perfiles protegidos, suspensión de páginas ni el backend local de Molly/investigación.

Las páginas no tienen acceso al canal nativo del inicio. El inicio solo carga recursos incluidos en el APK; su canal de mensajes se entrega al documento de origen local. Las páginas web rechazan esquemas privilegiados, acceso a archivos, contenido mixto y certificados TLS no válidos. Se bloquean las cookies de terceros y las solicitudes de cámara, micrófono y ubicación. El APK ahora filtra dominios de listas locales derivadas de EasyList/EasyPrivacy, con contador y control en el menú de la página. No aplica las reglas cosméticas ni opciones avanzadas de Electron.

## Compilar y verificar

Preparar Node.js 24, JDK 21, Android SDK Platform 36 y Build Tools 36.0.0. El script actual usa los ejecutables Windows del SDK. Define `JAVA_HOME`, `ANDROID_SDK_ROOT`, `SIAM_ANDROID_KEYSTORE` y `SIAM_ANDROID_KEYSTORE_PASSWORD` sin guardar claves en el repositorio.

```sh
npm run dist:android
```

Se comprueban las reglas de URL, las rutas de recursos y la limpieza de sesiones privadas con Java, se compila la aplicación, se alinea el APK y se verifica su firma con `apksigner`. La salida es `release/Siam-0.22.0-android.apk`. Conserva la clave de firma fuera del repositorio para que las siguientes versiones puedan actualizar la instalación. No distribuyas el keystore ni su contraseña.

La verificación del paquete y sus políticas no sustituye las pruebas en un dispositivo. El estado de la prueba de instalación se registra junto con cada entrega. Es una distribución alfa por APK, no una publicación en Google Play.

[Recursos locales en WebView](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) · [Seguridad de canales nativos](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges) · [Volver al proyecto](../README.md)
