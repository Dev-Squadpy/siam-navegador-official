# Publicar un diseño de Siam

1. Abre Studio → Creator y elige tus tarjetas. Pulsa **Ver JSON**.
2. Revisa el archivo. Incluye el diseño y las claves de tarjeta. Los datos de tus notas, las credenciales y los archivos locales quedan fuera.
3. Añade tu objeto al array de [boards.json](boards.json) con nombre, autor y versión propia. Sigue los ejemplos. La versión de esquema es 1 y permissions debe estar vacío.
4. Ejecuta `node --test tests/board-sdk.test.mjs` y envía una solicitud de integración. La comunidad puede consultar los diseños aceptados desde Store.

## SDK y MCP local

El módulo [board-sdk.mjs](../core/board-sdk.mjs) exporta board, snapshot, fromPrompt y settingsFor. Solo admite tarjetas del catálogo y estilos acotados. No instala código de terceros. Los diseños pueden incluir tarjetas que usan Internet cuando el usuario las activa.

Para usar el servidor nativo configura la ruta absoluta a `siam-mcp.exe` o ejecuta `npm run --silent mcp` desde el repositorio con Rust estable y Cargo. [Guía](../native/siam-mcp/README.md). Como alternativa de compatibilidad configura el comando `node` con la ruta absoluta a [cli/studio-mcp.mjs](../cli/studio-mcp.mjs) como argumento. Usa transporte stdio sin puertos de red. Permite consultar el catálogo integrado, buscar, proponer, configurar y previsualizar diseños. Copia la propuesta a Creator para revisarla. No permite controlar las pestañas, leer el perfil ni ejecutar código. No se requiere Node para usar el APK.
