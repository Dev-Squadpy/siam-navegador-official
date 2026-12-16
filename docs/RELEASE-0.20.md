# Siam 0.20

La revisión 0.20.1 anuncia el número visible de pestañas del botón móvil a los lectores de pantalla.

Personalizar abre un panel corto. Elige una sección para editar accesos, widgets, fondo, bordes, barras, columna, perfil o fuentes. Los controles detallados siguen disponibles en Ajustes → Inicio y personalización → Apariencia avanzada.

En los tres puntos de un sitio puedes editar su nombre y dirección o quitarlo del inicio. Los marcadores ocultos se conservan y se pueden volver a mostrar. El bloque se oculta automáticamente si está vacío y tiene una opción para ocultarlo siempre.

El modo simple oculta la fila de pestañas y permite usar las islas superior e inferior. Sus paneles muestran descargas, pestañas con audio, música de fondo, concentración y próximos eventos. En Windows, activa la lectura de la sesión multimedia del sistema desde Barras e islas para mostrar título, artista y estado cuando una aplicación compatible publica esos datos. Android muestra actividad de Siam en su inicio. Las islas de Siam están dentro del navegador.

El botón de IA permite elegir Molly, ChatGPT, Gemini, Claude o Copilot. Los externos se abren en una pestaña sin adjuntar texto ni contenido de una página. Google Fonts y Font Library se abren desde Fuentes. Elige un archivo WOFF, WOFF2, TTF u OTF para aplicarlo al perfil.

En el primer inicio puedes elegir foto, tema y ecosistema. Los ecosistemas agregan accesos a servicios y permiten cambiar el buscador. En escritorio, la migración permite seleccionar datos de varios perfiles y contraseñas de archivos CSV. La búsqueda de extensiones muestra candidatos de perfiles Chromium. Cada extensión se revisa por separado y debe superar la validación de Manifest V3 de Siam. La foto de perfil se guarda localmente.

En Windows, al empezar una descarga de audio, vídeo, imagen o PDF compatible puedes usar el convertidor o guardar el original. El taller abre el archivo preparado cuando termina la descarga. En Android, las descargas de páginas usan el gestor del sistema.

## Fuentes de diseño y datos

La edición y ocultación de accesos toma como referencia el flujo de [Chrome](https://support.google.com/chrome/answer/11032183) y la personalización por secciones de [Firefox](https://support.mozilla.org/en-US/kb/customize-items-on-firefox-new-tab-page). Las islas compactas y expandidas se inspiran en la [guía de Live Activities de Apple](https://developer.apple.com/design/human-interface-guidelines/live-activities). La consulta del estado musical en Windows usa [System Media Transport Controls](https://learn.microsoft.com/en-us/uwp/api/windows.media.control.globalsystemmediatransportcontrolssessionmanager). Se consultó el modelo de publicación voluntaria de actividad de [Discord Rich Presence](https://docs.discord.com/developers/discord-social-sdk/development-guides/setting-rich-presence).

## Verificación

Pasaron 113 pruebas automatizadas y se omitieron dos. El recorrido funcional de Chromium pasó con auditorías de accesibilidad. La captura automática agotó su tiempo de espera y la galería usa capturas de la vista previa. También se verificaron en Chromium la edición y ocultación de accesos, la persistencia de la foto y la disposición de las islas a 320 y 390 px. Los recursos de interfaz del ZIP y del APK coincidieron con la compilación web. 7-Zip comprobó la integridad del ZIP y Android Build Tools verificó la firma del APK.

Los permisos AppContainer del entorno impidieron arrancar la aplicación de Windows durante la prueba automatizada. Quedaron pendientes la reproducción desde una aplicación externa con una sesión activa y la instalación del APK en un teléfono.

[Descargas y capturas](../README.md) · [Hashes SHA-256](RELEASE-0.20-SHA256.txt)
