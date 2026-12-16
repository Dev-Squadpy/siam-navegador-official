# Publicar Siam

`Siam-0.22.0-source.zip` es una copia del árbol de código para iniciar un repositorio público con un historial limpio. Incluye licencia, código de Windows y Android, dependencias declaradas, recursos del producto, pruebas y documentación. Las descargas ejecutables se distribuyen por separado.

Los archivos de firma y de perfiles, las credenciales, las rutas privadas del equipo y los enlaces privados de almacenamiento quedan fuera del ZIP. Conserva las atribuciones de terceros, los archivos de licencia y el aviso de los recursos incluidos.

1. Extrae el ZIP de código e importa esa carpeta a un repositorio nuevo.
2. Define las credenciales de publicación en el entorno de CI si vas a usar firma o notarización. La clave del APK existente se administra por separado para mantener las actualizaciones en Android.
3. Adjunta el ZIP de Windows, el APK y los SHA-256 a la publicación. El ZIP de Windows es portable y esta compilación carece de firma Authenticode. El APK usa la identidad de firma del proyecto.

La revisión de la copia de fuente cubre archivos personales y patrones de credenciales. La seguridad en uso también depende de mantener Electron y WebView actualizados y de verificar el producto en los dispositivos que se van a admitir. [Detalle de privacidad](PRIVACY.md) · [Distribución y firma](DISTRIBUTION.md) · [Seguridad de Electron](https://www.electronjs.org/docs/latest/tutorial/security/)
