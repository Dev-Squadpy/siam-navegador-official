# Siam

[Web y demostración](https://dev-squadpy.github.io/siam-navegador-web/) · [Guías](docs/README.md) · [Novedades](docs/RELEASE-0.35.1.md) · [Cambios](CHANGELOG.md)

Siam es un navegador de código abierto para Windows y Android. Personaliza tu espacio y usa la isla flotante para controlar música, consultar tareas o convertir unidades sin dejar la página.

Siam usa [Rust y WebAssembly](native/siam-runtime/README.md) para fechas, conversiones, prioridades de la isla y suspensión de pestañas.

El lanzador de perfiles (`npm run siam`), el servidor MCP y las herramientas de compilación de filtros y sumas están escritos en Rust. El navegador sigue usando Electron, React y Android WebView. Para trabajar con los módulos nativos instala Rust estable y Cargo, ejecuta `npm run test:rust` y consulta la [guía de distribución](docs/DISTRIBUTION.md).

## Órbita · Vista previa para desarrollo

En **Inicio → Resumen → Órbita** puedes combinar tarjetas y cambiar el orden, el ancho, el acabado, los bordes y el color de cada una. En **Personalizar → Barras e islas → Una mano** se agrupan el buscador inferior y el botón lateral. [Guía de la versión de prueba](docs/RELEASE-0.36.md).

## Siam 0.35.1 · Beta

[Windows x64 · ZIP](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/Siam-0.35.1-windows.zip) · [Android · APK](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/Siam-0.35.1-android.apk) · [Código fuente](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/Siam-0.35.1-source.zip) · [SHA-256](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/SHA256SUMS.txt)

### Tu nueva pestaña

Pulsa **Widgets** junto a Personalizar. En **Resumen de inicio**, activa Esta semana, Tareas completadas, Bloqueos por sesión o Última nota. Pulsa **Resumen** para cambiar de colección o añadir Próxima cita, Ritmo del día y Lista rápida. Puedes crear y completar tareas sin salir del inicio. El resumen se guarda por perfil, se oculta en privado y sigue funcionando con la isla apagada. En **Widget Studio** puedes buscar entre los 77 widgets y cambiar su distribución. Las tarjetas de Studio se pueden arrastrar y ampliar.

### Extensiones para Android

En un perfil normal abre **Extensiones de Android**. Elige un ZIP o un XPI sin firmar, revisa los dominios y confirma la instalación. Puedes tener hasta cuatro paquetes y activar, desactivar o quitar cada uno. Vuelve a abrir la página para aplicar los cambios. El modo privado y el modo de software libre excluyen estos paquetes.

- Estilos de lectura de Manifest V2 o V3 con un bloque CSS para sitios HTTPS específicos.
- Filtros estáticos de Manifest V3 con reglas de bloqueo por `requestDomains`. Se aplican a subrecursos HTTP y HTTPS que WebView entrega al filtro, incluidos los subdominios. Las navegaciones principales quedan fuera.
- Los paquetes no se actualizan solos. Se rechazan los scripts, las acciones en segundo plano, las redirecciones y los permisos adicionales. La compatibilidad con extensiones de escritorio es parcial.

### Distribución

El APK usa la firma beta. Los ejecutables de Windows llevan una firma autofirmada que Windows puede marcar como desconocida. Comprueba las sumas antes de abrir los archivos. El motor sigue usando Electron, React y Android WebView. Rust calcula la posición semanal, los porcentajes de tareas y la reordenación de tarjetas.

### Isla y navegación

Abre **Dock → Resumen** para ver la semana, las tareas y la actividad. Toca la matriz de puntos para cambiar entre día, mes y año. Elige Menta, Atardecer o Grafito en los ajustes de la isla. En Android puedes mantener pulsado el botón junto a la dirección para cambiarlo y deslizar desde Atrás para consultar pestañas.

- Perplexity se puede elegir como buscador. Las búsquedas que envíes a ese motor se procesan en su servicio.
- Siam usa Rust para reconocer parámetros publicitarios en enlaces directos y calcular el progreso del calendario. El escudo de escritorio permite bloquear solicitudes de tipo ping y enviar la cabecera Sec-GPC de forma opcional.
- En escritorio, importa extensiones de contenido compatibles desde perfiles Chromium o paquetes locales. Revisa los permisos antes de importar cada paquete.
- La conexión de Windows necesita el cliente WARP configurado. Android abre los ajustes de VPN del dispositivo y muestra el estado comunicado por el sistema.

## Siam 0.35.0 · Beta · Dock y 12 calculadoras en Rust

[Windows x64 · ZIP](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.0/Siam-0.35.0-windows.zip) · [Android beta · APK](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.0/Siam-0.35.0-android.apk) · [Código fuente](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.0/Siam-0.35.0-source.zip) · [SHA-256](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.0/SHA256SUMS.txt) · [Crear y compartir tableros](community/README.md)

Windows usa una firma de prueba autofirmada y Android conserva la clave beta. El bloqueador de escritorio carga un índice preparado al compilar. En Windows puedes elegir perfiles con `siam-launch.exe` y utilizar el servidor opcional [MCP en Rust](native/siam-mcp/README.md). [Mediciones, firma y límites](docs/RELEASE-0.35.md).

En Inicio abre **Studio**. Explora diseños en Store, configura un tablero en Creator o inicia hasta tres tareas independientes en Agent Lab. Pulsa la cápsula con la ventana cerrada para cambiar de widget o revisar los agentes. En Android abre **Store → Isla al salir de Siam** y concede el permiso de superposición. [Guía y límites por plataforma](docs/RELEASE-0.31.md).

En la isla abre **Dock**, elige un widget y usa la chincheta. Se pueden fijar hasta seis. El menú incluye conversión multimedia, agenda, descargas y los primeros ocho marcadores web. En Inicio puedes elegir Lectura, Viaje o Trabajo durante la configuración. En Studio → Creator revisa el JSON y usa **Proponer diseño en GitHub** para enviar un borrador a revisión.

## Isla flotante · 77 widgets

El panel reúne 66 tarjetas de Studio y 11 widgets de inicio. Usa el selector o las flechas para cambiar de tarjeta. Desde **Agentes** puedes consultar hasta tres trabajos de la sesión. Las herramientas que necesitan una página, un archivo o un permiso pueden pedirte volver a la ventana principal.

| Plataforma | Mantener la isla al cerrar                                                                                                                                                          | Detenerla                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Android    | En Inicio → Studio → Store → Isla al salir de Siam, pulsa **Activar isla** y permite la superposición. Toca la hora para expandir la isla y mantenla pulsada para cambiar de borde. | Pulsa **Detener** en la notificación del servicio. |
| Windows    | En Personalizar → Barras e islas, activa la isla sobre otras ventanas y la opción de mantenerla al cerrar.                                                                          | Elige **Salir de Siam** en la bandeja.             |

La isla y los agentes necesitan que el proceso siga activo. Forzar la detención de Android o finalizar Siam en Windows interrumpe la sesión. Las integraciones dependen del sistema, los permisos y los servicios disponibles.

En la rama de desarrollo puedes crear tareas, eventos de 30 minutos, hábitos y notas directamente en la isla. El widget Letras acepta audio y archivos LRC locales. El selector del sistema puede abrirse aunque la ventana principal esté cerrada.

[Prueba de acciones en Android 15](https://github.com/Dev-Squadpy/siam-navegador-official/actions/runs/52310695931) · La prueba compila el APK de la rama, retira la actividad principal y comprueba operaciones y destinos. Usa un servidor de prueba compatible con la API de Ollama y eventos sintéticos de navegación. No evalúa la calidad de un modelo. Consulta el detalle en [las pruebas de la isla](tests/android-island/).

[Prueba en Android 15](https://github.com/Dev-Squadpy/siam-navegador-official/actions/runs/52773589887) · En un emulador, la actividad se cerró y el servicio mostró las 77 tarjetas. El temporizador conservó su estado al contraer y abrir la isla. La prueba usa una firma temporal de instrumentación y no comprueba cada servicio externo.

## Widget Studio · 66 tarjetas

Consulta el uso de memoria, organiza tus proyectos y revisa incidencias de GitHub desde la nueva pestaña. Los datos de GitHub y Hacker News se consultan bajo demanda. Las funciones de IA local requieren Ollama y un modelo instalado.

En **Personalizar → Widgets**, elige tarjetas individuales o una de las seis colecciones. Aplicar una colección sustituye la selección. Arrastra las 66 tarjetas de Studio desde el tirador, cambia su ancho o usa las flechas para moverlas. Las tarjetas de estudio, el dibujo, el temporizador de proyecto, el color y los fragmentos se guardan localmente en el perfil. Evita guardar secretos en estos widgets. La galería dura una sesión. Studio se oculta en privado.

En **Personalizar → Barras e islas** de Windows, activa la isla sobre otras ventanas y elige mantenerla al cerrar la ventana. La bóveda se bloquea y las pestañas siguen abiertas. Usa la bandeja para volver o salir por completo. Se excluyen las sesiones privadas, administradas, compartidas o con Tor. Como alternativa al servicio de Android, abre la isla y toca **Hacer flotante** para ver reloj, batería y un temporizador independiente de 25 minutos en dispositivos con Imagen en imagen.

En Windows, el asistente inicial permite importar CSV y exportar una copia cifrada de toda la bóveda o de un perfil de origen. Las copias protegidas por el sistema dependen de su almacén original. Para traer contraseñas de otro navegador, utiliza su función de exportación y elimina el CSV tras la importación.

La tienda local ofrece cuatro estilos HTTPS con revisión de permisos. También puedes revisar carpetas, ZIP o XPI sin firma con un manifiesto en la raíz. Se admiten extensiones de contenido Manifest V3 compatibles con Electron y algunos estilos V2 de Firefox con metadatos Gecko. No hay instalación directa desde tiendas externas. El límite actual es de cuatro extensiones por espacio.

## Versión anterior · Siam 0.29.0 · Windows y Android

[Windows x64 · ZIP](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/Siam-0.29.0-windows.zip) · [Android 0.29.0 · APK](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/Siam-0.29.0-android.apk) · [Código fuente](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/Siam-0.29.0-source.zip) · [SHA-256](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/SHA256SUMS.txt)

![Isla de Siam con accesos a reconocimiento, transcripción, cálculo y conversión](docs/screenshots/isla-0.28.png)

- **Letras automáticas**. En la isla, abre Música para activar o desactivar la consulta. Cuando una página compatible reproduce música, Siam envía a LRCLIB el título y el artista, sin adjuntar audio ni la URL. Las líneas siguen el tiempo del reproductor cuando hay letra sincronizada. En Android se usa la página visible y se toca la letra para cambiar la preferencia. Se excluyen las pestañas privadas.
- **Reconocer** compara fragmentos con hasta 12 pistas que añadas durante la sesión. La búsqueda opcional con AudD requiere una clave propia y envía hasta 12 segundos de audio. Buscar letras consulta LRCLIB con los datos de la canción.
- **Transcribir** procesa notas de voz en el dispositivo. Revisa el texto antes de guardarlo.
- **Convertir** abre la calculadora con unidades. Para multimedia selecciona **Convertir archivos**.
- **Personalizar** ofrece 500 fuentes locales, fondos por zona y modos de isla, notch y mascota.

## Novedades de 0.27

Calendario diario, semanal y mensual con agenda y tareas, clima por horas, isla flotante, conversión desde Apps, fondos del buscador y 500 familias locales. Personalizar → Fuentes permite elegir por zona.

## Novedades de 0.26

- Elige isla o notch en **Personalizar → Barras e islas**. Configura tamaño, fondo y actividades.
- La isla de Android flota sobre la página. En Windows puedes mostrar una barra al cambiar de ventana.

## Novedades de 0.25

- **Isla → Panel** reúne diez utilidades, desde los relojes y el cronómetro hasta el registro manual de lectura.
- **Ajustes** agrupa los cambios de barra, posición, movimiento y modo simple al abrir.

## Novedades de 0.24

- En **Personalizar → Barras e islas** puedes elegir **Lateral derecha** y fondos locales de hasta 8 MB.
- Abre **Útiles** para buscar entre 71 operaciones locales. En **Apps** están las notas, la agenda y el clima.
- Consulta una semana o un día de la agenda, busca notas y cambia entre °C y °F.

## Novedades de 0.23

- En **Personalizar → Barras e islas** elige Tinta, Aurora o Marfil, cambia la letra y usa imágenes o GIF independientes para la barra y la isla.
- La cápsula de Android muestra el progreso de la última descarga de la página y alterna con el temporizador. El fondo se procesa localmente y se pausa al salir.

## Novedades de 0.22

- La isla está visible de forma predeterminada en perfiles nuevos y sigue disponible al abrir páginas. En Windows puedes usar ambas islas. Android muestra una cápsula nativa durante la navegación.
- **IA** abre el asistente configurado desde la isla sin enviar la página actual. En Android, si está seleccionado Molly, aparece un selector para abrir un asistente web.
- Abre notas, descargas, pestañas y privacidad desde la isla de Windows. En las páginas Android puedes abrir la IA, consultar el tiempo de concentración, recargar y volver al inicio o a las pestañas.

## Novedades de 0.21

- Las islas se expanden hacia el centro con transiciones y muestran descargas, audio, concentración y agenda. Respeta el ajuste de movimiento reducido.
- Protección de privacidad ofrece accesos directos a la pestaña privada y a los permisos del sitio en Windows.
- El borrado elimina el historial local y descarta las pestañas cerradas. El panel explica el alcance de la acción en cada edición.

## Novedades de 0.20

- Edita o quita un acceso desde su menú de tres puntos. El bloque se oculta cuando está vacío y puedes ocultarlo siempre.
- Personaliza en secciones cortas. Elige los widgets, la columna, el color y grosor de los bordes, la tipografía y la foto de cada perfil.
- Activa el modo simple con islas arriba y abajo. Consulta la agenda, el temporizador y las descargas. Windows admite sesiones multimedia de aplicaciones compatibles si activas la opción.
- Elige Molly, ChatGPT, Gemini, Claude o Copilot para el botón de IA. En Windows, elige el convertidor al iniciar una descarga compatible.
- Configura el aspecto y los servicios desde el primer inicio. En Windows, selecciona datos de perfiles, contraseñas CSV y extensiones Chromium compatibles.

## Funciones conservadas

- Menú compacto con navegación rápida, filas y un nivel de submenús.
- Personalización rápida: accesos directos, tarjetas, aspecto y barras. Hoja inferior en celular.
- Servicios: Proton Mail, Calendar, Drive, Standard Notes, redes sociales y clientes oficiales.
- Hábitos con rachas, concentración y cálculo de fechas sin conexión. Calendario mensual en la agenda.
- Filtrado Android con 85.555 bloqueos de dominio y cuatro excepciones de listas locales.
- Guardado Android de ICS y copias de colecciones cifradas con el selector del sistema.

El inicio viene sin imagen de fondo y con los widgets apagados. Gestiona los accesos incluidos desde **Personalizar → Accesos rápidos**.

## Descargar e instalar

[Windows x64 · ZIP](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/Siam-0.29.0-windows.zip) · [Android 0.29.0 · APK](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/Siam-0.29.0-android.apk) · [Código fuente](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/Siam-0.29.0-source.zip) · [SHA-256](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.29.0/SHA256SUMS.txt)

[Release v0.29.0](https://github.com/Dev-Squadpy/siam-navegador-official/releases/tag/v0.29.0) · [Copia en Dropbox](https://www.dropbox.com/scl/fo/p0994sivxvquctg0tr18v/AEYbPMwGQSvBIOW8oh8mxRg?rlkey=wd7gplcu0ywvbykwv4f29sxjy&dl=0)

| Edición     | Formato                   | Uso                                                                                                  |
| ----------- | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Windows x64 | ZIP portable con Siam.exe | Extrae todo el archivo y ejecuta Siam.exe. No incluye instalador.                                    |
| Android 10+ | APK firmado               | Requiere System WebView actualizado. Siam Beta se instala aparte y no actualiza la edición anterior. |

Windows no tiene firma Authenticode. El APK verifica versión, recursos, alineación y firma. No se distribuye iOS. Linux/macOS conservan el código de escritorio, pero esta entrega no incluye sus paquetes ni pruebas físicas.

Las pruebas locales dieron 129 resultados correctos y 2 omitidos. La firma del APK se verificó con apksigner. No se probó en un teléfono físico.

## Personalizar

**Personalizar** ofrece accesos rápidos, widgets, tema y bordes, barras e islas, columna, perfil e IA, y fuentes. Abre cada sección solo cuando la necesitas. En **Fuentes** puedes abrir los catálogos y aplicar un archivo local.

Activa reloj, progreso, hábitos, concentración, clima, aplicaciones, agenda, tareas o notas desde **Widgets**. El clima se consulta al pulsar y utiliza Open-Meteo. [Fuentes de diseño y datos](docs/RELEASE-0.20.md#fuentes-de-diseño-y-datos).

**Todos los ajustes** muestra ocho categorías, cada una con su pantalla y una vuelta al inicio. Buscar ofrece accesos a secciones.

| Distribución | Opciones                               |
| ------------ | -------------------------------------- |
| Clásica      | Barra y pestañas arriba                |
| Laterales    | Izquierda/derecha, amplias o compactas |
| Inferior     | Barra abajo                            |
| Alternativas | Flotante, dock y notch                 |

En Android, la página nativa usa barra superior/inferior y variantes redondeadas; no replica toda la columna de Electron. El inicio conserva la personalización compartida.

Fondos locales por página, columna, barra, bordes, widgets y menú, con transparencia y desenfoque; también fuentes, cursor y sonidos. Ninguna imagen se activa de fábrica. [Guía de personalización, perfiles y terminal](docs/PERSONALIZACION-PERFILES.md).

## Herramientas y servicios

| Función                                       | Integración                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| Notas, tareas y agenda                        | Colecciones por espacio, calendario mensual e ICS.                                  |
| Hábitos                                       | Registro diario reversible, racha, total y últimos siete días.                      |
| Concentración                                 | Temporizador que conserva el tiempo al cambiar de pantalla; sin avisos del sistema. |
| Fechas                                        | Diferencia, suma/resta y opción lunes a viernes, sin festivos.                      |
| Proton Mail, Calendar, Drive y Standard Notes | Sus webs oficiales dentro de Siam; cada servicio autentica al usuario.              |
| Thunderbird, Proton VPN, AdAway y Streak      | Android abre el cliente instalado cuando está disponible o su web oficial.          |
| URnetwork y demás proyectos                   | Accesos oficiales desde Servicios, sin incorporar sus motores o túneles.            |
| Redes sociales                                | Sitios reales de Bluesky, Reddit, Mastodon e Instagram.                             |
| Copias cifradas                               | Marcadores, agenda, notas y hábitos en AES-256-GCM/PBKDF2 con frase del usuario.    |

Notas y agenda locales no están cifradas individualmente en reposo ni se sincronizan automáticamente con Proton. Android normal comparte cookies de Siam; escritorio separa perfiles por espacio. La transferencia propia no implementa el protocolo de RelayPony. [Investigación y alcance por proyecto](docs/GITHUB-INTEGRATIONS.md).

## VPN y bloqueo

| Edición          | Bloqueo                                                                   | VPN                                                                      |
| ---------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Escritorio       | EasyList/EasyPrivacy: red y ocultación CSS                                | Control de WARP instalado; Proton/URnetwork mediante clientes oficiales. |
| Android          | Subconjunto de dominios locales; contador/control en el menú de la página | Cliente externo con autorización del perfil VPN.                         |
| Demostración web | No puede filtrar el navegador anfitrión                                   | No puede crear ni verificar un túnel del sistema.                        |

El filtro Android no modifica hosts, no requiere root ni usa VpnService. No filtra otras apps, reglas cosméticas ni anuncios del mismo dominio. Las atribuciones de las listas se incluyen en el APK.

Abrir una app VPN no equivale a conectar o verificar el túnel. URnetwork integrado requiere backend y credenciales de cliente; no se distribuye una credencial común. Android permite una VPN activa por perfil. [Fuentes y detalles](docs/GITHUB-INTEGRATIONS.md#urnetwork-y-vpn).

## Escritorio

Se conservan pestañas, árbol, grupos, mosaico, perfiles aislados, importación selectiva de varios perfiles, contraseñas CSV hacia bóveda cifrada, CLI, herramientas de página, taller multimedia, investigación y Molly con motores intercambiables. Historial y memoria están apagados por defecto; las claves API no se guardan automáticamente.

[Perfiles](docs/IDENTITIES.md) · [Multimedia](docs/MEDIA.md) · [Investigación](docs/RESEARCH.md) · [Molly](docs/INTEGRATIONS.md) · [Privacidad](docs/PRIVACY.md)

## Desarrollar y verificar

Node.js 24. Instala con npm ci:

```sh
npm run build
npm test
npm run format:check
npm run test:ui
npm run test:customization
npm run test:desktop
npm run dist
npm run test:package
```

Java comprueba URL, recursos, limpieza privada y dominios. [Compilación Android](docs/ANDROID.md) · [Distribución y firma](docs/DISTRIBUTION.md).

Código, README y capturas en [PR #19](https://github.com/Dev-Squadpy/navegador/pull/19). La publicación de GitHub Releases es independiente de estas entregas locales. [Historial 0.17](docs/RELEASE-0.17.md).

Código bajo [MIT](LICENSE). Electron, Chromium, listas y motores multimedia conservan sus licencias; los paquetes incluyen THIRD_PARTY_NOTICES.txt. Los servicios y apps externas conservan sus propias licencias, cuentas y condiciones.
