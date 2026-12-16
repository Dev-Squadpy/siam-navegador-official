# Siam 0.12 · Uso y límites

## Interfaz y pestañas

Personalizar → Diseño permite activar la interfaz minimalista; los controles usan Lucide y los accesos usan marcas originales de Simple Icons incluidas localmente. Las páginas visitadas suministran sus favicons raster validados, sin pedirlos a servicios externos. El logo de Siam conserva la marca existente.

Pestañas y sesiones permite elegir lista, árbol (barra vertical) o acordeón. Enlaces abiertos desde páginas crean ramas; las pilas nombradas desde Espacios de trabajo forman grupos plegables. Buscar pestañas filtra título, URL y grupo. Las flechas desplazan la barra sin reducir cada pestaña; Alt+rueda cambia de pestaña. Las pestañas fijadas solo se cierran tras desfijarlas o desde su menú contextual. Ctrl/⌘+Tab y Ctrl/⌘+Shift+Tab recorren pestañas; Ctrl/⌘+Shift+T reabre cierres normales recientes. La lista de cierres es temporal (20), nunca incluye privadas.

Guarda hasta 20 sesiones de 100 pestañas web normales con nombre, grupos, fijadas, ramas y mosaico. Restaura añadiendo pestañas; cada URL sigue sujeta a política. No guarda cookies, credenciales, páginas internas o privadas. La hibernación destruye el contenido de una pestaña inactiva sin audio ni mosaico; se recarga al volver. La recarga periódica (30 segundos a 30 minutos) solo actúa en pestañas normales cargadas, no hibernadas; intervalos temporales, no restaurados al reiniciar. Puede perder cambios sin guardar del sitio: actívala solo cuando proceda.

## Contraseñas y cuentas

Exporta un CSV desde cada perfil del navegador de origen. En Contraseñas, crea la bóveda, elige el archivo y asigna una etiqueta de perfil. Revisa cantidad y duplicados antes de importar. No se inspeccionan otras carpetas ni se extraen secretos del sistema de otro navegador. CSV máximo 5 MB / 2000 registros; bóveda máxima 4 MB. El CSV de origen contiene texto sin cifrar: protégelo y retíralo cuando ya no lo necesites.

El modo sistema usa safeStorage asíncrono; falla si no hay almacén cifrado y rechaza Linux basic_text/unknown. Las copias de ese modo están ligadas al almacén del sistema. El modo frase usa scrypt N=32768/r=8/p=1 y AES-256-GCM con sal/IV aleatorios. No hay recuperación de frase ni sincronización. Solo se exporta el archivo cifrado; esta versión no ofrece importar copias de bóveda cifrada. No sobrescribe una bóveda ilegible. Bloqueo manual, por cinco minutos de inactividad y al abrir/activar privada o empezar a compartir; la memoria JavaScript no ofrece garantía de borrado físico de cadenas. Revelar dura 30 segundos; copiar limpia el portapapeles a los 30 segundos si sigue igual (otros gestores podrían conservarlo).

Rellenar exige acción explícita, origen HTTPS exacto, un único campo de contraseña visible y destino del formulario del mismo origen. No envía el formulario. La página y sus scripts pueden leer cualquier contraseña que introduzcas en ella. No actúa en marcos, HTTP, privadas, Tor ni durante compartir. Los perfiles de Siam mantienen bóvedas separadas.

Cuentas y perfiles abre las páginas oficiales de Google, Microsoft, GitHub, Proton y Google Calendar en sesiones normales. Es acceso al proveedor, no autenticación propia de Siam. Google y otros pueden bloquear Electron; no se falsifica el agente de usuario para eludirlo. Correo es un panel web, calendario es local con ICS y RSS se actualiza manualmente. No hay bandeja IMAP/SMTP unificada ni servicio OAuth/sync propio.

## Extensiones

Elige una carpeta desempaquetada de confianza, revisa código, orígenes y SHA-256, confirma instalación. Se copian los bytes revisados a un directorio privado y se recargan las páginas normales (pueden perder cambios sin guardar). Máximo cuatro extensiones, 8 MB / 256 archivos cada una, sin enlaces simbólicos ni ejecutables. Al iniciar se verifica la huella; archivos modificados quedan bloqueados. El ZIP exportado contiene la extensión revisada, sin datos de navegación o storage. Si tienes un ZIP, debes extraerlo primero y seleccionar la carpeta.

Solo Manifest V3 con scripts/CSS de contenido en mundo aislado y permiso storage opcional, solo marco principal y páginas HTTP(S). Sin service workers, background, APIs privilegiadas, XPI Firefox ni instalación directa desde las tiendas. Las extensiones autorizadas pueden leer/modificar las páginas de los orígenes que aceptes, incluidos formularios; instala solo código que confíes. Nunca se cargan en la interfaz o en privadas/Tor. Los mods visuales Chrome/Firefox/Opera GX se convierten mediante el importador existente: datos visuales/audio compatibles, sin ejecutar código del mod. No es compatibilidad binaria completa con los navegadores de referencia.

