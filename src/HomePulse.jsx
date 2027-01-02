import React, { useLayoutEffect, useRef } from "react";
import { TileOptions, BatteryTile, MoodTile, FocusTile, HabitTile } from "./OrbitTiles";
import { CalendarDays, ShieldCheck, ListChecks, NotebookPen } from "lucide-react";
import { runtime } from "../core/runtime.mjs";
import "./home-pulse.css";

import { useState } from "react";
import { Clock3, CalendarClock, Plus, ArrowUpRight } from "lucide-react";

export function PulseControls({ state, act }) {
  const [show, setShow] = useState(false);
  const selected = state.settings.homePulse || [];
  const choose = (homePulse) => act("settings", { homePulse });
  return (
    <>
      <button
        className="pulse-control"
        aria-expanded={show}
        onClick={() => setShow(!show)}
        title="Cambiar resumen de inicio"
      >
        Resumen
      </button>
      {show && (
        <section className="pulse-editor" aria-label="Diseño del resumen">
          <div>
            {[
              ["Órbita", ["week", "time", "timer", "habit", "mood", "charge", "todos"]],
              ["Mi día", ["week", "next", "list"]],
              ["Minimal", ["time", "todos", "shield"]],
              ["Estudio", ["week", "time", "memo", "list"]],
              ["Ocultar", []],
            ].map(([name, ids]) => (
              <button key={name} onClick={() => choose(ids)}>
                {name}
              </button>
            ))}
          </div>
          <div>
            {Object.entries(pulseNames).map(([id, name]) => (
              <button
                key={id}
                aria-pressed={selected.includes(id)}
                onClick={() =>
                  choose(
                    selected.includes(id) ? selected.filter((k) => k !== id) : [...selected, id],
                  )
                }
              >
                {name}
              </button>
            ))}
          </div>
          <TileOptions selected={selected} settings={state.settings} act={act} names={pulseNames} />
          <button onClick={() => setShow(false)}>Listo</button>
        </section>
      )}
    </>
  );
}
export const pulseNames = {
  timer: "Enfoque",
  charge: "Batería",
  habit: "Hábitos",
  mood: "Ánimo",
  week: "Esta semana",
  next: "Próxima cita",
  time: "Ritmo del día",
  todos: "Tareas completadas",
  shield: "Bloqueos por sesión",
  memo: "Última nota",
  list: "Lista rápida",
};

function QuickList({ tasks, act, open, style }) {
  const [value, type] = useState("");
  const save = (next) => act("organizer", { tasks: next });
  const pending = tasks.filter((t) => !t.done);
  return (
    <article className="pulse-list" style={style}>
      <button type="button" onClick={() => open("tasks")}>
        Pendientes · {pending.length}
        <ArrowUpRight />
      </button>
      {pending.slice(0, 3).map((t) => (
        <label key={t.id}>
          <input
            type="checkbox"
            checked={false}
            onChange={() =>
              save(
                tasks.map((current) =>
                  current.id === t.id ? { ...current, done: true } : current,
                ),
              )
            }
          />
          <span>{t.title}</span>
        </label>
      ))}
      {tasks.length < 200 ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const title = value.trim();
            if (!title) return;
            await save([{ id: crypto.randomUUID(), title, done: false }, ...tasks]);
            type("");
          }}
        >
          <input
            value={value}
            onChange={(e) => type(e.target.value)}
            placeholder="Añadir una tarea"
            maxLength={200}
            aria-label="Nueva tarea de inicio"
          />
          <button type="submit" aria-label="Guardar tarea de inicio" disabled={!value.trim()}>
            <Plus />
          </button>
        </form>
      ) : (
        <small>Abre Tareas para liberar espacio</small>
      )}
    </article>
  );
}

