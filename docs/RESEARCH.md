# Investigación en Siam web

Abre **Investigación** en la barra lateral o **Menú → Espacio de investigación**. Funciona en la web y en el escritorio, desde una pestaña normal. Los perfiles administrados y las ventanas Tor desactivan este espacio.

## Recorrido completo

1. Crea un proyecto con un nombre y un dominio, IP pública o URL HTTP/HTTPS.
2. Marca las herramientas que quieres ejecutar y pulsa **Consultar selección**.
3. Explora el grafo, selecciona una entidad o relación y abre su evidencia.
4. Guarda notas e identifica tus interpretaciones como hipótesis.
5. Exporta el proyecto JSON y el informe Markdown. Puedes importar una copia en otro navegador.
6. Cierra y vuelve a abrir el navegador: los proyectos permanecen en la lista local.

Las consultas solo se hacen al solicitarlas. Una respuesta fallida también conserva su fecha, método y error; no produce resultados ni relaciones ficticias.

## Herramientas y procedencia

| Herramienta       | Datos y origen                                                                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DNS               | A, AAAA, CNAME, MX, NS y TXT del resolver del sistema; PTR para IP. Si el resolver no responde, se usa DNS sobre HTTPS de Cloudflare.                                                                            |
| RDAP              | Registro público del dominio/IP, identificador, registrador, fechas, estado y servidores de nombres. Se utiliza el servicio de registro o bootstrap público. No se extraen contactos personales de registrantes. |
| Certificado HTTPS | Handshake TLS en el puerto 443 con validación del certificado y nombre del servidor; emisor, fechas, huella SHA-256 y nombres DNS.                                                                               |

No requieren claves API. Los resultados almacenan herramienta, objetivo, fuente, fecha, método, datos normalizados y evidencia legible. No se consultan bases comerciales ni se promete la cobertura de servicios como Dymo.

Cuando la conexión TLS pasa por un proxy, el resultado lo indica: el certificado observado puede pertenecer a la inspección del proxy, no al origen. Esos certificados no generan relaciones de nombres DNS atribuidas al sitio. Nunca se desactiva la validación TLS.

## Grafo e hipótesis

El grafo representa relaciones concretas: dominio → IP, dominio → servidor de nombres, dominio → certificado observado y documento → enlace. El zoom y el desplazamiento ayudan a explorar; la lista de entidades y los botones permiten usarlo con teclado.

Una IP o un servidor compartido **no demuestra propiedad común**. Las hipótesis que añades manualmente tienen líneas discontinuas y una etiqueta diferenciada. Cada relación conserva las referencias a sus evidencias. La vista gráfica muestra hasta 40 entidades simultáneamente; la lista conserva el resto, hasta el límite de 250 entidades y 400 relaciones.

Los proyectos importados señalan que su evidencia fue aportada por un archivo y no revalidada. Puedes volver a consultar el objetivo para obtener una observación actual.

## Notas, documentos y planificador

Las notas se guardan con **Guardar notas**. El lector de documentos acepta texto, HTML o Markdown de hasta 1 MB y extrae hasta 50 enlaces sin ejecutar HTML, abrir destinos ni subir el documento.

El **planificador local** convierte palabras como DNS, registro o certificado en propuestas de herramientas para el objetivo seleccionado. No es un modelo de IA: no envía el mensaje a terceros ni redacta conclusiones sin evidencia. La ejecución requiere pulsar **Ejecutar consultas propuestas**. Los contenidos consultados nunca se usan como instrucciones de ejecución.

Esta primera versión completa cubre proyectos, tres conectores, grafo, informes y planificación explícita. Los modelos de IA, mapas cartográficos, editor visual de automatizaciones y proveedores comerciales son ampliaciones posteriores; no se presentan como funciones ya conectadas.

## Guardado local y exportaciones

La web utiliza **IndexedDB**, adecuado para persistir proyectos en el navegador sin un servidor de documentos. No se ha añadido SQLite a la versión web. Cada navegador/perfil conserva sus propios proyectos. Se admiten hasta 100 proyectos, 40 consultas recientes por proyecto, 20 documentos y 100 hipótesis.

Exporta una copia JSON antes de borrar el almacenamiento del navegador o cambiar de equipo. El informe Markdown incluye fuentes, errores, notas y relaciones, diferenciando observaciones e hipótesis. Eliminar un proyecto requiere confirmación explícita y no afecta a los demás proyectos.

## Ejecutar la web

```sh
npm ci
npm run dev
```

Vite integra la API del mismo origen. `npm run preview` también incluye los conectores. Para servir la compilación con su API:

```sh
npm run build
npm run web
```

`web` escucha por defecto en `127.0.0.1:4173`. `SIAM_WEB_PORT` cambia el puerto; `SIAM_WEB_HOST` cambia la interfaz de escucha. Para un despliegue en un dominio configura, por ejemplo, `SIAM_WEB_ORIGIN=https://siam.example.org` y conserva ese Host y Origin en el proxy inverso. La comprobación de origen no es autenticación de usuarios; un despliegue multiusuario requiere su propia capa de acceso.

Un alojamiento puramente estático permite guardar proyectos y explorar datos importados, pero no ejecutar consultas DNS/TLS desde JavaScript del navegador. Para estas consultas debe estar disponible el servicio Node incluido. La web conserva su CSP de conexiones del mismo origen.

En Electron se utilizan los mismos conectores mediante IPC limitado a la ventana principal, sin exponerlos a las páginas visitadas.

## Red y límites

El motor admite solo objetivos públicos, sin credenciales, conexiones a redes privadas, puertos arbitrarios ni comandos de terminal. Hay un máximo de cuatro consultas simultáneas, 24 consultas por minuto y tiempos de espera acotados. La API web comprueba Host, Origin, token de sesión, tamaño y tipo de petición.

Las conexiones conservan el proxy del entorno. Los servicios iniciales requieren `cloudflare-dns.com`, `rdap.verisign.com`, `rdap.org` y `data.iana.org`; otros TLD pueden necesitar el servidor RDAP de su registro. TLS también necesita acceso al dominio que se investiga. Un bloqueo de red no se interpreta como ausencia de registros, caducidad de un certificado ni un hallazgo sobre el dominio.

En esta nube las consultas reales iniciales recibieron **403 por la política de red**. Se guardaron en el borrador las cuatro adiciones anteriores, conservando los presets existentes. Revisa y guarda los cambios de red en la configuración del entorno y publícalo para activarlos; guardar el borrador no modifica la instancia en ejecución.

## Validación

```sh
node --test tests/research.test.mjs
npm run test:research
```

La prueba de interfaz usa proveedores controlados identificados como fixtures. Verifica consultas, grafo y fuentes, guardado local, cierre y reapertura real de Chromium, notas, exportación/importación, planificación con ejecución explícita, documentos pasivos, accesibilidad y tamaño móvil. Esos datos de prueba no se incluyen como resultados reales en la aplicación.
