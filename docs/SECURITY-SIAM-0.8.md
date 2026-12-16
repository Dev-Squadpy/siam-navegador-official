# Revisión de seguridad de Siam 0.8

Fecha: 2026-10-31. Base revisada: `c01dd25661dafd6c6ae1874e5dde5a8e2a49d9f5`.

Revisión manual del cambio de marca y personalización, incluyendo el flujo desde archivos/preferencias a React, la validación compartida, navegación/buscadores, IPC de ajustes, políticas administradas, atajos en WebContents y configuración de empaquetado. No es una auditoría completa de Chromium, Electron ni del repositorio. No se ejecutó un escaneo automatizado Codex Security: sus herramientas y referencias necesarias no estaban disponibles en esta sesión.

## Propiedades comprobadas

- Las páginas conservan sandbox, contextIsolation, webSecurity y ausencia de Node/preload privilegiado. El IPC continúa validando el emisor y el frame principal. No se añaden nuevos comandos privilegiados ni se amplía CSP.
- Los mods usan un formato JSON con lista cerrada de campos de apariencia. Rechazan scripts, CSS arbitrario, permisos, red, proveedores de IA y propiedades desconocidas. Antes de aplicarse se revisan; respetan ajustes administrados.
- Los fondos propios solo aceptan datos raster PNG/JPEG/WebP con cabecera y base64 válidos, sin URLs remotas/SVG/archivos. Se limita el tamaño. El selector además decodifica la imagen y limita dimensiones. Los importes JSON también tienen límite de bytes. Esta comprobación no sustituye las defensas del decodificador de Chromium.
- Los buscadores propios están limitados a ocho, con HTTPS sin credenciales, identificadores y longitud limitados, y un solo marcador de consulta codificado. La navegación de escritorio continúa pasando por la política de orígenes y las restricciones de Tor.
- Los accesos laterales son una lista fija y no se precargan: requieren pulsación para abrir sitios normales. No se entregan credenciales ni puentes nativos adicionales a esos sitios.
- Sonidos sintetizados locales, silencio por defecto y volumen acotado. Los escuchadores solo afectan a la interfaz interna; no se inyectan escuchadores en páginas web. No hay descarga o ejecución de mods de terceros.
- El cambio de nombre conserva el appId y la ruta anterior `appData/bruma-browser` de la aplicación empaquetada, además de `.bruma-profile` en desarrollo.

## Evidencia

- `npm test`: 38 pruebas aprobadas, ninguna omitida; incluye cinco pruebas nuevas de entradas adversas, migración, buscadores, mods y atajos.
- `npm run test:desktop`: ocho suites aprobadas. Incluye navegación Chromium real con diseño vertical, aislamiento y persistencia tras reiniciar, además de bloqueo, permisos, privacidad, descargas y políticas existentes.
- `CHROMIUM_PATH=/usr/bin/chromium npm run test:ui`: aprobada; interacción, teclado, axe, rechazo/importación de mods, persistencia de pestañas verticales y movimiento reducido.
- `npm run build` y `npm run format:check`: aprobados.
- `npm audit --omit=dev --json`: cero avisos conocidos de seguridad en las dependencias de producción. No se modificaron versiones de dependencias.
- `npm run dist` genera AppImage, deb y tar.gz Linux x64 y SHA256SUMS. La aplicación empaquetada pasó `npm run test:package`; debe revalidarse después de cada regeneración.

No se identificaron vulnerabilidades explotables en los cambios revisados. Esto no demuestra ausencia de vulnerabilidades. No se verificaron instaladores Windows/macOS ni instalaciones en sistemas limpios. Los paquetes son alfa sin firma, conservan el icono genérico hasta recibir los SVG elegidos, y aún no se publicaron. El reporte npm y capturas están en `artifacts/`; los paquetes se mantienen fuera de Git en `release/`.
