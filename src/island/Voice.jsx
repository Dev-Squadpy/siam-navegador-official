import React, { useRef, useState, useEffect } from "react";
import { AudioLines, Copy, NotebookPen, FileAudio, Square } from "lucide-react";
export function Voice({ act, state, locked, shelf, setShelf, copy }) {
  const [status, say] = useState(""),
    [busy, set] = useState(false),
    [lang, L] = useState("spanish");
  const job = useRef(null),
    input = useRef(null);
  const text = shelf.voice || "";
  function stop() {
    job.current?.worker?.terminate();
    job.current = null;
  }
  useEffect(() => () => stop(), []);
  function put(voice) {
    setShelf((s) => ({ ...s, voice }));
  }
  async function transcribe(file) {
    if (!file || job.current) return;
    if (file.size > 24 * 1024 * 1024) return say("Máximo 24 MB");
    const token = {};
    job.current = token;
    set(true);
    say("Leyendo audio…");
    function finish(message) {
      if (job.current !== token) return;
      stop();
      set(false);
      say(message);
    }
    try {
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const buffer = await decoder.decodeAudioData(await file.arrayBuffer());
      if (job.current !== token) return;
      if (buffer.duration > 600) return finish("Máximo 10 minutos por nota");
      const samples = buffer.getChannelData(0).slice();
      if (buffer.numberOfChannels > 1) {
        const right = buffer.getChannelData(1);
        for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] + right[i]) / 2;
      }
      if (!samples.some((v) => Math.abs(v) > 0.001)) return finish("No se detectó sonido");
      say("Preparando Whisper…");
      const worker = new Worker(new URL("./voice.worker.js", import.meta.url), { type: "module" });
      token.worker = worker;
      worker.onerror = () => finish("No se pudo iniciar Whisper");
      worker.onmessage = ({ data }) => {
        if (job.current !== token) return;
        if (data.progress) return say("Transcribiendo en este dispositivo…");
        if (data.text) put(data.text);
        finish(
          data.error
            ? "Motor local no disponible"
            : data.text
              ? "Revisa el texto antes de guardarlo"
              : "Sin voz reconocible",
        );
      };
      worker.postMessage({ samples, lang, base: new URL("./models/", document.baseURI).href }, [
        samples.buffer,
      ]);
    } catch {
      finish("No se pudo leer el audio. Prueba WAV o MP3.");
    }
  }
  async function save() {
    const notes = state.organizer?.notes || [];
    if (notes.length >= 100 || text.length > 12000) return say("Límite de Notas · copia el texto");
    const ok = await act("organizer", {
      notes: [
        {
          id: crypto.randomUUID(),
          title: text.trim().slice(0, 48),
          body: text,
          url: "",
          updatedAt: Date.now(),
        },
        ...notes,
      ],
    });
    say(ok ? "Guardado en Notas" : "No se pudo guardar");
  }
  return (
    <div className="voice-note">
      <div className="si-row">
        <button className="import-audio" disabled={busy} onClick={() => input.current.click()}>
          <FileAudio size={16} />
          Elegir audio
        </button>
        <input
          hidden
          style={{ display: "none" }}
          ref={input}
          type="file"
          aria-label="Nota de audio"
          accept="audio/*,.opus,.ogg,.m4a,.webm"
          onChange={(e) => {
            transcribe(e.target.files[0]);
            e.target.value = "";
          }}
        />
        <select
          aria-label="Idioma del audio"
          disabled={busy}
          value={lang}
          onChange={(e) => L(e.target.value)}
        >
          <option value="spanish">Español</option>
          <option value="english">Inglés</option>
          <option value="portuguese">Portugués</option>
        </select>
        {busy && (
          <button
            aria-label="Cancelar transcripción"
            onClick={() => {
              stop();
              set(false);
              say("Cancelado");
            }}
          >
            <Square size={14} />
          </button>
        )}
      </div>
      {text && !busy ? (
        <>
          <textarea aria-label="Transcripción" value={text} onChange={(e) => put(e.target.value)} />
          <div className="si-row">
            <button onClick={() => copy(text)}>
              <Copy size={14} />
              Copiar
            </button>
            <button disabled={locked || !text.trim()} onClick={save}>
              <NotebookPen size={14} />
              Guardar nota
            </button>
            <button
              onClick={() => {
                put("");
                say("");
              }}
            >
              Limpiar
            </button>
          </div>
        </>
      ) : (
        <div className="voice-wave" aria-hidden="true">
          {Array.from({ length: 41 }, (_, i) => (
            <i
              key={i}
              style={{
                height: 5 + Math.abs(Math.sin(i * 0.68) * Math.sin(i * 0.21)) * 28,
                animationDelay: i * -0.13 + "s",
                animationPlayState: busy ? "running" : "paused",
              }}
            />
          ))}
        </div>
      )}
      <small role="status">{status || "Whisper local · Hasta 10 min · 24 MB"}</small>
    </div>
  );
}
