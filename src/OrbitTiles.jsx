import React, { useState, useEffect, useMemo } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Timer,
  Check,
  Plus,
  ChevronRight,
  Activity,
  BatteryCharging,
  ArrowLeft,
  ArrowRight,
  Smile,
  Meh,
  Frown,
  Laugh,
  Annoyed,
} from "lucide-react";
import { runtime } from "../core/runtime.mjs";
import { localDay, toggleHabitDay, dateOrdinal } from "../core/life-tools.mjs";

export function TileOptions({ selected, settings, act, names }) {
  const [target, edit] = useState("");
  const id = selected.includes(target) ? target : selected[0];
  if (!id) return null;
  const layout = settings.pulseTiles || {};
  const current = layout[id] || {};
  function patch(props) {
    act("settings", { pulseTiles: { ...layout, [id]: { ...current, ...props } } });
  }
  function move(delta) {
    const next = selected.slice(),
      i = next.indexOf(id),
      j = runtime().widget_target(i, delta, next.length);
    if (j < 0) return;
    [next[i], next[j]] = [next[j], next[i]];
    edit(id);
    act("settings", { homePulse: next });
  }
  return (
    <fieldset className="pulse-options">
      <legend>Ajustar tarjeta</legend>
      <select aria-label="Tarjeta" value={id} onChange={(e) => edit(e.target.value)}>
        {selected.map((k) => (
          <option key={k} value={k}>
            {names[k]}
          </option>
        ))}
      </select>
      <button disabled={selected[0] === id} aria-label="Mover antes" onClick={() => move(-1)}>
        <ArrowLeft size={16} />
      </button>
      <button disabled={selected.at(-1) === id} aria-label="Mover después" onClick={() => move(1)}>
        <ArrowRight size={16} />
      </button>
      <select
        aria-label="Anchura"
        value={current.span || 1}
        onChange={(e) => patch({ span: Number(e.target.value) })}
      >
        <option value={1}>Natural</option>
        <option value={2}>Doble</option>
        <option value={3}>Fila completa</option>
      </select>
      <select
        aria-label="Acabado"
        value={current.skin || "glow"}
        onChange={(e) => patch({ skin: e.target.value })}
      >
        <option value="glow">Aurora</option>
        <option value="ink">Negro</option>
        <option value="glass">Cristal</option>
        <option value="paper">Marfil</option>
      </select>
      <select
        aria-label="Esquinas"
        value={current.radius || 22}
        onChange={(e) => patch({ radius: Number(e.target.value) })}
      >
        {[10, 16, 22, 32].map((n) => (
          <option key={n} value={n}>
            Radio {n}
          </option>
        ))}
      </select>
      <label>
        Color{" "}
        <input
          type="color"
          key={id}
          defaultValue={current.ink || "#8bc1ff"}
          onChange={(e) => patch({ ink: e.target.value })}
        />
      </label>
      <button onClick={() => act("settings", { pulseTiles: { ...layout, [id]: null } })}>
        Restaurar
      </button>
    </fieldset>
  );
}

export function FocusTile({ focus, clock, act, style }) {
  const left = runtime().focus_remaining(
    focus.deadline ? Math.min(focus.seconds * 1000, focus.deadline - clock.getTime()) : NaN,
    focus.seconds,
  );
  const toggle = () =>
    act("organizer", {
      focus: !left
        ? { deadline: 0, seconds: 1500 }
        : focus.deadline
          ? {
              deadline: 0,
              seconds: Math.min(left, Math.max(0, Math.ceil((focus.deadline - Date.now()) / 1000))),
            }
          : { deadline: Date.now() + left * 1000, seconds: left },
    });
  const Icon = !left ? RotateCcw : focus.deadline ? Pause : Play;
  return (
    <article className="orb-card orb-focus" style={style}>
      <span>
        <Timer /> Enfoque
      </span>
      <div className="orb-pair">
        <button
          aria-label={
            !left ? "Restablecer enfoque" : focus.deadline ? "Pausar enfoque" : "Iniciar enfoque"
          }
          onClick={toggle}
        >
          <Icon size={16} fill="currentColor" />
        </button>
        <div
          className="orb-ring"
          style={{
            "--angle": runtime().progress_ratio(left, Math.max(focus.seconds, 1)) * 0.36 + "deg",
          }}
        >
          <b>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </b>
        </div>
      </div>
    </article>
  );
}

