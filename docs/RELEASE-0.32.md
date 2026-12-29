# Siam 0.32.0 · Beta

## Al abrir el navegador

Las pestañas de la última sesión se cargan al elegirlas. Solo se abre automáticamente la última. El bloqueador comprueba ambas listas y construye un único motor. En Android se comparte el índice ordenado de dominios entre las vistas del mismo proceso.

En dos arranques locales con una página de prueba y cinco procesos de Electron, la memoria privada fue de 351 y 371 MiB frente a 387 y 392 MiB antes del cambio. La suma de conjuntos residentes fue de 640 y 661 MiB frente a 642 y 671 MiB. Es una muestra pequeña de Windows, con posible doble recuento de páginas compartidas. No mide Android ni predice el uso de otras páginas.

## Personalización

En Personalizar puedes elegir cuatro efectos de pulsación o desactivarlos. En Windows, guarda el icono en Inicio como **Siam Personal**. El acceso original se conserva. Calendario, Notas y Clima recuerdan los ajustes del espacio. Los borradores son locales.

## Agentes

El ZIP contiene siam-mcp.exe. Configura su ruta absoluta como comando de tu cliente MCP por stdio. Incluye las cinco herramientas de Studio para catálogo, búsqueda, creación, vista previa y estilo. No obtiene acceso a las sesiones. Revisa el JSON antes de importarlo. [Guía del módulo Rust](../native/siam-mcp/README.md).

## Compatibilidad y firma

Windows x64 usa Electron 45.8.2 con Chromium 156.0.8078.159. La interfaz conserva React y Android utiliza WebView del sistema. Android Beta conserva el certificado anterior. Los ejecutables de Windows usan una firma de prueba autofirmada. Windows no valida la identidad del editor. No instales el certificado como raíz de confianza.

SHA-256 del certificado público de prueba incluido en el ZIP

`9D4F30758B5BA92329493230371542EA7164BACC23F38B293EA6BC5DD718D79B`

Comprueba las descargas con SHA256SUMS.txt. Los binarios fueron compilados localmente.
