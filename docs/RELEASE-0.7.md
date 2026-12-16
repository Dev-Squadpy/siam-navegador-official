# Bruma 0.7.2 · interfaz simplificada, buscadores y anuncios

Nueva pestaña con búsqueda y favoritos, dos barras compactas y herramientas en el menú. Se eliminan la barra lateral permanente, el paisaje, las tarjetas promocionales y la presencia constante de IA. Tema Claro nuevo; se conserva el tema guardado de perfiles existentes.

- Selector persistente de DuckDuckGo, Google, Bing, Brave, Ecosia y Startpage. Afecta tanto al inicio como a la barra de direcciones y puede bloquearse por política administrada.
- EasyList + EasyPrivacy incluidas y verificadas: bloqueo de peticiones y ocultación CSS en el documento principal, con excepciones por origen. No ejecuta scriptlets ni promete eliminar todos los anuncios.
- Controles para la VPN gratuita Cloudflare WARP instalada por separado. Solo se marca el túnel tras verificar la salida; no se compran suscripciones ni se acepta su configuración inicial por el usuario. [Guía WARP](https://github.com/Dev-Squadpy/navegador/blob/main/docs/VPN.md).
- Se conservan Tor, sesiones privadas, permisos, perfiles, vista dividida, marcadores, descargas, terminal e IA local opcional.

## Descargar

| Sistema           | Instalador                          | Portable                       |
| ----------------- | ----------------------------------- | ------------------------------ |
| Debian/Ubuntu x64 | `Bruma-0.7.2-linux-amd64.deb`       | `Bruma-0.7.2-linux-x64.tar.gz` |
| Otros Linux x64   | `Bruma-0.7.2-linux-x86_64.AppImage` | `Bruma-0.7.2-linux-x64.tar.gz` |
| Windows x64       | `Bruma-0.7.2-win-x64.exe`           | `Bruma-0.7.2-win-x64.zip`      |
| macOS ARM64       | `Bruma-0.7.2-mac-arm64.dmg`         | `Bruma-0.7.2-mac-arm64.zip`    |

Abre el instalador correspondiente. En macOS arrastra Bruma a Aplicaciones; en Linux AppImage necesita permiso de ejecución y soporte FUSE. El portable Linux requiere las bibliotecas de Electron. No hace falta Node.js para usar estos paquetes.

Alfa **sin firma ni notarización**; el sistema puede advertir o bloquear su apertura. No desactives sus protecciones. `SHA256SUMS` comprueba integridad, no identidad del editor. Actualizaciones manuales. Todo se mantiene privado: solo personas con acceso al repositorio pueden descargar los archivos.

Tor y WARP se instalan por separado. WARP afecta a la conexión de todo el equipo y no permite elegir país; su comprobación consulta Cloudflare. La verificación del adaptador utiliza respuestas simuladas y queda pendiente la validación manual de WARP en equipos reales. Bruma no es Tor Browser. Sigue el [roadmap](https://github.com/Dev-Squadpy/navegador/blob/main/ROADMAP.md) para límites y pendientes.
