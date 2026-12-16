# Siam 0.8 · personalización

Siam es el nuevo nombre visible de Bruma. Conserva el identificador de aplicación, la ruta de perfiles de 0.7, las particiones, los marcadores y las preferencias existentes. En desarrollo sigue usando `.bruma-profile`; `BRUMA_DATA_DIR` y la CLI existente son compatibles.

Abre **Personalizar** en Inicio o **Menú → Ajustes → Estudio Siam**:

- Cuatro temas, cuatro colores de acento adicionales con variantes claras/oscuras, fondos Aurora/Malla/Órbita o una imagen PNG/JPEG/WebP local de hasta 2 MB. La imagen se guarda en las preferencias; no se sube a servidores. Puedes eliminarla.
- Animación de bienvenida y fondos CSS; desactivación global y respeto a movimiento reducido.
- Pestañas horizontales/verticales y agrupación visual por sitio. Las privadas forman un grupo aparte. Los espacios de trabajo existentes mantienen perfiles independientes; no equivalen a simples grupos de pestañas.
- Accesos de inicio en tres tamaños y filtrados por carpetas de marcadores. Se muestran hasta 24 marcadores además de los accesos incluidos. Gestiona las carpetas desde Marcadores.
- Barra lateral configurable con accesos a WhatsApp, Telegram, Discord, Messenger, Instagram, X, TikTok, Spotify, Deezer, YouTube Music, ChatGPT y Gemini. Se abren solo al pulsar, como sitios web normales, opcionalmente en vista dividida en escritorio. No son integraciones OAuth ni clientes nativos. La reproducción depende del servicio, su sesión y sus requisitos multimedia/DRM.
- Tres paletas de efectos de sonido sintetizados, volumen limitado al 50% y silencio por defecto. No registra pulsaciones ni reproduce audio de páginas mediante un puente privilegiado. No se incluyen música ni sonidos descargados.
- Cinco atajos Ctrl/⌘ editables: dirección, nueva pestaña, cerrar, asistente y recargar. Shift + nueva pestaña conserva la apertura privada. Gestos opcionales con botón derecho en la interfaz, no dentro de sitios: izquierda/atrás, derecha/adelante, abajo/cerrar.
- Hasta ocho buscadores propios con URL HTTPS sin credenciales y exactamente un marcador `{searchTerms}`. Se codifica la consulta, sin enviarla mientras escribes.
- Mods Siam JSON versionados: exportación, revisión e importación de apariencia. No son GX Mods. No aceptan JavaScript, CSS arbitrario, permisos, proveedores de IA ni cambios de red.

No se implementa compatibilidad con Chrome Web Store/Opera Add-ons, shaders programables, música de fondo ni archivos de sonido/cursor/intro de terceros. Las animaciones y sonidos incluidos no dependen de servicios externos. La descarga de SVG de la conversación de diseño no está disponible desde esta sesión: falta integrar el logo elegido; los paquetes locales usan el icono genérico de Electron.

## Validación

`npm test` incluye casos adversos de mods, buscadores y fondos, además de migración de preferencias y atajos. `npm run test:desktop` incluye `tests/desktop-personalization.mjs`: controles reales, navegación Chromium, aislamiento, persistencia y reinicio. `npm run test:ui` cubre interacción, teclado, tamaños y accesibilidad. `npm run dist` genera paquetes y SHA256SUMS; `npm run test:package` abre la aplicación empaquetada.

El entorno actual genera Linux x64; no se han generado ni verificado instaladores nuevos para Windows/macOS. La distribución es alfa, sin firma. El flujo CI existente produce los tres sistemas cuando se publica un cambio de package.json en main, pero no se debe afirmar que esos jobs pasaron sin observar sus resultados.
