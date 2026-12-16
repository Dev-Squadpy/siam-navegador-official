#!/usr/bin/env bash
set -euo pipefail
cd /workspace/navegador
# El código de Bruma debe estar presente en el checkout o en la instantánea publicada.
test -f package-lock.json
export npm_config_cache=/workspace/.npm-cache
export electron_config_cache=/workspace/.electron-cache
export NODE_USE_ENV_PROXY=1
# El usuario autorizó la CA del proxy para Chromium en este entorno.
# NSS necesita acceso de escritura; ejecutar con permisos para el almacén del usuario.
if [ -n "${NODE_EXTRA_CA_CERTS:-}" ]; then
  test -f "$NODE_EXTRA_CA_CERTS"
  openssl x509 -in "$NODE_EXTRA_CA_CERTS" -noout -checkend 0 >/dev/null
  mkdir -p "$HOME/.pki/nssdb"
  if [ ! -f "$HOME/.pki/nssdb/cert9.db" ]; then
    certutil -N --empty-password -d "sql:$HOME/.pki/nssdb"
  fi
  # NSS conserva el alias existente si el certificado ya está registrado.
  certutil -A -d "sql:$HOME/.pki/nssdb" -n OpenAI-cloud-runtime -t 'C,,' -i "$NODE_EXTRA_CA_CERTS"
fi

npm ci --no-audit --no-fund
node node_modules/electron/install.js
npm test
npm run build
npm run test:desktop
npm run format:check