export default function HomePulse({ state, clock, open, act }) {
  const [period, changePeriod] = useState(0);
  const wasm = runtime();
  const enabled = state.settings.homePulse;
  const root = useRef(null);
  const [cols, resize] = useState(2);
  const active = !!enabled?.length && !!wasm;
  useLayoutEffect(() => {
    if (!active) return;
    const ro = new ResizeObserver(([e]) =>
      resize(Math.max(1, Math.min(6, Math.floor((e.contentRect.width + 10) / 153)))),
    );
    ro.observe(root.current);
    return () => ro.disconnect();
  }, [active]);
  if (!active) return null;
  const tile = (id) => {
    const t = state.settings.pulseTiles?.[id] || {};
    return {
      order: enabled.indexOf(id),
      gridColumn:
        "span " +
        wasm.pulse_span(cols, t.span || 1, ["week", "list", "mood", "habit"].includes(id) ? 1 : 0),
      "--round": (t.radius || 22) + "px",
      ...(t.ink ? { "--ink": t.ink } : {}),
      ...(t.skin === "paper"
        ? {
            "--pulse-surface": "#fffaf1",
            "--pulse-surface-text": "#fff",
            "--text": "#201f23",
            "--mute": "#58565a",
            "--ink": "color-mix(in srgb," + (t.ink || "#5795e9") + " 50%, #171923)",
          }
        : t.skin === "ink"
          ? { "--pulse-surface": "#030303" }
          : t.skin === "glass"
            ? { "--pulse-surface": "#0b0c10bb", backdropFilter: "blur(12px)" }
            : {}),
    };
  };
  const day = (d) => wasm.ordinal(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const today = day(clock),
    slot = wasm.week_slot(today, today);
  const counts = Array(7).fill(0);
  const { tasks = [], events = [], notes = [] } = state.organizer || {};
  for (const event of events) {
    const i = wasm.week_slot(today, day(new Date(event.start)));
    if (i >= 0) counts[i]++;
  }
  const upcoming = events.reduce(
    (best, event) =>
      Date.parse(event.end) > clock.getTime() &&
      (!best || Date.parse(event.start) < Date.parse(best.start))
        ? event
        : best,
    null,
  );
  const ratio = wasm.calendar_progress(
    clock.getFullYear(),
    clock.getMonth() + 1,
    clock.getDate(),
    clock.getHours() * 60 + clock.getMinutes(),
    period,
  );
  const done = tasks.filter((t) => t.done).length,
    progress = wasm.progress_ratio(done, tasks.length) / 10;
  const blocked = state.tabs.reduce((n, t) => n + (t.private ? 0 : t.blocked || 0), 0);
  const latest = notes.reduce((a, n) => (!a || n.updatedAt > a.updatedAt ? n : a), null);
  return (
    <section
      ref={root}
      style={{ "--cols": cols }}
      className="home-pulse"
      aria-label="Resumen de inicio"
    >
      {enabled.includes("week") && (
        <button onClick={() => open("calendar")} style={tile("week")} className="pulse-week">
          <span>
            <CalendarDays />
            Esta semana
          </span>
          <span className="pulse-dates">
            {["L", "M", "X", "J", "V", "S", "D"].map((label, i) => {
              const d = new Date(clock);
              d.setDate(clock.getDate() + i - slot);
              return (
                <span
                  key={i}
                  aria-current={i === slot ? "date" : undefined}
                  title={counts[i] + " eventos"}
                >
                  {label}
                  <b>{d.getDate()}</b>
                  <i data-event={counts[i] > 0} />
                </span>
              );
            })}
          </span>
        </button>
      )}
      {enabled.includes("todos") && (
        <button onClick={() => open("tasks")} style={tile("todos")} className="pulse-tasks">
          <span>
            <ListChecks />
            Tareas
          </span>
          <strong>
            {done}
            <small> / {tasks.length}</small>
          </strong>
          <i style={{ "--done": progress + "%" }} />
        </button>
      )}
      {enabled.includes("shield") && (
        <button onClick={() => open("privacy")} style={tile("shield")} className="pulse-shield">
          <span>
            <ShieldCheck />
            Bloqueos
          </span>
          <strong>{blocked}</strong>
          <small>En pestañas abiertas</small>
        </button>
      )}
      {enabled.includes("memo") && (
        <button onClick={() => open("notes")} style={tile("memo")} className="pulse-note">
          <span>
            <NotebookPen />
            Notas
          </span>
          <b>{latest?.title || (latest ? "Sin título" : "Crear una nota")}</b>
          <small>{notes.length} guardadas</small>
        </button>
      )}
      {enabled.includes("next") && (
        <button
          style={tile("next")}
          className="pulse-note pulse-next"
          onClick={() => open("calendar")}
        >
          <span>
            <CalendarClock />
            {upcoming && Date.parse(upcoming.start) <= clock.getTime()
              ? "En curso"
              : "Próxima cita"}
          </span>
          <b>{upcoming?.title || "Agenda libre"}</b>
          <small>
            {upcoming
              ? new Date(upcoming.start).toLocaleString("es", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Crear un evento"}
          </small>
        </button>
      )}
      {enabled.includes("time") && (
        <button
          style={tile("time")}
          className="pulse-time"
          onClick={() => changePeriod((period + 1) % 3)}
          title="Cambiar entre día, mes y año"
        >
          <span>
            <Clock3 />
            {["Día", "Mes", "Año"][period]} · {Math.floor(ratio / 10)} %
          </span>
          <strong>{clock.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</strong>
          <span className="pulse-ticks" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} data-current={i < Math.floor((ratio * 24) / 1000)} />
            ))}
          </span>
        </button>
      )}
      {enabled.includes("list") && (
        <QuickList style={tile("list")} tasks={tasks} open={open} act={act} />
      )}{" "}
      {enabled.includes("charge") && <BatteryTile style={tile("charge")} />}
      {enabled.includes("timer") && (
        <FocusTile style={tile("timer")} focus={state.organizer.focus} clock={clock} act={act} />
      )}
      {enabled.includes("habit") && (
        <HabitTile
          style={tile("habit")}
          habits={state.organizer.habits || []}
          today={today}
          act={act}
          open={open}
        />
      )}
      {enabled.includes("mood") && (
        <MoodTile
          key={state.identity?.id || "local"}
          style={tile("mood")}
          profile={state.identity?.id || "local"}
          today={today}
        />
      )}
    </section>
  );
}
