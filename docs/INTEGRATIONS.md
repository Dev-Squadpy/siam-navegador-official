# Personalización, importación y Molly

Implementación revisada el 5 de noviembre de 2026. Las funciones nuevas conservan el motor Electron/Chromium y las herramientas de medios e investigación existentes.

[Ver capturas de la interfaz actual](screenshots/README.md).

## Personalización

En **Personalizar inicio → Inicio, columna y widgets**:

- Agenda, tareas, notas, recientes y herramientas son opcionales. El inicio nuevo muestra solo accesos; no se borran los datos al ocultar widgets.
- Los accesos se agrupan sin un rectángulo exterior. La separación se regula entre 0 y 24 px.
- La columna permite 180–420 px, arrastre del borde, ajuste por teclado, solo iconos o un borde que se expande con un clic.
- Página, columna, bordes y widgets admiten tema, colores, degradados, degradados animados e imágenes/GIF locales. Cada archivo nuevo admite hasta 500 KB y 8192 px; no se aceptan SVG ni direcciones remotas como fondos.
- Los widgets tienen opacidad independiente. Las animaciones de degradados se detienen con movimiento reducido; los GIF de las superficies nuevas se convierten a una imagen estática cuando se desactivan las animaciones o el sistema pide movimiento reducido.
- Los temas JSON contienen apariencia validada. No pueden cambiar DNS, permisos, claves API ni ejecutar JavaScript.

**Sonidos** permite WAV, MP3 y OGG propios de hasta 250 KB y 5 segundos, por evento o compartidos. Cargar un efecto activa un paquete si estaba apagado. Los eventos incluyen teclas, clics, cambio de pestaña, avisos de Siam y entrada/foco de ventana. En las páginas de escritorio se transmite únicamente el tipo de evento de teclado, nunca la tecla ni su contenido. Los avisos del navegador no equivalen a interceptar las notificaciones de todas las páginas.

## Espacios y ventanas

El selector de la columna abre los espacios disponibles y permite administrarlos. Cada perfil de escritorio tiene preferencias, SQLite de Molly, cookies, historial y bóveda separados. Al crear un espacio se puede copiar solo la apariencia o comenzar con otra; no se copian contraseñas, cookies ni documentos.

En la web se usan almacenes de Siam separados y un identificador de espacio en la URL. Las cookies de los sitios externos siguen perteneciendo al navegador anfitrión; para aislamiento de navegación real se necesita escritorio. Las sesiones de Molly web también se separan por espacio mediante cookies HttpOnly y tokens de origen.

## Importación al instalar o después

El instalador abre la misma aplicación: **Importar datos** está disponible desde el inicio, el menú y el selector de espacio. No se leen perfiles al arrancar ni se importan datos automáticamente.

1. Detecta perfiles de Chrome, Chromium, Edge, Brave, Vivaldi, Opera o Firefox. También puedes elegir una carpeta explícitamente.
2. Marca uno, varios o todos los perfiles y elige marcadores e historial.
3. Para contraseñas, crea/desbloquea la bóveda y agrega uno o varios CSV exportados desde el navegador de origen. Pon un nombre de origen distinto a cada CSV si pertenecen a perfiles diferentes.
4. Revisa los elementos, filtra, marca/desmarca filas y confirma la selección.

Los archivos Chromium de marcadores y las bases SQLite de historial se abren en modo de solo lectura. Se leen como máximo 5000 marcadores y 2000 entradas de historial por perfil. Firefox usa `places.sqlite`. Si otro navegador bloquea su base, ciérralo y repite. No se descifran `Login Data`, DPAPI, cifrado vinculado a aplicación ni el almacén de Firefox; las contraseñas requieren exportación autorizada. La revisión muestra usuario y origen, nunca la contraseña, y caduca a los diez minutos. Al aplicar, las contraseñas van a la bóveda cifrada existente.

