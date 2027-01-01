import React from "react";
import { CalendarDays, ShieldCheck, ListChecks, NotebookPen } from "lucide-react";
import { runtime } from "../core/runtime.mjs";
import "./home-pulse.css";

export default function HomePulse({ state, clock, open }) {
  const wasm = runtime();
  const enabled = state.settings.homePulse;
  if (!enabled?.length || !wasm) return null;
  const day = (d) => wasm.ordinal(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const today = day(clock),
    slot = wasm.week_slot(today, today);
  const counts = Array(7).fill(0);
  const { tasks = [], events = [], notes = [] } = state.organizer || {};
  for (const event of events) {
    const i = wasm.week_slot(today, day(new Date(event.start)));
    if (i >= 0) counts[i]++;
  }
  const done = tasks.filter((t) => t.done).length,
    progress = wasm.progress_ratio(done, tasks.length) / 10;
  const blocked = state.tabs.reduce((n, t) => n + (t.private ? 0 : t.blocked || 0), 0);
  const latest = notes.reduce((a, n) => (!a || n.updatedAt > a.updatedAt ? n : a), null);
  return (
    <section className="home-pulse" aria-label="Resumen de inicio">
      {enabled.includes("week") && (
        <button onClick={() => open("calendar")} className="pulse-week">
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
        <button onClick={() => open("tasks")} className="pulse-tasks">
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
        <button onClick={() => open("privacy")} className="pulse-shield">
          <span>
            <ShieldCheck />
            Bloqueos
          </span>
          <strong>{blocked}</strong>
          <small>En pestañas abiertas</small>
        </button>
      )}
      {enabled.includes("memo") && (
        <button onClick={() => open("notes")} className="pulse-note">
          <span>
            <NotebookPen />
            Notas
          </span>
          <b>{latest?.title || (latest ? "Sin título" : "Crear una nota")}</b>
          <small>{notes.length} guardadas</small>
        </button>
      )}
    </section>
  );
}
