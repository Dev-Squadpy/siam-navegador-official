# Espacios y perfiles de Siam

El selector de la columna permite cambiar de espacio, abrir **Gestionar espacios** e importar datos. Cada espacio de escritorio se abre en una ventana de un proceso independiente. El perfil Principal conserva los datos y rutas de Bruma; crear otro no mueve sus datos.

## Crear y cambiar de espacio

**Crear espacio** registra un perfil nuevo. Puedes darle un nombre y un tema inicial, o marcar **Usar la misma apariencia en la nueva ventana**. Esta opción copia solo los ajustes visuales permitidos, como fondos, colores, sonidos y ancho de columna; no copia cookies, contraseñas, documentos, historial ni marcadores.

**Abrir nombre** inicia su ventana sin cerrar la actual. **Actualizar espacios** vuelve a leer los creados desde otras ventanas. El bloqueo de instancia por directorio evita que dos procesos escriban simultáneamente el mismo perfil. Renombrar y eliminar perfiles desde el selector siguen pendientes.

El ancho de columna, sus modos completo/iconos/borde y los widgets se guardan por espacio. Por eso dos ventanas pueden verse iguales o distintas sin compartir datos personales.

## Qué se separa

Cada proceso usa un directorio de datos Electron distinto para cookies, almacenamiento web, caché, permisos, marcadores, historial, preferencias, excepciones del bloqueador, bóveda y SQLite de Molly. Las cookies persistentes conservan sus reglas de expiración. Las pestañas privadas mantienen sus particiones temporales dentro del espacio. Las políticas administradas del lanzamiento se heredan al abrir otras ventanas.

El registro común del selector contiene identificador, nombre y tema inicial. Los espacios usan la misma red/IP y las ubicaciones de descarga que elijas; no son usuarios del sistema ni un mecanismo de anonimato.

En la **vista web**, Siam separa sus propios datos mediante almacenes por espacio e identificadores en la URL. Esto no crea perfiles de cookies independientes en el navegador anfitrión ni permite importar sus directorios de disco. Molly web separa sus sesiones locales por espacio, con almacenamiento del servidor en memoria.

## Importar desde otros navegadores

**Importar datos** permite elegir varios navegadores/perfiles, categorías y filas. Las contraseñas requieren CSV y se aplican a la bóveda cifrada del espacio actual. No se detectan/importan perfiles automáticamente al arrancar. [Guía de importación](INTEGRATIONS.md#importación-al-instalar-o-después).

## Rutas y recuperación

La base es `.bruma-profile/` en desarrollo y el directorio de datos del usuario asignado por Electron en los paquetes. `BRUMA_DATA_DIR` selecciona otra base. Los espacios viven en `identities/UUID/` con `identity.json` y sus datos; solo se aceptan identificadores UUID y rutas resueltas dentro de la base.

Los nombres no componen rutas de disco. Cierra las ventanas antes de respaldar la base completa o reparar un perfil. Un perfil ilegible o de versión futura no se sobrescribe automáticamente. El argumento interno `--bruma-profile=UUID` abre un espacio registrado y conserva la base de lanzamiento.

## Vista dividida y mosaico

Con varias pestañas, **Dividir pestañas** permite mostrar otra en el mismo espacio. La barra de dirección y los comandos se dirigen al panel enfocado. Cerrar la división, crear pestaña o cerrar uno de sus miembros vuelve a una vista simple. Las herramientas permiten mosaicos de hasta cuatro páginas.

Los paneles normales comparten las cookies del espacio; una pestaña privada conserva su partición. Los diálogos ocultan las vistas nativas hasta cerrarse. La disposición dividida es temporal, no una ventana de otro perfil ni una sesión restaurada. La vista web no implementa el motor de navegación de escritorio.

Las pruebas de identidades usan procesos reales y perfiles temporales. La [validación de integraciones](INTEGRATIONS.md#validación) comprueba además que copiar apariencia no copie datos privados.
