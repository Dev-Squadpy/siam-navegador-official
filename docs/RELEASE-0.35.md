# Siam 0.35.0 · Beta

## Una barra a tu medida

Abre la isla y elige Dock. Fija hasta seis widgets con la chincheta. La selección se comparte con la isla flotante del mismo perfil. Puedes abrir los primeros ocho marcadores web desde el dock y acceder a Agenda, Convertir y Descargas.

En el primer inicio, Lectura, Viaje y Trabajo combinan tema, distribución y widgets. Creator permite revisar una propuesta de Ollama o un diseño JSON y abrir un borrador en GitHub. El envío requiere una acción en GitHub y la publicación requiere revisión. Los diseños usan componentes admitidos, sin ejecutar scripts de terceros.

## Teclado

Usa Ctrl o Cmd con 1 a 8 para ir a una pestaña, 9 para la última, Av Pág o Re Pág para cambiar de pestaña, H para historial y J para descargas. F6 y Alt+D enfocan la dirección. Los atajos personalizados de una letra conservan prioridad.

## Android

El catálogo tiene 77 widgets. Doce calculadoras funcionan con Rust compilado a WebAssembly. La isla plegada al salir desmonta el inicio y detiene su reloj de interfaz. Android conserva un servicio y una vista web para volver a los widgets. Forzar la detención cierra el servicio.

[Prueba en emulador](https://github.com/Dev-Squadpy/siam-navegador-official/actions/runs/52773589887) con la primera compilación de la rama. En una ejecución el proceso principal registró 66,6 MiB PSS en Inicio, 60,9 MiB al cerrar la actividad con la isla plegada y 62,9 MiB al expandirla. Son estados distintos de la misma versión. Se excluyen los procesos separados de WebView.

## Compatibilidad

El ZIP x64 incluye Siam.exe, siam-launch.exe y siam-mcp.exe. Firma de prueba autofirmada en Windows y clave beta en Android. La aplicación sigue dependiendo de Electron, React y Android WebView.
