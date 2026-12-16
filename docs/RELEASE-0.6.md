# Bruma 0.6.1 · alfa sin firma

Modo Tor opcional en una ventana temporal separada: inicia un Tor instalado o conecta a un SOCKS Tor local, verifica la salida, muestra el estado y mantiene bloqueada la navegación cuando no puede conectar. No incluye Tor ni ofrece las defensas de anonimato de Tor Browser.

## Descargar e instalar

Descarga el archivo para tu sistema y arquitectura desde los assets de esta release:

| Sistema             | Archivo                                                               | Uso                                                                                            |
| ------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Debian / Ubuntu x64 | `Bruma-0.6.1-linux-amd64.deb`                                         | Abrir con el instalador de paquetes.                                                           |
| Otros Linux x64     | `Bruma-0.6.1-linux-x86_64.AppImage`                                   | Dar permiso de ejecución en Propiedades y abrir; necesita soporte FUSE.                        |
| Linux x64 portable  | `Bruma-0.6.1-linux-x64.tar.gz`                                        | Extraer y ejecutar `bruma-browser` con las bibliotecas de Electron instaladas.                 |
| Windows x64         | `Bruma-0.6.1-win-x64.exe`                                             | Instalador con selección de carpeta. El `.zip` es la alternativa portable.                     |
| macOS               | `Bruma-0.6.1-mac-arm64.dmg` o el archivo de la arquitectura publicada | Abrir y arrastrar Bruma a Aplicaciones. Solo se publican las arquitecturas construidas por CI. |

Los paquetes son experimentales y **no están firmados ni notarizados**. Windows y macOS pueden advertir o bloquear su apertura; no desactives las protecciones del sistema. Si tu equipo exige firma, espera a una distribución firmada. Los checksums SHA-256 comprueban integridad de descarga, no identidad del editor. En Linux, con los archivos descargados juntos: `sha256sum -c SHA256SUMS --ignore-missing`.

En Bruma abre **Red → Conexión Tor**. Instala Tor por separado para el modo gestionado; consulta [la guía Tor](https://github.com/Dev-Squadpy/navegador/blob/main/docs/TOR.md). La aplicación funciona sin Tor en su modo normal, sin cuenta ni IA. Las actualizaciones son manuales.

Se mantiene privado el repositorio y sus descargas por decisión del propietario. Solo las personas con acceso pueden abrir esta release. La publicación exige pruebas de núcleo, escritorio, UI/accesibilidad y ejecutable empaquetado en cada plataforma. Esas pruebas automatizadas no sustituyen instalaciones en equipos limpios ni una auditoría de fugas en la red Tor real.

Consulta el [roadmap](https://github.com/Dev-Squadpy/navegador/blob/main/ROADMAP.md) para las funciones implementadas y pendientes: firma, actualización automática, contraseñas, certificados avanzados, filtrado actualizado, IA cloud/visión, MCP, investigación conectada y motores adicionales.
