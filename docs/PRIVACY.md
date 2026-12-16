# Privacidad y datos en Siam

Siam es una alfa basada en Electron/Chromium. Esta guía describe el comportamiento implementado; no equivale a una auditoría de anonimato ni convierte a Siam en Tor Browser. [Estado y trabajo pendiente](../ROADMAP.md).

## Navegación y almacenamiento

- **Páginas aisladas.** Cada página usa `WebContentsView`, sandbox y `contextIsolation`, sin Node.js ni el preload privilegiado de la interfaz. La barra rechaza esquemas como `file:`, `javascript:` y `data:`.
- **Historial.** Desactivado por defecto. Al activarlo, conserva hasta 2000 entradas normales durante el período elegido, de 1 a 90 días. No registra pestañas privadas/Tor ni páginas con errores. El registro se depura al cambiar el período, al iniciar y periódicamente.
- **Restauración.** Optativa e independiente del historial. Guarda hasta 50 direcciones de pestañas normales y vuelve a consultarlas al restaurar; no guarda las cookies dentro de `preferences.json`.
- **Espacios.** En escritorio, procesos/directorios separados para cookies, caché, preferencias, historial, bóveda y datos de Molly. Comparten la red del equipo y las ubicaciones de disco elegidas. En la vista web solo se separan los datos propios de Siam: las cookies de sitios externos pertenecen al navegador anfitrión.
- **Privado.** Las pestañas privadas usan particiones temporales independientes; se eliminan al cerrarlas y no se restauran. Guardar expresamente un marcador puede conservarlo fuera de la sesión privada. Los archivos ya guardados permanecen en disco.
- **Favicons.** Se obtienen de los sitios mediante Chromium, con validación de recursos y caché por perfil. La caché privada permanece aislada en memoria. El inicio incluye marcas locales sin consultas a agregadores de iconos.

## Permisos, bloqueo y conexiones

Cámara, micrófono, ubicación y notificaciones se deniegan por defecto. Los permisos se conceden al origen exacto para HTTPS o loopback, limitados al documento autorizado. Los permisos privados no heredan los normales. Revocar recrea las vistas afectadas para detener usos activos; los permisos del sistema y el hardware también condicionan el resultado.

EasyList y EasyPrivacy se distribuyen con manifiestos de integridad. El motor bloquea solicitudes y aplica ocultación CSS en el documento principal, con excepciones por origen. Los identificadores/clases utilizados para la cosmética se procesan localmente. No hay actualización automática de listas ni scriptlets; [alcance del bloqueo](BLOCKING.md).

Chromium verifica TLS usando su configuración de confianza. Siam no ofrece una excepción que acepte certificados inválidos. Las CA del proxy de desarrollo no se incluyen ni se instalan en los equipos de usuarios.

La navegación normal permite DNS del sistema o DNS sobre HTTPS estricto con Cloudflare/Quad9. El modo estricto no usa resolución insegura de respaldo. Las consultas de diagnóstico del sistema son una herramienta separada. La protección WebRTC activa `disable_non_proxied_udp` por defecto; puede configurarse en navegación normal. Tor conserva resolución remota, restricciones de WebRTC y QUIC, y no habilita la IA.

El panel de red muestra configuración real, no una certificación de ausencia de fugas. Falta validar todas las superficies de tráfico y huella digital en equipos físicos.

## Importación y contraseñas

La importación solo lee los perfiles que seleccionas y muestra una revisión por origen, categoría y elemento. Marcadores e historial se leen de archivos/bases de origen en modo de solo lectura. Importar historial exige consentimiento; los elementos fuera del período de conservación se descartan.

Las contraseñas requieren CSV exportados por el usuario: no se descifran DPAPI, almacenes vinculados a aplicación ni el almacén privado de Firefox. La revisión no revela las contraseñas y caduca a los diez minutos. Los CSV originales pueden contener texto sin cifrar; su gestión en disco sigue siendo responsabilidad del usuario.

