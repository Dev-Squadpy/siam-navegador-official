# Siam 0.22.0

La isla queda visible por omisión en los perfiles nuevos. Puedes elegir Automático, Arriba, Abajo, Arriba y abajo u Ocultas desde **Personalizar → Barras e islas**. Los perfiles que ya tenían las islas ocultas conservan esa elección.

En Windows, la cápsula principal muestra una actividad y un botón de IA separado. Al desplegarse, ofrece notas, descargas, pestañas y privacidad. En Android, la cápsula nativa muestra carga o concentración mientras navegas. Sus acciones permiten pedir ayuda, volver al inicio, consultar pestañas y recargar.

Pedir ayuda abre Molly o el servicio web que elegiste. Con Molly seleccionado en Android, Siam ofrece los servicios web disponibles para que elijas. El botón abre una pestaña sin adjuntar dirección, contenido ni selección de la página. Las cápsulas quedan fuera de las sesiones privadas. El acceso de IA de la isla queda desactivado en Tor.

La implementación toma de la galería de Pinterest la separación entre indicador y acción persistente. La búsqueda de Instagram pidió iniciar sesión. Se completó la referencia visual con ejemplos públicos de widgets y las guías de interacción para actividades en curso. [Pinterest](https://www.pinterest.com/search/pins/?q=dynamic%20island%20AI%20quick%20actions%20notch%20UI) · [Widgets de Dynamic Island](https://dribbble.com/shots/24278778-Dynamic-Island-App-Widgets) · [Live Activities](https://developer.apple.com/design/human-interface-guidelines/live-activities) · [Notchy](https://notchy.dev/)

## Referencias de otros navegadores

- **Chrome** permite editar u ocultar accesos desde Inicio. Siam ofrece esos controles y guarda la personalización en el perfil local. [Ayuda de Chrome](https://support.google.com/chrome/answer/11032183)
- **Opera** ofrece un reproductor flotante configurable. En Siam, una cápsula reúne las actividades y deja un acceso fijo a la IA elegida. [Funciones de Opera](https://help.opera.com/en/latest/features/#music-player)
- **Firefox** permite ajustar el bloqueo de rastreadores por sitio. Siam mantiene accesibles sus controles de privacidad y oculta las actividades en sesiones privadas. La eficacia del bloqueo de cada navegador requiere pruebas comparativas. [Protección contra rastreo en Firefox](https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop)

## Verificación

Pasaron 113 pruebas automatizadas y se omitieron dos. En Chromium, a 320 px, se comprobó que la isla aparece con un perfil nuevo, que el botón abre el panel de IA y que el ajuste de movimiento reducido desactiva la transición. Los dos paquetes incluyen la misma interfaz compartida. El APK contiene la cápsula nativa y conserva la firma de la versión anterior.

El entorno bloqueó la prueba de arranque del ejecutable con permisos AppContainer. Queda pendiente la prueba del APK en un equipo Android. El registro npm no respondió a la consulta de vulnerabilidades de dependencias. El ZIP de fuentes se revisó por separado para comprobar que carezca de perfiles, credenciales detectables y enlaces privados de distribución.

[Publicación y alcance de la revisión](PUBLICACION.md) · [Hashes de los binarios](RELEASE-0.22-SHA256.txt)
