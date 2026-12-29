const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { safeFilename } = require("./downloads.cjs");
const { kind, FORMATS, remoteURL, options, readArchive } = require("../core/media.cjs");
const { tools, run, installYtdlp } = require("../core/media-tools.cjs");
// Defer native codecs and PDF libraries until the first conversion or preview.
const converter = () => require("./media-convert.cjs");

function createMedia({
  dialog,
  getWindow,
  getDirectory,
  getToolsDirectory,
  changed,
  guard,
  fetcher,
}) {
  const sources = new Map(),
    probes = new Map(),
    jobs = [],
    active = new Map();
  let capabilities = { ffmpeg: false, ytdlp: false },
    engines = {},
    capture = false,
    pending = null,
    installing = false;
  let previewBusy = false,
    probing = false,
    probeController,
    probeRunning,
    installController,
    installRunning,
    disposed = false;
  const publish = () => {
    if (!disposed) changed();
  };
  async function refreshTools() {
    guard(false);
    engines = await tools(getToolsDirectory());
    capabilities = { ffmpeg: !!engines.ffmpeg, ytdlp: !!engines.ytdlp };
    publish();
    return capabilities;
  }
  async function add(filename, owned = false, name) {
    if (disposed) throw Error("El taller se ha cerrado.");
    if (sources.size >= 30) throw Error("Máximo 30 archivos; limpia el taller para continuar.");
    const resolved = await fs.realpath(filename),
      info = await fs.stat(resolved);
    if (!info.isFile() || info.size > 2 * 1024 * 1024 * 1024)
      throw Error("Elige un archivo de hasta 2 GB.");
    const source = {
      id: crypto.randomUUID(),
      path: resolved,
      name: safeFilename(name || path.basename(resolved)),
      size: info.size,
      owned,
    };
    source.kind = kind(source.name);
    const limit = { image: 40000000, pdf: 100000000, archive: 128 * 1024 * 1024 }[source.kind];
    if (limit && info.size > limit) throw Error("Archivo demasiado grande para este formato.");
    sources.set(source.id, source);
    pending = source.id;
    publish();
    return source.id;
  }
  function source(id) {
    const value = sources.get(id);
    if (!value) throw Error("Selecciona un archivo del taller.");
    return value;
  }
  function createJob(label, work) {
    guard(false);
    if (active.size >= 2 || jobs.length >= 50)
      throw Error("Máximo dos operaciones simultáneas; limpia las terminadas para continuar.");
    const job = { id: crypto.randomUUID(), label, status: "preparing", progress: "Preparando…" },
      abort = new AbortController();
    jobs.unshift(job);
    active.set(job.id, abort);
    publish();
    const progress = (value) => {
      job.progress = String(value).slice(0, 100);
      publish();
    };
    const promise = (async () => {
      let directory;
      try {
        directory = await fs.mkdtemp(path.join(os.tmpdir(), "siam-media-"));
        await work({ directory, signal: abort.signal, job, progress });
        abort.signal.throwIfAborted();
        job.status = "completed";
        job.progress = "Listo";
      } catch (e) {
        job.status = abort.signal.aborted ? "cancelled" : "failed";
        job.error = abort.signal.aborted
          ? "Operación cancelada."
          : String(e.message || "No se pudo completar la operación.").slice(0, 500);
      } finally {
        if (directory) await fs.rm(directory, { recursive: true, force: true }).catch(() => {});
        active.delete(job.id);
        publish();
      }
    })();
    abort.promise = promise;
    return { id: job.id };
  }
  async function save(output, name, inputs, signal) {
    signal.throwIfAborted();
    const selection = dialog.showSaveDialog(getWindow(), {
      title: "Guardar resultado",
      defaultPath: path.join(getDirectory(), safeFilename(name)),
      properties: ["showOverwriteConfirmation"],
    });
    let onAbort;
    const cancelled = new Promise((_, reject) => {
      onAbort = () => reject(Error("Operación cancelada."));
      signal.addEventListener("abort", onAbort, { once: true });
      if (signal.aborted) onAbort();
    });
    let result;
    try {
      result = await Promise.race([selection, cancelled]);
    } finally {
      signal.removeEventListener("abort", onAbort);
    }

    if (result.canceled || !result.filePath) throw Error("No se eligió un destino.");
    signal.throwIfAborted();
    let existing;
    try {
      existing = await fs.realpath(result.filePath);
      if ((await fs.lstat(result.filePath)).isSymbolicLink())
        throw Error("El destino es un enlace simbólico.");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    const canonical = (p) =>
      process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p);
    if (inputs.some((s) => canonical(s.path) === canonical(existing || result.filePath)))
      throw Error("Elige otro nombre: el archivo original se conserva.");
    const temporary = path.join(path.dirname(result.filePath), `.siam-${crypto.randomUUID()}.tmp`);
    try {
      await fs.copyFile(output, temporary, require("node:fs").constants.COPYFILE_EXCL);
      signal.throwIfAborted();
      await fs.rename(temporary, result.filePath);
    } finally {
      await fs.rm(temporary, { force: true }).catch(() => {});
    }
    return safeFilename(path.basename(result.filePath));
  }
  const ytdlpArgs = () => [
    "--ignore-config",
    "--no-plugin-dirs",
    "--no-playlist",
    "--no-warnings",
    ...(process.env.NODE_EXTRA_CA_CERTS ? ["--compat-options", "no-certifi"] : []),
  ];
  return {
    refreshTools,
    add,
    snapshot: () => ({
      sources: [...sources.values()].map(({ path, owned, ...s }) => ({
        ...s,
        formats: FORMATS[s.kind] || [],
      })),
      jobs: jobs.map((j) => ({ ...j })),
      capabilities,
      capture,
      pending,
      installing,
    }),
    setCapture(value) {
      guard(false);
      capture = value === true;
      publish();
    },
    captureEnabled: () => capture,
    async pick() {
      guard(false);
      const result = await dialog.showOpenDialog(getWindow(), {
        title: "Añadir al taller local",
        properties: ["openFile", "multiSelections"],
      });
      if (result.canceled) return [];
      const ids = [];
      for (const p of result.filePaths.slice(0, 30)) ids.push(await add(p));
      return ids;
    },
    async drop(paths) {
      guard(false);
      if (!Array.isArray(paths) || paths.length > 30) throw Error("Máximo 30 archivos.");
      const ids = [];
      for (const p of paths) ids.push(await add(p));
      return ids;
    },
    async preview(id, page = 1) {
      guard(false);
      if (previewBusy) throw Error("Espera a que termine la vista previa.");
      previewBusy = true;
      try {
        return await converter().preview(source(id), page);
      } finally {
        previewBusy = false;
      }
    },
    async install() {
      guard(true);
      if (installing) throw Error("La instalación ya está en curso.");
      installing = true;
      publish();
      try {
        installController = new AbortController();
        installRunning = installYtdlp(
          getToolsDirectory(),
          fetcher,
          AbortSignal.any([installController.signal, AbortSignal.timeout(180000)]),
        );
        await installRunning;
        await refreshTools();
      } finally {
        installing = false;
        installRunning = null;
        publish();
      }
    },
    async probe(input) {
      guard(true);
      if (probing) throw Error("Ya hay un enlace en análisis.");
      probing = true;
      probeController = new AbortController();
      try {
        const url = remoteURL(input);
        if (!engines.ytdlp) await refreshTools();
        if (!engines.ytdlp) throw Error("Prepara el motor de vídeo para analizar el enlace.");
        const info = JSON.parse(
          await (probeRunning = run(
            engines.ytdlp,
            [...ytdlpArgs(), "--dump-single-json", "--skip-download", "--", url],
            { timeout: 90000, signal: probeController.signal },
          )),
        );
        if (info.is_live || info.has_drm)
          throw Error("No se admiten emisiones en directo ni contenido con DRM.");
        if (info._type === "playlist") throw Error("Pega un enlace a un solo vídeo.");
        const heights = [
          ...new Set(
            (info.formats || [])
              .filter(
                (f) =>
                  f.vcodec &&
                  f.vcodec !== "none" &&
                  Number.isInteger(f.height) &&
                  f.height > 0 &&
                  f.height <= 4320,
              )
              .map((f) => f.height),
          ),
        ]
          .sort((a, b) => b - a)
          .slice(0, 12);
        const choices = heights.flatMap((h) =>
          ["mp4", "webm"].map((format) => ({
            id: `${format}-${h}`,
            format,
            height: h,
            label: `${h}p · ${format.toUpperCase()}`,
            size: Math.max(
              ...(info.formats || [])
                .filter((f) => f.height === h)
                .map((f) => Number(f.filesize || f.filesize_approx) || 0),
            ),
          })),
        );
        if (!choices.length && info.vcodec !== "none")
          choices.push({ id: "mp4-best", format: "mp4", height: 0, label: "Mejor vídeo · MP4" });
        choices.push({ id: "mp3", format: "mp3", height: 0, label: "Solo audio · MP3" });
        const id = crypto.randomUUID(),
          title = String(info.title || "Vídeo").slice(0, 200);
        if (probes.size >= 20) probes.delete(probes.keys().next().value);
        probes.set(id, { url, title, choices, expires: Date.now() + 600000 });
        return { id, title, duration: Number(info.duration) || 0, choices };
      } finally {
        probing = false;
        probeRunning = null;
      }
    },
    download(id, choiceId) {
      guard(true);
      const probe = probes.get(id),
        choice = probe?.choices.find((c) => c.id === choiceId);
      if (!probe || probe.expires < Date.now() || !choice)
        throw Error("Analiza de nuevo el enlace y elige un formato.");
      if (!engines.ffmpeg || !engines.ytdlp) throw Error("Se necesitan yt-dlp y FFmpeg.");
      return createJob(probe.title, async ({ directory, signal, job, progress }) => {
        job.status = "downloading";
        publish();
        const selection =
          choice.format === "mp3"
            ? "bestaudio/best"
            : choice.height
              ? `bestvideo[height<=${choice.height}]+bestaudio/best[height<=${choice.height}]`
              : "bestvideo+bestaudio/best";
        const args = [
          ...ytdlpArgs(),
          "--format",
          selection,
          "--ffmpeg-location",
          engines.ffmpeg,
          "--merge-output-format",
          "mkv",
          "--max-filesize",
          "2G",
          "--no-mtime",
          "--restrict-filenames",
          "--newline",
          "--progress",
          "--progress-template",
          "download:SIAM:%(progress._percent_str)s",
          "--output",
          path.join(directory, "download.%(ext)s"),
          "--",
          probe.url,
        ];
        await run(engines.ytdlp, args, {
          signal,
          cwd: directory,
          timeout: 1800000,
          onLine: (line) => {
            if (line.startsWith("SIAM:")) progress(line.slice(5).trim());
          },
        });
        const files = (await fs.readdir(directory)).filter((f) => /^download\.[a-z0-9]+$/i.test(f));
        if (files.length !== 1) throw Error("El motor no produjo un archivo único.");
        const downloaded = path.join(directory, files[0]),
          info = await fs.lstat(downloaded);
        if (!info.isFile() || info.size > 2 * 1024 * 1024 * 1024)
          throw Error("Descarga no válida o demasiado grande.");
        const input = {
          path: downloaded,
          name: files[0],
          kind: choice.format === "mp3" ? "audio" : "video",
          size: info.size,
        };
        job.status = "converting";
        progress("Preparando el formato elegido");
        const output = path.join(directory, "result." + choice.format);
        await converter().convert(input, output, options({ format: choice.format }, input.kind), {
          signal,
          ffmpeg: engines.ffmpeg,
          progress,
        });
        job.status = "saving";
        publish();
        job.filename = await save(output, probe.title + "." + choice.format, [], signal);
      });
    },
    saveOriginal(id) {
      guard(false);
      const input = source(id);
      return createJob(`Guardar ${input.name}`, async ({ signal, job }) => {
        job.status = "saving";
        publish();
        job.filename = await save(input.path, input.name, [input], signal);
      });
    },
    convert(id, data) {
      guard(false);
      const input = source(id),
        o = options(data, input.kind);
      return createJob(`Convertir ${input.name}`, async ({ directory, signal, job, progress }) => {
        job.status = "converting";
        publish();
        const output = path.join(directory, "result." + o.format);
        await converter().convert(input, output, o, { signal, ffmpeg: engines.ffmpeg, progress });
        job.status = "saving";
        publish();
        job.filename = await save(
          output,
          path.parse(input.name).name + "-siam." + o.format,
          [input],
          signal,
        );
      });
    },
    combine(ids, format) {
      guard(false);
      if (!Array.isArray(ids) || !ids.length || ids.length > 30)
        throw Error("Selecciona entre 1 y 30 archivos.");
      const inputs = [...new Set(ids)].map(source);
      if (!["zip", "pdf"].includes(format)) throw Error("Agrupa como ZIP o PDF.");
      return createJob(`Crear ${format.toUpperCase()}`, async ({ directory, signal, job }) => {
        const output = path.join(directory, "result." + format);
        job.status = "converting";
        publish();
        await converter().combine(inputs, output, format, signal);
        job.status = "saving";
        publish();
        job.filename = await save(output, "siam-coleccion." + format, inputs, signal);
      });
    },
    extract(id, name) {
      guard(false);
      const input = source(id);
      if (input.kind !== "archive") throw Error("Selecciona un archivo comprimido.");
      return createJob("Extraer archivo", async ({ directory, signal, job }) => {
        const entries = readArchive(await fs.readFile(input.path), input.name);
        if (!Object.hasOwn(entries, name)) throw Error("Entrada no válida.");
        const output = path.join(directory, "extracted");
        await fs.writeFile(output, entries[name]);
        job.filename = await save(output, safeFilename(name), [input], signal);
      });
    },
    cancel(id) {
      active.get(id)?.abort();
    },
    clearJobs() {
      for (let i = jobs.length - 1; i >= 0; i--) if (!active.has(jobs[i].id)) jobs.splice(i, 1);
      publish();
    },
    async clear() {
      if (active.size) throw Error("Cancela o espera las operaciones antes de limpiar.");
      for (const s of sources.values())
        if (s.owned) await fs.rm(s.path, { force: true }).catch(() => {});
      sources.clear();
      probes.clear();
      pending = null;
      publish();
    },
    async dispose() {
      disposed = true;
      probeController?.abort();
      installController?.abort();
      for (const controller of active.values()) controller.abort();
      await Promise.allSettled([
        probeRunning,
        installRunning,
        ...[...active.values()].map((c) => c.promise),
      ]);
      for (const s of sources.values())
        if (s.owned) await fs.rm(s.path, { force: true }).catch(() => {});
    },
  };
}
module.exports = { createMedia };
