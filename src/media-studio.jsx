import React, { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, FilePlus2, WandSparkles, FolderArchive, ShieldCheck } from "lucide-react";
import "./media-studio.css";
const EMPTY = { sources: [], jobs: [], capabilities: {} };
const bytes = (n) =>
  n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
export function MediaStudio({
  initialMode = "download",
  state,
  tab,
  act,
  desktop,
  notify,
  dropAdvanced = false,
}) {
  const media = state.media || EMPTY,
    files = media.sources;
  const [mode, setMode] = useState(media.pending ? "convert" : initialMode),
    [url, setURL] = useState(""),
    [probe, setProbe] = useState(null),
    [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false),
    [selected, setSelected] = useState(media.pending || files[0]?.id || "");
  const [format, setFormat] = useState("png"),
    [advanced, setAdvanced] = useState(dropAdvanced),
    [quality, setQuality] = useState(80);
  const [width, setWidth] = useState(""),
    [height, setHeight] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState("");
  const [speed, setSpeed] = useState("1"),
    [mute, setMute] = useState(false),
    [strip, setStrip] = useState(true),
    [pages, setPages] = useState(""),
    [dpi, setDPI] = useState(120);
  const [page, setPage] = useState(1),
    [preview, setPreview] = useState(null),
    [retryPreview, setRetryPreview] = useState(0),
    [loading, setLoading] = useState(false),
    [marks, setMarks] = useState([]);
  const [tool, setTool] = useState("redact"),
    [text, setText] = useState("Nota"),
    [color, setColor] = useState("#e34925"),
    [draft, setDraft] = useState(null);
  const [collection, setCollection] = useState([]),
    [dragging, setDragging] = useState(false);
  const canvas = useRef(null),
    origin = useRef(null),
    image = useRef(null),
    pending = useRef(media.pending);
  const file = files.find((f) => f.id === selected),
    editable = file && ["image", "pdf"].includes(file.kind);
  const blocked =
    !desktop || tab.private || state.tor?.enabled || state.managed?.downloads === false;
  useEffect(() => {
    if (desktop && !blocked) act("media-status");
  }, [desktop, blocked]);
  useEffect(() => {
    if (media.pending && media.pending !== pending.current) {
      pending.current = media.pending;
      setSelected(media.pending);
      if (mode !== "collect") setMode("convert");
    }
  }, [media.pending]);
  useEffect(() => {
    setFormat(file?.formats?.[0] || "zip");
    setMarks([]);
    setPreview(null);
    setPage(1);
    setPages("");
    setWidth("");
    setHeight("");
    setStart("");
    setEnd("");
  }, [selected, file?.id]);
  useEffect(() => {
    let live = true;
    if (!file || blocked) return;
    setLoading(true);
    setPreview(null);
    let timer;
    async function loadPreview(retry) {
      const result = await act("media-preview", { id: file.id, page });
      if (live && !result && retry && editable) {
        timer = setTimeout(() => loadPreview(false), 650);
        return;
      }
      if (live) {
        setPreview(result || null);
        setLoading(false);
      }
    }
    loadPreview(true);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [selected, file?.id, page, blocked, retryPreview]);
  const paintState = useRef(null);
  paintState.current = { marks, draft, page };
  useEffect(() => {
    if (dropAdvanced) setAdvanced(true);
  }, [dropAdvanced]);
  const paint = () => {
    const { marks, draft, page } = paintState.current;
    if (!canvas.current || !image.current) return;
    const c = canvas.current,
      im = image.current;
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    const ctx = c.getContext("2d");
    ctx.drawImage(im, 0, 0);
    for (const m of [...marks.filter((m) => m.page === page), ...(draft ? [draft] : [])]) {
      const x = m.x * c.width,
        y = m.y * c.height,
        w = m.w * c.width,
        h = m.h * c.height;
      ctx.strokeStyle = m.color;
      ctx.fillStyle = m.type === "redact" ? "#000" : m.color;
      ctx.lineWidth = Math.max(2, c.width * 0.004);
      if (m.type === "text") {
        ctx.font = `${Math.max(16, c.width * 0.025)}px sans-serif`;
        ctx.fillText(m.text, x, Math.max(18, y));
      } else if (m.type === "redact") ctx.fillRect(x, y, w, h);
      else ctx.strokeRect(x, y, w, h);
    }
  };
  useEffect(() => {
    if (!preview?.image) {
      image.current = null;
      return;
    }
    let live = true;
    const im = new Image();
    im.onload = () => {
      if (live) {
        image.current = im;
        paint();
      }
    };
    im.src = preview.image;
    return () => {
      live = false;
    };
  }, [preview?.image]);
  useEffect(paint, [marks, draft, page]);
  const point = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
  };
  const addMark = (m) => {
    if (marks.length >= 100) return notify("Máximo 100 anotaciones.");
    setMarks((v) => [...v, { page, color, text, ...m }]);
  };
  async function drop(e) {
    e.preventDefault();
    setDragging(false);
    if (blocked) return;
    if (e.altKey) setAdvanced(true);
    try {
      const ids = await window.bruma.importFiles(Array.from(e.dataTransfer.files));
      if (ids?.length) {
        setSelected(ids.at(-1));
        setMode("convert");
      }
    } catch (error) {
      notify(error.message);
    }
  }
  const jobLabels = {
    preparing: "Preparando",
    downloading: "Descargando",
    converting: "Convirtiendo",
    saving: "Elige dónde guardar",
    completed: "Completado",
    cancelled: "Cancelado",
    failed: "No se pudo completar",
  };
  return (
    <div className="media-studio">
      <div className="media-heading">
        <span className="media-orbit">
          <ArrowDownToLine size={24} />
        </span>
        <div>
          <h2>Descargas y conversión</h2>
        </div>
      </div>
      <p className="drawer-intro">
        Un enlace para descargar. Un archivo para convertir. Tus originales se conservan.
      </p>
      <nav className="media-modes" aria-label="Modo del taller">
        <button aria-pressed={mode === "download"} onClick={() => setMode("download")}>
          <ArrowDownToLine size={16} />
          Vídeo por enlace
        </button>
        <button aria-pressed={mode === "convert"} onClick={() => setMode("convert")}>
          <WandSparkles size={16} />
          Convertir y editar
        </button>
        <button aria-pressed={mode === "collect"} onClick={() => setMode("collect")}>
          <FolderArchive size={16} />
          Agrupar archivos
        </button>
      </nav>
      {blocked ? (
        <p role="status">
          El taller funciona en el escritorio, desde una pestaña normal con descargas permitidas.
        </p>
      ) : (
        <>
          {mode === "download" && (
            <section className="media-card" aria-label="Descargar vídeo">
              <h3>Descargar desde un enlace</h3>
              <p>
                YouTube, X, Instagram, Threads, TikTok y otros sitios compatibles con yt-dlp. La
                disponibilidad depende del sitio y del contenido.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  setProbe(null);
                  try {
                    const result = await act("media-probe", { url });
                    if (result) {
                      setProbe(result);
                      setChoice(result.choices[0]?.id || "");
                    }
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label className="field-label">
                  Enlace del vídeo
                  <input
                    type="url"
                    required
                    value={url}
                    placeholder="https://…"
                    onChange={(e) => setURL(e.target.value)}
                  />
                </label>
                <div className="media-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={!/^https?:/.test(tab.url)}
                    onClick={() => setURL(tab.url)}
                  >
                    Usar página actual
                  </button>
                  <button className="primary-button" disabled={busy || !media.capabilities.ytdlp}>
                    {busy ? "Buscando formatos…" : "Ver formatos"}
                  </button>
                </div>
              </form>
              {!media.capabilities.ytdlp && (
                <div className="media-engine">
                  <p>
                    Prepara el motor de vídeo una vez. Los enlaces se consultan solo cuando los
                    analizas.
                  </p>
                  <button
                    className="secondary-button"
                    disabled={media.installing || !!state.managed}
                    onClick={() => act("media-install")}
                  >
                    {media.installing ? "Preparando motor…" : "Preparar motor de vídeo"}
                  </button>
                </div>
              )}
              {!media.capabilities.ffmpeg && (
                <p role="status">
                  FFmpeg no está disponible. Instálalo para convertir vídeo y audio.
                </p>
              )}
              {probe && (
                <div className="media-result">
                  <strong>{probe.title}</strong>
                  <label className="field-label">
                    Resolución y formato
                    <select value={choice} onChange={(e) => setChoice(e.target.value)}>
                      {probe.choices.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                          {c.size ? ` · ≈ ${bytes(c.size)}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="primary-button"
                    disabled={!media.capabilities.ffmpeg}
                    onClick={() => act("media-download", { id: probe.id, choice })}
                  >
                    Descargar en el formato elegido
                  </button>
                </div>
              )}
              <p className="fineprint">
                Para contenido que tengas derecho a guardar. Sin importar cookies ni contraseñas. No
                se admite DRM, directos ni listas completas.
              </p>
            </section>
          )}
          {mode === "convert" && (
            <>
              <div
                className={`media-drop ${dragging ? "dragging" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={drop}
              >
                <span className="media-drop-mark">
                  <FilePlus2 size={28} />
                </span>
                <strong>Arrastra un archivo aquí</strong>
                <p>Imágenes, vídeo, audio, PDF, ZIP y TAR.</p>
                <p className="fineprint">
                  Shift + arrastrar sobre la interfaz abre este taller. Option/Alt muestra opciones
                  avanzadas.
                </p>
                <button
                  className="secondary-button"
                  onClick={async () => {
                    const ids = await act("media-pick");
                    if (ids?.length) setSelected(ids.at(-1));
                  }}
                >
                  Elegir archivos
                </button>
              </div>
              <label className="media-capture">
                <input
                  type="checkbox"
                  checked={media.capture}
                  onChange={(e) => act("media-capture", e.target.checked)}
                />
                <span>
                  Preparar las próximas descargas para convertir antes de guardar
                  <small>
                    Se descargan a un espacio temporal y eliges el formato final aquí. No se aplica
                    a pestañas privadas.
                  </small>
                </span>
              </label>
              {files.length > 0 && (
                <section className="media-card" aria-label="Convertir archivo">
                  <label className="field-label">
                    Archivo del taller
                    <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                      <option value="" disabled>
                        Seleccionar archivo
                      </option>
                      {files.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} · {bytes(f.size)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {file && (
                    <>
                      <div className="media-format-wheel" aria-label="Formatos de salida">
                        {file.formats.map((f) => (
                          <button key={f} aria-pressed={format === f} onClick={() => setFormat(f)}>
                            {f.toUpperCase()}
                          </button>
                        ))}
                      </div>
                      {!file.formats.length && (
                        <p>Este archivo puede guardarse tal cual o incluirse en un ZIP.</p>
                      )}
                      {editable && (
                        <>
                          {file.kind === "pdf" && (
                            <label className="field-label">
                              Página de vista previa
                              <input
                                type="number"
                                min="1"
                                max={preview?.pages || 50}
                                value={page}
                                disabled={loading}
                                onChange={(e) => setPage(Math.max(1, Number(e.target.value) || 1))}
                              />
                            </label>
                          )}
                          {loading && <p role="status">Preparando vista previa local…</p>}
                          {!loading && !preview?.image && (
                            <button onClick={() => setRetryPreview((n) => n + 1)}>
                              Reintentar vista previa
                            </button>
                          )}
                          {preview?.image && (
                            <>
                              <div className="media-mark-tools">
                                <label>
                                  Herramienta
                                  <select
                                    aria-label="Herramienta de anotación"
                                    value={tool}
                                    onChange={(e) => setTool(e.target.value)}
                                  >
                                    <option value="redact">Redactar zona</option>
                                    <option value="box">Marcar zona</option>
                                    <option value="text">Añadir texto</option>
                                  </select>
                                </label>
                                <label>
                                  Color
                                  <input
                                    aria-label="Color de anotación"
                                    type="color"
                                    value={color}
                                    onChange={(e) => setColor(e.target.value)}
                                  />
                                </label>
                                {tool === "text" && (
                                  <label>
                                    Texto
                                    <input
                                      aria-label="Texto de anotación"
                                      value={text}
                                      maxLength={200}
                                      onChange={(e) => setText(e.target.value)}
                                    />
                                  </label>
                                )}
                              </div>
                              <div className="media-canvas">
                                <canvas
                                  ref={canvas}
                                  aria-label="Vista previa del archivo para anotar"
                                  onPointerDown={(e) => {
                                    if (tool === "text") {
                                      addMark({ ...point(e), w: 0, h: 0, type: tool });
                                      return;
                                    }
                                    origin.current = point(e);
                                    e.currentTarget.setPointerCapture(e.pointerId);
                                  }}
                                  onPointerMove={(e) => {
                                    if (!origin.current) return;
                                    const p = point(e),
                                      a = origin.current;
                                    setDraft({
                                      type: tool,
                                      page,
                                      color,
                                      x: Math.min(p.x, a.x),
                                      y: Math.min(p.y, a.y),
                                      w: Math.abs(p.x - a.x),
                                      h: Math.abs(p.y - a.y),
                                    });
                                  }}
                                  onPointerUp={() => {
                                    if (draft && draft.w > 0.002 && draft.h > 0.002) addMark(draft);
                                    origin.current = null;
                                    setDraft(null);
                                  }}
                                  onPointerCancel={() => {
                                    origin.current = null;
                                    setDraft(null);
                                  }}
                                />
                              </div>
                              <div className="media-actions">
                                <button
                                  className="secondary-button"
                                  onClick={() =>
                                    addMark({ type: tool, x: 0.25, y: 0.25, w: 0.5, h: 0.25 })
                                  }
                                >
                                  Añadir {tool === "text" ? "nota" : "zona central"}
                                </button>
                                <button
                                  className="secondary-button"
                                  disabled={!marks.length}
                                  onClick={() => setMarks((m) => m.slice(0, -1))}
                                >
                                  Deshacer anotación
                                </button>
                                <button
                                  className="text-button"
                                  disabled={!marks.length}
                                  onClick={() => setMarks([])}
                                >
                                  Quitar anotaciones
                                </button>
                              </div>
                              <p className="fineprint">
                                Arrastra para marcar una zona o usa «Añadir zona central». Las zonas
                                negras se incorporan a los píxeles del resultado.
                              </p>
                            </>
                          )}
                          {file.kind === "pdf" && (
                            <>
                              <label className="field-label">
                                Páginas que quieres guardar
                                <input
                                  value={pages}
                                  placeholder="Todas · o 1-3,5"
                                  onChange={(e) => setPages(e.target.value)}
                                />
                              </label>
                              <p className="fineprint">
                                El PDF se aplana para aplicar cambios y eliminar metadatos,
                                contenido oculto y texto redactado. Pierde texto seleccionable,
                                formularios y enlaces. PNG/JPG exporta una sola página; ZIP incluye
                                las páginas como imágenes.
                              </p>
                            </>
                          )}
                        </>
                      )}
                      {preview?.entries && (
                        <div
                          className="media-archive"
                          aria-label="Contenido del archivo comprimido"
                        >
                          {preview.entries.map((e) => (
                            <div key={e.name}>
                              <span>
                                {e.name}
                                <small>{bytes(e.size)}</small>
                              </span>
                              <button
                                className="secondary-button"
                                aria-label={`Extraer ${e.name}`}
                                onClick={() => act("media-extract", { id: file.id, name: e.name })}
                              >
                                Extraer
                              </button>
                            </div>
                          ))}
                          {!preview.entries.length && <p>Archivo vacío.</p>}
                        </div>
                      )}
                      <button
                        className="text-button"
                        aria-expanded={advanced}
                        onClick={() => setAdvanced(!advanced)}
                      >
                        Opciones avanzadas {advanced ? "−" : "+"}
                      </button>
                      {advanced && (
                        <div className="media-options">
                          <label className="field-label">
                            Calidad / compresión
                            <input
                              type="range"
                              min="10"
                              max="100"
                              value={quality}
                              onChange={(e) => setQuality(Number(e.target.value))}
                            />
                            <small>
                              {quality}% · un resultado más pequeño depende del original
                            </small>
                          </label>
                          {["image", "video"].includes(file.kind) && (
                            <div className="media-columns">
                              <label className="field-label">
                                Ancho máximo
                                <input
                                  type="number"
                                  min="0"
                                  max="8192"
                                  value={width}
                                  placeholder="Original"
                                  onChange={(e) => setWidth(e.target.value)}
                                />
                              </label>
                              <label className="field-label">
                                Alto máximo
                                <input
                                  type="number"
                                  min="0"
                                  max="8192"
                                  value={height}
                                  placeholder="Original"
                                  onChange={(e) => setHeight(e.target.value)}
                                />
                              </label>
                            </div>
                          )}
                          {file.kind === "pdf" && (
                            <label className="field-label">
                              Resolución del PDF
                              <select value={dpi} onChange={(e) => setDPI(Number(e.target.value))}>
                                {[72, 96, 120, 150, 200].map((n) => (
                                  <option key={n} value={n}>
                                    {n} ppp
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                          {["video", "audio"].includes(file.kind) && (
                            <>
                              <div className="media-columns">
                                <label className="field-label">
                                  Inicio (segundos)
                                  <input
                                    type="number"
                                    min="0"
                                    value={start}
                                    onChange={(e) => setStart(e.target.value)}
                                  />
                                </label>
                                <label className="field-label">
                                  Final (segundos)
                                  <input
                                    type="number"
                                    min="0"
                                    value={end}
                                    onChange={(e) => setEnd(e.target.value)}
                                  />
                                </label>
                              </div>
                              <label className="field-label">
                                Velocidad
                                <select value={speed} onChange={(e) => setSpeed(e.target.value)}>
                                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
                                    <option value={n} key={n}>
                                      {n}×
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                <input
                                  type="checkbox"
                                  checked={strip}
                                  onChange={(e) => setStrip(e.target.checked)}
                                />{" "}
                                Eliminar metadatos
                              </label>
                              {file.kind === "video" && (
                                <label>
                                  <input
                                    type="checkbox"
                                    checked={mute}
                                    onChange={(e) => setMute(e.target.checked)}
                                  />{" "}
                                  Quitar sonido
                                </label>
                              )}
                            </>
                          )}
                        </div>
                      )}
                      <div className="media-actions">
                        <button
                          className="primary-button"
                          disabled={!file.formats.length || (loading && editable)}
                          onClick={() =>
                            act("media-convert", {
                              id: file.id,
                              options: {
                                format,
                                quality,
                                width,
                                height,
                                start,
                                end,
                                speed,
                                mute,
                                removeMetadata: strip,
                                pages,
                                dpi,
                                marks,
                              },
                            })
                          }
                        >
                          Convertir y guardar {format.toUpperCase()}
                        </button>
                        <button
                          className="secondary-button"
                          onClick={() => act("media-save", { id: file.id })}
                        >
                          Guardar original sin convertir
                        </button>
                      </div>
                      {["image", "pdf"].includes(file.kind) && (
                        <p className="fineprint">
                          Se eliminan los metadatos del original en el archivo convertido. Las
                          imágenes animadas se convierten como imagen fija.
                        </p>
                      )}
                    </>
                  )}
                </section>
              )}
            </>
          )}
          {mode === "collect" && (
            <section className="media-card">
              <h3>Archivos comprimidos</h3>
              <p>
                Crea un ZIP con tus archivos o un PDF con imágenes y documentos. Se trabaja con
                copias locales.
              </p>
              <button className="secondary-button" onClick={() => act("media-pick")}>
                Añadir archivos
              </button>
              <div className="media-file-list">
                {files.map((f) => (
                  <label key={f.id}>
                    <input
                      type="checkbox"
                      checked={collection.includes(f.id)}
                      onChange={(e) =>
                        setCollection((ids) =>
                          e.target.checked ? [...ids, f.id] : ids.filter((id) => id !== f.id),
                        )
                      }
                    />
                    <span>
                      {f.name}
                      <small>{bytes(f.size)}</small>
                    </span>
                  </label>
                ))}
              </div>
              <div className="media-actions">
                <button
                  className="primary-button"
                  disabled={!collection.length}
                  onClick={() => act("media-combine", { ids: collection, format: "zip" })}
                >
                  Crear ZIP
                </button>
                <button
                  className="secondary-button"
                  disabled={!collection.length}
                  onClick={() => act("media-combine", { ids: collection, format: "pdf" })}
                >
                  Unir en PDF
                </button>
              </div>
            </section>
          )}
          {media.jobs.length > 0 && (
            <section className="media-card" aria-label="Operaciones del taller">
              <div className="media-section-heading">
                <h3>Actividad</h3>
                <button className="text-button" onClick={() => act("media-clear-jobs")}>
                  Limpiar terminadas
                </button>
              </div>
              {media.jobs.map((job) => (
                <div className="media-job" key={job.id}>
                  <strong>{job.label}</strong>
                  <p role="status">
                    {jobLabels[job.status]} · {job.error || job.filename || job.progress}
                  </p>
                  {!["completed", "cancelled", "failed"].includes(job.status) && (
                    <button
                      className="secondary-button"
                      onClick={() => act("media-cancel", job.id)}
                    >
                      Cancelar operación
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}
          <div className="media-footer">
            <span>
              <ShieldCheck size={15} /> Conversión local · sin subir archivos
            </span>
            {files.length > 0 && (
              <button
                className="text-button"
                onClick={() => {
                  act("media-clear");
                  setSelected("");
                  setCollection([]);
                }}
              >
                Limpiar archivos temporales
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
