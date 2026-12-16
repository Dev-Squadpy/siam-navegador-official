# Siam 0.11 · Herramientas y espacio personal

La interfaz toma como referencia la organización de Vivaldi y las imágenes aportadas, con diseño y glifos propios. Las marcas de Wikipedia, GitHub, MDN y OpenStreetMap provienen de Simple Icons (CC0); están incluidas con su aviso. Las marcas siguen perteneciendo a sus titulares y no implican afiliación. El navegador no precarga iconos remotos ni fuentes o widgets externos.

## Herramientas de página

La barra lateral abre Herramientas, Notas, Calendario, Fuentes, Correo, Paneles web, Rutinas y Transferencia cifrada. Estas secciones no crean conexiones externas por sí solas.

Herramientas trabaja sobre la pestaña web activa. F12 abre DevTools separado; el código fuente se abre con view-source: en una ventana con la misma sesión, sandbox, sin Node ni preload privilegiado. La ventana de código se cierra al destruir la vista de origen, incluso en privado. Puede requerir otra solicitud a la página. DOM muestra el documento actual como texto, hasta 2 MB. El lector usa Readability local sin ejecutar el HTML extraído y limita el texto a 60.000 caracteres.

Ctrl/⌘+F busca; +/−/0 cambia/restaura zoom entre 50–200%; Ctrl/⌘+P imprime; Ctrl/⌘+S guarda HTML completo. Los atajos personales conservan prioridad. El menú contextual nativo permite edición, copiar enlaces, abrirlos en otra pestaña, copiar imágenes y descargar imágenes HTTP(S) mediante el gestor con selección de destino. No exporta imágenes blob/data por ese camino; puede usarse Copiar imagen. PiP requiere un vídeo HTML5 listo que permita la operación; no salta restricciones del sitio, DRM ni incrustaciones de otro origen.

PNG visible usa capturePage. La captura completa usa CDP temporalmente, sin cambiar el tamaño del navegador ni las preferencias de seguridad; no funciona con el inspector abierto. Límite: 4.096 px de ancho, 16.000 de alto y 16 millones de píxeles; para páginas mayores usa PDF. La captura por área se elige en una vista previa y se valida contra el tamaño lógico y URL de la pestaña. Los archivos resultantes se limitan a 64 MB. HTML/PDF/capturas y archivos personales piden destino y confirmación de sobrescritura. La impresión usa el diálogo del sistema. La política de descargas bloquea los guardados correspondientes.

Las páginas no reciben el puente IPC de la interfaz. Inspector y herramientas no desactivan sandbox, aislamiento de contexto, permisos por sitio ni validación de navegación. No hay ejecución de scripts proporcionados por una web o por una rutina.

## Traducción

Siam ofrece traducción web externa con Google Translate. La casilla de aceptación explica que se envía la URL o la selección (hasta 5.000 caracteres) al proveedor. No hay envío hasta pulsar Traducir. Se abre una pestaña normal; no es un servicio privado de Siam ni el traductor de Vivaldi. No funciona en pestañas privadas o Tor. Los sitios autenticados, protegidos o dinámicos pueden no traducirse completamente. La detección y los idiomas dependen del proveedor; la interfaz ofrece idiomas habituales, incluido guaraní (gn).

## Colecciones locales

Cada espacio conserva sus propias colecciones en preferences.json, con validación de tamaños, URLs HTTP(S) sin credenciales y formatos. No se aceptan HTML ejecutable ni destinos file:/javascript:. Las notas se muestran como texto, aunque contengan fragmentos HTML.

