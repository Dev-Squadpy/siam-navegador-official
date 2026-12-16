# Diseño de Siam

La navegación ocupa el centro. La columna organiza los espacios y las herramientas aparecen bajo demanda. El inicio usa la marca Siam, búsqueda y accesos compactos; agenda, tareas, notas, recientes y herramientas son opcionales.

![Inicio actual de Siam](docs/siam-inicio.png)

## Disposición

- Accesos con marcas originales dentro de círculos de 48 px sobre un inicio limpio, sin frase bajo la marca. La separación es configurable entre 0 y 24 px.
- Columna completa de 180–420 px, modo iconos de 62 px y modo borde de 12 px. El ancho se modifica desde ajustes o mediante el separador accesible con teclado.
- Selector de espacios con nombre; cada espacio puede tener apariencia propia o copiar solo los ajustes visuales del actual.
- Pestañas horizontales o verticales, árbol y grupos. Los ajustes existentes permiten cambiar la ubicación de direcciones, pestañas y accesos.
- Menú con perfil, acciones rápidas, búsqueda y filtros Navegar, Herramientas y Privacidad. La lista de acciones tiene su propio desplazamiento; Ajustes y Ayuda permanecen visibles. El panel conserva el foco y Escape devuelve al contenido.
- En pantallas pequeñas la columna se abre como un panel y los controles se adaptan al ancho disponible.
- Los ajustes tienen pantallas por categoría y búsqueda; las categorías se desplazan horizontalmente en móvil. La configuración se carga al abrirla.
- La galería incluye disposiciones clásica, laterales amplias o compactas, inferior, flotante, dock y notch. Dock y notch reservan espacio para conservar la geometría del contenido nativo.
- El texto y acento se ajustan para conservar contraste; los logos monocromos siguen la luminosidad de la interfaz. Reducir efectos conserva los fondos elegidos y quita desenfoques y animaciones.

## Superficies y personalización

Ambas ediciones empiezan sin wallpaper, con el color del tema. La fila de enlaces sobre el inicio se elimina; Personalizar permanece junto a los accesos y las herramientas se encuentran en el menú.

Un fondo general puede cubrir todo el navegador. Página, columna, barra y pestañas, bordes, widgets y menú también admiten fondos independientes: tema, color sólido, degradado, degradado animado o imagen/GIF local. Cada zona permite desenfoque de 0–32 px, opacidad y velo de contraste sin difuminar los controles. Las imágenes tienen encuadre y posición configurables. El marco puede medir entre 0 y 16 px.

El editor optimiza imágenes estáticas de hasta 8 MB a WebP de hasta 1920 px y 500 KB; los GIF de hasta 500 KB se conservan. «Usar este fondo en todo el navegador» hace que las zonas sigan el fondo general. Una zona se puede personalizar después sin cambiar las demás; «Quitar todos los fondos» vuelve al tema liso.

Los temas Claro, Anochecer, Bosque y Duna se combinan con acentos y las colecciones visuales. Studio, Flow, Crystal y Siam GX conservan sus presets. Fuentes, cursor e icono de interfaz locales se revisan antes de aplicar; los mods JSON solo contienen recursos y ajustes permitidos de apariencia.

El laboratorio GLSL usa un runtime aislado con límites de sintaxis, resolución y FPS. Los fondos CSS ofrecen una alternativa cuando WebGL no está disponible. Música y sonidos propios tienen controles de volumen y reproducción; no arrancan como una reproducción oculta en segundo plano.

Desactivar animaciones o activar movimiento reducido detiene los degradados y presenta una imagen fija para los GIF configurados mediante el editor de superficies. Los recursos locales no se suben a un proveedor al cambiar el diseño.

## Marcas, iconos y estado

Los logos de acceso rápido proceden de recursos originales locales con atribución en `public/icons/`. En páginas visitadas, Chromium informa los favicons y el adaptador valida el recurso, resuelve candidatos y mantiene cachés compartidas por perfil. Lucide y los glifos de interfaz representan acciones; no sustituyen marcas de sitios.

No se muestran clima, cifras de actividad ni conexiones inventadas. Tor/WARP y los motores de IA necesitan sus servicios reales. Una configuración guardada no se presenta como prueba de que un modelo o túnel esté disponible.

## Islas de actividad

En **Personalizar → Barras e islas** se elige la posición y se controla la animación. En modo simple con dos islas, la de arriba muestra la actividad prioritaria o el reloj. La de abajo muestra la siguiente actividad o la agenda. Ambas se expanden para abrir la pestaña que reproduce audio, controlar el sonido ambiente de Siam, consultar el temporizador o acceder a descargas y notas.

