import { currentSong } from "./studio-session";
import { identify, lyrics } from "./island/song.mjs";
import { shelfStyle } from "../core/shelf.mjs";
import { Skin } from "./island/Deck";
import { motion, useReducedMotion } from "motion/react";
import { desktop } from "./bridge";
import { currentLyric } from "./island/tools.mjs";
import { activeCards } from "../core/island-manager.mjs";
import { Gadgets } from "./gadgets";
import { SurfaceLayer } from "./appearance";
import React, { useEffect, useId, useRef, useState } from "react";
import {
  BatteryCharging,
  Wifi,
  WifiOff,
  ChevronLeft,
  ChevronRight,
  Activity,
  ArrowUpRight,
  AudioLines,
  CalendarDays,
  Check,
  ChevronDown,
  CloudDownload,
  Clock3,
  Music2,
  Pause,
  Play,
  Sparkles,
  Timer,
} from "lucide-react";

const weekday = new Intl.DateTimeFormat("es", { weekday: "short" });
const hour = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" });
const eventTime = new Intl.DateTimeFormat("es", {
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function useSystemActivity(enabled, act) {
  const [activity, setActivity] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    let closed = false,
      pending = false;
    setActivity(null);
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const result = await act("system-media");
        if (!closed) setActivity(result || null);
      } finally {
        pending = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 7000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      closed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled]);
  return enabled ? activity : null;
}

function Glyph({ icon: Icon, playing, size = 16 }) {
  return playing ? (
    <span className="activity-signal" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  ) : (
    <Icon size={size} aria-hidden="true" />
  );
}