Importar historial requiere consentimiento y activa hasta 90 días si estaba desactivado; si ya tenía plazo se conserva. Los registros que exceden ese plazo se descartan. Los marcadores se combinan por dirección y carpeta.

La web admite selección de marcadores exportados como HTML y de historial como JSON (`url`, `title`, `visitedAt` en milisegundos, o `Browser History` con `time_usec`). Los archivos se analizan en el cliente. La detección de perfiles y la bóveda se realizan en escritorio.

## Molly: motores independientes

**Molly → Motores** configura hasta ocho motores:

| Motor               | URL base habitual                     | API utilizada                  |
| ------------------- | ------------------------------------- | ------------------------------ |
| OmniRoute           | `http://127.0.0.1:20128/v1`           | `/chat/completions`, `/models` |
| GPT4Free            | `http://127.0.0.1:1337/v1`            | `/chat/completions`, `/models` |
| Ollama              | `http://127.0.0.1:11434`              | `/api/chat`, `/api/tags`       |
| Otra API compatible | HTTPS del proveedor, con su ruta base | `/chat/completions`, `/models` |

Las direcciones y modelos se editan; los servicios no vienen embebidos ni se instalan al conectar. El puerto de GPT4Free depende de cómo lo inicies: su README actual usa también 8080. Sigue la documentación del servicio y adapta la URL; no supongas que `g4f api` o un proveedor concreto siguen disponibles.

OmniRoute se instala y configura por separado con su panel; exige registrar las cuentas o claves apropiadas. Las rutas rápido, programación, menor coste y contexto largo usan `auto/fast`, `auto/coding`, `auto/cheap` y `auto/long`. GPT4Free es un motor experimental opcional. Ninguno garantiza acceso gratuito, ilimitado ni a un modelo determinado. No se rotan cuentas ni se eluden cuotas.

En automático, Molly intenta el motor preferido y hasta tres respaldos habilitados. Tras tres fallos se deja descansar ese motor un minuto. Manual usa solo el motor elegido. Los errores no incluyen cuerpos de respuesta ni claves.

Las claves API viven en RAM y se borran al cerrar el servicio; no se guardan en SQLite, temas ni `localStorage`. Hay que volver a proporcionarlas cuando corresponda. Los endpoints HTTP solo se admiten en loopback; los remotos requieren HTTPS, sin credenciales en la URL y sin redirecciones.

Cada envío hacia motores que puedan usar servicios externos requiere habilitar el consentimiento visible. Un gateway local como OmniRoute o GPT4Free sigue pudiendo reenviar datos y no se considera procesamiento privado. El modo privado de Molly admite únicamente Ollama en loopback, sin memoria, documentos guardados ni contexto de conversaciones anteriores. En ventanas Tor el asistente permanece desactivado; sus conexiones no se mezclan con la navegación Tor.

### Memoria, páginas y propuestas

En escritorio, `molly.sqlite` pertenece al perfil y contiene configuración pública, documentos y conversaciones que se decida guardar. La memoria está apagada por defecto. Cambiar de proveedor conserva la biblioteca y las conversaciones; hay acciones para consultar, exportar documentos y eliminar datos.

La búsqueda de la biblioteca es textual, no semántica. Se pueden seleccionar hasta cuatro documentos para aportar contexto. Esto es recuperación local de referencias, no entrenamiento ni aprendizaje de pesos.

La página actual u otras pestañas se leen solo al pulsar el botón correspondiente en escritorio. Se muestra una copia revisable; se eliminan formularios, campos de entrada, scripts y elementos ocultos antes de entregarla a Molly o Scrapling. No se envían cookies, contraseñas ni perfiles de otros usuarios. Las fuentes se entregan como datos no confiables y con sus URLs. La respuesta del modelo no ejecuta herramientas. Las propuestas JSON de apariencia se validan con la misma lista permitida que los temas y requieren revisión y un botón de aplicación.

