const { spawn } = require("node:child_process");
const fs = require("node:fs/promises");
const path = require("node:path");

function torOptions(argv) {
  const enabled = argv.includes("--bruma-tor");
  const source =
    argv.find((v) => v.startsWith("--bruma-tor-source="))?.slice("--bruma-tor-source=".length) ??
    "managed";
  const value =
    argv.find((v) => v.startsWith("--bruma-tor-port="))?.slice("--bruma-tor-port=".length) ??
    (source === "external" ? "9050" : "9152");
  if (!enabled) return { enabled: false };
  if (
    !["managed", "external"].includes(source) ||
    !/^\d{1,5}$/.test(value) ||
    +value < 1 ||
    +value > 65535
  )
    throw Error("Configuración Tor inválida.");
  return { enabled, source, port: +value };
}
function proxyConfig(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Puerto Tor inválido.");
  return {
    mode: "fixed_servers",
    proxyRules: `socks5://127.0.0.1:${port}`,
    proxyBypassRules: "<-loopback>",
  };
}
function hardenTor(commandLine, port) {
  commandLine.appendSwitch("proxy-server", proxyConfig(port).proxyRules);
  commandLine.appendSwitch("proxy-bypass-list", "<-loopback>");
  commandLine.appendSwitch("host-resolver-rules", "MAP * ~NOTFOUND , EXCLUDE 127.0.0.1");
  commandLine.appendSwitch("force-webrtc-ip-handling-policy", "disable_non_proxied_udp");
  commandLine.appendSwitch("disable-quic");
  commandLine.appendSwitch("dns-prefetch-disable");
  commandLine.appendSwitch("disable-background-networking");
}
async function startTor({
  binary = "tor",
  directory,
  port,
  onProgress = () => {},
  onExit = () => {},
  timeout = 120000,
  spawnProcess = spawn,
  signal,
}) {
  proxyConfig(port);
  signal?.throwIfAborted();
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const config = path.join(directory, "bruma-torrc");
  await fs.writeFile(config, "# Managed by Bruma; no system torrc is loaded.\n", { mode: 0o600 });
  signal?.throwIfAborted();
  const child = spawnProcess(
    binary,
    [
      "-f",
      config,
      "--ClientOnly",
      "1",
      "--RunAsDaemon",
      "0",
      "--DataDirectory",
      directory,
      "--SocksPort",
      `127.0.0.1:${port}`,
      "--ControlPort",
      "0",
      "--DNSPort",
      "0",
      "--TransPort",
      "0",
      "--SafeSocks",
      "1",
      "--Log",
      "notice stdout",
    ],
    { stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
  );
  // Never return raw logs: paths, network details and bridge information can be sensitive.
  let stopped = false;
  let stopping;
  const stop = () => {
    stopped = true;
    if (!child.pid || child.exitCode !== null || child.signalCode !== null)
      return Promise.resolve();
    if (stopping) return stopping;
    stopping = new Promise((resolve) => {
      const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
      timer.unref();
      child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
      child.kill();
    });
    return stopping;
  };
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      stop();
      reject(
        Error("Tor tardó demasiado en conectar. Revisa la red o el puerto e inténtalo de nuevo."),
      );
    }, timeout);
    let buffer = "",
      complete = false;
    const abort = () => {
      stop();
      finish(Error("Conexión Tor cancelada."));
    };
    const finish = (error) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve();
    };
    signal?.addEventListener("abort", abort, { once: true });
    child.stdout.on("data", (chunk) => {
      buffer = (buffer + chunk.toString()).slice(-8192);
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) {
        const match = line.match(/Bootstrapped (\d{1,3})%/);
        if (!match || complete) continue;
        const progress = Math.min(100, +match[1]);
        onProgress(progress);
        if (progress === 100) {
          complete = true;
          finish();
        }
      }
    });
    child.stderr.on("data", () => {});
    child.once("error", () => {
      finish(
        Error(
          "No se pudo iniciar Tor. Instala Tor o configura BRUMA_TOR_BINARY con la ruta de su ejecutable.",
        ),
      );
    });
    child.once("exit", () => {
      if (!complete)
        finish(
          Error(
            "Tor se cerró antes de conectar. Comprueba que el puerto esté libre y que Tor esté instalado.",
          ),
        );
      if (!stopped) onExit();
    });
  });
  return { ready, stop, child };
}
module.exports = { torOptions, proxyConfig, hardenTor, startTor };