function ActivityCard({ item, clock }) {
  const Action = item.action ? "button" : "div",
    Icon = item.icon,
    End = item.actionIcon || ArrowUpRight;
  const ratio =
    item.progress ??
    (item.kind === "clock" ? (clock.getHours() * 60 + clock.getMinutes()) / 1440 : null);
  return (
    <div className="orbit" data-kind={item.kind}>
      <Action className="orbit-main" onClick={item.action}>
        <span className="orbit-art" aria-hidden="true">
          {item.kind === "clock" ? (
            <b>
              <small>{weekday.format(clock).slice(0, 3)}</small>
              {clock.getDate()}
            </b>
          ) : (
            <Icon size={24} />
          )}
        </span>
        <span className="orbit-copy">
          <strong>{item.title}</strong>
          <small>{item.detail}</small>
        </span>
        {item.kind === "power" && (
          <span className="orb-battery" style={{ "--sweep": ratio * 360 + "deg" }}>
            {item.value}
          </span>
        )}
        {item.action && (
          <span className="orbit-go" aria-label={item.actionIcon ? item.value : undefined}>
            <End size={19} />
          </span>
        )}
      </Action>
      {item.kind === "agenda" && (
        <div className="orb-week">
          {Array.from({ length: 7 }, (_, j) => {
            const d = new Date(clock);
            d.setDate(d.getDate() + j);
            return (
              <span key={j}>
                <small>{weekday.format(d).slice(0, 3)}</small>
                <b>{d.getDate()}</b>
              </span>
            );
          })}
        </div>
      )}
      {ratio !== null && item.kind !== "power" && (
        <div className="orbit-track" data-clock={item.kind === "clock"}>
          <span>{item.value || "Día"}</span>
          <div style={{ "--fill": Math.round(ratio * 100) + "%" }} />
          {!item.value && <span>{Math.floor(ratio * 100)}%</span>}
        </div>
      )}
      {item.kind === "media" && (
        <div className="orbit-wave" aria-hidden="true" data-live={!!item.playing}>
          {Array.from({ length: 48 }, (_, i) => (
            <i
              key={i}
              style={{
                height:
                  (item.playing
                    ? 18 + Math.abs(Math.sin(i * 0.32) * Math.cos(i * 0.69)) * 81
                    : 12) + "%",
                animationDelay: -i * 0.14 + "s",
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ActivityIsland({
  launch,
  position,
  paired,
  state,
  act,
  open,
  askAI,
  clock,
  music,
  external,
  expanded,
  onToggle,
  onDismiss,
}) {
  const slot = useRef(null);
  const prefs = state.settings;
  const visible = (k) => k === "clock" || !prefs.notchWidgets || prefs.notchWidgets.includes(k);
  const [shelf, setShelf] = useState({ text: "", files: [] });
  const [pinned, pin] = useState("");
  const [online, net] = useState(navigator.onLine);
  const [energy, level] = useState(null);
  const hover = useRef(),
    leave = useRef(),
    swipe = useRef(null);
  useEffect(() => {
    const sync = () => net(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      clearTimeout(hover.current);
      clearTimeout(leave.current);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  useEffect(() => {
    if (!visible("power") || !navigator.getBattery) return;
    let cancelled = false,
      b;
    const sync = () => level({ value: Math.round(b.level * 100), charging: b.charging });
    navigator
      .getBattery()
      .then((v) => {
        if (cancelled) return;
        b = v;
        sync();
        b.addEventListener("levelchange", sync);
        b.addEventListener("chargingchange", sync);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      b?.removeEventListener("levelchange", sync);
      b?.removeEventListener("chargingchange", sync);
    };
  }, [visible("power")]);
  const auto = useRef(false);
  const enter = (e) => {
    clearTimeout(leave.current);
    if (e.pointerType === "mouse" && prefs.notchHover && !expanded) {
      clearTimeout(hover.current);
      hover.current = setTimeout(() => {
        auto.current = true;
        onToggle();
      }, 280);
    }
  };
  const exit = () => {
    clearTimeout(hover.current);
    if (auto.current && expanded)
      leave.current = setTimeout(() => {
        if (!slot.current?.contains(document.activeElement)) {
          auto.current = false;
          onDismiss();
        }
      }, 420);
  };

  const [pocket, setPocket] = useState({});
  const trigger = useRef(null);
  const regionId = useId();

  useEffect(() => {
    if (!expanded) return;
    function dismissOutside(event) {
      if (!slot.current?.contains(event.target)) onDismiss();
    }
    function dismissEscape(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (slot.current?.contains(document.activeElement)) trigger.current?.focus();
      onDismiss();
    }
    document.addEventListener("focusin", dismissOutside, true);
    document.addEventListener("click", dismissOutside, true);
    document.addEventListener("keydown", dismissEscape);
    return () => {
      document.removeEventListener("focusin", dismissOutside, true);
      document.removeEventListener("click", dismissOutside, true);
      document.removeEventListener("keydown", dismissEscape);
    };
  }, [expanded, onDismiss]);

  const go = (panel) => () => {
    onDismiss();
    open(panel);
  };
  const sounding = state.tabs.filter((tab) => !tab.private && tab.audible && !tab.muted);
  const audible = sounding.find((t) => t.id === state.activeId) || sounding[0];
  const still =
    useReducedMotion() ||
    prefs.islandShelf?.motion === "off" ||
    prefs.animations === false ||
    prefs.reduceEffects;
  const [track, setTrack] = useState(null),
    [song, setSong] = useState(null);
  const privateView =
    state.tor?.enabled || state.managed || state.tabs.find((t) => t.id === state.activeId)?.private;
  useEffect(() => {
    if (privateView) setShelf({ text: "", files: [] });
  }, [privateView]);
  const source =
    desktop &&
    !privateView &&
    visible("media") &&
    (audible ||
      state.tabs.find((t) => t.id === track?.id && track.url === t.url && !t.private && !t.muted));
  const player = source && track?.id === source.id && track.url === source.url ? track : null;
  const [autoLyrics, setAuto] = useState(() => {
      try {
        return localStorage.getItem("siam-auto-lyrics") !== "off";
      } catch {
        return false;
      }
    }),
    [lookupStatus, status] = useState(""),
    [request, ask] = useState(null);
  useEffect(() => {
    const sync = (e) => {
      setAuto(e.detail);
      ask(null);
      if (!e.detail) setSong(null);
    };
    window.addEventListener("siam-auto-lyrics-change", sync);
    return () => window.removeEventListener("siam-auto-lyrics-change", sync);
  }, []);
  const query = identify(player);
  useEffect(() => {
    ask(null);
  }, [query.key]);
  const synced =
    (autoLyrics || request?.key === query.key) && song?.key === query.key ? song : null;
  const [positionTime, tick] = useState(null);
  useEffect(() => {
    if (!player?.playing || !synced?.lines.length) return;
    let timer;
    const start = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const seconds = player.time + ((performance.now() - player.stamp) / 1000) * player.rate;
      tick({ player, seconds });
      const next = synced.lines.find((line) => line.at > seconds);
      if (next && player.rate > 0)
        timer = setTimeout(start, Math.max(20, (1000 * (next.at - seconds)) / player.rate));
    };
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", start);
    };
  }, [player, synced]);
  const playTime = positionTime?.player === player ? positionTime.seconds : player?.time || 0;
  const lyric = player && synced ? currentLyric(synced.lines, playTime) : "";
  useEffect(() => {
    if (paired && position === "bottom") return;
    currentSong.value =
      player && !privateView
        ? {
            title: query.title,
            lyric,
            artist: query.artist,
            id: player.id,
            playing: player.playing,
          }
        : null;
    return () => {
      currentSong.value = null;
    };
  }, [player, privateView, lyric, paired, position, query.title, query.artist]);
  const cache = useRef(new Map());
  const automatic =
    (!paired || position !== "bottom" || expanded) &&
    autoLyrics &&
    !!player?.eligible &&
    !player?.muted;

  useEffect(() => {
    if (privateView || !player || !query.title || (!automatic && request?.key !== query.key)) {
      status("");
      return;
    }
    const key = JSON.stringify([query.title, query.artist, Math.round(query.duration)]);
    const saved = cache.current.get(key);
    if (saved && request?.key !== query.key) {
      setSong({ ...saved, key: query.key });
      status("");
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        status("Buscando letra…");
        try {
          const result = await lyrics(
            query,
            AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
          );
          if (controller.signal.aborted) return;
          if (result.lines.length || result.plain) {
            if (cache.current.size >= 12) cache.current.delete(cache.current.keys().next().value);
            cache.current.set(key, result);
          }
          setSong(result);
          status(result.lines.length || result.plain ? "" : "Sin coincidencia");
        } catch {
          if (!controller.signal.aborted) status("No se pudo consultar LRCLIB");
        }
      },
      request?.key === query.key ? 0 : 900,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query.key, automatic, request, privateView]);

  const seq = useRef(0);
  async function control(op) {
    if (!source) return;
    const token = ++seq.current;
    const data = await act("island-player", { id: source.id, op }).catch(() => null);
    if (token === seq.current)
      setTrack(
        data
          ? {
              ...data,
              id: source.id,
              url: source.url,
              stamp: performance.now(),
              rate: data.rate || 1,
            }
          : null,
      );
  }
  useEffect(() => {
    if (!source) {
      setTrack(null);
      setSong(null);
      ask(null);
      if (privateView) cache.current.clear();
      return;
    }
    if (paired && position === "bottom" && !expanded) return;
    if (!expanded && !audible && !track?.playing) return;

    let timer;
    const sync = () => {
      clearInterval(timer);
      if (document.hidden) return;
      control("read");
      timer = setInterval(() => control("read"), expanded || synced?.lines.length ? 850 : 1800);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      clearInterval(timer);
      seq.current++;
    };
  }, [
    paired,
    position,
    source?.id,
    source?.url,
    audible?.id,
    expanded,
    synced,
    privateView,
    track?.playing,
  ]);
  const now = clock.getTime();
  const downloads = state.downloads?.filter((item) => !item.private) || [];
  const download =
    downloads.find((item) => ["progressing", "ready", "confirming"].includes(item.status)) ||
    downloads.find((item) => item.status === "completed" && now - item.finishedAt < 9000);
  const focus = state.organizer?.focus;
  const remaining = Math.max(0, Math.ceil(((focus?.deadline || 0) - now) / 1000));
  const elapsed = focus?.seconds > 0 ? Math.max(0, 1 - remaining / focus.seconds) : null;
  const next = state.organizer?.events?.reduce((soonest, event) => {
    const starts = Date.parse(event.start);
    return starts >= now && (!soonest || starts < Date.parse(soonest.start)) ? event : soonest;
  }, null);
  const percent =
    download?.status === "progressing" && download.total > 0
      ? Math.min(100, Math.max(0, Math.round((download.received / download.total) * 100)))
      : null;
  const downloadDone = download?.status === "ready" || download?.status === "completed";
  const downloadItem = download && {
    id: download.id,
    kind: "download",
    icon: downloadDone ? Check : CloudDownload,
    title: download.filename,
    detail: {
      ready: "Lista para convertir",
      confirming: "Esperando destino",
      progressing: "Descarga",
      completed: "Descarga completada",
    }[download.status],
    motionKey: download.status,
    value: percent == null ? "" : percent + "%",
    progress: percent == null ? null : percent / 100,
    action: go(download.status === "ready" ? "media" : "downloads"),
  };
  const browserMedia = !privateView &&
    (audible || player) && {
      id: source?.id || audible?.id,
      kind: "media",
      icon: AudioLines,
      title: query.title || audible?.title || "Audio de la pestaña",
      detail: player && !player.playing ? "En pausa" : query.artist || "Audio en Siam",
      playing: player?.playing ?? true,
      action: () => {
        onDismiss();
        act("activate", source?.id || audible?.id);
      },
    };
  const systemMedia = external?.title && {
    id: "system-" + external.title,
    kind: "media",
    icon: external.playing ? Music2 : Pause,
    title: external.title,
    detail: [external.artist, external.app].filter(Boolean).join(" · ") || "Audio del sistema",
    value: external.playing ? "" : "En pausa",
    playing: external.playing,
  };
  const siamMedia = music.ready && {
    id: "ambient",
    kind: "media",
    icon: Music2,
    title: "Sonido ambiente",
    detail: music.playing ? "Reproduciendo en Siam" : "Música de Siam",
    playing: music.playing,
    value: music.playing ? "Pausar" : "Reproducir",
    action: music.toggle,
    actionIcon: music.playing ? Pause : Play,
  };
  const focusItem = {
    id: "focus",
    kind: "focus",
    icon: Timer,
    title: "Concentración",
    detail: remaining ? "Sesión en curso" : "Temporizador",
    value: remaining
      ? Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0")
      : "",
    progress: remaining ? elapsed : null,
    action: go("focus"),
  };
  const agendaItem = {
    id: next?.id || "agenda",
    kind: "agenda",
    icon: CalendarDays,
    title: next?.title || "Agenda",
    detail: next ? eventTime.format(Date.parse(next.start)) : "Sin próximos eventos",
    action: go("calendar"),
  };
  const power = energy && {
    id: "battery",
    kind: "power",
    icon: BatteryCharging,
    title: "Batería",
    detail: energy.charging ? "Conectada" : "En uso",
    progress: energy.value / 100,
    value: energy.value + "%",
  };
  const network = {
    id: "network",
    kind: "network",
    icon: online ? Wifi : WifiOff,
    title: online ? "En línea" : "Sin conexión",
    detail: "Estado de red del dispositivo",
  };
  const live = activeCards(
    [
      downloadItem,
      browserMedia,
      systemMedia?.playing && systemMedia,
      siamMedia?.playing && siamMedia,
      remaining > 0 && { ...focusItem, remaining },
    ],
    visible,
  );
  const primary = live[0];
  const preferred = paired
    ? position === "bottom"
      ? live[1] || agendaItem
      : primary
    : primary || (next && agendaItem);
  const dial = {
    id: "day",
    progress: (clock.getHours() * 60 + clock.getMinutes()) / 1440,
    kind: "clock",
    title: hour.format(clock),
    icon: Clock3,
    detail: clock.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }),
    action: go("calendar"),
  };
  const items = [
    dial,
    downloadItem,
    browserMedia,
    systemMedia,
    siamMedia,
    focusItem,
    agendaItem,
    power,
    network,
  ].filter((i) => i && visible(i.kind));
  const selected = items.find((i) => i.id === pinned);
  const summary =
    selected === dial
      ? null
      : selected || (preferred && visible(preferred.kind) ? preferred : null);
  const current = summary || dial;
  const cycle = (step) => {
    if (items.length) pin(items[(items.indexOf(current) + step + items.length) % items.length].id);
  };
  const tiny = !expanded && prefs.notchSize === "mini";
  const bare = !expanded && ["picture", "clean"].includes(prefs.notchContent);
  const ordered = current ? [current] : [];
  const title = summary?.title || hour.format(clock);
  const value = summary ? (summary === siamMedia ? "" : summary.value) : "";
  const side = position === "side" ? "lateral" : position === "top" ? "superior" : "inferior";
  const visualKey = summary ? [summary.kind, summary.id, summary.motionKey].join("-") : "idle";

  return (
    <section
      className={`activity-slot activity-${position}`}
      aria-label={`Isla ${side}`}
      style={shelfStyle(prefs.islandShelf)}
      data-motion={still ? "off" : prefs.islandShelf?.motion}
      data-content={prefs.notchContent}
      data-shape={prefs.notchShape}
      data-size={prefs.notchSize}
      data-bare={bare}
      data-kind={summary?.kind || "idle"}
      data-expanded={expanded}
      ref={slot}
    >
      <motion.div
        layout={still ? false : "size"}
        transition={
          still
            ? { duration: 0 }
            : prefs.islandShelf?.motion === "soft"
              ? { duration: 0.23, ease: "easeOut" }
              : { type: "spring", stiffness: 360, damping: 27, mass: 0.8 }
        }
        className="activity-island"
        onPointerEnter={enter}
        onPointerLeave={exit}
        onPointerDown={() => {
          auto.current = false;
          clearTimeout(hover.current);
        }}
        onKeyDown={(e) => {
          if (!expanded || e.target.closest("input,textarea,select")) return;
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            cycle(e.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        <Skin edge={prefs.notchShape === "edge" && position === "top"} />
        {prefs.notchContent !== "clean" && (
          <SurfaceLayer target="island" settings={state.settings} />
        )}
        <div className="activity-header">
          {" "}
          {position === "side" && !expanded && !tiny && !bare && (
            <div className="orbit-rail">
              {[
                current,
                ...items
                  .filter((it) => it !== current)
                  .sort((a, b) => Number(b.progress != null) - Number(a.progress != null)),
              ]
                .slice(0, 3)
                .map((it) => (
                  <button
                    key={it.id}
                    aria-label={it.title + " · Isla lateral"}
                    data-kind={it.kind}
                    onClick={() => {
                      pin(it.id);
                      onToggle();
                    }}
                  >
                    <span
                      className="rail-dial"
                      style={{
                        "--sweep":
                          it.progress == null ? "0deg" : Math.round(it.progress * 360) + "deg",
                      }}
                    >
                      <it.icon size={16} />
                    </span>
                    {it.progress != null && <small>{Math.round(it.progress * 100)}%</small>}
                  </button>
                ))}
            </div>
          )}
          <button
            className="activity-summary"
            ref={trigger}
            aria-label={tiny || bare ? "Abrir isla " + side : undefined}
            aria-expanded={expanded}
            aria-controls={regionId}
            onClick={onToggle}
          >
            {tiny && !bare ? (
              <span
                className="orbit-button"
                style={{ "--progress": Math.round((current.progress ?? 0) * 360) + "deg" }}
              >
                <current.icon size={16} />
              </span>
            ) : (
              <>
                {prefs.notchShape === "siamese" ? (
                  <span
                    className="siam-pet"
                    aria-hidden="true"
                    key={visualKey}
                    data-awake={!!summary || expanded}
                    data-motion={prefs.animations !== false && !prefs.reduceEffects}
                  >
                    <img src="./brand/siam.png" alt="" />
                    <b>
                      {!summary && !expanded
                        ? "z"
                        : summary?.kind === "download"
                          ? "↓"
                          : summary?.kind === "media"
                            ? "♫"
                            : "✦"}
                    </b>
                  </span>
                ) : !summary ? (
                  <span className="island-date" aria-hidden="true">
                    <b>{weekday.format(clock).replace(".", "")}</b>
                    {clock.getDate()}
                  </span>
                ) : (
                  <span
                    className="activity-tile"
                    key={visualKey}
                    style={
                      summary.progress == null
                        ? undefined
                        : { "--arc": summary.progress * 360 + "deg" }
                    }
                    data-meter={summary.progress != null}
                  >
                    <Glyph icon={summary?.icon || Activity} playing={summary?.playing} size={16} />
                  </span>
                )}
                <span className="activity-title" key={"title-" + visualKey}>
                  <motion.strong
                    key={summary?.kind === "media" && summary?.id === player?.id ? lyric : title}
                    initial={still ? false : { opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    {expanded
                      ? hour.format(clock)
                      : (summary?.kind === "media" && summary?.id === player?.id && lyric) || title}
                  </motion.strong>
                  {!expanded && summary && <small>{summary.detail}</small>}
                  {!summary && <span className="sr-only">Actividades</span>}
                </span>
                {!summary && (
                  <span
                    className="island-day"
                    aria-label={clock.getHours() + " horas del día transcurridas"}
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <i
                        key={i}
                        data-past={i < clock.getHours()}
                        data-now={i === clock.getHours()}
                      />
                    ))}
                  </span>
                )}
                {value && <span className="activity-summary-value">{value}</span>}
                <span className="sr-only"> · Isla {side}</span>
                <ChevronDown className="activity-chevron" size={13} aria-hidden="true" />
              </>
            )}
          </button>
          {askAI && visible("ai") && !bare && !tiny && (
            <button className="activity-ai" onClick={askAI} aria-label="Pedir ayuda a la IA">
              <Sparkles size={17} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="activity-collapse" id={regionId} inert={!expanded}>
          <div className="activity-collapse-inner">
            <div className="activity-details">
              {expanded && (
                <Gadgets
                  island={{
                    live,
                    clock,
                    player,
                    control,
                    lyric,
                    music,
                    trackInfo: {
                      query,
                      synced,
                      playTime,
                      autoLyrics,
                      setAuto: (v) => {
                        ask(null);
                        try {
                          localStorage.setItem("siam-auto-lyrics", v ? "on" : "off");
                        } catch {}
                        window.dispatchEvent(
                          new CustomEvent("siam-auto-lyrics-change", { detail: v }),
                        );
                      },
                      lookupStatus,
                      lookup: () => ask({ ...query }),
                    },
                  }}
                  shelf={shelf}
                  setShelf={setShelf}
                  act={act}
                  pocket={pocket}
                  setPocket={setPocket}
                  launch={(url) => {
                    onDismiss();
                    launch(url);
                  }}
                  state={state}
                  go={go}
                  close={onDismiss}
                  askAI={visible("ai") ? askAI : null}
                >
                  <div
                    className="n-deck"
                    onTouchStart={(e) => {
                      swipe.current = e.touches[0];
                    }}
                    onTouchEnd={(e) => {
                      const a = swipe.current,
                        b = e.changedTouches[0];
                      if (
                        a &&
                        Math.abs(a.clientX - b.clientX) > 42 &&
                        Math.abs(a.clientY - b.clientY) < 30
                      )
                        cycle(a.clientX > b.clientX ? 1 : -1);
                    }}
                  >
                    {items.length > 1 && (
                      <button aria-label="Actividad anterior" onClick={() => cycle(-1)}>
                        <ChevronLeft size={16} />
                      </button>
                    )}
                    <div className="activity-cards" key={current?.id}>
                      {!current && (
                        <button onClick={go("personalize:bars")}>Elegir actividades</button>
                      )}
                      {ordered.map((item) => (
                        <ActivityCard clock={clock} key={item.kind + "-" + item.id} item={item} />
                      ))}
                    </div>
                    {items.length > 1 && (
                      <button aria-label="Actividad siguiente" onClick={() => cycle(1)}>
                        <ChevronRight size={16} />
                      </button>
                    )}
                  </div>
                  {live.length > 1 && (
                    <div className="siam-live">
                      {live.map((i) => (
                        <button
                          key={i.id}
                          onClick={() => pin(i.id)}
                          aria-pressed={i.id === current?.id}
                        >
                          <i.icon size={14} />
                          <span>{i.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="n-icons" aria-label="Elegir actividad">
                    {items.map((i) => (
                      <button
                        key={i.id}
                        aria-pressed={current === i}
                        title={i.title}
                        aria-label={i.title}
                        onClick={() => pin(i.id)}
                        data-kind={i.kind}
                      >
                        <i style={{ "--pct": (i.progress ?? (i === current ? 1 : 0)) * 100 + "%" }}>
                          <i.icon size={17} />
                        </i>
                      </button>
                    ))}
                    {selected && (
                      <button
                        onClick={() => pin("")}
                        aria-label="Selección automática"
                        title="Selección automática"
                      >
                        ↺
                      </button>
                    )}
                  </div>
                </Gadgets>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
