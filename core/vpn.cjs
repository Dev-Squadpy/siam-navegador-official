const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const fs = require("node:fs/promises");
const path = require("node:path");
const execute = promisify(execFile);
const DOWNLOAD_URL = "https://one.one.one.one/";
function candidates(platform = process.platform, env = process.env) {
  const custom = env.BRUMA_WARP_BINARY;
  if (custom && !path.isAbsolute(custom))
    throw Error("BRUMA_WARP_BINARY debe ser una ruta absoluta.");
  return [
    custom,
    ...(platform === "win32"
      ? [
          path.join(
            env.ProgramFiles || "C:\\Program Files",
            "Cloudflare",
            "Cloudflare WARP",
            "warp-cli.exe",
          ),
        ]
      : platform === "darwin"
        ? [
            "/Applications/Cloudflare WARP.app/Contents/Resources/warp-cli",
            "/usr/local/bin/warp-cli",
          ]
        : ["/usr/bin/warp-cli", "/usr/local/bin/warp-cli"]),
  ].filter(Boolean);
}
async function findBinary() {
  for (const file of candidates()) {
    try {
      await fs.access(file);
      return file;
    } catch {}
  }
  return null;
}
async function run(binary, args) {
  return (
    await execute(binary, args, {
      timeout: 10000,
      maxBuffer: 65536,
      windowsHide: true,
      env: { ...process.env, LC_ALL: "C" },
    })
  ).stdout;
}
async function fetchTrace() {
  const res = await fetch("https://www.cloudflare.com/cdn-cgi/trace", {
    signal: AbortSignal.timeout(10000),
    redirect: "error",
    cache: "no-store",
    credentials: "omit",
  });
  if (!res.ok) throw Error("No se pudo comprobar el túnel.");
  let text = "";
  for await (const chunk of res.body) {
    text += new TextDecoder().decode(chunk);
    if (text.length > 8192) throw Error("Respuesta de comprobación demasiado grande.");
  }
  return text;
}
function createVPN({
  find = findBinary,
  exec = run,
  trace = fetchTrace,
  now = Date.now,
  delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  let state = {
      provider: "Cloudflare WARP",
      status: "unknown",
      verifiedUntil: 0,
      message: "Comprueba el estado del cliente WARP instalado.",
    },
    busy = false;
  const snapshot = () => ({
    ...state,
    status: state.status === "connected" && state.verifiedUntil <= now() ? "unknown" : state.status,
    busy,
    message:
      state.status === "connected" && state.verifiedUntil <= now()
        ? "La verificación ha caducado. Vuelve a comprobar el túnel."
        : state.message,
  });
  async function inspect(binary) {
    const raw = (await exec(binary, ["status"])).replace(/\x1b\[[0-9;]*m/g, "");
    if (
      /^(?:Status update:\s*)?Connected\s*$/im.test(raw) &&
      !/^(?:Status update:\s*)?Disconnected\b/im.test(raw)
    ) {
      try {
        const text = await trace();
        const verified = /^warp=(on|plus)\s*$/m.test(text);
        state = {
          ...state,
          status: verified ? "connected" : "unverified",
          verifiedUntil: verified ? now() + 60000 : 0,
          message: verified
            ? "Túnel WARP verificado con Cloudflare."
            : "El cliente está conectado, pero no se confirmó el túnel. No se marca como protegido.",
        };
      } catch {
        state = {
          ...state,
          status: "unverified",
          verifiedUntil: 0,
          message:
            "El cliente está conectado; no se pudo verificar la salida. Revisa la red o el proxy y vuelve a comprobar.",
        };
      }
    } else {
      state = {
        ...state,
        verifiedUntil: 0,
        status:
          /^(?:Status update:\s*)?(?:Re)?Connecting\b/im.test(raw) && !/disconnected/i.test(raw)
            ? "connecting"
            : /registration|register/i.test(raw)
              ? "setup"
              : /disconnected/i.test(raw)
                ? "disconnected"
                : "unknown",
        message: "Completa la configuración inicial en la aplicación oficial WARP si es necesario.",
      };
    }
    return snapshot();
  }
  return {
    snapshot,
    async command(action, consent = false) {
      if (!["status", "connect", "disconnect"].includes(action))
        throw Error("Operación VPN inválida.");
      if (action !== "status" && consent !== true)
        throw Error("Confirma el cambio de conexión del equipo.");
      if (busy) throw Error("Hay una operación VPN en curso.");
      busy = true;
      try {
        const binary = await find();
        if (!binary) {
          state = {
            ...state,
            status: "unavailable",
            verifiedUntil: 0,
            message:
              "Instala Cloudflare WARP gratuito y completa su configuración inicial. Siam no instala servicios ni acepta sus términos por ti.",
          };
          return { ...snapshot(), busy: false };
        }
        if (action === "connect") {
          state = { ...state, status: "connecting", verifiedUntil: 0 };
          await exec(binary, ["mode", "warp+doh"]);
          await exec(binary, ["connect"]);
        }
        if (action === "disconnect") {
          state = { ...state, status: "unknown", verifiedUntil: 0 };
          await exec(binary, ["disconnect"]);
        }
        let result = await inspect(binary);
        // WARP completes the handshake after CLI connect exits. Stop on a stable state.
        if (action === "connect") {
          for (const ms of [400, 800, 1600, 2400]) {
            if (result.status !== "connecting") break;
            await delay(ms);
            result = await inspect(binary);
          }
        }
        return { ...result, busy: false };
      } catch {
        state = {
          ...state,
          status: "error",
          verifiedUntil: 0,
          message:
            "No se pudo controlar WARP. Comprueba que su servicio esté iniciado y configurado en la aplicación oficial.",
        };
        return { ...snapshot(), busy: false };
      } finally {
        busy = false;
      }
    },
  };
}
module.exports = { createVPN, candidates, DOWNLOAD_URL };
