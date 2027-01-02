import React, { useEffect, useState, useRef } from "react";
import { runtime } from "../../core/runtime.mjs";
import { Pause, Play, RotateCcw, X, Clipboard, Check } from "lucide-react";

function Prompt() {
  const [text, write] = useState(""),
    [speed, pace] = useState(150),
    [at, jump] = useState(0),
    [live, play] = useState(false);
  const words = text.trim().split(/\s+/u).filter(Boolean);
  useEffect(() => {
    if (!live) return;
    const due = setTimeout(() => {
      if (at + 1 >= words.length) play(false);
      else jump(at + 1);
    }, 60000 / speed);
    return () => clearTimeout(due);
  }, [live, at, speed, words.length]);
  return (
    <div className="mt-tool">
      {!live && (
        <textarea
          aria-label="Guion"
          maxLength={8000}
          placeholder="Escribe o pega tu guion…"
          value={text}
          onChange={(e) => {
            write(e.target.value);
            jump(0);
          }}
        />
      )}
      {words.length > 0 && (
        <div className="mt-reading">
          <span>{words[at - 1]}</span>
          <b>{words[at]}</b>
          <span>{words[at + 1]}</span>
        </div>
      )}
      <div className="studio-row">
        <button
          aria-label={live ? "Pausar guion" : "Leer guion"}
          disabled={!words.length}
          onClick={() => {
            if (!live && at === words.length - 1) jump(0);
            play(!live);
          }}
        >
          {live ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          aria-label="Reiniciar guion"
          onClick={() => {
            play(false);
            jump(0);
          }}
        >
          <RotateCcw size={16} />
        </button>
        <select
          aria-label="Palabras por minuto"
          value={speed}
          onChange={(e) => pace(+e.target.value)}
        >
          {[90, 120, 150, 180, 210, 240].map((v) => (
            <option key={v} value={v}>
              {v} ppm
            </option>
          ))}
        </select>
      </div>
      {words.length > 0 && <progress max={words.length} value={at + 1} />}
    </div>
  );
}

function Breathe() {
  const [start, set] = useState(0),
    [elapsed, tick] = useState(0);
  useEffect(() => {
    if (!start) return;
    const id = setInterval(() => {
      const seconds = Math.floor((Date.now() - start) / 1000);
      tick(Math.min(60, seconds));
      if (seconds >= 60) set(0);
    }, 1000);
    return () => clearInterval(id);
  }, [start]);
  const phase = runtime()?.breath_phase(elapsed) ?? (elapsed % 10 < 4 ? 0 : 1);
  return (
    <div className="mt-tool mt-breathe">
      <span data-live={!!start}>
        {!start
          ? elapsed === 60
            ? "Completado"
            : "Un minuto"
          : phase === 0
            ? "Inspira"
            : "Exhala"}
      </span>
      <button
        aria-label={start ? "Detener respiración" : "Empezar respiración"}
        onClick={() => {
          tick(0);
          set(start ? 0 : Date.now());
        }}
      >
        {start ? "Detener · " + (60 - elapsed) + " s" : "Empezar"}
      </button>
    </div>
  );
}

function Clips({ CopyButton }) {
  const [items, change] = useState([]),
    [text, set] = useState(""),
    [filter, show] = useState("Todo");
  const kind = (t) =>
    /^#[0-9a-f]{6}$/i.test(t) ? "Color" : /^https?:\/\/\S+$/i.test(t) ? "Enlace" : "Texto";
  function save() {
    const next = text.trim();
    if (!next) return;
    change([next, ...items.filter((x) => x !== next)].slice(0, 12));
    set("");
    show("Todo");
  }
  return (
    <div className="mt-tool">
      <div className="studio-row">
        <input
          aria-label="Nuevo recorte"
          maxLength={2048}
          placeholder="Texto, enlace o #color"
          value={text}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
        />
        <button aria-label="Guardar recorte" onClick={save} disabled={!text.trim()}>
          <Check size={15} />
        </button>
      </div>
      {items.length > 0 ? (
        <>
          <select
            aria-label="Filtrar recortes"
            value={filter}
            onChange={(e) => show(e.target.value)}
          >
            {["Todo", "Color", "Enlace", "Texto"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {items
            .filter((t) => filter === "Todo" || kind(t) === filter)
            .map((t) => (
              <div className="studio-row" key={t}>
                <span
                  className="mt-clip"
                  style={{ borderLeftColor: kind(t) === "Color" ? t : "transparent" }}
                >
                  {t}
                </span>
                <CopyButton text={t} />
                <button
                  aria-label="Quitar recorte"
                  onClick={() => change(items.filter((x) => x !== t))}
                >
                  <X size={13} />
                </button>
              </div>
            ))}
        </>
      ) : null}
      <small>Hasta 12 recortes. Se borran al cerrar esta tarjeta.</small>
    </div>
  );
}
export default function Utilities({ id, CopyButton }) {
  return id === "prompter" ? (
    <Prompt />
  ) : id === "breathe" ? (
    <Breathe />
  ) : (
    <Clips CopyButton={CopyButton} />
  );
}