El contorno se ensancha al expandirse, la tarjeta se abre hacia el centro y las primeras filas aparecen con un pequeño desfase. Las barras ilustran el estado de reproducción durante unos segundos. El porcentaje de descarga y la cuenta regresiva proceden del estado del navegador. Las animaciones se detienen si el usuario las desactiva o el sistema solicita movimiento reducido.

### Referencias

- Variantes compactas y expandidas, iconos de estado y tarjetas para una actividad a la vez. [Dynamic Island & Live Activities](https://www.figma.com/es-la/comunidad/file/1362423678739956425/dynamic-island-live-activities) · [Status Bar Widgets Kit](https://www.figma.com/es-la/comunidad/file/1625449401812688478/dynamic-island-status-bar-widgets-kit) · [iOS17 Dynamic Island Components](https://www.figma.com/es-la/comunidad/file/1149646743554397454/ios17-dynamic-island-components)
- Transiciones de tamaño, pivote, icono y texto entre estados. [UI animations](https://www.figma.com/es-la/comunidad/file/1150074545705841283/iphone-14-dynamic-island-ui-animations-components-variants) · [Auto Layout + Components](https://www.figma.com/es-la/comunidad/file/1149679181793588525/apple-dynamic-island-animated-auto-layout-components) · [Animation Prototype](https://www.figma.com/es-la/comunidad/file/1149679425518337326/dynamic-island-animation-prototype)
- Notch de escritorio, navegación y reproductor. [MacBook with Dynamic Island](https://www.figma.com/es-la/comunidad/file/1399425539499337411/macbook-with-dynamic-island) · [Dynamic Island Navigation Bar](https://www.figma.com/es-la/comunidad/file/1218911785891720138/dynamic-island-navigation-bbar) · [Dynamic Island Music Player](https://www.figma.com/es-la/comunidad/file/1482663744969598966/dynamic-island-music-player)
- Composiciones de widgets, indicadores de audio y paneles anclados. [Galería pública de Pinterest](https://www.pinterest.com/search/pins/?q=dynamic%20island%20notch%20UI%20design) · [Búsqueda en Figma Community](https://www.figma.com/community/search?query=dynamic%20island)
- Controles de audio accesibles desde el navegador y formatos que muestran solo lo necesario mientras se navega. [Mini Player de Arc](https://start.arc.net/master-multitasking) · [Mini Player de Zen](https://docs.zen-browser.app/user-manual/pip)
- Jerarquía de estados, movimiento vinculado a una acción y alternativa para movimiento reducido. [Live Activities](https://developer.apple.com/design/human-interface-guidelines/live-activities) · [Motion](https://developer.apple.com/design/human-interface-guidelines/motion) · [WCAG 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

## Implementación

| Archivo                     | Responsabilidad                                                         |
| --------------------------- | ----------------------------------------------------------------------- |
| `src/main.jsx`              | Marco, navegación, paneles y comunicación de dimensiones al escritorio. |
| `src/workspace-sidebar.jsx` | Espacios, colecciones, herramientas y ancho de columna.                 |
| `src/productivity.jsx`      | Widgets optativos, notas, agenda, tareas y herramientas.                |
| `src/appearance.jsx`        | Editor de superficies y recursos locales.                               |
| `src/browser-menu.jsx`      | Menú organizado, búsqueda y filtros de acciones.                        |
| `src/surfaces-menu.css`     | Capas de fondos, menú adaptable y composición de los accesos.           |
| `src/dashboard.css`         | Composición del inicio y la columna.                                    |
| `src/customization.css`     | Modos de columna y superficies configurables.                           |
| `core/appearance.mjs`       | Valores iniciales, límites y variables CSS.                             |
| `core/personalization.mjs`  | Validación de recursos, sonidos y mods.                                 |
| `electron/favicons.cjs`     | Iconos de páginas y caché por perfil.                                   |

## Capturas y comprobaciones

La [galería actual](docs/screenshots/README.md) se genera con Electron real y un perfil temporal, sin datos personales ni respuestas de IA simuladas. El inicio se captura sin widgets; otra imagen muestra contenido de ejemplo con agenda, tareas y notas activadas.

Las comprobaciones incluyen teclado y foco, movimiento reducido, accesibilidad automatizada, paletas claras/oscuras, móvil y coincidencia entre el área de contenido y las vistas Chromium nativas. La validación manual con lectores de pantalla y hardware físico sigue en la [hoja de ruta](ROADMAP.md).

Las referencias visuales aportadas para esta evolución son Arc, Vivaldi, Zen, Floorp y Opera GX. Se conservan la marca Siam y los recursos de sus autores; estas referencias no implican compatibilidad total ni integración con sus motores o servicios. Los detalles históricos anteriores permanecen en Git y en las notas de versión.
