# Revisión de Siam 0.9

Fecha: 2026-10-31. Base: commit `5fda77eb95d1976bd7946284763207fc583fd3da` (Siam 0.8). Revisión manual de todos los cambios de código de 0.9 y de sus rutas de apoyo; no es una auditoría completa de Chromium/Electron ni un escaneo automatizado Codex Security.

Se revisaron la validación compartida en core/studio.mjs y personalization.mjs, el transporte de fuentes GLSL y sus diagnósticos en src/studio.jsx, el runtime gráfico de public/shader-frame.js y su generador, las entradas de archivos de música, el almacenamiento IndexedDB/Blob y sus URLs, la integración en la interfaz y el evento de medios en WebContents, CSP, recursos, metadatos e iconos de empaquetado. También se comprobaron pruebas, documentación y ausencia de cambios de dependencias.

## Límites y aislamiento

- El GLSL se compila como datos, nunca mediante eval/Function ni concatenación en un script HTML. Los programas se restringen a una función vec3 color, 8192 caracteres y operaciones de color; se rechazan arrays, bucles, macros, funciones auxiliares, texturas y variables de interfaz reservadas.
- El marco gráfico tiene origen opaco: sandbox allow-scripts sin allow-same-origin. No hereda preload, IPC ni acceso al almacenamiento del perfil. CSP impide conexiones de red y solo permite el runtime y el estilo estáticos con sus hashes SHA-256. El host y el marco verifican event.source. Los mensajes de error se muestran como texto de React.
- El motor limita el tamaño de render y FPS, suspende en segundo plano y respeta movimiento reducido. Los controladores gráficos siguen formando parte de la superficie de ataque del sistema; estos límites no garantizan ausencia de fallos del driver ni disponibilidad de WebGL.
- Audio local: máximo 20 MB, cabeceras MP3/WAV/Ogg/FLAC comprobadas, almacenamiento en el perfil mediante IndexedDB; sin rutas arbitrarias ni nuevas capacidades nativas. URLs Blob revocadas al cambiar/desmontar. La decodificación depende del motor multimedia y los archivos corruptos se notifican.
- No hay autoplay de música al abrir/reiniciar. Cambiar de pista pausa. Los mods no transportan audio local ni su nombre y no admiten JavaScript, CSS arbitrario o cambios de privacidad/red. El shader del mod pasa por el mismo límite de fuente, con revisión explícita antes de aplicarlo.
- Las páginas siguen aisladas, sin nuevos preloads ni comandos IPC. No se relajó webSecurity, verificación TLS ni sandbox. Los cambios CSP del documento principal se limitan a reproducir medios propios y Blob.

## Evidencia

- 42 pruebas de núcleo y entradas adversas aprobadas, ninguna omitida.
- Nueve suites de escritorio aprobadas: incluye compilación GLSL real y errores, rechazo de bucles, bloqueo de acceso a parent.document y localStorage desde el marco, ausencia de window.bruma, aplicación de temas/logos, avance real de currentTime en audio incluido y local, restauración pausada tras reiniciar.
- Suite UI/accesibilidad aprobada; build y format:check aprobados.
- npm audit --omit=dev: cero avisos conocidos en dependencias de producción. Ninguna versión de dependencia cambió.
- La aplicación empaquetada abre, carga el logo real y conserva sus listas de bloqueo, valores iniciales, preload y avisos de licencia. La suite desktop-studio también pasó contra el ejecutable empaquetado: compilación y aislamiento de shaders, audio incluido/local y reinicio sin autoplay.

No se identificaron vulnerabilidades explotables en los cambios revisados. Los paquetes locales son Linux x64 alfa sin firma; no se validaron instaladores Windows/macOS ni instalaciones en sistemas limpios. Los PNG son variantes generadas a partir de los logos aportados, no copias de los archivos originales de Windows. La revisión de 0.8 se conserva como documento histórico.

## Revisión de publicación y diseño

El rediseño conserva las políticas CSP, sandbox, emisores IPC y límites de fuentes GLSL. Añade únicamente estructura visual, navegación local de ajustes y un estado de disponibilidad del marco para las comprobaciones. La falta de WebGL se detecta por el diagnóstico exacto, contexto nulo y estado GPU deshabilitado. Solo la CI de macOS Intel permite validar esa recuperación: no se omiten las pruebas de aislamiento, música, persistencia ni rechazo de bucles, y la compilación GLSL continúa siendo obligatoria en las otras plataformas. Su ejecución en Intel queda explícitamente no realizada por falta de GPU, pendiente de hardware real. Se probaron localmente las rutas con WebGL y con WebGL desactivado de forma deliberada.
