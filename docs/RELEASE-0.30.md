# Siam 0.30.0 · Android Beta

Abre **Studio** en la página de inicio para personalizar el tablero, trabajar con un modelo local o consultar los diseños de la comunidad.

- **Store** incluye seis colecciones, búsqueda y biblioteca local. El botón Comunidad consulta el catálogo revisado en GitHub. Abre un diseño para personalizarlo antes de aplicarlo.
- **Creator** combina tarjetas del catálogo. Cambia la fuente, el color, las esquinas, el desenfoque y la distribución. Guarda el tablero con un nombre o comparte su JSON. Importar un diseño no ejecuta scripts.
- **Agent Lab** permite hasta tres tareas independientes por sesión. La consulta de repositorios públicos usa GitHub. Para resumen, comparación, chat y propuestas de Creator, instala un modelo Ollama accesible desde el dispositivo en 127.0.0.1:11434 y actívalo en Agent Lab.
- **Android** añade estadísticas del proceso, lectura en voz alta, acceso a Descargas del sistema y consultas limitadas de clima y desarrollo. La memoria es compartida. Para controlar música de la web y ver letras, usa la isla de la página activa.

## Isla persistente

En **Studio → Store → Isla al salir de Siam**, pulsa **Activar isla**, concede a Siam Beta el permiso para mostrar sobre otras aplicaciones y vuelve al navegador. Sal al escritorio. Toca el reloj para iniciar un enfoque de 25 minutos, volver a Siam o cerrar la isla. Mantén pulsado para cambiar de borde. También puedes detener el servicio desde la notificación.

La isla externa tiene reloj, batería y enfoque independiente. No mantiene las páginas ni el reproductor web en ejecución. Forzar la detención, revocar el permiso o las restricciones del fabricante pueden detenerla. La vista Imagen en imagen anterior sigue disponible.

## Distribución

APK beta para Android 10 o posterior. Verifica SHA256SUMS.txt antes de instalar. El último portable de Windows de esta serie sigue disponible en [0.29.0](https://github.com/Dev-Squadpy/siam-navegador-official/releases/tag/v0.29.0).
