# SIAM Órbita · 0.36.0 en pruebas

Elige **Resumen** en una pestaña de inicio normal. Usa el diseño Órbita o elige tus tarjetas. La lista de tareas, la agenda, el temporizador y los hábitos comparten los datos de las aplicaciones de SIAM. Para registrar el ánimo, toca una cara. Vuelve a tocarla para borrar el registro del día. El historial se guarda localmente por perfil durante un máximo de 366 días. La batería depende de que el dispositivo informe de su carga.

## Barra lateral y estante

En Personalizar → Barras e islas elige **Una mano** para activar el buscador inferior y una isla lateral de un solo botón. **Indicadores** muestra la tira lateral. En la isla abierta, usa la carpeta para buscar, clasificar y guardar copias de hasta ocho archivos temporales con un límite conjunto de 32 MB. Vaciar el estante libera las referencias a los archivos. No borra los originales.

Al activar la isla persistente en Android, concede el permiso de superposición. Mantén pulsado el encabezado para pasar por los bordes derecho, izquierdo, inferior y superior. Detén el servicio desde la notificación. La superposición necesita que Android mantenga vivo el servicio.

## Teclado

En la interfaz de SIAM usa Ctrl+Mayús+Y para abrir Widgets y Ctrl+Mayús+B para alternar la isla. En macOS puedes usar Cmd. En una página web de Android, Ctrl+L selecciona la dirección, Ctrl+R recarga, Ctrl+D guarda un marcador en modo normal, Ctrl+Tab muestra las pestañas y Alt+← / Alt+→ recorren el historial. Ctrl+W vuelve al inicio y Ctrl+T pide una pestaña nueva en modo normal.

## Extensiones de Android

Importa un ZIP o XPI local con un solo bloque de contenido Manifest V2/V3. Revisa el código y los dominios antes de permitir JavaScript. Solo se admiten hasta 8 archivos JS (32 000 caracteres en conjunto) con sitios HTTPS exactos como `https://example.org/*` y sin permisos adicionales. Una extensión puede leer o cambiar el DOM de esos sitios y enviar datos por la red. No instales código que no conozcas. Desactiva o quita la extensión desde su tarjeta y vuelve a abrir la página.

WebView debe ofrecer `JS_INJECTION_IN_FRAME_AND_WORLD`. Cada paquete tiene un contexto separado. Los scripts se excluyen de sesiones privadas. El inicio del documento es opcional. La opción document_idle se ejecuta al final del documento. No se admiten APIs chrome.*, páginas de fondo, Chrome Web Store, permisos globales ni mezclar CSS y JS en un paquete. Se conservan los paquetes de lectura CSS y filtros de dominio.

## Desarrollo

La interfaz sigue usando React sobre Electron y Android WebView. Rust compilado a WebAssembly calcula la distribución de tarjetas, rachas de cuatro semanas y tiempo de enfoque. Regenera el módulo con `node scripts/compile-runtime.mjs`. La compilación de Android obtiene AndroidX WebKit y Kotlin con sumas fijas en scripts/webkit.mjs. Puedes definir SIAM_WEBKIT_CACHE con los archivos webkit.aar y stdlib.jar para compilar sin volver a descargarlos.

Ejecuta `npm test`, `npm run build`, `node tests/orbit-ui.mjs` y `node tests/universe-ui.mjs`. El flujo Android Island registra por separado si la versión de WebView del emulador admite el aislamiento.
