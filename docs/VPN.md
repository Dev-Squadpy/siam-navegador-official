# VPN gratuita con Cloudflare WARP

Siam controla el cliente oficial WARP instalado en el equipo. El plan WARP básico es gratuito; WARP+ es un producto de pago distinto y Siam no compra suscripciones ni modifica licencias. WARP cifra la conexión del dispositivo hacia Cloudflare y no ofrece un selector de país. No es un servicio VPN operado por Siam, Tor ni una garantía de anonimato.

## Configurar

1. Descarga el cliente para Linux, Windows o macOS desde [la web oficial](https://one.one.one.one/).
2. Instálalo y completa la configuración y aceptación de términos en su aplicación. Siam no instala controladores, pide contraseñas de administrador, acepta términos ni registra cuentas por ti.
3. Abre **Menú → VPN gratuita**. **Comprobar estado** consulta el cliente y, si anuncia conexión, solicita `https://www.cloudflare.com/cdn-cgi/trace` para confirmar `warp=on` o `warp=plus`. Esa solicitud revela la IP de salida a Cloudflare; Siam descarta la IP y conserva únicamente el resultado temporal.
4. Para usar Conectar/Desconectar, confirma que estos controles afectan a **todo el equipo**. Conectar selecciona `warp+doh` y llama al cliente; Desconectar solicita terminar su conexión. Si el servicio no está listo, configura primero la aplicación oficial y vuelve a comprobar.

Siam busca el ejecutable en rutas del proveedor: `/usr/bin/warp-cli` o `/usr/local/bin/warp-cli` en Linux; dentro de `/Applications/Cloudflare WARP.app/Contents/Resources/` o `/usr/local/bin/` en macOS; `Program Files/Cloudflare/Cloudflare WARP/warp-cli.exe` en Windows. `BRUMA_WARP_BINARY` permite una ruta **absoluta** elegida por el operador. Nunca se acepta una ruta o comandos desde una web, propuesta IA o campo de texto del navegador.

## Estado y privacidad

- Tener el cliente instalado o recibir un «Success» del comando de conexión no basta para mostrar protección.
- Solo se muestra «Túnel verificado» después de una respuesta positiva del cliente y de la comprobación HTTPS. Caduca en un minuto; vuelve a comprobar si necesitas un estado reciente.
- Un modo solo DNS, timeout, servicio ausente, error o respuesta no confirmada no se presentan como VPN activa. Un proxy del sistema puede impedir confirmar la salida aunque el cliente anuncie conexión.
- Siam no guarda claves, identificadores de registro, diagnósticos completos ni la IP devuelta. No se hacen conexiones automáticas al arrancar.
- Los controles están desactivados en ventanas Tor y perfiles administrados. Una VPN ya activada fuera de Siam sigue siendo una configuración del sistema.
- Siam no añade un kill switch ni bloquea la navegación normal si WARP se desconecta. Las restricciones de red corporativas, cortafuegos y las funciones propias del cliente siguen aplicándose.

## Evidencia

Las pruebas del adaptador usan un cliente y respuestas simulados para comprobar consentimiento, argumentos fijos, estados negativos, errores, privacidad de diagnósticos y caducidad. No cambian rutas del entorno de desarrollo. Sigue pendiente la prueba manual del cliente WARP real instalado en las tres plataformas; no se presenta esa integración externa como validada por las pruebas unitarias.

Referencias: [servicio gratuito y descargas](https://one.one.one.one/), [CLI oficial, conexión y comprobación](https://developers.cloudflare.com/warp-client/get-started/linux/), [modos del cliente](https://developers.cloudflare.com/warp-client/warp-modes/). Disponibilidad, límites, términos y mantenimiento dependen de Cloudflare.

En Siam 0.10 los WebContents usan `disable_non_proxied_udp` por defecto para WebRTC. Puedes cambiarlo desde Personalizar → Estilos web; Tor lo mantiene obligatorio. Reduce la posibilidad de conexiones UDP fuera de un proxy, pero no implementa un kill switch ni convierte un proxy en una VPN. Algunas videollamadas pueden requerir transporte TCP/relay.
