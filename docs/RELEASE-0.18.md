# Siam 0.18 · Servicios y personalización sencilla

- Menú compacto con navegación rápida, filas y un nivel de submenús.
- Personalización rápida: accesos, tarjetas, aspecto y barras. Hoja inferior en celular y categorías independientes en ajustes.
- Servicios: Proton Mail, Calendar, Drive, Standard Notes, redes sociales y clientes oficiales de los proyectos investigados.
- Herramientas propias sin conexión: hábitos con rachas, concentración y cálculo de fechas. Calendario mensual y agenda existente con copias ICS/cifradas.
- Android bloquea dominios de listas locales, también en solicitudes de service workers. No aplica reglas cosméticas ni filtros con opciones como bloqueos globales.
- Android abre ciertas apps oficiales instaladas y guarda ICS/copias cifradas mediante el selector del sistema.

Ambas ediciones empiezan sin wallpaper. Los paneles nuevos se cargan al abrirlos. La agenda y las notas locales no están cifradas individualmente en reposo ni se sincronizan automáticamente con Proton.

## VPN

Proton y URnetwork se usan mediante clientes oficiales. No se incorpora un túnel propio ni se distribuyen credenciales de red. El SDK URnetwork necesita backend y credenciales de cliente. WARP conserva sus comprobaciones de escritorio.

## Distribución y pruebas

Se prepara Windows x64 portable (ZIP con Siam.exe) y APK Android 10+. Extrae todo el ZIP antes de ejecutar; no incluye instalador. Windows no tiene firma Authenticode. El APK usa la clave del proyecto para actualizar 0.16/0.17.

110 pruebas de lógica aprobadas, dos omitidas; comprobaciones Java de URL, recursos, sesiones privadas y dominios aprobadas. Pendiente prueba completa en Android físico y Windows. Se conserva el aviso del compilador SDK descrito en la investigación.

[Fuentes y alcance por integración](GITHUB-INTEGRATIONS.md) · [Descargas](../README.md#descargar-e-instalar)

El ZIP pasó la prueba de integridad de todos sus archivos. Se comprobó que ASAR y APK incluyen exactamente index-B-SgsvrK.js y el catálogo actual. La prueba de arranque Windows sigue bloqueada por la ACL que impide el acceso del sandbox a la carpeta del entorno; no se desactivó el sandbox.
