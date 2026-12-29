# Siam 0.33.0 · Beta

## Android

Rust prepara el índice antes de empaquetar la aplicación. Android consulta directamente los bytes y los desplazamientos de cada dominio. Se verificaron las 85.555 reglas de bloqueo y las 4 excepciones contra las listas originales.

En una prueba de escritorio con la JVM de Android Studio, la mediana del incremento de memoria por índice pasó de 5.752.848 a 2.014.440 bytes (65 % menos). Se usaron seis cargas retenidas después de calentar la JVM, con Serial GC y 128 MiB de heap. Esta cifra solo mide el índice. El consumo total en un teléfono depende de las páginas, el sistema y WebView.

## Windows x64

Extrae el ZIP completo y abre Siam.exe. El navegador carga los módulos de conversión al solicitar una vista previa o una conversión. El límite de caché de operaciones de Sharp baja de 32 a 12 MiB.

El lanzador opcional siam-launch.exe permite elegir perfiles sin Node ni Cargo instalados. Desde PowerShell, usa `.\siam-launch.exe --list-profiles` para ver los perfiles o `.\siam-launch.exe --profile=default --layout=notch` para abrir el principal con notch. Cierra primero ese perfil para cambiar la disposición. El servidor MCP opcional se incluye como siam-mcp.exe.

## Compatibilidad

El lanzador, el servidor MCP, el compilador de filtros y el generador de sumas usan Rust. El escritorio conserva Electron y React. Android conserva Java y WebView. Los ejecutables de Siam para Windows llevan una firma de prueba autofirmada, sin identidad de editor verificada. Android usa la clave beta anterior. Comprueba las descargas con SHA256SUMS.txt.
