# Hoja de ruta de Siam

Estado del código: **0.14.0**. La base de navegación es Chromium mediante Electron; la vista web es una interfaz complementaria con capacidades distintas. La disponibilidad de instaladores se consulta en [Releases](https://github.com/Dev-Squadpy/navegador/releases) y [Actions](https://github.com/Dev-Squadpy/navegador/actions/workflows/packages.yml).

## Disponible

| Área            | Implementación actual                                                                                                       | Guía                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Interfaz        | Inicio compacto, favicons originales, columna ajustable, modo iconos/borde y widgets opcionales.                            | [Diseño](DESIGN.md)                                                |
| Personalización | Superficies independientes, GIF, degradados animados, transparencia, bordes, fuentes, cursor, shaders, música y sonidos.    | [Personalización](docs/INTEGRATIONS.md)                            |
| Pestañas        | Árbol, grupos, sesiones, fijadas, restauración opcional, suspensión, silencio, recarga periódica y mosaico.                 | [Pestañas y control](docs/SIAM-0.12.md)                            |
| Perfiles        | Procesos y datos independientes; apariencia propia o copiada y selector rápido.                                             | [Espacios](docs/IDENTITIES.md)                                     |
| Importación     | Varios perfiles y categorías con selección por elemento; CSV de contraseñas hacia la bóveda cifrada.                        | [Importar](docs/INTEGRATIONS.md#importación-al-instalar-o-después) |
| Archivos        | Descarga por yt-dlp y conversión local de medios, imágenes, PDF, anotaciones, redacción y archivos comprimidos compatibles. | [Taller](docs/MEDIA.md)                                            |
| Molly           | OmniRoute/GPT4Free/Ollama/APIs compatibles, respaldo, memoria optativa y biblioteca por perfil.                             | [IA](docs/INTEGRATIONS.md#molly-motores-independientes)            |
| Extracción      | Scrapling opcional como parser CSS/XPath/Markdown de HTML revisado.                                                         | [Extracción](docs/INTEGRATIONS.md#scrapling-local)                 |
| Investigación   | DNS/RDAP/TLS, fuentes, grafo, documentos, notas, hipótesis y consultas autorizadas.                                         | [Investigación](docs/RESEARCH.md)                                  |
| Privacidad      | Filtros verificados, permisos por origen, privado temporal, DNS cifrado estricto, Tor opcional y diagnóstico.               | [Privacidad](docs/PRIVACY.md)                                      |
| Control         | Bóveda cifrada, extensiones MV3 locales limitadas, políticas administradas, lectura de agentes y compartir con permiso.     | [Control](docs/CONTROL.md)                                         |
| Distribución    | Flujo nativo para Linux x64, Windows x64 y macOS Intel/Apple Silicon, nueve descargas y manifiestos SHA-256.                | [Distribución](docs/DISTRIBUTION.md)                               |

## Prioridades siguientes

1. **Distribución mantenible.** Firma/notarización reales, instalación y desinstalación en equipos limpios y canal de actualización firmado con recuperación y rechazo de downgrades.
2. **Validación en dispositivos.** Lectores de pantalla, teclado y equipos físicos; GLSL en macOS Intel. Las pruebas automatizadas no sustituyen estas comprobaciones.
3. **Privacidad comprobable.** Capturas de tráfico y auditoría de fugas DNS/STUN/QUIC y actividad de fondo en red real. Tor y WARP se prueban además con adaptadores/fixtures locales; no equivalen a una auditoría de anonimato.
4. **Mantenimiento del bloqueo.** Actualizaciones verificadas de listas, cosmética en subframes y evaluación de reglas avanzadas/scriptlets.
5. **Memoria y herramientas de IA.** Evaluar recuperación semántica e integraciones de herramientas con permisos; la biblioteca actual usa búsqueda textual y las respuestas no ejecutan acciones.
6. **Evolución de espacios.** Gestión adicional de perfiles y sincronización optativa con un diseño de privacidad; la transferencia cifrada actual es manual.

## Propuestas que siguen fuera de esta entrega

- Un servidor MCP de control del navegador, paquetes ejecutables de skills y automatización autónoma de webs.
- Entrenamiento continuo de un modelo propio, acceso ilimitado gratuito a modelos o disponibilidad garantizada de proveedores externos.
- Un servicio de rastreo Scrapling con navegador, seguimiento masivo o mecanismos para superar controles de acceso.
- Cortafuegos/aislamiento de red del sistema al estilo Entropy Shield, I2P, servidor onion y defensas de huella equivalentes a Tor Browser.
- Motores Gecko/CEF intercambiables, cliente de correo IMAP/SMTP, CalDAV y sincronización automática entre personas.
- Integraciones específicas Dymo/Snatch, LiveEdit con escritura en proyectos, grabador Playwright y Database Studio.

Las ideas se incorporan cuando tienen implementación, límites documentados y comprobaciones. Los documentos `docs/RELEASE-*` y `docs/SIAM-*` conservan el historial de versiones; no sustituyen esta lista de estado actual.
