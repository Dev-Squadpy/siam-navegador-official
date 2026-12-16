# Siam 0.9 · colección, shaders y música

La marca del gato siamés y su órbita se integra en el inicio, la barra del navegador, la bienvenida y el icono de la aplicación. Los PNG de `public/brand/` son nuevas variantes creadas a partir de los tres diseños aportados por el usuario, no los archivos originales de su equipo. El principal conserva crema/café y órbita violeta. La colección contiene Cósmico, Glaciar, Supernova y Eclipse Dorado; cada tarjeta aplica logo, colores, shader y pista ambiental. Elegir un tema nunca inicia música automáticamente.

## Shaders programables

En Personalizar → Laboratorio de shaders, edita `vec3 color(vec2 uv, float t)`. `uv` es la coordenada normalizada y `t` el tiempo. El editor compila GLSL real, muestra errores, permite partir de tres plantillas y solo habilita Aplicar tras una compilación correcta. Puedes ajustar velocidad, detener animaciones o volver a fondos CSS. Se respeta movimiento reducido y se suspende la animación cuando el documento está oculto.

Los programas están limitados a 8192 caracteres, una función de color, sin arrays, bucles, macros, texturas, uniformes propios o funciones auxiliares. No es un editor GLSL sin restricciones. El render se limita a 30 FPS y 960 × 540 con preferencia de bajo consumo. Requiere WebGL; si no está disponible se muestra el diagnóstico y siguen disponibles los fondos CSS.

El runtime se ejecuta dentro de un iframe `sandbox="allow-scripts"`, sin `allow-same-origin`, sin preload ni IPC. Su CSP prohíbe red/objetos y autoriza únicamente el script y estilo estáticos mediante hashes SHA-256. El código GLSL llega como datos por postMessage; nunca se concatena en HTML/JavaScript. Se comprueba el emisor de los mensajes en ambos sentidos. `scripts/build-shader-frame.mjs` regenera este documento al compilar/arrancar desarrollo. No desactives webSecurity ni el sandbox para habilitar shaders. GLSL sigue dependiendo de la implementación y controladores gráficos del sistema; estos límites no sustituyen su aislamiento.

## Música

Incluye tres piezas ambientales sintetizadas originales: Nebulosa, Bruma azul y Amanecer. No hay servicios externos ni pistas comerciales. La reproducción es manual, en bucle, con volumen de 0–50%, pausa desde Ajustes o el botón flotante. En escritorio el volumen baja al 15% de su nivel elegido cuando un WebContents informa que reproduce medios.

Puedes cargar un MP3, WAV, Ogg o FLAC local de hasta 20 MB. Se comprueba su cabecera y se almacena el Blob en IndexedDB del perfil, sin enviarlo por red ni copiarlo a las preferencias JSON. El motor multimedia comprueba la decodificación al reproducir; un archivo corrupto genera un aviso. Puede eliminarse desde el panel. Se restaura la selección y el archivo al reiniciar, pero permanece pausado. Los mods no exportan el archivo ni su nombre; una pista local se exporta como Nebulosa.

## Verificación y distribución

`npm test` comprueba validación de fuentes GLSL, límites de temas, integridad CSP y la regresión existente. `tests/desktop-studio.mjs` verifica compilación real y errores, rechazo de bucles, aislamiento del marco, cambio de logo/tema, audio incluido y local, persistencia y ausencia de autoplay tras reiniciar. En Linux sin GPU utiliza SwiftShader únicamente en la prueba, manteniendo sandbox y TLS.

### Cobertura de macOS Intel

Se diagnosticaron los backends default, OpenGL, Metal y SwiftShader en el runner virtual macos-15-intel: ninguno expuso WebGL. Solo ese runner puede declarar SIAM_TEST_ALLOW_NO_WEBGL=1. La suite exige entonces el error exacto de WebGL ausente, contexto nulo y estado GPU deshabilitado; verifica aislamiento, botón de aplicar deshabilitado, rechazo de bucles, recuperación a Aurora CSS, música y persistencia. No acepta errores de compilación o timeouts como ausencia de GPU. La compilación y los errores GLSL quedan no ejecutados en Intel y se mantienen obligatorios en las otras tres variantes. La prueba manual de GLSL en hardware Intel sigue pendiente. SIAM_TEST_DISABLE_WEBGL=1 permite comprobar localmente esta ruta de recuperación, sin afectar al navegador distribuido.

Los paquetes 0.9 se generan con `npm run dist`. Para repetir la suite audiovisual contra el ejecutable empaquetado en Linux: `BRUMA_EXECUTABLE=release/linux-unpacked/siam-browser node tests/desktop-studio.mjs`. Los de esta máquina son Linux x64, alfa sin firma. La publicación se ejecuta desde main mediante GitHub Actions en cuatro runners nativos: Linux x64, Windows x64, macOS Intel y macOS Apple Silicon. Solo se publica si pasan las cuatro variantes y se verifican las nueve descargas. Consulta el estado real en Actions; la actualización del código no demuestra que los paquetes ya estén publicados. La API de GitHub está restringida en el entorno cloud, pero el flujo de publicación se ejecuta en GitHub con su token de workflow.

Las extensiones Chrome/Opera y los GX Mods no se implementan en esta versión. Los mods Siam son JSON de apariencia, ahora con GLSL limitado y selección de música incluida. Los perfiles anteriores y opciones descritas en SIAM-0.8.md siguen siendo compatibles.
