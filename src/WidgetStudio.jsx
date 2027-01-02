import { tileStyle } from "../core/shelf.mjs";
import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  GripHorizontal,
  ArrowUp,
  ArrowDown,
  Maximize2,
  Minimize2,
  X,
  Play,
  Pause,
  RotateCcw,
  Copy,
} from "lucide-react";
import { mobile, studioRequest } from "./mobile-bridge.js";
import { extras } from "../core/widget-extras.mjs";
const Utilities = lazy(() => import("./island/Utilities"));
const Extra = lazy(() => import("./ExtraCards.jsx"));
import { modules, moveWidget } from "../core/widget-studio.mjs";
import { solve, units } from "./island/tools.mjs";
import "./studio.css";
const Color = lazy(() => import("react-colorful").then((m) => ({ default: m.HexColorPicker })));
const QR = lazy(() => import("qrcode.react").then((m) => ({ default: m.QRCodeSVG })));
const duration = (ms) =>
  [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
function useSaved(key, initial) {
  const id = "siam-studio-" + key;
  const [v, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(id)) ?? initial;
    } catch {
      return initial;
    }
  });
  const [error, fail] = useState(false);
  return [
    v,
    (next) => {
      set(next);
      try {
        localStorage.setItem(id, JSON.stringify(next));
        fail(false);
      } catch {
        fail(true);
      }
    },
    error,
  ];
}
function CopyButton({ text }) {
  const [msg, set] = useState("");
  return (
    <button
      disabled={!text}
      onClick={async () => {
        try {
          if (mobile && document.querySelector(".pocket")) await studioRequest("copy", text);
          else await navigator.clipboard.writeText(text);
          set("Copiado");
        } catch {
          set("Sin permiso");
        }
      }}
    >
      <Copy size={14} />
      {msg || "Copiar"}
    </button>
  );
}
function Calc() {
  const [group, G] = useState(""),
    [from, F] = useState("m"),
    [to, T] = useState("km"),
    [expr, E] = useState("");
  let result = "";
  try {
    result = solve(expr, group, from, to);
  } catch {}
  const options = Object.keys(units[group] || {}).map((k) => <option key={k}>{k}</option>);
  return (
    <>
      <select
        aria-label="Operación"
        value={group}
        onChange={(e) => {
          const k = e.target.value;
          G(k);
          const [a, b] = Object.keys(units[k] || {});
          F(a);
          T(b);
        }}
      >
        <option value="">Calcular</option>
        {Object.keys(units).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
      <input
        aria-label="Expresión"
        placeholder="(24 + 6) × 2"
        maxLength={150}
        value={expr}
        onChange={(e) => E(e.target.value)}
      />
      {group && (
        <div className="studio-row">
          <select aria-label="De" value={from} onChange={(e) => F(e.target.value)}>
            {options}
          </select>
          <button
            aria-label="Invertir"
            onClick={() => {
              F(to);
              T(from);
            }}
          >
            ⇄
          </button>
          <select aria-label="A" value={to} onChange={(e) => T(e.target.value)}>
            {options}
          </select>
        </div>
      )}
      <output>
        {result || (expr ? "Revisa la operación" : "0")} {group && result ? to : ""}
      </output>
    </>
  );
}
function Sketch() {
  const canvas = useRef(),
    pen = useRef(false);
  const [image, save, error] = useSaved("drawing", "");
  useEffect(() => {
    if (!image) return;
    const img = new Image();
    img.onload = () => {
      if (canvas.current && !pen.current) canvas.current.getContext("2d").drawImage(img, 0, 0);
    };
    img.src = image;
    return () => {
      img.onload = null;
    };
  }, []);
  function draw(e, start) {
    const el = canvas.current,
      ctx = el.getContext("2d"),
      r = el.getBoundingClientRect(),
      x = ((e.clientX - r.left) * el.width) / r.width,
      y = ((e.clientY - r.top) * el.height) / r.height;
    if (start) {
      el.setPointerCapture(e.pointerId);
      pen.current = true;
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
    if (!pen.current) return;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#332b56";
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  return (
    <>
      <canvas
        width="760"
        height="360"
        ref={canvas}
        aria-label="Lienzo para dibujar"
        onPointerDown={(e) => draw(e, true)}
        onPointerMove={(e) => draw(e, false)}
        onLostPointerCapture={() => {
          pen.current = false;
          save(canvas.current.toDataURL());
        }}
      />
      <button
        onClick={() => {
          canvas.current.getContext("2d").clearRect(0, 0, 760, 360);
          save("");
        }}
      >
        Borrar lienzo
      </button>
      {error && "No se pudo guardar"}
    </>
  );
}
function Sound() {
  const ctx = useRef(),
    [playing, set] = useState(false);
  useEffect(
    () => () => {
      ctx.current?.close();
    },
    [],
  );
  return (
    <>
      <div className="rain" data-live={playing}>
        {Array.from({ length: 28 }, (_, i) => (
          <i
            key={i}
            style={{
              height: 12 + Math.abs(Math.sin(i * 0.52) * 48),
              animationDelay: -i * 0.2 + "s",
            }}
          />
        ))}
      </div>
      <button
        onClick={async () => {
          if (ctx.current) {
            ctx.current.close();
            ctx.current = null;
            set(false);
            return;
          }
          const ac = new AudioContext();
          ctx.current = ac;
          await ac.resume();
          const buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate),
            channel = buf.getChannelData(0);
          for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
          const src = ac.createBufferSource(),
            filter = ac.createBiquadFilter(),
            gain = ac.createGain();
          src.buffer = buf;
          src.loop = true;
          filter.frequency.value = 1200;
          gain.gain.value = 0.045;
          src.connect(filter).connect(gain).connect(ac.destination);
          src.start();
          set(true);
        }}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
        {playing ? "Detener" : "Ruido suave"}
      </button>
    </>
  );
}
function Battery() {
  const [info, set] = useState(null);
  useEffect(() => {
    let b,
      stop = false;
    const sync = () => set([Math.round(b.level * 100), b.charging]);
    navigator
      .getBattery?.()
      .then((x) => {
        if (stop) return;
        b = x;
        sync();
        b.addEventListener("levelchange", sync);
        b.addEventListener("chargingchange", sync);
      })
      .catch(() => {});
    return () => {
      stop = true;
      b?.removeEventListener("levelchange", sync);
      b?.removeEventListener("chargingchange", sync);
    };
  }, []);
  return info ? (
    <>
      <div className="power-ring" style={{ "--level": info[0] * 3.6 + "deg" }}>
        <b>{info[0]}%</b>
      </div>
      <small>{info[1] ? "Con alimentación" : "En batería"}</small>
    </>
  ) : (
    <small>El dispositivo no informa la carga.</small>
  );
}
function Gallery() {
  const [images, set] = useState([]),
    [i, show] = useState(0);
  useEffect(() => () => images.forEach((x) => URL.revokeObjectURL(x)), [images]);
  return (
    <>
      {images.length > 0 && (
        <button
          className="studio-photo"
          aria-label="Siguiente imagen"
          onClick={() => show((i + 1) % images.length)}
        >
          <img alt="Foto seleccionada" src={images[i]} />
        </button>
      )}
      <label>
        Fotos o GIF · Solo esta sesión
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            set(
              [...e.target.files]
                .filter((x) => x.type.startsWith("image/"))
                .slice(0, 16)
                .map((x) => URL.createObjectURL(x)),
            );
            show(0);
          }}
        />
      </label>
    </>
  );
}
function Game() {
  const [deck, shuffle] = useState(() => [1, 2, 3, 4, 1, 2, 3, 4].sort(() => Math.random() - 0.5)),
    [open, reveal] = useState([]),
    [done, match] = useState([]);
  useEffect(() => {
    if (open.length !== 2) return;
    const t = setTimeout(() => {
      if (deck[open[0]] === deck[open[1]]) match((d) => [...d, ...open]);
      reveal([]);
    }, 550);
    return () => clearTimeout(t);
  }, [open, deck]);
  return (
    <>
      <div className="memory">
        {deck.map((n, i) => (
          <button
            key={i}
            aria-label={"Carta " + (i + 1)}
            disabled={done.includes(i) || open.includes(i) || open.length === 2}
            onClick={() => reveal([...open, i])}
          >
            {open.includes(i) || done.includes(i) ? ["", "✦", "♥", "☀", "●"][n] : "?"}
          </button>
        ))}
      </div>
      <button
        onClick={() => {
          shuffle(deck.slice().sort(() => Math.random() - 0.5));
          match([]);
          reveal([]);
        }}
      >
        {done.length === 8 ? "¡Lo lograste! · " : ""}Repartir
      </button>
    </>
  );
}
function Tile({ id, state, clock, data, act, open, navigate }) {
  const [text, set] = useState(""),
    [msg, say] = useState(""),
    [n, change] = useState(0);
  const [v, save, error] = useSaved(
    id,
    id === "tracker" ? { ms: 0, start: 0 } : id === "palette" ? "#7957dc" : "",
  );
  const tabs = state.tabs.filter((t) => !t.private);
  if (["prompter", "breathe", "clips"].includes(id))
    return <Utilities id={id} CopyButton={CopyButton} />;
  if (id === "calc") return <Calc />;
  if (id === "ambient") return <Sound />;
  if (id === "sketch") return <Sketch />;
  if (id === "game") return <Game />;
  if (id === "photos") return <Gallery />;
  if (id === "battery") return <Battery />;
  if (id === "world")
    return [
      ["Asunción", "America/Asuncion"],
      ["Madrid", "Europe/Madrid"],
      ["Tokio", "Asia/Tokyo"],
    ].map(([city, timeZone]) => (
      <div className="studio-row" key={city}>
        <small className="studio-city">
          <i
            style={{
              "--hour":
                Number(
                  clock.toLocaleTimeString("en-GB", {
                    timeZone,
                    hour: "2-digit",
                    hourCycle: "h23",
                  }),
                ) *
                  30 +
                clock.getMinutes() / 2 +
                "deg",
              "--minute": clock.getMinutes() * 6 + "deg",
            }}
          />
          {city}
        </small>
        <b>{clock.toLocaleTimeString("es", { timeZone, hour: "2-digit", minute: "2-digit" })}</b>
      </div>
    ));
  if (id === "countdown") {
    const next = data.events
      .filter((e) => Date.parse(e.start) > +clock)
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0];
    return (
      <>
        <div className="date-strip">
          {Array.from({ length: 7 }, (_, i) => {
            const day = new Date(clock);
            day.setDate(day.getDate() + i);
            return (
              <span key={i} data-today={i === 0}>
                {day.toLocaleDateString("es", { weekday: "short" }).replace(".", "")}
                <b>{day.getDate()}</b>
              </span>
            );
          })}
        </div>
        <strong>{next?.title || "Sin eventos próximos"}</strong>
        {next && <output>{duration(Date.parse(next.start) - clock)}</output>}
        <button onClick={() => open("calendar")}>Abrir agenda</button>
      </>
    );
  }
  if (id === "tracker") {
    const ms = Math.max(0, v.ms + (v.start ? clock - v.start : 0));
    return (
      <>
        <output>{duration(ms)}</output>
        <div className="studio-row">
          <button onClick={() => save(v.start ? { ms, start: 0 } : { ms, start: Date.now() })}>
            {v.start ? "Pausa" : "Iniciar"}
          </button>
          <button aria-label="Reiniciar" onClick={() => save({ ms: 0, start: 0 })}>
            <RotateCcw size={15} />
          </button>
        </div>
      </>
    );
  }
  if (id === "qr")
    return (
      <>
        {text && <QRCodeView value={text} />}
        <input
          aria-label="Contenido QR"
          maxLength={400}
          placeholder="Texto o enlace"
          value={text}
          onChange={(e) => set(e.target.value)}
        />
      </>
    );
  if (id === "palette") {
    const [r, g, b] = v
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return (
      <>
        <Color color={v} onChange={save} />
        <div className="studio-row">
          <b>{v}</b>
          <CopyButton text={v} />
        </div>
        <small>
          Contraste con blanco {(1.05 / (l + 0.05)).toFixed(2)} · negro{" "}
          {((l + 0.05) / 0.05).toFixed(2)}
        </small>
      </>
    );
  }
  if (id === "pet")
    return (
      <button className="studio-pet" data-pose={n % 4} onClick={() => change(n + 1)}>
        <img src="./brand/siam.png" alt="Molly" />
        <span>
          {["Molly duerme · Tócala", "¡Miau!", "Hora de estirarse", "¿Nos concentramos?"][n % 4]}
        </span>
      </button>
    );
  if (id === "aquarium")
    return (
      <button className="aquarium" aria-label="Añadir pez" onClick={() => change((n + 1) % 6)}>
        {Array.from({ length: n + 2 }, (_, i) => (
          <i
            key={i}
            style={{ top: 10 + 11 * i + "%", left: i * 10 + "%", animationDelay: -i * 1.7 + "s" }}
          />
        ))}
      </button>
    );
  if (id === "trending")
    return ["", "javascript", "typescript", "python", "rust"].map((k) => (
      <button key={k} onClick={() => navigate("https://github.com/trending/" + k)}>
        {k || "Tendencias de hoy"} ↗
      </button>
    ));
  if (id === "local")
    return (
      <>
        <input
          type="number"
          min="1"
          max="65535"
          aria-label="Puerto local"
          placeholder="Puerto · 5173"
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <button
          disabled={!Number.isInteger(+text) || +text < 1 || +text > 65535}
          onClick={() => navigate("http://localhost:" + +text)}
        >
          Abrir localhost
        </button>
      </>
    );
  if (mobile && id === "audio")
    return (
      <>
        <small>Reproduce en la pestaña para usar la isla, o elige audio del dispositivo.</small>
        <AudioLocal />
      </>
    );
  if (mobile && id === "transfers")
    return (
      <button onClick={() => studioRequest("downloads").catch(() => {})}>
        Descargas de Android
      </button>
    );
  if (id === "audio" || id === "tabs") {
    const list = tabs.filter((t) => id === "tabs" || t.audible);
    return (
      <>
        <small>
          {list.length} {id === "tabs" ? "abiertas" : "con audio"}
        </small>
        {list.map((t) => (
          <div key={t.id} className="studio-row">
            <button onClick={() => act("activate", t.id)}>{t.title || "Nueva pestaña"}</button>
            {id === "audio" && (
              <button
                onClick={() => act("island-player", { id: t.id, op: "toggle" })}
                aria-label="Pausar"
              >
                <Pause size={14} />
              </button>
            )}
          </div>
        ))}
      </>
    );
  }
  if (id === "transfers")
    return (
      <>
        {state.downloads
          ?.filter((d) => !d.private)
          .slice(0, 3)
          .map((d) => (
            <div key={d.id}>
              <small>{d.name || d.filename || d.status}</small>
              <progress value={d.received || 0} max={d.total || 1} />
            </div>
          ))}
        <button onClick={() => open("downloads")}>Ver descargas</button>
      </>
    );
  if (id === "network")
    return (
      <>
        <output>{navigator.onLine ? "En línea" : "Sin conexión"}</output>
        <small>
          {navigator.connection?.effectiveType?.toUpperCase()}{" "}
          {navigator.connection?.downlink
            ? " · ≈ " + navigator.connection.downlink + " Mbps estimados"
            : ""}
        </small>
      </>
    );
  if (id === "flash") {
    const cards = v.split("\n").filter((x) => x.includes("|"));
    return (
      <>
        {cards.length > 0 && (
          <button onClick={() => change(n + 1)}>
            {cards[Math.floor(n / 2) % cards.length].split("|")[n % 2] || "—"}
          </button>
        )}
        <textarea
          aria-label="Tarjetas"
          placeholder="Pregunta | Respuesta (una por línea)"
          maxLength={8000}
          value={v}
          onChange={(e) => {
            save(e.target.value);
            change(0);
          }}
        />
        {error && "Sin espacio"}
      </>
    );
  }
  const persistent = id === "snippets";
  return (
    <>
      <textarea
        aria-label={modules[id]}
        maxLength={24000}
        spellCheck={false}
        value={persistent ? v : text}
        placeholder={persistent ? "Código local · sin ejecutar" : "Pega aquí el contenido"}
        onChange={(e) => {
          say("");
          (persistent ? save : set)(e.target.value);
        }}
      />
      <div className="studio-row">
        {id === "json" && (
          <button
            onClick={() => {
              try {
                const out = JSON.stringify(JSON.parse(text), null, 2);
                if (out.length > 100000) throw Error();
                set(out);
                say("");
              } catch {
                say("JSON no válido o demasiado grande");
              }
            }}
          >
            Formatear
          </button>
        )}
        {id === "clip" && (
          <button
            onClick={async () => {
              try {
                set(
                  (mobile && document.querySelector(".pocket")
                    ? await studioRequest("paste")
                    : await navigator.clipboard.readText()
                  ).slice(0, 24000),
                );
                say("");
              } catch {
                say("Pega el texto manualmente");
              }
            }}
          >
            Pegar
          </button>
        )}
        <CopyButton text={persistent ? v : text} />
      </div>
      <small role="status">{error ? "Sin espacio para guardar" : msg}</small>
    </>
  );
}
function QRCodeView({ value }) {
  return <QR value={value} size={124} marginSize={3} />;
}
// Heavy widgets start near the viewport. Once loaded keep drafts and timers intact.
function VisibleBody({ children }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (ready) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          watcher.disconnect();
          setReady(true);
        }
      },
      { rootMargin: "320px 0px" },
    );
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [ready]);
  return (
    <div className="studio-body" ref={ref} style={ready ? undefined : { minHeight: 116 }}>
      {ready ? children : null}
    </div>
  );
}
export default function Studio(props) {
  const { state, act } = props,
    settings = state.settings,
    all = settings.homeWidgets,
    wide = settings.wideWidgets || [],
    items = all.filter((k) => Object.hasOwn(modules, k)),
    ref = useRef(),
    reduce = useReducedMotion() || settings.animations === false;
  const update = (patch) => act("settings", patch);
  const reorder = (order) => {
    let i = 0;
    update({ homeWidgets: all.map((k) => (items.includes(k) ? order[i++] : k)) });
  };
  const drag = useRef();
  drag.current = reorder;
  useEffect(() => {
    let stop = false,
      instance;
    const el = ref.current;
    import("sortablejs").then(({ default: S }) => {
      if (stop) return;
      instance = S.create(el, {
        handle: ".drag-studio",
        animation: reduce ? 0 : 175,
        onEnd: (e) => {
          if (e.oldIndex === e.newIndex) return;
          const ids = [...el.children].map((x) => x.dataset.key);
          el.removeChild(e.item);
          el.insertBefore(e.item, el.children[e.oldIndex] || null);
          drag.current(ids);
        },
      });
    });
    return () => {
      stop = true;
      instance?.destroy();
    };
  }, [reduce]);
  return (
    <div
      className="si-studio"
      data-layout={settings.studioLayout}
      style={{
        "--studio-radius": settings.studioRadius + "px",
        "--studio-opacity": settings.studioOpacity + "%",
        "--studio-blur": settings.studioBlur + "px",
        "--studio-tint": settings.studioTint || undefined,
        fontFamily: settings.studioFont,
      }}
      data-pack={settings.widgetPack || "Glass"}
      ref={ref}
      data-still={!!reduce}
    >
      {items.map((id, i) => (
        <motion.article
          layout={!reduce}
          key={id}
          data-key={id}
          style={tileStyle(settings.islandShelf?.tiles[id])}
          data-custom={!!settings.islandShelf?.tiles[id]}
          data-wide={wide.includes(id) || settings.islandShelf?.tiles[id]?.wide === true}
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <header>
            <GripHorizontal size={17} className="drag-studio" />
            <strong>{modules[id]}</strong>
            {[
              [-1, ArrowUp, "Subir"],
              [1, ArrowDown, "Bajar"],
            ].map(([d, I, name]) => (
              <button
                key={d}
                aria-label={name + " " + modules[id]}
                disabled={i + d < 0 || i + d >= items.length}
                onClick={() => reorder(moveWidget(items, id, d))}
              >
                <I size={13} />
              </button>
            ))}
            <button
              aria-label={"Cambiar ancho de " + modules[id]}
              onClick={() =>
                settings.islandShelf?.tiles[id]?.wide
                  ? update({
                      islandShelf: {
                        ...settings.islandShelf,
                        tiles: {
                          ...settings.islandShelf.tiles,
                          [id]: { ...settings.islandShelf.tiles[id], wide: false },
                        },
                      },
                      wideWidgets: wide.filter((k) => k !== id),
                    })
                  : update({
                      wideWidgets: wide.includes(id) ? wide.filter((k) => k !== id) : [...wide, id],
                    })
              }
            >
              {wide.includes(id) ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
            <button
              aria-label={"Quitar " + modules[id]}
              onClick={() => update({ homeWidgets: all.filter((k) => k !== id) })}
            >
              <X size={14} />
            </button>
          </header>
          <VisibleBody>
            <Suspense fallback={<small>Cargando…</small>}>
              {id.startsWith("metric") ? (
                <Measure id={id} />
              ) : Object.hasOwn(extras, id) ? (
                <Extra {...props} id={id} />
              ) : (
                <Tile {...props} id={id} />
              )}
            </Suspense>
          </VisibleBody>
        </motion.article>
      ))}
    </div>
  );
}

function AudioLocal() {
  const [uri, set] = useState("");
  useEffect(
    () => () => {
      if (uri) URL.revokeObjectURL(uri);
    },
    [uri],
  );
  return (
    <>
      <input
        type="file"
        aria-label="Audio del dispositivo"
        accept="audio/*"
        onChange={(e) => {
          const f = e.target.files[0];
          if (f) set(URL.createObjectURL(f));
        }}
      />
      {uri && <audio controls style={{ width: "100%" }} src={uri} />}
    </>
  );
}

import { runtime } from "../core/runtime.mjs";
const measures = [
  ["Descuento", "Precio", "Descuento %", "", 120, 15],
  ["Con impuestos", "Base", "Impuesto %", "", 100, 10],
  ["Dividir cuenta", "Total", "Personas", "por persona", 60, 3],
  ["Superficie", "Largo · m", "Ancho · m", "m²", 5, 4],
  ["Meta de ahorro", "Ahorrado", "Objetivo", "%", 340, 500],
  ["Sesión de lectura", "Páginas", "Páginas por hora", "min", 25, 40],
  ["Ruta", "Distancia · km", "L/100 km", "L", 150, 6],
  ["Energía", "Potencia · W", "Horas", "kWh", 60, 8],
  ["Tiempo de descarga", "Archivo · GB", "Red · Mbps", "s", 2, 80],
  ["Honorarios", "Tarifa por hora", "Minutos", "", 25, 90],
  ["Densidad", "Puntos", "Lado · m", "por m²", 80, 4],
  ["Ritmo de escritura", "Miles de palabras", "Palabras/min", "min", 2, 40],
];
function Measure({ id }) {
  const i = Number(id.slice(6)),
    [title, x, y, unit, u, v] = measures[i];
  const [a, A] = useState(String(u)),
    [b, B] = useState(String(v));
  const core = runtime(),
    result = core?.metric(i, +a, +b);
  return (
    <section
      className="measure"
      style={{ "--tone": ["#87ddbb", "#c0a9ff", "#ffc585", "#99d3ff"][i % 4] }}
    >
      <small>{title}</small>
      <output aria-live="polite">
        {!core
          ? "WebAssembly no disponible"
          : a !== "" && b !== "" && Number.isFinite(result)
            ? result.toLocaleString("es", { maximumFractionDigits: 3 }) + " " + unit
            : "—"}
      </output>
      <div>
        <span>{x}</span>
        <span>{y}</span>
        <input
          aria-label={x}
          type="number"
          min="0"
          step="any"
          value={a}
          onChange={(e) => A(e.target.value)}
        />
        <input
          aria-label={y}
          type="number"
          min="0"
          step="any"
          value={b}
          onChange={(e) => B(e.target.value)}
        />
      </div>
    </section>
  );
}
