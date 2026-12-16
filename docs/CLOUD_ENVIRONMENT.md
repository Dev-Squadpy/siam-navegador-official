# Desarrollo de Siam en la nube

Usa el checkout existente en `/workspace/navegador`. Cada tarea cloud ya está aislada; no hace falta otro worktree. Conserva los cambios y archivos del usuario. El proyecto se mantiene en [Dev-Squadpy/navegador](https://github.com/Dev-Squadpy/navegador).

## Preparar y ejecutar

Requiere Node.js 24 y las dependencias fijadas en `package-lock.json`. Las instantáneas pueden conservar `node_modules`, Electron y `dist`; los procesos necesitan iniciarse de nuevo. Si faltan dependencias, usa el setup guardado o ejecuta:

```sh
npm ci
node node_modules/electron/install.js
npm run build
```

Conserva el proxy y las CA de la plataforma, TLS y comprobaciones de integridad. Cuando el directorio personal sea de solo lectura, usa las cachés del workspace configuradas por el entorno. La política de red vigente decide los destinos; que Git funcione no demuestra acceso a la API de GitHub, proveedores de IA o todos los CDN de vídeo.

| Comando                    | Uso                                                            |
| -------------------------- | -------------------------------------------------------------- |
| `npm run dev`              | Interfaz web y APIs locales, puerto 5173.                      |
| `npm run preview`          | Vista previa del build, puerto 4173.                           |
| `npm run web`              | Servidor local del build con investigación/Molly, puerto 4173. |
| `npm start`                | Compila y abre la aplicación Electron.                         |
| `node scripts/test-ui.mjs` | Inicia Vite, prueba UI y accesibilidad, y detiene su servidor. |
| `npm run test:desktop`     | Navegación e integraciones Electron con perfiles temporales.   |

Para puertos ocupados, elige otro puerto explícito en el proceso que inicias; no detengas procesos ajenos. No generes enlaces loopback de vista previa para el usuario.

## Scrapling y motores externos

Scrapling es opcional y se prepara separadamente:

```sh
python3 -m venv /workspace/.venvs/siam-extraction
/workspace/.venvs/siam-extraction/bin/python -m pip install -r requirements-extraction.txt
export SIAM_PYTHON=/workspace/.venvs/siam-extraction/bin/python
npm run dev
```

OmniRoute, GPT4Free, Ollama, Tor y WARP no están incluidos en el instalador ni se inician automáticamente. Configura servicios reales y destinos autorizados conforme a la [guía de integraciones](INTEGRATIONS.md). Las pruebas locales de IA usan proveedores controlados y no acreditan modelos gratuitos disponibles en Internet. No guardes claves en el código, capturas ni logs.

## Navegador de prueba y sandbox

`node scripts/test-ui.mjs` utiliza el Chromium instalado por Playwright; `CHROMIUM_PATH` permite elegir otro. Las pruebas de personalización/investigación usan el mismo mecanismo. `npm run test:ui` necesita un servidor activo y utiliza `/usr/bin/chromium` si no se define otra ruta.

Sin pantalla, las pruebas nativas usan `--ozone-platform=headless`. Conserva el sandbox de Chromium y un usuario sin privilegios de root; no uses `--no-sandbox`, `--ignore-certificate-errors` ni excepciones que acepten certificados inválidos.

La ejecución restringida puede impedir abrir sockets locales, iniciar Chromium o escribir en NSS. En ese caso usa la ejecución autorizada correspondiente, manteniendo el sandbox interno del navegador. Las CA de desarrollo se gestionan según la configuración del entorno y no se empaquetan para usuarios finales. Un acceso HTTPS comprobado no acredita conectividad a otros destinos.

## Comprobar, capturar y empaquetar

```sh
npm test
npm run format:check
node scripts/test-ui.mjs
npm run test:research
# Requieren Python/Scrapling y SIAM_PYTHON:
npm run test:customization
npm run test:desktop:integrations
npm run package:dir
npm run test:package
```

Para pruebas gráficas sin GPU, `SIAM_TEST_SOFTWARE_GPU=1` activa SwiftShader en los tests correspondientes; no cambia el producto distribuido. Los resultados temporales van a `artifacts/` y los paquetes a `release/`, ambos excluidos de Git.

Las capturas versionadas se regeneran con [docs/screenshots/capture.mjs](screenshots/capture.mjs), usando un perfil temporal de ejemplo. [Procedimiento](screenshots/README.md).

El setup del entorno se guarda mediante el flujo de configuración del servicio. Guardar un borrador no publica la configuración ni inicia procesos de desarrollo. [Distribución y publicación del proyecto](DISTRIBUTION.md).
