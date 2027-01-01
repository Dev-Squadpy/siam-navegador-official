## Siam 0.35.1 · Beta

[Windows x64 · ZIP](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/Siam-0.35.1-windows.zip) · [Android · APK](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/Siam-0.35.1-android.apk) · [Código fuente](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/Siam-0.35.1-source.zip) · [SHA-256](https://github.com/Dev-Squadpy/siam-navegador-official/releases/download/v0.35.1/SHA256SUMS.txt)

### Tu nueva pestaña

Pulsa **Widgets** junto a Personalizar. En **Resumen de inicio**, activa Esta semana, Tareas completadas, Bloqueos por sesión o Última nota. Pulsa **Resumen** para cambiar de colección o añadir Próxima cita, Ritmo del día y Lista rápida. Puedes crear y completar tareas sin salir del inicio. El resumen se guarda por perfil, se oculta en privado y sigue funcionando con la isla apagada. En **Widget Studio** puedes buscar entre los 77 widgets y cambiar su distribución. Las tarjetas de Studio se pueden arrastrar y ampliar.

### Extensiones para Android

En un perfil normal abre **Extensiones de Android**. Elige un ZIP o un XPI sin firmar, revisa los dominios y confirma la instalación. Puedes tener hasta cuatro paquetes y activar, desactivar o quitar cada uno. Vuelve a abrir la página para aplicar los cambios. El modo privado y el modo de software libre excluyen estos paquetes.

- Estilos de lectura de Manifest V2 o V3 con un bloque CSS para sitios HTTPS específicos.
- Filtros estáticos de Manifest V3 con reglas de bloqueo por `requestDomains`. Se aplican a subrecursos HTTP y HTTPS que WebView entrega al filtro, incluidos los subdominios. Las navegaciones principales quedan fuera.
- Los paquetes no se actualizan solos. Se rechazan los scripts, las acciones en segundo plano, las redirecciones y los permisos adicionales. La compatibilidad con extensiones de escritorio es parcial.

### Distribución

El APK usa la firma beta. Los ejecutables de Windows llevan una firma autofirmada que Windows puede marcar como desconocida. Comprueba las sumas antes de abrir los archivos. El motor sigue usando Electron, React y Android WebView. Rust calcula la posición semanal, los porcentajes de tareas y la reordenación de tarjetas.
