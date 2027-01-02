import { Board } from "./Board";
import { SlidersHorizontal } from "lucide-react";
import { Dock, Overview } from "../Dock";
import { LayoutGrid } from "lucide-react";
import { HomeDashboard } from "../productivity";
import { WIDGETS } from "../../core/appearance.mjs";
import { Listen } from "./Listen";
import { ScanLine } from "lucide-react";
import { Voice } from "./Voice";
import React, { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
  Ellipsis,
  Trash2,
  Languages,
} from "lucide-react";
import { activityBus, units, solve, lyricIndex } from "./tools.mjs";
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
  launch,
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
  trackInfo,
  children,
  askAI,
}) {
  const prefs = state.settings,
    reduce =
      useReducedMotion() ||
      prefs.islandShelf?.motion === "off" ||
      prefs.animations === false ||
      prefs.reduceEffects;
  const locked =
    state.tor?.enabled || state.managed || state.tabs.find((t) => t.id === state.activeId)?.private;
  const enabled = (k) => !prefs.notchWidgets || prefs.notchWidgets.includes(k);
  const pages = [
    ["Ahora", Activity],
    enabled("media") && ["Música", Music],
    enabled("media") && ["Reconocer", ScanLine],
    ["Voz", AudioLines],
    ["Calculadora", SquareFunction],
    ["Portapapeles", Clipboard],
    enabled("focus") && ["Pomodoro", Timer],
    ["Tareas", ListChecks],
    ["Estante", FolderDown],
    !locked && ["Dock", LayoutGrid],
    ["Más", Ellipsis],
  ].filter(Boolean);
  const [id, pick] = useState("");
  const [page, select] = useState("Ahora"),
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
  const { query, synced, playTime, autoLyrics, setAuto, lookupStatus, lookup } = trackInfo;
  const lineNumber = lyricIndex(synced?.lines || [], playTime || 0);
  const swipe = useRef(null);
  const openShelf = () => choose("Estante");
  return (
    <div
      className="si-deck"
      data-page={name}
      onKeyDown={(e) => {
        if (
          !e.target.closest("input,textarea,select,.widgetdock,.mt-board") &&
          ["ArrowLeft", "ArrowRight"].includes(e.key)
        ) {
          e.stopPropagation();
          change(index + (e.key === "ArrowLeft" ? -1 : 1));
        }
      }}
      onTouchStart={(e) =>
        (swipe.current = e.target.closest("input,textarea,select,.widgetdock,.mt-board")
          ? null
          : e.touches[0].clientX)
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
        transition={
          reduce
            ? { duration: 0 }
            : prefs.islandShelf?.motion === "soft"
              ? { duration: 0.22 }
              : spring
        }
      >
        {name === "Ahora" ? (
          <>
            {!locked && prefs.islandShelf ? (
              <Board
                {...{ state, clock, act, go, player, query, control, select, launch }}
                detail={(k) => {
                  pick(k);
                  select("Dock");
                }}
              />
            ) : (
              <div className="si-main">
                {live.length ? (
                  <AnimatePresence initial={false}>
                    {live.slice(0, 2).map((i) => (
                      <motion.button
                        layout={!reduce}
                        transition={spring}
                        key={i.id}
                        initial={reduce ? false : { opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={reduce ? undefined : { opacity: 0, scale: 0.7 }}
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
                    ))}
                  </AnimatePresence>
                ) : (
                  <button onClick={go("calendar")}>
                    <div className="si-date">
                      <em>{clock.toLocaleDateString("es", { month: "short" }).replace(".", "")}</em>
                      {clock.getDate()}
                    </div>
                    <span>
                      {clock.toLocaleDateString("es", { weekday: "long" })}
                      <small>
                        {tasks.filter((t) => !t.done).length || "Sin"} tareas pendientes
                      </small>
                    </span>
                  </button>
                )}
              </div>
            )}
            <div className="si-row quick">
              {!locked && (
                <button
                  aria-label="Editar isla"
                  title="Editar isla"
                  onClick={go("personalize:island-cards")}
                >
                  <SlidersHorizontal size={16} />
                </button>
              )}
              {enabled("media") && !locked && (
                <button
                  aria-label="Reconocer"
                  title="Reconocer canción"
                  onClick={() => select("Reconocer")}
                >
                  <ScanLine size={17} />
                  Reconocer
                </button>
              )}
              <button aria-label="Voz" onClick={() => select("Voz")}>
                <AudioLines size={16} />
                Transcribir
              </button>
              <button aria-label="Calculadora" onClick={() => select("Calculadora")}>
                <SquareFunction size={16} />
                Calcular
              </button>
              <button
                aria-label="Convertir"
                onClick={() => {
                  G("Longitud");
                  F("m");
                  T("km");
                  select("Calculadora");
                }}
              >
                <ArrowLeftRight size={16} />
                Convertir
              </button>
            </div>
          </>
        ) : name === "Dock" && !locked ? (
          <div className="widgetdock" data-dock-tone={prefs.dockTone}>
            <select aria-label="Widget del dock" value={id} onChange={(e) => pick(e.target.value)}>
              <option value="">Resumen</option>
              {Object.entries(WIDGETS).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
            <Dock {...{ state, act, id, pick }} />
            {!id ? (
              <Overview {...{ state, clock, pick }} />
            ) : (
              <HomeDashboard
                key={id}
                state={{
                  ...state,
                  settings: { ...prefs, homeWidgets: [id], wideWidgets: [], studioLayout: "grid" },
                }}
                clock={clock}
                act={act}
                open={(n) => go(n)()}
                navigate={launch}
              />
            )}
            <div className="dockrail">
              {["calendar", "media", "downloads"].map((k, i) => (
                <button key={k} onClick={go(k)}>
                  {["Agenda", "Convertir", "Descargas"][i]}
                </button>
              ))}
              {(state.bookmarks || [])
                .filter((b) => /^https?:\/\//.test(b.url))
                .slice(0, 8)
                .map((b, i) => (
                  <button key={i} onClick={() => launch(b.url)}>
                    {b.title || b.url}
                  </button>
                ))}
            </div>
          </div>
        ) : name === "Reconocer" ? (
          locked ? (
            <small>No disponible en esta sesión</small>
          ) : (
            <Listen {...{ shelf, setShelf, copy }} />
          )
        ) : name === "Voz" ? (
          <Voice {...{ state, act, shelf, setShelf, locked, copy }} />
        ) : name === "Calculadora" ? (
          <>
            <div className="si-row">
              <small>{group || "Cálculo"}</small>
              <button onClick={go("media")}>
                <FolderDown size={14} />
                Convertir archivos
              </button>
            </div>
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
                <option value="">Convertir unidades</option>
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
                <div className="vinyl" data-spin={player.playing && !reduce}>
                  <Music size={16} />
                </div>
                <strong>
                  {query.title}
                  <small>{query.artist || "Audio de pestaña"}</small>
                </strong>
                <button
                  aria-label="Buscar letra"
                  title="Enviar título y artista a LRCLIB"
                  disabled={locked}
                  onClick={lookup}
                >
                  Letra
                </button>
              </div>
              {synced?.lines.length ? (
                <div className="si-verses" aria-live="off">
                  <motion.div
                    key={query.key + lineNumber}
                    initial={reduce ? false : { opacity: 0.2, y: 9 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={spring}
                  >
                    <div className="si-line">{lyric || "♪"}</div>
                    <small>{synced.lines[lineNumber + 1]?.line || " "}</small>
                  </motion.div>
                </div>
              ) : synced?.plain ? (
                <div className="si-line" tabIndex={0}>
                  {synced.plain}
                </div>
              ) : null}
              <div className="si-row">
                {time(player.time)}
                <progress value={player.time} max={player.duration || 1} />
                {time(player.duration)}
              </div>
              <div className="si-row player-buttons">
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
              <label className="auto-lyrics">
                <input
                  type="checkbox"
                  disabled={locked}
                  checked={autoLyrics}
                  onChange={(e) => setAuto(e.target.checked)}
                />
                <span aria-hidden="true" className="lyrics-switch" />
                Letras automáticas · título y artista a LRCLIB
              </label>
              <small role="status">{lookupStatus}</small>
            </>
          ) : (
            <>
              <small>Reproduce una canción en una pestaña de Siam.</small>
              <label className="auto-lyrics">
                <input
                  type="checkbox"
                  disabled={locked}
                  checked={autoLyrics}
                  onChange={(e) => setAuto(e.target.checked)}
                />
                <span aria-hidden="true" className="lyrics-switch" />
                Letras automáticas · título y artista a LRCLIB
              </label>
              <button onClick={music.toggle}>
                {music.playing ? "Pausar" : "Reproducir"} sonido ambiente
              </button>
            </>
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
        {pages.map(([n, Symbol], i) => (
          <button
            key={n}
            aria-current={i === index}
            aria-label={"Ir a " + n}
            title={n}
            onClick={() => change(i)}
          >
            <motion.span
              style={{ display: "inline-flex" }}
              whileHover={reduce ? undefined : { scale: 1.2 }}
              whileTap={reduce ? undefined : { scale: 0.8 }}
              animate={
                reduce
                  ? undefined
                  : { y: i === index ? -2 : 0, rotate: i === index ? [0, -12, 8, 0] : 0 }
              }
              transition={{ ...spring, rotate: { duration: 0.32 } }}
            >
              <Symbol size={15} />
            </motion.span>
          </button>
        ))}
      </footer>
    </div>
  );
}
