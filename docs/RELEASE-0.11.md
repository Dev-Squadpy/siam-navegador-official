# Siam 0.11.0 · Escritorio y herramientas

Siam incorpora una barra de utilidades, iconos propios y marcas originales de sitios incluidas sin consultas externas al iniciar. El escritorio muestra hora, agenda y notas locales, conservando toda la personalización Studio/GX.

## Herramientas

- Inspector (F12), código fuente (Ctrl/⌘+U), DOM como texto, modo lectura, búsqueda, zoom, impresión, guardar HTML y PDF.
- Menú contextual con edición, enlaces, copiar/guardar imágenes HTTP(S), inspección del elemento y vídeo flotante si el sitio lo permite.
- Capturas PNG de la vista, de página completa con límites y de un área elegida en la vista previa. Los guardados piden destino y respetan la política de descargas.
- Notas locales con selección de texto como nota desde el menú contextual, agenda con importación/exportación ICS y lector RSS/Atom manual sin algoritmos.
- Paneles para cualquier sitio, accesos a correo web y rutinas de hasta ocho acciones locales. Correo no es cliente IMAP/SMTP ni bandeja unificada.
- Mosaico de hasta cuatro páginas, fijar pestañas y pilas con nombre durante la sesión.
- Traducción externa con Google Translate de página o selección, tras aceptación explícita de envío. No es privada/offline ni está disponible en pestañas privadas o Tor.
- Copias cifradas de marcadores y colecciones personales (AES-256-GCM/PBKDF2). Transferencia manual entre equipos, sin servicio de sincronización automática. No incluye cookies, contraseñas, permisos o pestañas privadas.

La agenda es local: sin CalDAV, recurrencias, invitaciones ni recordatorios automáticos. ICS con recurrencias o TZID se omite con aviso. Los proveedores de correo y traducción pueden restringir el acceso desde Electron o a sitios con autenticación; no se garantiza compatibilidad universal. Las funciones externas solo se conectan tras una acción del usuario.

## Instaladores

EXE para Windows, DEB/AppImage para Linux y DMG para macOS Intel/Apple Silicon, más portables. No hace falta Node.js. Se publican nueve archivos y sus checksums después de las pruebas nativas en las cuatro variantes, incluyendo herramientas sobre la aplicación empaquetada.

Alfa sin firma digital ni notarización. No desactives las protecciones del sistema. Los checksums verifican integridad, no identidad del editor. En repositorios privados hace falta acceso para descargar. En el runner Intel sin WebGL se valida recuperación a CSS; la compilación GLSL sigue pendiente en hardware Intel real y se exige en las otras variantes.

[Funciones, privacidad y límites](https://github.com/Dev-Squadpy/navegador/blob/main/docs/SIAM-0.11.md).
