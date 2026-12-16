# Siam 0.9.1

- Efectos WAV/MP3/Ogg propios para teclas, clics, pestañas, avisos de Siam y entrada a la interfaz. Asignación grupal o individual y activación por evento.
- Los efectos se guardan en el perfil y pueden compartirse en mods Siam. Hasta 250 KB y 5 segundos por archivo; máximo cuatro reproducciones simultáneas. La entrada suena con la primera interacción, sin autoplay. Los sonidos de teclas y avisos se limitan a la interfaz de Siam, no a los sitios ni notificaciones del sistema. · tu navegador, tu espacio

Siam es el nuevo nombre de Bruma. Esta versión integra la marca del gato orbital y un estudio de personalización con temas coordinados, shaders GLSL y música de fondo. Conserva los perfiles y los controles de privacidad de Bruma 0.7.

## Novedades

- Inicio rediseñado con búsqueda protagonista, accesos compactos con dominio visible, tema Anochecer azul/gris y navegación rápida entre secciones de personalización.

- Colección **Cósmico, Glaciar, Supernova y Eclipse Dorado**: variantes del logo, colores, fondos y pistas ambientales coordinados.
- Temas claros/oscuros, fondos animados o imagen propia, densidad, cursor y bienvenida. Se respeta movimiento reducido.
- Pestañas horizontales o verticales y agrupación por sitio; espacios independientes, vista dividida y accesos de inicio por carpetas y tamaños.
- Barra lateral configurable con accesos a mensajería, música y asistentes web. Solo se abren al pulsarlos; son sitios normales, no clientes nativos.
- Editor **GLSL real** con plantillas, vista previa, errores y velocidad. El shader se ejecuta en un marco aislado, sin IPC ni acceso al perfil/red; admite una función de color sin bucles, arrays o texturas. Requiere WebGL y dispone de fondos CSS como alternativa.
- Música ambiental original incluida o archivo local MP3/WAV/Ogg/FLAC de hasta 20 MB. Reproducción manual, pausa y volumen; no hay autoplay al reiniciar. El archivo permanece en el perfil, sin subida por red.
- Sonidos de interfaz, atajos editables, gestos en la interfaz, buscadores HTTPS propios y mods JSON de apariencia con revisión previa.
- Se conservan EasyList/EasyPrivacy, pestañas privadas, permisos por sitio, marcadores, historial opcional, descargas, Tor opcional, WARP externo y Ollama local opcional.

## Qué descargar

| Sistema                                | Instalador                         | Portable                      |
| -------------------------------------- | ---------------------------------- | ----------------------------- |
| Windows x64                            | `Siam-0.9.1-win-x64.exe`           | `Siam-0.9.1-win-x64.zip`      |
| Debian/Ubuntu x64                      | `Siam-0.9.1-linux-amd64.deb`       | `Siam-0.9.1-linux-x64.tar.gz` |
| Otros Linux x64                        | `Siam-0.9.1-linux-x86_64.AppImage` | `Siam-0.9.1-linux-x64.tar.gz` |
| macOS Intel                            | `Siam-0.9.1-mac-x64.dmg`           | `Siam-0.9.1-mac-x64.zip`      |
| macOS Apple Silicon (M1 y posteriores) | `Siam-0.9.1-mac-arm64.dmg`         | `Siam-0.9.1-mac-arm64.zip`    |

No necesitas Node.js para usar los paquetes. En Windows abre el instalador o extrae el ZIP y ejecuta Siam.exe. En macOS abre el DMG y arrastra Siam a Aplicaciones; elige Intel o Apple Silicon según tu equipo. En Linux utiliza el paquete de tu distribución o el AppImage con permiso de ejecución; el AppImage requiere soporte FUSE. El tar.gz requiere las bibliotecas de escritorio de Electron.

Alfa **sin firma digital ni notarización**: el sistema puede advertir o bloquear su apertura; no desactives sus protecciones. `SHA256SUMS` verifica integridad, no la identidad del editor. Las actualizaciones son manuales. El acceso a las descargas depende de la visibilidad y los permisos del repositorio; una release no hace público un repositorio privado.

## Publicación y comprobaciones

El flujo de GitHub Actions compila de forma nativa Windows x64, Linux x64, macOS Intel y macOS Apple Silicon. En cada variante ejecuta pruebas de núcleo, escritorio e interfaz/accesibilidad, compila los paquetes y comprueba el arranque empaquetado y los flujos reales de shaders/música. La publicación depende del éxito de las cuatro variantes y de que existan los nueve archivos con sus checksums únicos. No reemplaza automáticamente releases existentes.

El runner virtual de macOS Intel no dispone de WebGL: allí se verifican el bloqueo explícito del editor cuando falta GPU, el marco aislado, la recuperación a fondos CSS, la música y la persistencia. La compilación GLSL en Intel queda no ejecutada en ese runner y pendiente de prueba manual en un Mac Intel con GPU; sigue siendo obligatoria en Windows, Linux y Apple Silicon. No se presenta ese fallback como una prueba gráfica aprobada.

Las pruebas automatizadas no sustituyen instalaciones manuales en equipos limpios ni pruebas con lectores de pantalla. Los shaders dependen del soporte gráfico del sistema. Los sitios de música de terceros pueden requerir DRM que Electron no incluye. No se implementan Chrome Web Store, Opera Add-ons ni compatibilidad con GX Mods.

Consulta [personalización y límites](https://github.com/Dev-Squadpy/navegador/blob/main/docs/SIAM-0.9.md), [revisión de seguridad](https://github.com/Dev-Squadpy/navegador/blob/main/docs/SECURITY-SIAM-0.9.md) y [cambios](https://github.com/Dev-Squadpy/navegador/blob/main/CHANGELOG.md). Tor, WARP y Ollama se instalan por separado; Siam no sustituye a Tor Browser.