En web, `/api/molly/` requiere el servidor local, loopback, Origin exacto, token CSRF y cookie HttpOnly por espacio. Usa SQLite en memoria: dura mientras el servidor conserve la sesión; exporta los documentos importantes. Para alojarlo públicamente haría falta añadir autenticación de usuarios y una política de destinos antes de exponer estas rutas.

## Scrapling local

El adaptador usa **Scrapling 0.5.1** como parser de copias de HTML. CSS, XPath, Markdown, JSON, CSV y guardado en biblioteca están conectados. No arranca otro Chromium, no sigue enlaces ni evita bloqueos o CAPTCHA. El CSV neutraliza fórmulas al abrirlo en hojas de cálculo.

```bash
python3 -m venv .venv-extraction
.venv-extraction/bin/python -m pip install -r requirements-extraction.txt
SIAM_PYTHON="$PWD/.venv-extraction/bin/python" npm run dev
```

En PowerShell:

```powershell
py -m venv .venv-extraction
.venv-extraction\Scripts\python.exe -m pip install -r requirements-extraction.txt
$env:SIAM_PYTHON = (Resolve-Path .venv-extraction\Scripts\python.exe).Path
npm start
```

`SIAM_PYTHON` selecciona un ejecutable local; nunca se ejecuta una cadena de shell suministrada por una página. El proceso recibe HTML por entrada estándar, tiene límites de tamaño y 15 segundos de ejecución. El parser no realiza peticiones de red. Si no está instalado, la interfaz indica el requisito y las demás herramientas siguen disponibles.

## Privacidad y utilidades

Entropy Shield se usa como referencia de separación de sesiones y fallo cerrado, no como cortafuegos integrado. El código de ese proyecto depende de Linux/systemd/nftables; Siam no cambia el cortafuegos del equipo ni se atribuye ese aislamiento del sistema en Windows.

El modo Tor existente configura SOCKS por sesión, resolución remota, bloqueo de QUIC y WebRTC UDP y verificación de salida con `check.torproject.org`. Los errores del proxy no activan una conexión directa. **Protección → Red y aislamiento** muestra la configuración real de la página y permite DNS sobre HTTPS estricto con Cloudflare o Quad9 para navegación normal. El diagnóstico no demuestra por sí solo ausencia de todas las fugas ni resistencia a huellas digitales equivalente a Tor Browser.

**Herramientas → Utilidades locales** añade SHA-256 de archivos, filtro de líneas de texto, JSON, codificación URL y comparación por número de línea, sin shell ni subida de archivos. Las consultas DNS/RDAP/TLS y la investigación ya existentes siguen en sus propios paneles.

## Fuentes revisadas y licencias

- [GPT4Free](https://github.com/xtekky/gpt4free): README y entrada CLI; GPLv3. Se conecta como servicio independiente, sin distribuir su código dentro de Siam.
- [Scrapling](https://github.com/D4Vinci/Scrapling): README y parser instalado 0.5.1; BSD-3-Clause. Requisito Python separado, no incluido en el instalador actual.
- [OmniRoute](https://github.com/cheaper-inference/OmniRoute): README, endpoints y modo headless; MIT. Servicio independiente con sus propias condiciones de proveedor.
- [Entropy Shield](https://github.com/berk-kucuk/entropy-shield): README, requisitos Linux y arquitectura de aislamiento; MIT. Referencia arquitectónica, sin copiar ni ejecutar su daemon privilegiado.

## Validación

```bash
SIAM_PYTHON=/ruta/a/python-con-scrapling npm test
SIAM_PYTHON=/ruta/a/python-con-scrapling npm run test:customization
SIAM_PYTHON=/ruta/a/python-con-scrapling npm run test:desktop:integrations
```

Las pruebas de IA usan un servidor de proveedor controlado y expresamente identificado como fixture: verifican protocolo, consentimiento, respaldo, memoria e aislamiento; no demuestran disponibilidad de proveedores gratuitos en Internet. La extracción se prueba contra Scrapling instalado. Las bases de otros navegadores usadas en pruebas son fixtures SQLite/JSON creados temporalmente, no datos personales.
