# Siam 0.34.0 · Beta

## Herramientas compartidas

El código Rust de calendario, conversiones y prioridades de la isla se distribuye con Windows y Android como WebAssembly. Cuando el sistema no permite ejecutar WebAssembly se conservan las operaciones en JavaScript. El módulo no importa funciones externas.

## Memoria y pestañas

El escritorio y la pantalla de rendimiento comparten la decisión de suspensión. Las pestañas activas, privadas, con audio, en carga o en vista dividida quedan protegidas. La acción colectiva excluye además las fijadas, suspendidas e internas.

La versión de escritorio carga las reglas de EasyList y EasyPrivacy ya compiladas. Antes de usarlas, verifica las sumas de las listas y del índice. Si el índice falta, se daña o deja de corresponder con las listas, reconstruye las reglas desde los originales verificados.

## Instalación

En Windows x64 extrae el ZIP completo y abre Siam.exe. Se incluyen siam-launch.exe y siam-mcp.exe. Las firmas de Windows son de prueba, sin editor de confianza verificado. Android conserva el identificador y la clave de la beta anterior.

El navegador aún utiliza Electron y React en escritorio y Java y WebView en Android. La versión conserva estas dependencias para mantener las funciones existentes.