- Notas: hasta 100, 12.000 caracteres de contenido y 120 de título. La selección se guarda como nota solo mediante una acción explícita; el menú no lo permite en privado/Tor. Las notas escritas manualmente en la interfaz son persistentes por decisión del usuario; no contienen la URL de una pestaña privada.
- Agenda: hasta 250 eventos, fechas 2000–2100, zona del equipo e ICS de eventos simples. No hay CalDAV, invitaciones, recordatorios automáticos ni recurrencias. Los eventos con RRULE/TZID se omiten con aviso; no se reinterpretan silenciosamente. Importación limitada a 1 MB, texto escapado y plegado UTF-8 al exportar.
- RSS/Atom: hasta 16 fuentes y 50 entradas por fuente, actualización explícita, sin descarga de imágenes/enclosures ni ejecución de HTML. Se solicita con la sesión web y sin credenciales, se limita a 1 MB/15 segundos, se comprueba la política en cada redirección y se rechazan DTD/entidades. El servidor conoce tu conexión. No se actualiza desde privado/Tor.
- Paneles: hasta 12 accesos HTTP(S), cargados solo al pulsar. Se abren como pestañas Chromium normales y pueden dividirse junto al sitio actual; no son procesos de cliente nativo.
- Correo: hasta ocho accesos a webmail, por ejemplo Gmail/Outlook/Proton. La autenticación ocurre en la web del proveedor; Siam no pide ni almacena credenciales de correo. Usa espacios aislados para distintas sesiones. No es un cliente IMAP/SMTP ni una bandeja unificada; los proveedores pueden limitar su uso en Electron.
- Rutinas: hasta 12, con ocho pasos del catálogo local (nueva pestaña, inicio, recargar, silencio, tema y densidad). No admiten comandos del sistema, JavaScript ni URLs arbitrarias. Solo se ejecutan al pulsar; no corren en Tor.

La página de inicio muestra reloj, próximo evento y última nota. En inicio privado no se muestran los títulos de notas/eventos personales. No se inventan clima, cotizaciones ni noticias y no se consultan servicios para esos widgets.

## Transferencia cifrada

Exporta marcadores y colecciones con AES-256-GCM, sal aleatoria de 16 bytes, IV de 12 bytes y derivación PBKDF2-SHA256 de 310.000 iteraciones. La frase tiene 16–256 caracteres y no se guarda. Sin ella no hay recuperación. El contenido admite 6 MB; el archivo cifrado, alrededor de 8 MB. Una clave equivocada o alteración produce el mismo fallo de autenticación.

Es un archivo para transferir manualmente a otro equipo, no sincronización automática, cuenta ni servidor de Siam. La importación pide revisar cantidades y reemplazar explícitamente las colecciones. No mezcla automáticamente cambios concurrentes y no importa apariencia, permisos, cookies, contraseñas o pestañas privadas. Exportación/importación y guardado cifrado se desactivan desde privado/Tor; las políticas de descargas también se respetan.

## Pestañas y estabilidad

Mosaico permite 2–4 pestañas web y conserva sesiones aisladas para privadas/espacios. Fijar y asignar pila con nombre son opciones de sesión; activa agrupación para ver los encabezados de pila. El menú contextual de pestaña permite fijar, duplicar, silenciar y cerrar. No se anuncia restauración persistente de pilas/fijadas.

Volver a Inicio destruye la vista antigua para evitar que un evento tardío restaure su URL. La sesión privada se elimina al cerrar incluso si su vista ya se había destruido al volver a Inicio. Las preferencias, marcadores y colecciones de versiones anteriores se conservan.

## Evidencia y referencias

La suite nativa verifica ventanas de fuente aisladas, inspector, DOM/lector, búsqueda/zoom, PNG visible/completo/recortado, PDF/HTML, una descarga real de imagen del menú contextual, rechazo de traducción sin consentimiento/en privado, persistencia de notas, RSS, rutinas, mosaico de cuatro páginas y limpieza de cookies privadas tras Inicio. Los parsers y el cifrado tienen pruebas de límites, URLs, entidades XML, redirecciones, ICS, Unicode y autenticación de copias. La interfaz de las ocho secciones se comprueba con axe y a tamaño móvil. Estas pruebas no autentican cuentas externas ni garantizan que proveedores de webmail/traducción funcionen en todos los sitios.

Fuentes oficiales consultadas: [DevTools](https://help.vivaldi.com/desktop/tools/developer-tools/), [capturas](https://help.vivaldi.com/desktop/tools/capture-a-screenshot/), [notas](https://help.vivaldi.com/desktop/panels/notes/), [calendario](https://vivaldi.com/es/features/calendar/), [correo](https://vivaldi.com/es/features/mail/), [traductor Vivaldi](https://vivaldi.com/blog/vivaldi-4-0/) y [Electron WebContents](https://www.electronjs.org/docs/latest/api/web-contents). Recursos de marcas: [Simple Icons](https://github.com/simple-icons/simple-icons), con aviso en public/icons/NOTICE.txt.

Se mantienen WARP/Tor y EasyList/EasyPrivacy de la versión anterior. Siam no opera una VPN ni garantiza eliminar todos los anuncios. Los instaladores siguen siendo alfa sin firma/notarización; la publicación exige las cuatro variantes y sus checksums.