## Compartir con permiso

Abre una web normal → Compartir → pestaña o navegador → puerto 0 (automático) o 1024–65535. Por defecto escucha solo en 127.0.0.1. LAN debe marcarse expresamente; no configura router, puertos públicos o cortafuegos ni crea túneles. Sesión de 15 minutos, HTTPS TLS 1.2+, certificado RSA-2048 temporal y enlace con token aleatorio. El token va en el fragmento del enlace, se retira del historial del cliente y se transmite en Authorization; no lo publiques.

Entrega enlace y huella SHA-256 por un canal de confianza. El receptor debe comparar el certificado exacto antes de aceptarlo. No desactives TLS globalmente. Compartir muestra capturas JPEG periódicas, no transmite audio ni WebRTC. Puedes solicitar texto/clic/rueda/teclas simples si el propietario lo habilitó; **cada acción necesita aprobación local individual**, caduca y se consume una sola vez. Cambiar documento, pestaña activa o disposición revoca el contexto del control. No hay control de barra URL, configuración, bóveda, permisos, extensiones o autorizaciones de agentes. Al abrir paneles se pausa la captura y el control. No hay acceso desatendido.

No se comparten privadas/Tor. Compartir navegador entero exige cerrar todas las privadas, incluidas las del mosaico, para no revelar títulos ni contenido. Solo vista tampoco equivale a navegación anónima: el receptor ve los datos que muestras en una página normal. Detener revoca enlace, solicitudes y servidor. No se inicia ningún puerto al arrancar Siam.

## Empresa, agentes y fuentes

`npm run siam -- https://example.com --gamer --policy=/ruta/policy.json` inicia el escritorio desde el repositorio (ejecuta `npm run build` primero). Para una aplicación instalada, usa `SIAM_EXECUTABLE=/ruta/al/ejecutable node cli/siam.mjs URL` o llama al binario directamente con `--siam-url=URL`, `--siam-gamer`, `--siam-policy=/ruta/policy.json`. `npm run terminal -- URL` sigue siendo el lector sin ejecutar JavaScript. La CLI usa argumentos estructurados, sin shell. Una segunda invocación con URL abre una nueva pestaña en la instancia del mismo perfil.

Ejemplo de política administrada:

```json
{
  "version": 1,
  "allowedOrigins": ["https://example.com"],
  "settings": { "blockTrackers": true, "historyDays": 0 },
  "downloads": false,
  "features": { "sharing": false, "extensions": false, "passwords": true, "agents": true }
}
```

Si hay política, los permisos nuevos faltantes equivalen a false. Un archivo inválido bloquea navegación según el comportamiento previo. Esto es una política de aplicación local, no MDM ni defensa contra un administrador del sistema capaz de sustituir archivos. No hay EDR/DLP, auditoría remota o promesa de seguridad empresarial certificada.

Pausar agentes revoca propuestas pendientes. Leer requiere aprobación de un solo uso vinculada a pestaña, URL y época del documento, y el resultado local se limita a 6000 caracteres. No concede acceso remoto por puerto ni ejecución de comandos. El registro conserva tipo/alcance/resultado, no contenido. Comprobar fuente recupera explícitamente hasta 2 MB de HTML/texto y muestra URL final, origen, HTTPS, estado, hora y SHA-256. Revalida redirecciones y política; no envía el contenido a una IA y **no certifica que una afirmación sea verdadera**.

## Referencias y validación

Inspiración funcional de [Vivaldi Tab Stacks](https://help.vivaldi.com/desktop/tabs/tab-stacks/) y referencias visuales aportadas por el usuario, sin copiar sus marcas como identidad de Siam. Consultas públicas de X sin resultados; Pinterest devolvió referencias de búsqueda pero bloqueó su lectura, por lo que no se atribuyen diseños nuevos a publicaciones no verificadas. API: [Electron Extensions](https://www.electronjs.org/docs/latest/api/extensions), [safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage).

Pruebas unitarias de árbol/sesiones, cifrado y fallos de almacenamiento, snapshots y manipulación de extensiones, protocolo TLS autenticado/orígenes/replay/aprobación, política, pausa de agentes y procedencia. Prueba Electron de importación cifrada real, inyección de extensión con puente ausente, lectura aprobada, sesiones/pins e imagen JPEG por enlace temporal. Todas se exigen en Actions; las pruebas nativas nuevas también se ejecutan sobre los paquetes, además de las suites previas.

Alfa sin firma digital ni notarización; necesita validación adicional en hardware real y no reemplaza un navegador auditado para datos críticos. Los límites de CPU/RAM por pestaña, sincronización online, tienda universal de extensiones y VPN propia gratuita no se presentan como implementados. WARP/Tor y bloqueo de anuncios conservan sus controles y límites documentados.
