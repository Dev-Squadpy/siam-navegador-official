# Bloqueo de anuncios y rastreadores

Siam usa `@ghostery/adblocker` con EasyList para publicidad y EasyPrivacy para rastreo. Ambas listas se incluyen localmente con atribución y licencia CC BY-SA 3.0; el motor conserva su licencia MPL 2.0. No son un servicio remoto de análisis de navegación.

## Comportamiento

- Activado por defecto. Al arrancar se comprueban ambos SHA-256 y se compilan reglas de red, tipos de recurso, restricciones por dominio y excepciones.
- En el documento principal se aplica CSS de ocultación generado por el motor. Siam inspecciona hasta 4000 elementos al cargar el documento, limita a 256 clases por elemento y descarta clases/ids de 512 caracteres o más antes de transferirlos al proceso principal para seleccionar reglas genéricas; no envía esos datos a ningún proveedor. El CSS también afecta a elementos añadidos después que coincidan con los selectores ya seleccionados. No hay observador continuo para clases nuevas.
- No se ejecutan scriptlets de las listas, reglas extendidas ni reescritura de HTML/CSP. No se añaden scripts de terceros al navegador. La extracción fija de clases/ids pertenece a Siam, no a las listas, y se ejecuta en un mundo JavaScript aislado de los objetos y funciones de la página.
- El escudo abre **Protección**. **Desactivar bloqueo en este sitio** aplica al origen exacto y recarga sus pestañas. El bloqueo global y los cambios de modo también recrean las vistas, para retirar CSS anterior y detener usos activos.
- Las pestañas privadas no heredan excepciones normales; sus excepciones se eliminan al cerrar. Restablecer borra ambas clases de excepción.
- El modo ligero mantiene sus restricciones aunque se exceptúe el sitio o se desactive el bloqueo.
- El contador mide solicitudes canceladas; no cuenta elementos CSS ni inventa ahorro de datos o tiempo. No aparece como tarjeta en el inicio.
- Si una lista falta, está dañada o es incompleta, se muestra el respaldo básico. Ese estado no se presenta como EasyList/EasyPrivacy completos.

No se garantiza bloquear toda publicidad, rastreo o anuncios de vídeo. No hay resolución CNAME propia ni todas las funciones de uBlock Origin o Ghostery. Las excepciones de las listas se respetan; EasyList, por ejemplo, exceptúa la ocultación genérica en `127.0.0.1` y `localhost`. Los subframes reciben bloqueo de red, pero esta versión solo inserta CSS en el documento principal. Desactiva el bloqueo por sitio ante un falso positivo.

## Actualizar listas

`manifest.json` registra EasyPrivacy y `manifest-easylist.json` registra EasyList: fuente HTTPS, commit inmutable, versión, atribución, licencia y SHA-256. `.gitattributes` conserva sus bytes también en Windows. Los hashes son comprobaciones de integridad, no firmas de distribución.

No se descargan listas al abrir el navegador. Un mantenedor revisa el commit upstream y publica una nueva versión de Siam:

```sh
git ls-remote https://github.com/easylist/easylist.git refs/heads/gh-pages
npm run filters:update -- SHA_COMPLETO easyprivacy
npm run filters:update -- SHA_COMPLETO easylist
npm test
npm run build
npm run test:desktop
npm run licenses
npm run package:dir
npm run test:package
```

La descarga solo admite esos dos nombres y un SHA completo de `raw.githubusercontent.com`, sin redirecciones, con límite de 3 MB por lista y 30 segundos. Comprueba encabezado, título, versión y número de reglas y rechaza downgrades. Se preparan ambos archivos antes de reemplazarlos; un desacuerdo tras un cierre abrupto se detecta al arrancar. En esta nube conserva el proxy y TLS con `NODE_USE_ENV_PROXY=1`.

Las pruebas cubren solicitudes de anuncios/rastreadores sobre servidores locales, CSS que oculta un anuncio conservando el contenido y scripts legítimos, excepciones, restablecimiento, aislamiento privado y retirada de CSS al desactivar. Las pruebas de núcleo verifican listas corruptas, límites de dominio, tipos de recurso, consultas de terceros y que el CSS no ejecute scriptlets. El paquete debe cargar las dos listas completas.
