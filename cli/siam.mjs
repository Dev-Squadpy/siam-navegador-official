#!/usr/bin/env node
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import { existsSync } from "node:fs";
import { parseLaunch } from "../core/launch.mjs";
import { listIdentities, readIdentity } from "../core/identities.cjs";
const args = process.argv.slice(2);
if (!args.length || args.includes("--help")) {
  console.log(`Siam · escritorio
Uso: npm run siam -- [https://example.com] [opciones]
  --list-profiles           Lista identificadores y nombres sin abrir ventanas
  --profile=ID             Abre un perfil; repite para abrir varios a la vez
  --layout=NOMBRE          classic, left, right, bottom, focus, compact
  --free-software-only     Bloquea componentes sin licencia verificada
  --setup                  Abre la configuración inicial
  --data-dir=RUTA          Directorio raíz de los perfiles
  --policy=archivo.json    Política administrada
  --gamer                  Edición visual GX
SIAM_EXECUTABLE puede indicar la ruta absoluta de una instalación.
Los cambios de disposición y modo libre se guardan por perfil. Si el perfil
ya está abierto, ciérralo antes de cambiar sus opciones de arranque.
El lector sin interfaz sigue en npm run terminal -- URL.`);
} else {
  try {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const options = parseLaunch(args);
    if (options.policy && !existsSync(options.policy)) throw Error("No existe la política.");
    let binary = process.env.SIAM_EXECUTABLE,
      prefix = [];
    if (binary && !path.isAbsolute(binary))
      throw Error("SIAM_EXECUTABLE debe ser una ruta absoluta.");
    const installedRoot =
      process.platform === "win32"
        ? path.join(
            process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
            "bruma-browser",
          )
        : process.platform === "darwin"
          ? path.join(os.homedir(), "Library", "Application Support", "bruma-browser")
          : path.join(
              process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"),
              "bruma-browser",
            );
    const dataDir =
      options.dataDir ||
      process.env.BRUMA_DATA_DIR ||
      (binary ? installedRoot : path.join(root, ".bruma-profile"));
    if (options.list) {
      console.log(JSON.stringify(await listIdentities(dataDir), null, 2));
    } else {
      for (const id of options.profiles) if (id !== "default") await readIdentity(dataDir, id);
      if (!binary) {
        binary = (await import("electron")).default;
        prefix = [root];
      }
      const codes = await Promise.all(
        options.profiles.map(
          (id) =>
            new Promise((resolve, reject) => {
              const child = spawn(binary, [...prefix, `--bruma-profile=${id}`, ...options.flags], {
                stdio: "inherit",
                shell: false,
                env: { ...process.env, BRUMA_DATA_DIR: dataDir },
              });
              child.once("error", reject);
              child.once("exit", (code) => resolve(code ?? 1));
            }),
        ),
      );
      process.exitCode = codes.find((code) => code !== 0) || 0;
    }
  } catch (e) {
    console.error(`Siam: ${e.message}`);
    process.exitCode = 1;
  }
}
