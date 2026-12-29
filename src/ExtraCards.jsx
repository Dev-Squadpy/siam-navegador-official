import { parseLyrics, lyricIndex } from "./island/tools.mjs";
import { studioFetch, mobile, studioRequest } from "./mobile-bridge.js";
import React, { useEffect, useRef, useState } from "react";
import { desktop } from "./bridge";
import { currentSong, sessionTime, mobileShield } from "./studio-session";
import { chooseCards, publicAddress, repoPath } from "../core/widget-extras.mjs";
import { WIDGETS } from "../core/appearance.mjs";
import "./extras.css";
let stats,
  reading,
  stamp = 0;
const session = { tokens: 0, running: 0, events: [] };
const fmt = (n) => Number(n).toLocaleString("es");
const clockText = (ms) => Math.floor(ms / 60000) + " min " + Math.floor((ms / 1000) % 60) + " s";
function Monitor({ id, state, act, open }) {
  const [metrics, update] = useState(stats);
  const box = useRef();
  useEffect(() => {
    if ((!desktop && !mobile) || state.managed || state.tor?.enabled) return;
    let timer,
      active = false,
      disposed = false;
    async function sample() {
      clearTimeout(timer);
      if (disposed || !active || document.hidden) return;
      if (Date.now() - stamp > 2700) {
        reading ??= act("studio-stats")
          .then((r) => {
            stamp = Date.now();
            stats = r;
          })
          .finally(() => {
            reading = null;
          });
        await reading;
      }
      if (!disposed && active) {
        update(stats);
        timer = setTimeout(sample, 4000);
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      sample();
    });
    observer.observe(box.current);
    document.addEventListener("visibilitychange", sample);
    return () => {
      disposed = true;
      observer.disconnect();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sample);
    };
  }, [state.managed, state.tor?.enabled]);
  const m = (desktop || mobile) && !state.managed && !state.tor?.enabled && metrics;
  return (
    <div ref={box} className="monitor-panel">
      {!m ? (
        <small>{desktop || mobile ? "Sin lectura disponible" : "Disponible en escritorio"}</small>
      ) : id === "tabRam" ? (
        <>
          {mobile ? (
            <>
              <output>{m.ram} MB</output>
              <small>Proceso principal compartido · Android no separa la memoria por pestaña</small>
            </>
          ) : (
            <small>Proceso de cada pestaña · puede ser compartido</small>
          )}
          {m.tabs.map((t) => {
            const tab = state.tabs.find((x) => x.id === t.id && !x.private);
            return (
              tab && (
                <button key={t.id} onClick={() => act("activate", t.id)}>
                  {tab.title} · {t.mb} MB
                </button>
              )
            );
          })}
          {!m.tabs.length && <button onClick={() => open("tabs")}>Ver pestañas</button>}
        </>
      ) : (
        <>
          <output>
            {id === "cpu" ? m.cpu.toFixed(1) + " %" : id === "ram" ? fmt(m.ram) + " MB" : m.gpu}
          </output>
          {id === "cpu" && <progress max="100" value={m.cpu} />}
          <small>
            {mobile
              ? "Proceso principal de Android"
              : id === "gpu"
                ? "Composición de Chromium"
                : id === "cpu"
                  ? "Procesos de Siam"
                  : "Memoria residente de procesos"}
          </small>
        </>
      )}
    </div>
  );
}
function LocalCaptions() {
  const [lines, setLines] = useState([]),
    [current, seek] = useState(-1),
    [message, setMessage] = useState("");
  const version = useRef(0);
  return (
    <>
      <label>
        Audio local
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const file = e.target.files[0];
            if (!file) return;
            const player = e.currentTarget.closest(".studio-body").querySelector("audio");
            if (player.src) URL.revokeObjectURL(player.src);
            player.src = URL.createObjectURL(file);
            seek(-1);
          }}
        />
      </label>
      <label>
        Letra sincronizada (.lrc)
        <input
          type="file"
          accept=".lrc,text/plain"
          onChange={async (e) => {
            const ticket = ++version.current,
              file = e.target.files[0];
            if (!file) return;
            setLines([]);
            seek(-1);
            try {
              if (file.size > 180000) throw Error();
              const entries = parseLyrics(await file.text());
              if (ticket !== version.current) return;
              if (!entries.length) throw Error();
              setLines(entries);
              setMessage("");
            } catch {
              if (ticket === version.current)
                setMessage("Usa un archivo LRC con tiempos de hasta 180 kB.");
            }
          }}
        />
      </label>
      <audio
        controls
        style={{ width: "100%" }}
        onTimeUpdate={(e) => seek(lyricIndex(lines, e.target.currentTime))}
        onSeeked={(e) => seek(lyricIndex(lines, e.target.currentTime))}
        onError={() => setMessage("No se pudo reproducir el audio")}
        ref={releaseAudio}
      />
      <output style={{ fontSize: 18 }}>
        {lines[current]?.line ||
          message ||
          (lines.length ? "Letra lista" : "Elige audio y letra de tu dispositivo")}
      </output>
    </>
  );
}
function releaseAudio(player) {
  if (player)
    return () => {
      if (player.src) URL.revokeObjectURL(player.src);
    };
}
function LocalPlayer({ video }) {
  const ref = useRef(),
    canvas = useRef(),
    ctx = useRef(),
    frame = useRef(),
    [url, set] = useState(""),
    [error, say] = useState("");
  useEffect(
    () => () => {
      URL.revokeObjectURL(url);
      cancelAnimationFrame(frame.current);
    },
    [url],
  );
  useEffect(
    () => () => {
      ctx.current?.close();
    },
    [],
  );
  function start() {
    if (!ctx.current) {
      const ac = new AudioContext(),
        an = ac.createAnalyser();
      an.fftSize = 128;
      ac.createMediaElementSource(ref.current).connect(an);
      an.connect(ac.destination);
      ctx.current = ac;
      ctx.current.meter = an;
    }
    ctx.current.resume();
    const values = new Uint8Array(64),
      c = canvas.current.getContext("2d");
    function draw() {
      if (!ref.current || ref.current.paused) return;
      ctx.current.meter.getByteFrequencyData(values);
      c.clearRect(0, 0, 400, 100);
      c.fillStyle = getComputedStyle(canvas.current).color;
      values.slice(0, 50).forEach((v, i) => c.fillRect(i * 8, 100 - v * 0.38 - 2, 5, v * 0.38 + 2));
      if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
        frame.current = requestAnimationFrame(draw);
    }
    cancelAnimationFrame(frame.current);
    draw();
  }
  return (
    <>
      {video ? (
        <video ref={ref} src={url || undefined} controls playsInline />
      ) : (
        <>
          <canvas ref={canvas} width="400" height="100" />
          <audio
            ref={ref}
            src={url || undefined}
            controls
            onPlay={start}
            onPause={() => cancelAnimationFrame(frame.current)}
          />
        </>
      )}
      <input
        aria-label={video ? "Elegir vídeo" : "Elegir audio"}
        type="file"
        accept={video ? "video/*" : "audio/*"}
        onChange={(e) => {
          const file = e.target.files[0];
          if (file) set(URL.createObjectURL(file));
        }}
      />
      {video && document.pictureInPictureEnabled && (
        <button
          disabled={!url}
          onClick={() =>
            ref.current.requestPictureInPicture().catch(() => say("Reproduce el vídeo primero"))
          }
        >
          Vídeo flotante
        </button>
      )}
      <small>{error || "Archivo local · sin subir"}</small>
    </>
  );
}
function Developer({ id, navigate }) {
  const [input, set] = useState(
      id === "github"
        ? ""
        : id === "issues"
          ? "electron/electron"
          : "https://api.github.com/status",
    ),
    [msg, say] = useState(""),
    [rows, list] = useState([]),
    [busy, wait] = useState(false);
  const controller = useRef();
  useEffect(() => () => controller.current?.abort(), []);
  async function run() {
    say("");
    list([]);
    wait(true);
    const start = performance.now();
    controller.current = new AbortController();
    try {
      let url;
      if (id === "news") url = "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=6";
      else if (id === "github") {
        if (!/^[a-z0-9-]{1,39}$/i.test(input)) throw Error("Introduce un usuario válido");
        url = "https://api.github.com/users/" + input + "/events/public?per_page=10";
      } else if (id === "issues")
        url = "https://api.github.com/repos/" + repoPath(input) + "/issues?state=open&per_page=8";
      else {
        url = publicAddress(input);
        if (!["api.github.com", "hn.algolia.com"].includes(new URL(url).hostname))
          throw Error("Solo api.github.com o hn.algolia.com");
      }
      const r = await studioFetch(url, {
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([controller.current.signal, AbortSignal.timeout(9000)]),
      });
      say(r.status + " · " + Math.round(performance.now() - start) + " ms");
      if (!r.ok || id === "server") {
        await r.body?.cancel();
        return;
      }
      const reader = r.body.getReader(),
        decoder = new TextDecoder();
      let raw = "";
      while (raw.length < 250000) {
        const { done, value } = await reader.read();
        if (done) break;
        raw += decoder.decode(value, { stream: true });
      }
      await reader.cancel();
      if (id === "api") {
        say(r.status + " · " + raw.slice(0, 3000));
        return;
      }
      const d = JSON.parse(raw);
      const result =
        id === "news"
          ? d.hits.map((x) => [x.title, "https://news.ycombinator.com/item?id=" + x.objectID])
          : id === "github"
            ? d.map((x) => [
                x.type.replace("Event", "") + " · " + x.repo.name,
                "https://github.com/" + repoPath(x.repo.name),
              ])
            : d.map((x) => [
                (x.pull_request ? "PR " : "#") + x.number + " · " + x.title,
                publicAddress(x.html_url),
              ]);
      list(result);
      if (!result.length) say("Sin actividad pública reciente");
    } catch (e) {
      say(e.message || "No se pudo consultar");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (id === "api" || id === "server") set("https://api.github.com/zen");
  }, [id]);
  return (
    <>
      {id !== "news" && (
        <input
          aria-label="Consulta"
          placeholder={
            id === "github"
              ? "Usuario de GitHub"
              : id === "issues"
                ? "propietario/repositorio"
                : "https://api.github.com/…"
          }
          maxLength={260}
          value={input}
          onChange={(e) => set(e.target.value)}
        />
      )}
      <button disabled={busy} onClick={run}>
        {busy
          ? "Consultando…"
          : id === "news"
            ? "Portada de Hacker News"
            : id === "github" || id === "issues"
              ? "Consultar GitHub"
              : "Enviar GET"}
      </button>
      <small role="status">
        {msg ||
          (id === "server" || id === "api"
            ? "GitHub y Hacker News · sin credenciales"
            : "Datos públicos")}
      </small>
      {rows.map(([label, url], i) => (
        <button key={i} onClick={() => navigate(url)}>
          {label} ↗
        </button>
      ))}
    </>
  );
}
function Regex() {
  const [pattern, set] = useState(""),
    [value, text] = useState(""),
    [msg, say] = useState("");
  const proc = useRef();
  useEffect(() => () => proc.current?.(), []);
  return (
    <>
      <input
        aria-label="Patrón"
        maxLength={180}
        placeholder="Patrón · gu"
        value={pattern}
        onChange={(e) => set(e.target.value)}
      />
      <textarea
        aria-label="Texto de prueba"
        maxLength={8000}
        value={value}
        onChange={(e) => text(e.target.value)}
      />
      <button
        disabled={!pattern}
        onClick={() => {
          proc.current?.();
          const w = new Worker(new URL("./regex.worker.js", import.meta.url));
          const t = setTimeout(() => {
            w.terminate();
            say("Tiempo agotado");
          }, 800);
          proc.current = () => {
            clearTimeout(t);
            w.terminate();
          };
          w.onmessage = (e) => {
            proc.current();
            say(e.data);
          };
          w.postMessage([pattern, value]);
        }}
      >
        Probar
      </button>
      <small>{msg}</small>
    </>
  );
}
import { useAgentJobs } from "./agent-session";
function Assistant({ id, state, act, open }) {
  const [jobs] = useAgentJobs();
  const [text, set] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [cards, choose] = useState([]);
  const enabled =
    (desktop || mobile) &&
    !state.settings.freeSoftwareOnly &&
    state.settings.assistantEnabled &&
    !state.managed &&
    !state.tor?.enabled;
  if (id === "agents")
    return (
      <>
        <output>{jobs.filter((j) => j.active).length}</output>
        <small>{jobs.find((j) => j.active)?.text || "Sin agentes activos"}</small>
        <button onClick={() => open("molly")}>Abrir Molly</button>
      </>
    );
  if (id === "usage")
    return (
      <>
        <output>{fmt(session.tokens)}</output>
        <small>Tokens informados por Ollama · esta sesión de Studio</small>
      </>
    );
  if (id === "alerts")
    return session.events.length ? (
      session.events.map((x, i) => <small key={i}>{x}</small>)
    ) : (
      <small>Sin avisos de Studio</small>
    );
  if (!mobile && (id === "models" || id === "molly"))
    return (
      <>
        <strong>{id === "models" ? state.settings.model : "Molly"}</strong>
        <button onClick={() => open(id === "models" ? "ai-providers" : "molly")}>
          {id === "models" ? "Elegir proveedor" : "Abrir asistente"}
        </button>
      </>
    );
  if (id === "voice")
    return (
      <>
        <textarea
          aria-label="Leer voz"
          value={text}
          onChange={(e) => set(e.target.value)}
          maxLength={2000}
        />
        <div className="studio-row">
          <button
            disabled={(!mobile && !window.speechSynthesis) || !text}
            onClick={() => {
              if (mobile) return studioRequest("speak", text).catch(() => say("Voz no disponible"));
              const u = new SpeechSynthesisUtterance(text);
              u.lang = "es";
              speechSynthesis.speak(u);
            }}
          >
            Leer
          </button>
          <button
            onClick={() =>
              mobile ? studioRequest("speak").catch(() => {}) : window.speechSynthesis?.cancel()
            }
          >
            Parar
          </button>
        </div>
      </>
    );
  if (!enabled)
    return (
      <>
        <small>Activa Ollama local en Agent Lab con un perfil sin restricciones.</small>
        <button onClick={() => open("assistant")}>Abrir asistente</button>
      </>
    );
  async function run() {
    wait(true);
    session.running++;
    choose([]);
    say("");
    try {
      if (id === "monitor" || id === "models") {
        const data = await act("studio-models");
        say(
          data
            ? data.map((m) => m.name + " · " + m.mb + " MB").join(", ") || "Sin modelos cargados"
            : "Ollama no disponible",
        );
        return;
      }
      const prompt =
        {
          translate: "Traduce al español o al idioma indicado: ",
          summary: "Resume en tres frases: ",
          searchAI: "Contesta con lo que sabes, sin inventar fuentes ni afirmar acceso web: ",
          creator:
            "Devuelve solo un array JSON de hasta seis identificadores de widgets, sin código. Catálogo " +
            JSON.stringify(WIDGETS) +
            ". Petición: ",
        }[id] || "";
      const result = await act("studio-ai", prompt + text);
      if (!result?.text) throw Error();
      session.tokens += result.tokens || 0;
      if (id === "creator") {
        const ids = chooseCards(result.text, WIDGETS);
        if (!ids.length) throw Error();
        choose(ids);
        say(ids.map((k) => WIDGETS[k]).join(" · "));
      } else say(result.text);
      session.events.unshift(new Date().toLocaleTimeString("es") + " · " + WIDGETS[id] + " listo");
      session.events.length = Math.min(8, session.events.length);
    } catch {
      say("Sin respuesta válida. Comprueba el modelo local.");
    } finally {
      session.running--;
      wait(false);
    }
  }
  return (
    <>
      {id !== "monitor" && id !== "models" && (
        <textarea
          placeholder={
            id === "creator"
              ? "Describe tu escritorio ideal"
              : "Escribe o pega texto para el modelo local"
          }
          aria-label={WIDGETS[id]}
          maxLength={7000}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
      )}
      <button
        disabled={busy || (!text.trim() && id !== "monitor" && id !== "models")}
        onClick={run}
      >
        {busy
          ? "Procesando…"
          : id === "monitor" || id === "models"
            ? "Consultar Ollama"
            : "Consultar modelo local"}
      </button>
      <small role="status">{msg}</small>
      {cards.length > 0 && (
        <button
          onClick={() =>
            act("settings", {
              homeWidgets: [...new Set([...state.settings.homeWidgets, ...cards])],
            })
          }
        >
          Añadir selección
        </button>
      )}
    </>
  );
}
function Launcher({ navigate }) {
  const [text, set] = useState(""),
    [error, say] = useState(""),
    [items, update] = useState(() => {
      try {
        return JSON.parse(localStorage.getItem("siam-dock")) || [];
      } catch {
        return [];
      }
    });
  function save(next) {
    try {
      localStorage.setItem("siam-dock", JSON.stringify(next));
      update(next);
      say("");
      set("");
    } catch {
      say("Sin espacio");
    }
  }
  return (
    <>
      <input
        aria-label="Acceso HTTPS"
        maxLength={512}
        value={text}
        onChange={(e) => set(e.target.value)}
        placeholder="https://…"
      />
      <button
        disabled={!text || items.length >= 12}
        onClick={() => {
          try {
            save([...new Set([...items, publicAddress(text)])]);
          } catch {
            say("Escribe un enlace HTTPS válido");
          }
        }}
      >
        Guardar acceso
      </button>
      <small>{error}</small>
      {items.map((u) => (
        <div className="studio-row" key={u}>
          <button onClick={() => navigate(publicAddress(u))}>{new URL(u).hostname}</button>
          <button aria-label={"Quitar " + u} onClick={() => save(items.filter((k) => k !== u))}>
            ×
          </button>
        </div>
      ))}
    </>
  );
}
export default function Extra(props) {
  const { id, state, open, data, act } = props;
  if (["cpu", "gpu", "ram", "tabRam"].includes(id)) return <Monitor {...props} />;
  if (["github", "issues", "api", "news", "server"].includes(id))
    return state.managed || state.tor?.enabled ? (
      <small>Consulta externa desactivada</small>
    ) : (
      <Developer {...props} />
    );
  if (id === "regex") return <Regex />;
  if (id === "visual" || id === "video") return <LocalPlayer video={id === "video"} />;
  if (id === "launcher") return <Launcher {...props} />;
  if (id === "lyrics") {
    const value = currentSong.value;
    return value ? (
      <>
        <strong>{value.title}</strong>
        <output style={{ fontSize: 18 }}>{value.lyric || value.artist}</output>
        <button onClick={() => act("activate", value.id)}>Ir al reproductor</button>
      </>
    ) : mobile ? (
      <LocalCaptions />
    ) : (
      <small>Activa Música en la isla y reproduce una canción en una pestaña compatible.</small>
    );
  }
  if (id === "garden") {
    const done = data.tasks.filter((x) => x.done).length,
      total = data.tasks.length;
    return (
      <>
        <div className="studio-garden">
          {Array.from({ length: 5 }, (_, i) => (
            <span
              key={i}
              style={{
                height: 20 + Math.min(1, Math.max(0, (done * 5) / Math.max(1, total) - i)) * 52,
              }}
            />
          ))}
        </div>
        <button onClick={() => open("tasks")}>
          {done} de {total} tareas · Cultivar
        </button>
      </>
    );
  }
  if (id === "shield")
    return (
      <>
        <output>
          {mobile
            ? mobileShield.blocked
            : state.tabs.reduce((n, t) => n + (t.private ? 0 : t.blocked || 0), 0)}
        </output>
        <button onClick={() => open("privacy")}>Bloqueos en pestañas</button>
      </>
    );
  if (id === "screen")
    return sessionTime.size ? (
      [...sessionTime]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([host, ms]) => (
          <div className="studio-row" key={host}>
            <small>{host}</small>
            <strong>{clockText(ms)}</strong>
          </div>
        ))
    ) : (
      <small>Tiempo de pestañas activas en esta sesión. Se excluyen las privadas.</small>
    );
  if (id === "spaces" || id === "terminal")
    return (
      <>
        <small>
          {id === "terminal" ? "Comandos internos del navegador" : "Cambia de perfil y de espacio"}
        </small>
        <button onClick={() => open(id === "spaces" ? "workspaces" : "terminal")}>
          {WIDGETS[id]} ↗
        </button>
      </>
    );
  return <Assistant {...props} />;
}
