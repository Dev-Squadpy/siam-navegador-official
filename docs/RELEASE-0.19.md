# Siam 0.19 · Barras, tarjetas y widgets

## Interfaz

La isla superior y el dock inferior contienen la barra real de direcciones, navegación, selector de pestañas y menú. El buscador central se oculta en esas dos distribuciones para evitar duplicados. Las disposiciones clásicas conservan su buscador de inicio.

En móvil se usa una sola barra compacta y un selector de pestañas con tarjetas, búsqueda, cierre y separación de normales/privadas. No se generan capturas del contenido de las páginas. El menú Android incluye Atrás, Adelante, Recargar y Pestañas; Atrás vuelve al inicio cuando no hay una página anterior.

Los accesos y etiquetas están dentro de una tarjeta. Logo y fecha reciben una superficie cuando hay un fondo personalizado. Las tarjetas sólidas son predeterminadas; Cristal suave conserva una capa de lectura. Las imágenes siguen siendo opcionales y locales.

## Widgets reales

- Reloj y avance del día según la hora del dispositivo.
- Progreso de las tareas existentes, hábitos con mapa de registros y concentración compartida con su herramienta.
- Agenda, notas y recientes conservan los datos del espacio; importación de calendario mediante ICS.
- Clima opcional: búsqueda de ciudad y consulta manual de cinco días con Open-Meteo. Sin GPS, ubicación automática, solicitudes periódicas o conservación de coordenadas al cerrar la tarjeta.
- Aplicaciones: accesos a Proton Calendar y Standard Notes. Abrir esas webs no sincroniza sus datos con la agenda local.

Todos los widgets empiezan apagados. Se activan en Personalizar → Tarjetas de inicio. En modo privado no se muestran los datos personales ni se consulta el clima; Tor y políticas administradas también desactivan esa consulta.

## Fuentes de diseño y datos

Las imágenes aportadas guiaron formas, tarjetas y jerarquía; no se distribuyen sus fondos, marcas ni estadísticas de ejemplo. Se consultaron las [disposiciones de Safari para iPhone](https://support.apple.com/guide/iphone/change-the-layout-ipha9ffea1a3/ios) y las capturas de Chrome aportadas. No se publica una versión iOS.

[Pronóstico Open-Meteo](https://open-meteo.com/en/docs) · [Búsqueda de ciudades](https://open-meteo.com/en/docs/geocoding-api). La consulta envía la ciudad y sus coordenadas al proveedor, que recibe la IP de conexión. API gratuita para uso no comercial, según sus condiciones. Datos atribuidos bajo CC BY 4.0. Solo se autorizan sus dos dominios HTTPS en la política de conexiones, con tamaño y tiempo de respuesta limitados.

## Estado

113 pruebas de lógica aprobadas, dos omitidas, cero fallos. Incluyen recorrido Atrás/Adelante, sustitución de ramas, límites de sesión, coordenadas y respuestas de clima.

La revisión en Chromium comprueba las distribuciones, lectura sobre un patrón claro/oscuro, tarjetas móviles y consulta real de clima. El APK compila y verifica firma; sigue pendiente probar esta versión en un Android físico. El arranque nativo Windows no está verificado en este entorno por el problema de ACL del sandbox ya documentado. No se afirma una validación completa de VPN, todas las páginas ni todas las plataformas.

[Descargas](../README.md#descargar-e-instalar) · [Integraciones](GITHUB-INTEGRATIONS.md) · [Versión anterior](RELEASE-0.18.md)
