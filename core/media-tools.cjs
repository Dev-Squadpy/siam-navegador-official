const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const RELEASE = "2026.10.26";
function run(binary, args, { signal, cwd, timeout = 120000, onLine, maxOutput = 12000000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {
      shell: false,
      windowsHide: true,
      detached: process.platform !== "win32",
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });
    let output = "",
      error = "",
      pending = "",
      failure;
    const stop = () => {
      failure ||= Error("Operación cancelada.");
      if (!child.pid) return;
      if (process.platform === "win32") {
        const killer = spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
          shell: false,
          windowsHide: true,
          stdio: "ignore",
        });
        killer.once("error", () => child.kill("SIGKILL"));
      } else {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          child.kill("SIGKILL");
        }
      }
    };
    const timer = setTimeout(() => {
      failure = Error("La operación superó el tiempo disponible.");
      stop();
    }, timeout);
    signal?.addEventListener("abort", stop, { once: true });
    if (signal?.aborted) stop();
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (Buffer.byteLength(output) > maxOutput) {
        failure = Error("Respuesta demasiado grande.");
        stop();
      }
      if (onLine) {
        pending += chunk;
        const lines = pending.split(/[\r\n]/);
        pending = lines.pop();
        for (const line of lines) onLine(line);
      }
    });
    child.stderr.on("data", (chunk) => {
      error = (error + chunk).slice(-8000);
    });
    child.once("error", (e) => {
      failure = e;
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      if (failure) reject(failure);
      else if (code !== 0)
        reject(
          Error(
            `El motor no pudo procesar el archivo (código ${code}). ${
              error
                .split(/\r?\n/)
                .filter((l) => /^ERROR:/.test(l))
                .at(-1)
                ?.slice(0, 300) || ""
            }`,
          ),
        );
      else resolve(output);
    });
  });
}
function asset() {
  if (process.platform === "win32" && process.arch === "x64") return "yt-dlp.exe";
  if (process.platform === "darwin") return "yt-dlp_macos";
  if (process.platform === "linux" && process.arch === "x64") return "yt-dlp_linux";
  if (process.platform === "linux" && process.arch === "arm64") return "yt-dlp_linux_aarch64";
  throw Error("Este sistema necesita yt-dlp instalado por separado.");
}
async function installYtdlp(directory, fetcher = fetch, signal) {
  const name = asset(),
    base = `https://github.com/yt-dlp/yt-dlp/releases/download/${RELEASE}`;
  const sums = await fetcher(`${base}/SHA2-256SUMS`, { signal });
  if (!sums.ok) throw Error("No se pudieron verificar las sumas oficiales de yt-dlp.");
  const manifest = await sums.text();
  const expected = manifest
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/))
    .find((parts) => parts[1]?.replace(/^\*/, "") === name)?.[0];
  if (!/^[a-f0-9]{64}$/i.test(expected || "")) throw Error("Falta la suma oficial del motor.");
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = path.join(directory, crypto.randomUUID() + ".download");
  try {
    const response = await fetcher(`${base}/${name}`, { signal });
    if (!response.ok) throw Error("No se pudo descargar yt-dlp.");
    const file = await fs.open(temporary, "wx", 0o600),
      hash = crypto.createHash("sha256");
    let size = 0;
    try {
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > 150000000) throw Error("Motor demasiado grande.");
        hash.update(chunk);
        await file.write(chunk);
      }
    } finally {
      await file.close();
    }
    if (hash.digest("hex") !== expected.toLowerCase())
      throw Error("La verificación SHA-256 de yt-dlp falló.");
    await fs.chmod(temporary, 0o700);
    const destination = path.join(
      directory,
      process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp",
    );
    await fs.rename(temporary, destination);
    return destination;
  } finally {
    await fs.rm(temporary, { force: true });
  }
}
async function tools(directory) {
  const configured = (name) => {
    const value = process.env[name];
    if (value && !path.isAbsolute(value)) throw Error(`${name} debe ser una ruta absoluta.`);
    return value;
  };
  let ffmpeg = configured("SIAM_FFMPEG_PATH") || "ffmpeg";
  let ytdlp = configured("SIAM_YTDLP_PATH") || "yt-dlp";
  try {
    await run(ffmpeg, ["-version"], { timeout: 10000 });
  } catch {
    ffmpeg = require("ffmpeg-static")?.replace("app.asar", "app.asar.unpacked");
    try {
      await run(ffmpeg, ["-version"], { timeout: 10000 });
    } catch {
      ffmpeg = null;
    }
  }
  try {
    await run(ytdlp, ["--version"], { timeout: 10000 });
  } catch {
    ytdlp = path.join(directory, process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
    try {
      await run(ytdlp, ["--version"], { timeout: 10000 });
    } catch {
      ytdlp = null;
    }
  }
  return { ffmpeg, ytdlp };
}
module.exports = { run, tools, installYtdlp, RELEASE };