La bóveda nativa guarda los elementos seleccionados mediante el almacén seguro del sistema cuando está disponible, o mediante una frase y cifrado AES-256-GCM con derivación scrypt. Desbloquear y revelar son acciones explícitas; no se habilita la bóveda en privado/Tor. [Uso y límites de la bóveda](SIAM-0.12.md).

## Molly, documentos y servicios externos

Molly admite motores locales o servicios externos configurados por el usuario. Las claves API solo viven en RAM durante la sesión. La memoria está apagada por defecto; en escritorio, las conversaciones que decidas conservar y los documentos de la biblioteca se guardan en `molly.sqlite` dentro del perfil. La búsqueda es textual, no entrenamiento de un modelo.

Leer una página o añadir referencias exige una acción explícita. La copia es revisable y se retiran formularios, entradas, scripts y contenido oculto antes de pasarla a las herramientas. No se envían automáticamente páginas, historial, cookies ni contraseñas. El contenido externo se trata como datos no confiables; una respuesta no ejecuta acciones.

Enviar una conversación o referencias a motores externos requiere consentimiento visible. Un gateway local OmniRoute/GPT4Free puede reenviar contenido a un proveedor remoto. El modo privado de Molly solo usa Ollama en loopback, sin historial, biblioteca ni conversaciones anteriores. En ventanas Tor el asistente está desactivado.

Scrapling opcional analiza la copia de HTML en un proceso Python limitado; el parser no navega ni realiza peticiones de red. Investigación ejecuta las consultas que confirmas hacia sus proveedores y conserva evidencia de origen. [Motores y memoria](INTEGRATIONS.md) · [Fuentes de investigación](RESEARCH.md).

En la vista web, la API local de Molly exige loopback, Origin exacto, token CSRF y cookie HttpOnly por espacio. La sesión usa SQLite en memoria. Esas rutas no son un servicio público multiusuario.

## Archivos y herramientas locales

Las descargas de páginas requieren diálogo de destino y no se abren automáticamente. Sus registros son de sesión; al cerrar una pestaña privada se cancelan y se retiran sus entradas. Siam no incorpora antivirus ni reputación de archivos.

El taller convierte imágenes, vídeo, audio, PDF y archivos comprimidos localmente. La descarga/análisis de una URL y la preparación explícita de yt-dlp requieren red. Los PDF redactados se reconstruyen como imágenes sin el texto, adjuntos ni formularios originales; revisa el resultado. No se promete eliminar metadatos de todos los formatos: [formatos y límites](MEDIA.md).

Los hashes, herramientas de texto y JSON se ejecutan localmente. Los sonidos, fondos y otros recursos de personalización tampoco se suben a un proveedor al configurarlos.

## Borrado, Tor y WARP

En Windows, **Borrar datos de navegación** cierra las pestañas del espacio y elimina su historial, la lista de pestañas recién cerradas, las cookies, la caché y el almacenamiento web. Conserva los marcadores, preferencias, permisos normales y archivos guardados. La bóveda y las conversaciones de Molly tienen controles propios.

En el inicio de Android y la vista web, **Borrar historial de Siam** elimina el historial local y las pestañas de esa interfaz. El menú de una página de Android ofrece el borrado de cookies y caché de sitios. En la vista web, las cookies del navegador anfitrión se manejan desde sus propios ajustes.

Tor requiere un cliente o proxy local separado y una comprobación de salida antes de navegar, sin conexión directa de respaldo. Sus perfiles son temporales; un cierre abrupto puede dejar rastros. WARP controla el cliente oficial y exige consentimiento porque cambia la conexión del equipo. Ninguno se conecta automáticamente. [Tor](TOR.md) · [WARP](VPN.md).

Siam no añade analítica ni envío de historial a sus autores. Chromium, los sitios, motores de IA, consultas autorizadas y el sistema pueden realizar tráfico propio. Las políticas administradas, lectura de agentes y compartir con permisos tienen sus límites en [CONTROL.md](CONTROL.md) y [SIAM-0.12.md](SIAM-0.12.md).
