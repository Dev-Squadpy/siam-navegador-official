# Siam 0.14 · Tu espacio y tus herramientas

> **Estado del 6 de noviembre de 2026:** los paquetes 0.14 para Windows y Linux están compilados y verificados con el alcance descrito abajo. La release permanece en borrador, sin assets cargados, porque la subida a `uploads.github.com` devuelve `401 Bad credentials`. Las instrucciones de descarga siguientes se aplicarán cuando se complete la carga y se publique la release. El código fuente de la etiqueta ya está disponible.

[Inicio del proyecto](../README.md) · [Galería de capturas actuales](screenshots/README.md) · [Índice de documentación](README.md)

Inicio minimalista con accesos juntos, sin recuadros, y widgets opcionales. Personaliza fondos, GIF, degradados animados, bordes, transparencia y sonidos. Ajusta la columna o conviértela en una tira de iconos o un borde; cada espacio puede conservar su propia apariencia o copiar la actual.

- Favicons originales obtenidos mediante Chromium, compartidos entre pestañas, historial, favoritos y sugerencias.
- Importación revisable de varios perfiles de navegadores: favoritos, historial y contraseñas exportadas a CSV. Las contraseñas seleccionadas se guardan en la bóveda cifrada; no se descifran los almacenes privados de otros navegadores.
- Taller multimedia local: descargar vídeos mediante yt-dlp; convertir imágenes, vídeo y audio; trabajar con PDF, anotaciones, redacción rasterizada y archivos ZIP/TAR compatibles.
- Biblioteca de investigación, selección y exportación de datos. Molly conecta motores compatibles con OpenAI (OmniRoute, GPT4Free y APIs configuradas) u Ollama, con historial y biblioteca independientes del proveedor.
- Extracción CSS/XPath y Markdown mediante Scrapling opcional, con revisión del contenido antes de enviarlo a un motor.
- DNS cifrado estricto, diagnóstico de privacidad y herramientas locales de hashes, JSON, búsqueda y comparación de texto.

## Estado de las descargas

Se prepararon el EXE de Windows x64, ZIP portable de Windows, AppImage/DEB/tar.gz de Linux x64, código fuente ZIP y `SHA256SUMS`. Su carga a GitHub sigue pendiente; el [código fuente de la etiqueta](https://github.com/Dev-Squadpy/navegador/archive/refs/tags/v0.14.0.zip) ya se puede descargar.

La compilación se completó localmente porque GitHub Actions sigue bloqueado por la facturación de la cuenta. La subida de estos archivos requiere además resolver el error 401 del host de uploads. Windows se compiló desde Linux con sus dependencias nativas y se comprobaron el runtime, sharp, canvas y FFmpeg con Wine; instalación y uso en Windows real pendientes. Los paquetes macOS Intel/Apple Silicon todavía no se han generado. El archivo `BUILD-INFO.md` de la release documenta las comprobaciones y los límites de esta publicación.

## Instalación y servicios opcionales

Cuando se complete la publicación, descarga el instalador o paquete portable de tu sistema desde los archivos de la release. En Windows, abre el EXE o extrae el ZIP y ejecuta `Siam.exe`. Los paquetes incluyen Chromium y los motores multimedia distribuidos; no requieren Node.js para iniciarse. Conservan la identidad de aplicación y los perfiles anteriores.

OmniRoute, GPT4Free y Ollama se ejecutan como servicios independientes que debes instalar y configurar. No se incluyen claves ni se garantiza acceso gratuito o ilimitado a proveedores externos. Las claves introducidas en Molly permanecen en la memoria de la sesión. El modo privado local usa únicamente Ollama en loopback y no guarda conversaciones.

Scrapling requiere Python y `scrapling[rag]==0.5.1`, con `SIAM_PYTHON` apuntando al intérprete preparado. Python no está incluido en los instaladores. La extracción procesa el HTML revisado: no instala rastreadores, automatización privilegiada ni mecanismos para superar controles de acceso.

yt-dlp se prepara bajo petición con verificación de integridad; las descargas dependen de los sitios, permisos y formatos disponibles. Las conversiones se procesan localmente. Los PDF redactados se reconstruyen como imágenes y pierden el texto seleccionable.

La vista web conserva las restricciones del navegador anfitrión: no puede inspeccionar libremente páginas de otros orígenes, importar sus perfiles de disco ni separar sus cookies. Sus servicios locales de investigación/Molly solo aceptan solicitudes locales protegidas por origen y token; no son un proxy público de IA.

La integración inspirada en Entropy Shield conserva la separación de sesiones Tor y sus bloqueos existentes; no instala un cortafuegos del sistema, I2P ni protección de huella equivalente a Tor Browser.

## Distribución y validación

Versión alfa sin firma digital ni notarización. Los manifiestos SHA-256 comprueban la integridad de los archivos, no la identidad del editor. El flujo habitual de publicación exige pruebas nativas de Windows x64, Linux x64 y macOS Intel/Apple Silicon. Esta publicación local contiene Windows y Linux con el alcance de validación descrito arriba. No se reemplazan versiones publicadas.

La validación local incluye 90 pruebas de lógica, accesibilidad, vistas móviles, integración Electron y extracción Scrapling desde el paquete Linux. La disponibilidad de modelos externos no se infiere de las pruebas con motores locales controlados.

[Configurar integraciones y privacidad](INTEGRATIONS.md) · [Taller multimedia y límites](MEDIA.md) · [Investigación y exportación](RESEARCH.md)
