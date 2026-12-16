# Tor en Siam

Abre **Menú → Red y Tor → Conexión Tor → Abrir ventana Tor**. La ventana normal continúa con su red habitual. Tor usa otro proceso, un directorio temporal y pestañas de memoria, sin cargar las cookies, marcadores o permisos de los espacios normales. No restaura pestañas ni guarda historial o preferencias. Los archivos descargados y los rastros del sistema operativo pueden permanecer.

## Dos formas de conectar

- **Iniciar Tor instalado:** Siam ejecuta `tor` del PATH como cliente, con configuración y directorio propios, SOCKS en `127.0.0.1:9152` por defecto y sin puertos de control, DNS, transporte o relay. Muestra el progreso de arranque. Si el puerto está ocupado o falta el ejecutable, explica el error y bloquea la navegación. Al cerrar termina su proceso Tor. `BRUMA_TOR_BINARY` permite seleccionar la ruta absoluta de un ejecutable confiable; es configuración del operador, nunca de páginas o propuestas IA.
- **Usar proxy Tor ya iniciado:** selecciona el puerto del cliente que tú administras, normalmente 9050. Siam solo se conecta a loopback y no termina ese servicio al cerrar. Una ventana puede conectarse a un proxy externo compartido, por lo que no se garantiza aislamiento de circuitos frente a otros clientes.

En Debian/Ubuntu puedes instalar Tor con el gestor del sistema (`sudo apt install tor`). En Windows y macOS puedes usar el [Tor Expert Bundle oficial](https://www.torproject.org/download/tor/): extrae el paquete completo, conserva sus bibliotecas junto al ejecutable y configura `BRUMA_TOR_BINARY` con la ruta de `tor.exe` o `tor` antes de abrir Siam. El paquete incluye el cliente Tor; no hace falta integrar la interfaz de Tor Browser. Si Tor ya está en el PATH heredado por Siam, no necesitas esa variable. No se incluye ni descarga automáticamente un binario Tor en el instalador de Siam. Mantener ese binario actualizado corresponde al administrador del equipo. Bridges y transportes conectables deben configurarse en un cliente externo; Siam no los administra.

También se puede arrancar desde una terminal:

```sh
# Ejecutable empaquetado: sustituye la ruta según tu instalación.
bruma-browser --bruma-tor
bruma-browser --bruma-tor --bruma-tor-source=external --bruma-tor-port=9050
# Desde el checkout, tras npm run build:
npx electron . --bruma-tor --bruma-tor-source=external --bruma-tor-port=9050
```

## Verificación y bloqueo

Antes de permitir navegación Siam solicita `https://check.torproject.org/api/ip` a través del mismo proxy SOCKS y exige una respuesta HTTPS válida con `IsTor: true`. La consulta solo sucede al abrir la ventana o al pulsar **Comprobar o reconectar Tor**; no envía el historial. La dirección IP que devuelve no se conserva. Una respuesta negativa, un error TLS, un timeout o el cierre del proceso gestionado mantienen la navegación bloqueada. La verificación refleja ese momento, no certifica para siempre la identidad de un servicio externo.

Todas las sesiones de páginas, incluidas subpeticiones y descargas de Chromium, reciben un proxy SOCKS5 fijo sin destino `DIRECT` y con la excepción implícita de loopback retirada. La configuración se aplica antes de cargar páginas. Si el proxy desaparece, Chromium falla; no cambia a la conexión directa. Los nombres se envían a SOCKS5; la resolución local de Chromium se bloquea con `host-resolver-rules`. QUIC está desactivado y WebRTC usa `disable_non_proxied_udp`. El diagnóstico DNS del sistema, las conexiones de Molly/Ollama y la apertura de espacios normales desde la ventana Tor están desactivados.

No es Tor Browser. No hay defensas equivalentes contra fingerprinting, aislamiento de circuitos por sitio, nueva identidad, uniformidad de tamaños o auditoría completa de todo el tráfico de Chromium y del sistema. Para necesidades de anonimato usa [Tor Browser](https://www.torproject.org/). No se promete borrado seguro: se intenta eliminar el directorio temporal al salir y un cierre abrupto puede dejarlo en el directorio temporal del sistema. Las descargas elegidas explícitamente no se borran.

## Evidencia y pendientes

`tests/desktop-tor.mjs` usa un servidor SOCKS local y un veredicto de comprobación simulado: valida nombres remotos, subrecursos, loopback sin excepción, sesión temporal, restricciones DNS/IA y ausencia de conexión directa al detener el proxy manteniendo vivo el destino HTTP. Esto no valida una salida real de Tor. `tests/tor.test.mjs` comprueba entradas y configuración de red.

Esta nube no tiene acceso TCP a los relays Tor. Quedan pendientes pruebas con la red real, captura de DNS/STUN/QUIC y tráfico de fondo en equipos limpios de Linux, Windows y macOS, además de pruebas manuales con lectores de pantalla. El roadmap conserva estas tareas abiertas.

Referencias de implementación: [session.setProxy](https://www.electronjs.org/docs/latest/api/session#sessetproxyconfig), [proxy SOCKS y bypass de Chromium](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md), [opciones del cliente Tor](https://manpages.debian.org/bookworm/tor/tor.1.en.html).
