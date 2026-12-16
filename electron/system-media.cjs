const { execFile } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
let cached = null,
  queried = 0,
  pending;
function readSystemMedia() {
  if (process.platform !== "win32") return Promise.resolve(null);
  if (pending) return pending;
  if (Date.now() - queried < 5500) return Promise.resolve(cached);
  queried = Date.now();
  pending = new Promise((resolve) => {
    // Read only the current session via the Windows media API. Script and executable are fixed.
    const powershell = path.join(
      process.env.SystemRoot || "C:\\Windows",
      "System32",
      "WindowsPowerShell",
      "v1.0",
      "powershell.exe",
    );
    const script = fs.readFileSync(path.join(__dirname, "system-media.ps1"), "utf8");
    execFile(
      powershell,
      [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-EncodedCommand",
        Buffer.from(script, "utf16le").toString("base64"),
      ],
      { timeout: 5000, maxBuffer: 24 * 1024, windowsHide: true },
      (error, out) => {
        try {
          const raw = error || !out.trim() ? null : JSON.parse(out);
          const display = (value, limit) =>
            String(value || "")
              .replace(/[\u0000-\u001f\u007f]/g, "")
              .trim()
              .slice(0, limit);
          const title = display(raw?.title, 180);
          cached =
            title && !/^(siam|electron)(\.|$)/i.test(raw.app)
              ? {
                  title,
                  artist: display(raw.artist, 100),
                  app: display(raw.app, 55),
                  playing: raw.playing === true,
                }
              : null;
        } catch {
          cached = null;
        }
        resolve(cached);
      },
    );
  }).finally(() => {
    pending = null;
  });
  return pending;
}
module.exports = { readSystemMedia };
