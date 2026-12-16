# Siam 0.13 · Tu espacio

- Barra de herramientas compacta con accesos adicionales bajo «Más herramientas». Cerrar inspector desde Herramientas o DevTools.
- Herramientas → Tamaño de la web: viewport móvil 390×844, tableta 768×1024, escritorio 1440×900 y restablecer. Ajuste visual, sin simular hardware ni cambiar el agente de usuario.
- Fondos GIF locales además de PNG/JPEG/WebP, hasta 2 MB.
- Personalizar → Tipografía, cursor e identidad: fuentes WOFF/WOFF2/TTF/OTF hasta 1 MB; cursor PNG hasta 128 px; icono de interfaz hasta 512 px. No cambia el icono instalado del sistema. Mods JSON exportan estos recursos.
- Menú contextual de pestaña: seis colores e icono raster local. Cambios temporales de cada pestaña, no sincronizados.

## Referencias revisadas

[Vivaldi](https://vivaldi.com/features/): correo, agenda, RSS, paneles y personalización.
[Zen](https://zen-browser.app/): foco, modo compacto y espacios.
[Floorp](https://floorp.app/): disposición flexible y mosaico.
[Opera GX](https://www.opera.com/gx): mods, sonido y apariencia.
La implementación conserva la marca Siam y las herramientas bajo demanda.

## Alcance pendiente

El inspector sigue en ventana separada: la integración con WebContentsView no superó la prueba de apertura en Electron 45 y se retiró para conservar la herramienta funcional.

Correo sigue siendo webmail; agenda local con ICS y RSS manual. No hay cliente IMAP/SMTP ni sincronización CalDAV.
Compartir conserva HTTPS temporal, capturas y aprobación local por acción; no es videollamada ni transmisión de audio.
No hay unión permanente de cuentas ni sincronización automática de historial entre personas. La transferencia cifrada manual existente no equivale a esa función.
El icono del sistema instalado, sonidos distintos por pestaña, fuentes exclusivas propias, una API MCP para agentes, LiveEdit con escritura en proyectos, exportación de componentes, grabador Playwright, Database Studio y las demás propuestas de la conversación requieren desarrollo adicional. Las herramientas existentes de CSS local, exportación HTML/PDF, lectura, capturas, controles de agentes y consola Chromium siguen disponibles.

Los archivos son alfa sin firma. El flujo de GitHub construye Windows, Linux y macOS y publica solo tras pasar sus pruebas; la presencia de configuración no garantiza que una release esté publicada.
