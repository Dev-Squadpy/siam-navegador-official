# Configuración, perfiles y software libre

Los perfiles nuevos de escritorio abren un asistente de tres pasos: diseño, privacidad e importación. Los perfiles existentes mantienen sus ajustes y pueden abrirlo desde **Personalizar → Configurar mi navegador** o con `--setup`. Se puede cerrar y continuar navegando. El diseño y la privacidad se guardan al pulsar **Aplicar y elegir datos**; la importación es opcional y requiere su propia revisión.

## Diseño

Las disposiciones incluyen clásico, vertical izquierda y derecha, abajo, enfoque, compacto, laterales compactas, barra flotante, dock inferior y notch superior. El asistente permite elegir tema, altura de pestañas y ancho de columna. El editor existente conserva los controles independientes de posición de direcciones, pestañas y accesos, las superficies, fuentes, sonidos, widgets y el separador de columna manejable con teclado. Elegir una disposición desde la terminal no debe quedar sobrescrito por la migración de diseño de versiones anteriores.

## Importar varios perfiles

En escritorio, detecta perfiles o elige carpetas Chromium/Firefox. Selecciona varios orígenes, marcadores e historial; añade hasta diez CSV de contraseñas con nombres de origen distintos. La revisión permite seleccionar todo, elegir elementos individuales y filtrar por origen o texto. **Seleccionar resultados filtrados** añade esos elementos sin quitar la selección de otros perfiles; **Quitar resultados filtrados** solo quita los visibles en ese filtro, incluidas las páginas de resultados no mostradas.

Las contraseñas requieren una bóveda de destino desbloqueada y se cifran al guardar. No se descifran las bases protegidas de otros navegadores ni se copian cookies o sesiones de autenticación. Los CSV permanecen en memoria durante la revisión; el archivo original sigue existiendo en el equipo. El historial necesita consentimiento y respeta el plazo y el límite de registros del perfil de destino. Los datos seleccionados se importan al perfil actual; importar varios orígenes no crea automáticamente perfiles nuevos.

Los perfiles independientes se crean en **Gestionar espacios**. Pueden abrirse simultáneamente y conservan sus directorios de datos separados. El modo libre se configura por perfil.

## Terminal

El lanzador necesita Rust estable y Cargo. La primera ejecución compila el binario.

```powershell
npm run siam -- --list-profiles
npm run siam -- --profile=default --layout=left --setup
npm run siam -- --profile=default --free-software-only
npm run siam -- --profile=default --profile=IDENTIFICADOR-DEL-OTRO-PERFIL
npm run siam -- --data-dir="C:\ruta\a\perfiles" --list-profiles
```

Obtén los identificadores reales con `--list-profiles`. Se admiten hasta ocho perfiles distintos por invocación. Las disposiciones son `classic`, `left`, `left-small`, `right`, `right-small`, `bottom`, `floating`, `dock`, `notch`, `focus` y `compact`. La selección de disposición y el modo libre se guardan. Si el perfil ya está abierto, ciérralo antes de cambiar opciones de arranque. Una instalación empaquetada puede indicarse con la variable `SIAM_EXECUTABLE`, usando una ruta absoluta. El lector de texto sin interfaz sigue en `npm run terminal -- URL`.

## Alcance de Solo software libre

Es una política conservadora de componentes opcionales, no una certificación de toda la distribución. Bloquea la preparación e instalación de extensiones locales porque todavía no hay un catálogo de licencias verificadas; también desactiva extensiones previamente cargadas, la integración con WARP y los motores de IA cuya licencia no se ha verificado. Las comprobaciones se aplican en el proceso de escritorio además de la interfaz. Se cancelan peticiones de Molly en curso y se vacían los accesos de servicios externos configurados en la barra lateral.

Cambiar este modo recarga las páginas para retirar scripts de extensiones: guarda antes los formularios. Desactivarlo vuelve a comprobar el inventario y la integridad de las extensiones antes de cargarlas. Los complementos bloqueados se conservan en disco. No desinstala programas ni desconecta servicios del sistema operativo. Los sitios y las descargas web siguen accesibles; el modo no puede determinar la licencia de cualquier archivo descargado, del sistema operativo o de todos los componentes de Chromium.

Una edición completamente libre requiere además auditar dependencias transitivas, fuentes, códecs, binarios y recursos de cada paquete distribuido. Esta implementación no presenta esa auditoría como terminada.

## Verificación

Se comprueban la validación de disposiciones y dimensiones, las restricciones del modo libre, la retirada y restauración de extensiones y la validación de argumentos y perfiles. El asistente usa controles semánticos, foco contenido en el diálogo y alternativas de teclado; el editor no incorpora animaciones propias. Las referencias de interacción y accesibilidad se contrastan con [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines). No se han añadido cifras de velocidad, ahorro de memoria ni garantías de anonimato sin mediciones.
