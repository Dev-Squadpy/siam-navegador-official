import React, { useState, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  Clipboard,
  Copy,
  FileScan,
  AudioLines,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Music,
  Timer,
  SquareFunction,
  FolderDown,
  ListChecks,
  Activity,
  Trash2,
  Languages,
} from "lucide-react";
import { activityBus, units, solve, parseLyrics, currentLyric } from "./tools.mjs";
import { continuousRectPath } from "./path";
import { shelfFiles } from "../../core/island-manager.mjs";
const spring = { type: "spring", stiffness: 360, damping: 27, mass: 0.8 };
const time = (n) => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
export function Skin({ still, edge }) {
  const ref = useRef(null);
  useEffect(() => {
    const svg = ref.current,
      box = svg.parentElement;
    const observer = new ResizeObserver(() => {
      const w = box.clientWidth,
        h = box.clientHeight;
      svg.firstChild.setAttribute(
        "d",
        continuousRectPath(0, 0, w, h, Math.min(h / 2, 30), 0.58, edge ? 0 : Math.min(h / 2, 30)),
      );
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [edge]);
  return (
    <svg ref={ref} className="si-skin" aria-hidden="true">
      <path fill="currentColor" />
    </svg>
  );
}
export function Deck({
  music,
  state,
  act,
  go,
  choose,
  live,
  clock,
  shelf,
  setShelf,
  player,
  control,
  lyric,
  setSong,
  children,
  askAI,
}) {
  const prefs = state.settings,
    reduce = useReducedMotion() || prefs.animations === false || prefs.reduceEffects;
  const locked =
    state.tor?.enabled || state.managed || state.tabs.find((t) => t.id === state.activeId)?.private;
  const enabled = (k) => !prefs.notchWidgets || prefs.notchWidgets.includes(k);
  const pages = [
    ["Ahora", Activity],
    enabled("media") && ["Música", Music],
    ["Calculadora", SquareFunction],
    ["Portapapeles", Clipboard],
    enabled("focus") && ["Pomodoro", Timer],
    ["Tareas", ListChecks],
    ["Estante", FolderDown],
    ["Más", Activity],
  ].filter(Boolean);
  const [page, select] = useState(
      live[0]?.kind === "media" && enabled("media") ? "Música" : "Ahora",
    ),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const index = Math.max(
      0,
      pages.findIndex((x) => x[0] === page),
    ),
    [name, Icon] = pages[index];
  const notifications = React.useMemo(
    () => activityBus(["action"], (events) => say(events[0]?.title || "")),
    [],
  );
  useEffect(() => () => notifications.dispose(), [notifications]);
  const change = (i) => {
    select(pages[(i + pages.length) % pages.length][0]);
    say("");
  };
  const [group, G] = useState(""),
    [from, F] = useState("m"),
    [to, T] = useState("km"),
    [expr, E] = useState("");
  let result = "";
  try {
    result = solve(expr, group, from, to);
  } catch {}
  const options = Object.keys(units[group] || {}).map((x) => <option key={x}>{x}</option>);
  const tasks = locked ? [] : state.organizer?.tasks || [],
    focus = state.organizer?.focus || {},
    left = focus.deadline
      ? Math.max(0, Math.ceil((focus.deadline - clock.getTime()) / 1000))
      : focus.seconds || 1500;
  const put = (text) => setShelf((old) => ({ ...old, text: text.slice(0, 32000) }));
  async function run(fn) {
    wait(true);
    say("");
    try {
      await fn();
    } catch {
      say("No disponible · vuelve a intentarlo");
    } finally {
      wait(false);
    }
  }
  function copy(text) {
    return run(async () => {
      await navigator.clipboard.writeText(text);
      notifications.send({ kind: "action", status: "done", title: "Copiado" });
    });
  }
  const lookup = () =>
    run(async () => {
      const url = new URL("https://lrclib.net/api/search");
      url.searchParams.set(
        "q",
        [player.artist, player.title].filter(Boolean).join(" ").slice(0, 200),
      );
      const res = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) throw Error();
      const hit = (await res.json()).find(
        (r) => r.syncedLyrics && (!player.duration || Math.abs(r.duration - player.duration) < 6),
      );
      if (!hit) return say("Sin letra sincronizada");
      setSong({ title: player.title, lines: parseLyrics(hit.syncedLyrics) });
    });
  const swipe = useRef(null);
  const openShelf = () => choose("Estante");
  return (
    <div
      className="si-deck"
      onKeyDown={(e) => {
        if (
          !e.target.closest("input,textarea,select") &&
          ["ArrowLeft", "ArrowRight"].includes(e.key)
        ) {
          e.stopPropagation();
          change(index + (e.key === "ArrowLeft" ? -1 : 1));
        }
      }}
      onTouchStart={(e) =>
        (swipe.current = e.target.closest("input,textarea,select") ? null : e.touches[0].clientX)
      }
      onTouchEnd={(e) => {
        if (swipe.current !== null) {
          let d = e.changedTouches[0].clientX - swipe.current;
          if (Math.abs(d) > 48) change(index - Math.sign(d));
        }
      }}
    >
      <header>
        <strong>
          <Icon size={15} />
          {name}
        </strong>
        <span>
          {clock.toLocaleDateString("es", { day: "numeric", month: "short" })} ·{" "}
          <b>{clock.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</b>
        </span>
      </header>
      <button className="si-prev" aria-label="Vista anterior" onClick={() => change(index - 1)}>
        <ChevronLeft size={16} />
      </button>
      <button className="si-next" aria-label="Vista siguiente" onClick={() => change(index + 1)}>
        <ChevronRight size={16} />
      </button>
      <motion.div
        key={name}
        className="si-body"
        initial={reduce ? false : { opacity: 0, y: 6, filter: "blur(3px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={spring}
      >
        {name === "Ahora" ? (
          <>
            <div className="si-main">
              {live.length ? (
                live.slice(0, 2).map((i) => (
                  <motion.button
                    layout={!reduce}
                    transition={spring}
                    key={i.id}
                    onClick={
                      i.kind === "media"
                        ? () => select("Música")
                        : i.action || (() => select("Música"))
                    }
                  >
                    <i.icon size={18} />
                    <span>
                      {i.title}
                      <small>
                        {i.detail} {i.value}
                      </small>
                      {i.progress != null && <progress value={i.progress} />}
                    </span>
                  </motion.button>
                ))
              ) : (
                <button onClick={go("calendar")}>
                  <b>{clock.getDate()}</b>
                  <span>
                    {clock.toLocaleDateString("es", { weekday: "long", month: "long" })}
                    <small>{tasks.filter((t) => !t.done).length} tareas pendientes</small>
                  </span>
                </button>
              )}
            </div>
            <div className="si-row">
              {pages.slice(1, -1).map(([n, I]) => (
                <button key={n} title={n} aria-label={n} onClick={() => select(n)}>
                  <I size={17} />
                </button>
              ))}
              {askAI && <button onClick={askAI}>IA</button>}
            </div>
          </>
        ) : name === "Calculadora" ? (
          <>
            <div className="si-row">
              <input
                aria-label="Operación"
                placeholder="(12 + 8) × 3"
                maxLength={150}
                value={expr}
                onChange={(e) => E(e.target.value)}
              />
              <button disabled={!result} onClick={() => copy(result)} aria-label="Copiar resultado">
                <Copy size={14} />
              </button>
            </div>
            <div className="si-row">
              <select
                aria-label="Magnitud"
                value={group}
                onChange={(e) => {
                  let g = e.target.value;
                  G(g);
                  let [a, b] = Object.keys(units[g] || {});
                  F(a || "");
                  T(b || "");
                }}
              >
                <option value="">Sin unidades</option>
                {Object.keys(units).map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
              {group && (
                <>
                  <select aria-label="Desde" value={from} onChange={(e) => F(e.target.value)}>
                    {options}
                  </select>
                  <button
                    aria-label="Invertir"
                    onClick={() => {
                      F(to);
                      T(from);
                    }}
                  >
                    <ArrowLeftRight size={14} />
                  </button>
                  <select aria-label="Hasta" value={to} onChange={(e) => T(e.target.value)}>
                    {options}
                  </select>
                </>
              )}
            </div>
            <output>
              {result ? result + " " + (group ? to : "") : expr ? "Revisa la operación" : "0"}
            </output>
          </>
        ) : name === "Portapapeles" ? (
          <>
            <textarea
              aria-label="Texto temporal"
              value={shelf.text}
              placeholder="Pega texto o extrae letras de una imagen"
              onChange={(e) => put(e.target.value)}
            />
            <div className="si-row">
              <button onClick={() => run(async () => put(await navigator.clipboard.readText()))}>
                Pegar
              </button>
              <button disabled={!shelf.text} onClick={() => copy(shelf.text)}>
                Copiar
              </button>
              <label title="Reconocer texto en español">
                <FileScan size={15} /> OCR
                <input
                  disabled={busy}
                  aria-label="Imagen OCR"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    let file = e.target.files[0];
                    e.target.value = "";
                    if (file)
                      run(async () => {
                        const text = await (await import("./scan")).scan(file);
                        if (text) put(text);
                        else say("Sin texto");
                      });
                  }}
                />
              </label>
              {"Translator" in window && (
                <button
                  disabled={!shelf.text || busy}
                  aria-label="Traducir inglés a español en el dispositivo"
                  title="Inglés a español · puede descargar el modelo"
                  onClick={() =>
                    run(async () => {
                      const tr = await window.Translator.create({
                        sourceLanguage: "en",
                        targetLanguage: "es",
                      });
                      try {
                        put(await tr.translate(shelf.text));
                      } finally {
                        tr.destroy();
                      }
                    })
                  }
                >
                  <Languages size={14} />
                </button>
              )}
              <button aria-label="Borrar texto" onClick={() => put("")}>
                <Trash2 size={14} />
              </button>
            </div>
          </>
        ) : name === "Música" ? (
          player ? (
            <>
              <div className="si-track">
                <AudioLines size={20} />
                <strong>
                  {lyric || player.title}
                  <small>{player.artist}</small>
                </strong>
              </div>
              <div className="si-row">
                {time(player.time)}
                <progress value={player.time} max={player.duration || 1} />
                {time(player.duration)}
              </div>
              <div className="si-row">
                <button
                  disabled={locked || busy || !player.title}
                  title="Enviar título y artista a LRCLIB"
                  onClick={lookup}
                >
                  Letra · LRCLIB
                </button>
                {[
                  ["back", RotateCcw, "Retroceder 10 s"],
                  ["toggle", player.playing ? Pause : Play, "Pausa o reproducción"],
                  ["forward", RotateCw, "Avanzar 10 s"],
                  ["mute", player.muted ? VolumeX : Volume2, "Silenciar"],
                ].map(([op, I, n]) => (
                  <button key={op} aria-label={n} onClick={() => control(op)}>
                    <I size={16} />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button onClick={music.toggle}>
              {music.playing ? "Pausar" : "Reproducir"} sonido ambiente
            </button>
          )
        ) : name === "Pomodoro" ? (
          <div className="si-split">
            <div>
              <small>Enfoque</small>
              <b>{time(left)}</b>
              <progress value={left} max={Math.max(1500, left)} />
            </div>
            <div>
              <button
                disabled={locked}
                onClick={() =>
                  act("organizer", {
                    focus: {
                      deadline: focus.deadline ? 0 : Date.now() + (left || 1500) * 1000,
                      seconds: left || 1500,
                    },
                  })
                }
              >
                {focus.deadline && left ? "Pausar" : "Iniciar"}
              </button>
              <button
                disabled={locked}
                onClick={() => act("organizer", { focus: { deadline: 0, seconds: 1500 } })}
              >
                Reiniciar
              </button>
            </div>
          </div>
        ) : name === "Tareas" ? (
          <div className="si-split">
            <div>
              <b>
                {tasks.filter((t) => t.done).length}/{tasks.length}
              </b>
              <button onClick={go("calendar")}>Agenda</button>
            </div>
            <div>
              {tasks.length
                ? tasks.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      onClick={() =>
                        act("organizer", {
                          tasks: tasks.map((x) => (x === t ? { ...t, done: !t.done } : x)),
                        })
                      }
                    >
                      {t.done ? "✓ " : "○ "}
                      {t.title}
                    </button>
                  ))
                : "Sin tareas"}
            </div>
          </div>
        ) : name === "Estante" ? (
          <button
            className="si-drop"
            onClick={openShelf}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              let files = shelfFiles(shelf.files, e.dataTransfer.files);
              setShelf({ ...shelf, files });
              openShelf();
            }}
          >
            <FolderDown size={22} />
            Soltar o elegir archivos · {shelf.files.length}/8
          </button>
        ) : (
          children
        )}
      </motion.div>
      <div role="status">{busy ? "Procesando…" : msg}</div>
      <footer>
        {pages.map(([n], i) => (
          <button
            key={n}
            aria-current={i === index}
            aria-label={"Ir a " + n}
            onClick={() => change(i)}
          />
        ))}
      </footer>
    </div>
  );
}
