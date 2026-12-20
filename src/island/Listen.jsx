import React, { useState, useEffect, useRef } from "react";
import { ScanLine, Plus, Trash2 } from "lucide-react";
import { wav } from "./print.mjs";
import { lyrics } from "./song.mjs";

export function Listen({ shelf, setShelf, copy }) {
  const tracks = shelf.prints || [];
  const [online, mode] = useState(false),
    [status, say] = useState(""),
    [hit, found] = useState(null),
    [busy, wait] = useState(false),
    [text, show] = useState("");
  const key = useRef(null),
    input = useRef(null),
    action = useRef(""),
    job = useRef(null);
  useEffect(() => () => job.current?.abort(), []);
  async function run(task) {
    const ac = (job.current = new AbortController());
    wait(true);
    const timer = setTimeout(() => ac.abort(), 30000);
    try {
      await task(ac.signal);
    } catch (e) {
      say(
        e.name === "AbortError"
          ? "Tiempo agotado"
          : e.name === "Error"
            ? e.message
            : "No se pudo procesar el audio",
      );
    } finally {
      clearTimeout(timer);
      wait(false);
    }
  }
  function choose(kind) {
    action.current = kind;
    input.current.click();
  }
  async function listen(file, signal) {
    found(null);
    show("");
    say("Analizando sonido…");
    if (file.size > 32 * 1024 * 1024) throw Error("Máximo 32 MB");
    const ctx = new OfflineAudioContext(1, 1, 8000);
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    signal.throwIfAborted();
    if (decoded.duration < 3) throw Error("Elige al menos 3 segundos");
    const adding = action.current === "add";
    const samples = decoded.getChannelData(0).slice(0, 8000 * (adding ? 480 : 12));
    let result;
    if (online) {
      const data = new FormData();
      data.append("file", wav(samples), "clip.wav");
      data.append("api_token", key.current.value.trim());
      const response = await fetch("https://api.audd.io/", {
        method: "POST",
        body: data,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal,
      });
      if (!response.ok) throw Error("AudD no disponible");
      const json = await response.json();
      if (json.status !== "success") throw Error("Revisa la clave y la cuota de AudD");
      result = json.result;
    } else {
      const worker = new Worker(new URL("./print.worker.js", import.meta.url), { type: "module" });
      try {
        result = await new Promise((resolve, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
          worker.onerror = () => reject(Error("No se pudo analizar"));
          worker.onmessage = (e) => resolve(e.data);
          worker.postMessage({ samples, tracks: adding ? null : tracks }, [samples.buffer]);
        });
      } finally {
        worker.terminate();
      }
      if (adding) {
        if (result.length < 25) throw Error("Audio insuficiente");
        const parts = file.name.replace(/\.[^.]+$/, "").split(" - ");
        const title = parts.pop(),
          artist = parts.join(" - ");
        setShelf((old) => ({
          ...old,
          prints: [
            ...(old.prints || []).filter((t) => t.title !== title || t.artist !== artist),
            { title, artist, hashes: result },
          ].slice(-12),
        }));
        say("Huella guardada · " + title);
        return;
      }
    }
    if (typeof result?.title !== "string") {
      say("Sin coincidencia. Prueba otro fragmento.");
      return;
    }
    found({ title: result.title.slice(0, 180), artist: String(result.artist || "").slice(0, 120) });
    say("");
  }
  return (
    <>
      <input
        type="file"
        accept="audio/*"
        ref={input}
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = "";
          if (file) run((s) => listen(file, s));
        }}
      />
      {hit ? (
        <>
          <strong style={{ overflowWrap: "anywhere" }}>{hit.title}</strong>
          <small>{hit.artist}</small>
          {text && <textarea aria-label="Letra" readOnly value={text} />}
          <div className="si-row">
            <button
              onClick={() => copy(text || [hit.artist, hit.title].filter(Boolean).join(" - "))}
            >
              Copiar
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run(async (signal) => {
                  say("Buscando en LRCLIB…");
                  const data = await lyrics(hit, signal);
                  const words = data.plain || data.lines.map((x) => x.line).join("\n");
                  show(words);
                  say(words ? "" : "Letra no disponible");
                })
              }
            >
              Buscar letra
            </button>
            <button
              disabled={busy}
              onClick={() => {
                found(null);
                show("");
                say("");
              }}
            >
              Otra
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="si-row">
            <button
              disabled={busy}
              aria-pressed={!online}
              onClick={() => {
                mode(false);
                say("");
              }}
            >
              Local · {tracks.length}
            </button>
            <button
              disabled={busy}
              aria-pressed={online}
              onClick={() => {
                mode(true);
                say("");
              }}
            >
              AudD
            </button>
            {!online && tracks.length > 0 && (
              <button
                disabled={busy}
                aria-label="Borrar huellas"
                onClick={() => {
                  setShelf((old) => ({ ...old, prints: [] }));
                  say("");
                }}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
          {online ? (
            <>
              <input
                type="password"
                ref={key}
                aria-label="Clave de AudD"
                placeholder="Clave de AudD"
                autoComplete="off"
              />
              <small>Enviarás hasta 12 s de audio a AudD.</small>
            </>
          ) : (
            <small>
              {tracks.length
                ? "Compara un fragmento con tus últimas 12 huellas de esta sesión."
                : "Añade una pista de referencia (Artista - Título)."}
            </small>
          )}
          <div className="si-row">
            {!online && (
              <button disabled={busy} onClick={() => choose("add")}>
                <Plus size={15} />
                Añadir
              </button>
            )}
            <button
              disabled={busy || (!tracks.length && !online)}
              className="si-identify"
              onClick={() =>
                online && !key.current.value.trim() ? say("Introduce tu clave") : choose("find")
              }
            >
              <ScanLine size={16} />
              {online ? "Enviar y reconocer" : "Reconocer archivo"}
            </button>
          </div>
        </>
      )}
      {status && (
        <small role="status" style={{ overflowWrap: "anywhere" }}>
          {status}
        </small>
      )}
    </>
  );
}
