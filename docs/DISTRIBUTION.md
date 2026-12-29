# Distribución de Siam 0.15

Instala Rust estable y Cargo para generar los filtros del APK y las sumas de distribución. Ejecuta `npm run test:rust` para comparar el resultado con las listas de referencia.

La distribución alfa se prepara en runners nativos de Windows x64, Linux x64, macOS Intel y macOS Apple Silicon. La release v0.15.0 reúne nueve paquetes y un manifiesto SHA-256. Los formatos son EXE/ZIP, AppImage/DEB/tar.gz y DMG/ZIP para cada arquitectura Mac.

El flujo Publish Siam packages se inicia al integrar cambios en main. Primero prepara un borrador asociado al commit exacto; cada plataforma ejecuta las pruebas, compila su paquete y verifica sus hashes antes de adjuntarlo directamente al borrador. La publicación final exige las nueve descargas y los cuatro manifiestos. No depende del almacenamiento de artefactos de Actions, no sustituye archivos publicados y rechaza una versión con release publicada o con archivos ya adjuntos. Un borrador alfa vacío puede recuperarse para el nuevo commit. Para una versión nueva deben cambiarse package.json, package-lock.json y sus notas de versión.

Los paquetes son alfa sin firma digital ni notarización, con actualizaciones manuales. Si el repositorio es privado, las descargas requieren acceso. [Notas de la versión](RELEASE-0.15.md) · [Descargas](https://github.com/Dev-Squadpy/navegador/releases/tag/v0.15.0). El borrador histórico 0.14 se conserva sin publicarlo ni reemplazarlo.

## Componentes y servicios

Chromium y las dependencias multimedia nativas se distribuyen con la aplicación. Los paquetes conservan los recursos y licencias de sus componentes. FFmpeg tiene un respaldo incluido; yt-dlp se prepara bajo petición con verificación de integridad.

OmniRoute, GPT4Free, Ollama, Python/Scrapling, Tor y WARP requieren instalación/configuración aparte. No se incluyen claves de proveedores ni modelos locales. El worker Python de extracción se conserva fuera de ASAR para que pueda ejecutarlo el intérprete seleccionado con `SIAM_PYTHON`. [Integraciones](INTEGRATIONS.md) · [Motores multimedia](MEDIA.md).

## Compilar y empaquetar

Requisitos: Node.js 24, npm, las bibliotecas de Electron y un usuario sin privilegios de root. Usa cada sistema operativo para compilar sus instaladores; esta configuración no promete compilación cruzada.

```sh
npm ci
node node_modules/electron/install.js
npm test
npm run build
npm run test:desktop
npm run package:dir
npm run test:package
npm run dist
```

`package:dir` produce la aplicación sin instalador en `release/`. `test:package` abre el ejecutable, comprueba la interfaz, el preload, el uso de `app.asar` y los avisos legales. `dist` crea AppImage/deb/tar.gz en Linux, NSIS/zip en Windows y dmg/zip en macOS, según la arquitectura de la máquina. Los artefactos de desarrollo no deben presentarse como una distribución firmada.

En la nube con el directorio personal de solo lectura, reutiliza el Electron ya instalado y verificado:

```sh
export XDG_CACHE_HOME=/workspace/.cache
export ELECTRON_BUILDER_CACHE=/workspace/.electron-builder-cache
npm run package:dir -- --config.electronDist=node_modules/electron/dist
npm run test:package
# Archivo portable de desarrollo, sin firma:
node node_modules/electron-builder/cli.js --linux tar.gz --publish never --config.electronDist=node_modules/electron/dist
node scripts/checksums.mjs
```

No desactives la validación TLS, los checksums de descarga ni el sandbox de Electron. No ejecutes `dist` con una identidad de firma de producción en una máquina no confiable.

## Licencias y datos

`npm run licenses` recopila el texto de las licencias de las dependencias de producción y falla si falta alguno. `saxes@6.0.0` no incorpora su licencia al paquete npm; se conserva el texto original de <https://raw.githubusercontent.com/lddubeau/saxes/v6.0.0/LICENSE> en `docs/licenses/saxes-6.0.0.txt`. Revisar esa copia al actualizar la dependencia. Electron Builder conserva `LICENSE.electron.txt` y `LICENSES.chromium.html` de la distribución de Electron. EasyList, EasyPrivacy y sus manifiestos se incluyen en `app.asar`; su atribución y licencia CC BY-SA 3.0 se incorporan también a los avisos. La prueba del paquete comprueba que ambas listas completas estén cargadas. La aplicación incluye además `resources/SIAM_LICENSE.txt` y `resources/THIRD_PARTY_NOTICES.txt`.

La aplicación empaquetada usa el directorio de datos que Electron asigna al usuario, fuera del instalador. El desarrollo conserva `.bruma-profile/`. `BRUMA_DATA_DIR` selecciona un perfil distinto; la aplicación impide abrir simultáneamente dos procesos sobre el mismo perfil. El instalador NSIS no borra el perfil al desinstalar. Los datos de perfiles de desarrollo no se incorporan al paquete. Si el perfil no se puede leer o usa una versión futura, Siam muestra un aviso y no lo sobrescribe; conserva una copia antes de repararlo.

## Firma de una versión

El workflow manual `Build signed installers` no se ejecuta al hacer push y no publica una release automáticamente. Genera artefactos de GitHub Actions que deben revisarse antes de distribuirlos.

Configura el entorno GitHub `distribution-signing` con revisores obligatorios y los secretos correspondientes. No pongas valores en archivos ni en el chat:

| Plataforma | Requisitos                                                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows    | `WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD`: identidad de firma Authenticode compatible con Electron Builder. Adaptar el proveedor si la organización usa firma remota o hardware. |
| macOS      | `MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`: identidad Developer ID y notarización Apple.                              |
| Todas      | `RELEASE_GPG_PRIVATE_KEY`, `RELEASE_GPG_PASSPHRASE`: firma separada de `SHA256SUMS`; comunicar la clave pública y verificar su huella por un canal independiente.             |

Los trabajos de Windows/macOS usan `forceCodeSigning=true` y fallan si no pueden firmar. macOS mantiene hardened runtime y usa la notarización integrada de Electron Builder con las credenciales Apple. Linux se distribuye con la firma separada del manifiesto SHA-256; no se afirma que el paquete deb tenga una firma interna. El workflow exige la clave GPG y verifica la firma que genera.

Después de descargar un lote de artefactos, verifica la huella de la clave pública antes de importarla, y luego:

```sh
gpg --verify SHA256SUMS.asc SHA256SUMS
sha256sum -c SHA256SUMS
```

No basta con comprobar un checksum descargado del mismo lugar: la firma y la identidad del firmante son necesarias. Antes de publicar una release, revisa las pruebas de las tres plataformas, comprueba Authenticode en Windows y Gatekeeper/notarización en macOS, y realiza una instalación y desinstalación en equipos limpios. Nada de esto se da por validado por la prueba Linux.

## Actualizaciones y mantenimiento

Dependabot revisa semanalmente npm y las acciones de GitHub. Las actualizaciones de Electron deben revisar sus notas de versión, la versión de Chromium incorporada y sus correcciones de seguridad. Prioriza correcciones de seguridad fuera del calendario semanal. Las PR de dependencias deben pasar las pruebas de núcleo, escritorio, UI/accesibilidad y empaquetado; no hay automerge configurado.

El canal de actualización automática firmado sigue pendiente. Esta versión no descarga ni ejecuta actualizaciones y no tiene un endpoint de actualizaciones. Antes de introducirlo hay que fijar las identidades de firma, el alojamiento, las políticas de versiones, la comprobación de firmas por plataforma, el rechazo de downgrades y las pruebas de actualización fallida/recuperación. Hasta entonces las actualizaciones son manuales. Las versiones alfa actuales no incluyen firma; un checksum acredita integridad, no identidad del editor.

Los espacios adicionales se guardan bajo `identities/UUID` dentro de la base de datos del usuario; los instaladores no incorporan esos directorios. Véase [IDENTITIES.md](IDENTITIES.md).

## Publicación de paquetes alfa

`Publish Siam packages` limita `contents: write` a los trabajos que preparan el borrador, adjuntan paquetes y publican la release. No usa claves de firma ni credenciales personales. Reúne los manifiestos SHA-256 de cada plataforma, verifica todos los archivos y crea la etiqueta `v<versión de package.json>` sobre el commit probado. Exige nueve descargas con sus checksums para Linux x64, Windows x64, macOS Intel y Apple Silicon. No sobrescribe releases publicadas ni archivos existentes; solo puede recuperar un borrador alfa vacío. La arquitectura es la del runner de cada plataforma; los nombres incluyen sistema y arquitectura. Una nueva publicación necesita incrementar la versión y actualizar `docs/RELEASE-<mayor.menor>.md`. Los cambios de documentación no requieren mover etiquetas ni sustituir binarios publicados. No se debe presentar la prerelease sin firma como versión estable firmada.

El workflow anterior `Build signed installers` se mantiene separado y exige las identidades descritas arriba. La versión alfa puede mostrar avisos del sistema o ser bloqueada por las políticas del equipo. No se recomienda desactivar protecciones del sistema para abrirla. El instalador no incorpora Tor: véase [TOR.md](TOR.md).

Las nuevas ejecuciones de paquetes sustituyen las anteriores aún en curso. La publicación sube primero los archivos a un borrador y solo publica cuando termina la carga; no cambia los permisos del workflow ni reemplaza binarios de releases existentes.