export function BatteryTile({ style }) {
  const [level, set] = useState(null);
  useEffect(() => {
    let disposed = false,
      b;
    const sync = () => set({ percent: Math.round(b.level * 100), charging: b.charging });
    navigator
      .getBattery?.()
      .then((value) => {
        if (disposed) return;
        b = value;
        sync();
        b.addEventListener("levelchange", sync);
        b.addEventListener("chargingchange", sync);
      })
      .catch(() => {});
    return () => {
      disposed = true;
      b?.removeEventListener("levelchange", sync);
      b?.removeEventListener("chargingchange", sync);
    };
  }, []);
  return (
    <article className="orb-card orb-charge-card" style={style}>
      <span>
        <BatteryCharging />
        Batería
      </span>
      {level ? (
        <>
          <strong>{level.percent}%</strong>
          <small>{level.charging ? "Con alimentación" : "En batería"}</small>
          <div className="orb-charge">
            <i style={{ width: level.percent + "%" }} />
          </div>
        </>
      ) : (
        <small>Sin datos de carga</small>
      )}
    </article>
  );
}

export function HabitTile({ habits, today, act, open, style }) {
  const [index, choose] = useState(0);
  const h = habits[index % habits.length];
  const mask = useMemo(
    () => (h ? h.days.reduce((a, d) => runtime().habit_record(a, today, dateOrdinal(d)), 0) : 0),
    [h, today],
  );
  const done = !!(mask & (1 << 27));
  return (
    <article className="orb-card orb-habit" style={style}>
      <button className="orb-label" onClick={() => open("habits")}>
        <Activity size={16} />
        <b>{h?.title || "Crear hábito"}</b>
      </button>
      <div className="orb-grid" aria-label="Últimos 28 días">
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} data-hit={!!(mask & (1 << i))} />
        ))}
      </div>
      <div className="orb-row">
        <button
          aria-label={h ? "Registrar hábito" : "Nuevo hábito"}
          aria-pressed={done}
          onClick={() =>
            h
              ? act("organizer", {
                  habits: habits.map((x) => (x.id === h.id ? toggleHabitDay(x, localDay()) : x)),
                })
              : open("habits")
          }
        >
          {done ? <Check /> : <Plus />}
        </button>
        <small>{h ? runtime().habit_run(mask) + " días · 4 sem." : "Empezar"}</small>
        {habits.length > 1 && (
          <button aria-label="Siguiente hábito" onClick={() => choose(index + 1)}>
            <ChevronRight />
          </button>
        )}
      </div>
    </article>
  );
}

const faces = [Frown, Annoyed, Meh, Smile, Laugh];
const ratings = ["Muy mal", "Mal", "Normal", "Bien", "Muy bien"];
const colors = ["#73b4ff", "#bc95ff", "#f7ce6b", "#beeb54", "#72edbb"];
export function MoodTile({ profile, today, style }) {
  const key = "siam-checkin-" + profile;
  const [log, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  const [failed, fail] = useState(false);
  function pick(index) {
    const next = {};
    for (let d = today - 365; d < today; d++) if (colors[log[d]]) next[d] = log[d];
    if (log[today] !== index) next[today] = index;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      fail(false);
    } catch {
      fail(true);
    }
  }
  return (
    <article style={style} className="orb-card orb-mood">
      <span>{failed ? "Error al guardar" : ratings[log[today]] || "¿Cómo estás?"}</span>
      <div className="orb-grid" aria-label="Ánimo en los últimos 28 días">
        {Array.from({ length: 28 }, (_, i) => {
          const v = log[today - 27 + i];
          return <i key={i} style={{ background: colors[v] }} title={ratings[v]} />;
        })}
      </div>
      <div className="orb-row">
        {faces.map((Face, i) => (
          <button
            key={i}
            style={{ color: colors[i] }}
            aria-label={ratings[i]}
            aria-pressed={log[today] === i}
            onClick={() => pick(i)}
          >
            <Face />
          </button>
        ))}
      </div>
    </article>
  );
}
