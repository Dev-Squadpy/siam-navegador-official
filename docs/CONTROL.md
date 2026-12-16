# Controles locales de Siam

## Política administrada

`BRUMA_POLICY_FILE` selecciona un JSON local, desplegado y protegido por el administrador del sistema. Sin esa variable el perfil conserva sus ajustes personales. Una política ilegible, de versión desconocida o con valores inválidos cancela el arranque sin sobrescribir el perfil.

```json
{
  "version": 1,
  "allowedOrigins": ["https://example.com"],
  "settings": {
    "historyDays": 0,
    "restoreTabs": false,
    "assistantEnabled": false,
    "blockTrackers": true
  },
  "downloads": false
}
```

Los orígenes son exactos, incluyendo protocolo y puerto. Omitir `allowedOrigins` permite navegación sin esa restricción; una lista vacía bloquea todos los destinos web. Se comprueban navegación, redirecciones, solicitudes de recursos y diagnóstico DNS. Los sockets ws/wss se comparan con el origen http/https equivalente. Los ajustes bloqueados también se imponen al cargar preferencias y al aprobar propuestas; forzar el bloqueo de rastreadores elimina las excepciones existentes e impide crear otras. Las descargas denegadas se cancelan antes del diálogo.

Ajustes administrables: `theme`, `mode`, `blockTrackers`, `assistantEnabled`, `restoreTabs`, `historyDays`. El indicador en Ajustes muestra las claves bloqueadas. La política se carga al arrancar y requiere reinicio para cambiar. No es un sandbox del sistema operativo ni una política para otros procesos o para el lector CLI. Controlar el acceso al archivo y a las variables de lanzamiento corresponde al despliegue. No se añade registro persistente de navegación.

## Acciones tipadas y selección

En el asistente de escritorio se pueden introducir propuestas JSON:

```json
{ "type": "navigate", "url": "https://example.com" }
```

La propuesta no realiza la navegación hasta pulsar **Aprobar navegación**. Se puede rechazar; caduca a los 60 segundos y cada identificador se consume una sola vez, incluso si falla la ejecución. Las políticas se verifican de nuevo al ejecutar. El alcance `navigation` admite solo HTTP/HTTPS sin credenciales.

```json
{ "type": "appearance", "theme": "forest" }
```

El alcance local `appearance` solo admite los temas permitidos por el validador y se ejecuta sin una aprobación adicional. No admite comandos, rutas, código o nombres de herramientas arbitrarios. El máximo es de 20 propuestas pendientes. El registro de operaciones vive en memoria, conserva hasta 100 eventos (tipo, alcance, resultado y fecha), y no incluye direcciones ni mensajes. Las propuestas pendientes sí muestran su destino para poder decidir. Al cerrar Siam desaparecen propuestas y registro.

**Preparar selección de la página** copia como máximo 12000 caracteres de la selección actual al cuadro del asistente. El usuario puede revisar o modificar el texto antes de enviarlo. No se transmite en ese paso. El botón requiere una página cargada; las páginas remotas no tienen acceso al IPC de la interfaz. Los mensajes de Ollama siguen siendo respuestas textuales: no se convierten automáticamente en acciones. El protocolo y el flujo de aprobación están disponibles desde la interfaz para integrar posteriormente modelos con herramientas.

## Terminal interactiva

```sh
node cli/bruma.mjs https://example.com --interactive
```

Introduce un número para seguir un enlace, una URL HTTP/HTTPS, `b` para volver o `q` para salir. Conserva texto simple, sin secuencias ANSI procedentes de páginas; mantiene los límites del lector existente y no ejecuta JavaScript ni hereda cookies del escritorio. Funciona sin cuentas, claves o modelos. La opción `--json` continúa disponible como salida no interactiva.

## Pendientes externos y de implementación

Las identidades de firma, actualizaciones automáticas firmadas y validación manual en equipos limpios o con lectores de pantalla siguen pendientes. Tor opcional conserva la comprobación de salida y el fallo cerrado, con pruebas de proxy local; la auditoría de fugas en la red real sigue pendiente.

La versión 0.14 ya incluye [bóveda cifrada y controles de agentes](SIAM-0.12.md), [Molly con motores intercambiables](INTEGRATIONS.md), [investigación DNS/RDAP/TLS](RESEARCH.md) y [personalización por recursos locales](INTEGRATIONS.md). Las respuestas de Molly no ejecutan herramientas; sus propuestas de apariencia se revisan y aplican con un botón. El protocolo JSON del asistente local descrito arriba es una función separada.

Siguen pendientes un servidor MCP de control, skills ejecutables de terceros, integración específica Dymo/Snatch, gestión avanzada de certificados de confianza y motores Gecko/CEF. [Estado actual y prioridades](../ROADMAP.md).

Los perfiles visuales y la vista dividida están disponibles desde 0.5; véase [IDENTITIES.md](IDENTITIES.md).

Desde 0.7, `settings.searchEngine` acepta `duckduckgo`, `google`, `bing`, `brave`, `ecosia` o `startpage` y puede bloquearse igual que otros ajustes. La VPN del equipo no puede controlarse desde perfiles administrados; corresponde a la gestión del sistema. Las propuestas IA no incluyen acciones VPN, rutas ejecutables ni comandos del sistema.
