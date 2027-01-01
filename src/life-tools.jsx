import { runtime } from "../core/runtime.mjs";
import { HabitHeatmap } from "./dashboard-widgets";
import React, { useEffect, useState } from "react";
import { Plus, Check, Trash2, Timer, ChevronLeft, ChevronRight } from "lucide-react";
import {
  localDay,
  habitStats,
  toggleHabitDay,
  differenceDays,
  addDays,
} from "../core/life-tools.mjs";

export function Habits({ data, act, notify, privateMode }) {
  const [title, setTitle] = useState("");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const today = localDay(now);
  const save = (habits) => act("organizer", { habits });
  return (
    <div className="life-tools">
      <h2>Hábitos</h2>
      <p className="drawer-intro">Un toque por día. Tu progreso permanece en este espacio.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (data.habits.length >= 50) return notify("Máximo 50 hábitos.");
          if (await save([...data.habits, { id: crypto.randomUUID(), title, days: [] }]))
            setTitle("");
        }}
        className="life-inline"
      >
        <label className="field-label">
          Nuevo hábito
          <input
            name="habit-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            autoComplete="off"
            placeholder="Leer diez minutos…"
          />
        </label>
        <button className="primary-button" disabled={privateMode || !title.trim()}>
          <Plus size={16} />
          Añadir
        </button>
      </form>
      {privateMode && <p role="status">Los hábitos no se guardan desde una pestaña privada.</p>}
      {data.habits.map((h) => {
        const stats = habitStats(h, today);
        return (
          <article className="habit-row" key={h.id}>
            <button
              className="habit-check"
              aria-label={`Completar ${h.title} hoy`}
              aria-pressed={stats.done}
              disabled={privateMode}
              onClick={() =>
                save(data.habits.map((x) => (x.id === h.id ? toggleHabitDay(x, today) : x)))
              }
            >
              <Check size={20} />
            </button>
            <div>
              <strong>{h.title}</strong>
              <small>
                {stats.streak} días de racha · {stats.total} registros
              </small>
              <HabitHeatmap habit={h} today={today} />
              <div className="habit-week" aria-label="Últimos siete días">
                {stats.week.map((done, i) => (
                  <i key={i} data-done={done} aria-label={done ? "Completado" : "Sin registro"} />
                ))}
              </div>
            </div>
            <button
              className="icon-button"
              aria-label={`Eliminar hábito ${h.title}`}
              disabled={privateMode}
              onClick={() => {
                if (confirm(`¿Eliminar el hábito «${h.title}» y sus registros?`))
                  save(data.habits.filter((x) => x.id !== h.id));
              }}
            >
              <Trash2 size={17} />
            </button>
          </article>
        );
      })}
      {!data.habits.length && <p className="empty-personal">Elige algo pequeño para empezar.</p>}
    </div>
  );
}
export function DateTools() {
  const [start, setStart] = useState(localDay),
    [end, setEnd] = useState(localDay),
    [amount, setAmount] = useState(7),
    [work, setWork] = useState(false),
    [result, setResult] = useState("");
  function calculate(fn) {
    try {
      setResult(fn());
    } catch (e) {
      setResult(e.message);
    }
  }
  return (
    <div className="life-tools">
      <h2>Fechas</h2>
      <p className="drawer-intro">Calcula sin conexión, sin cuentas y sin enviar tus fechas.</p>
      <label className="field-label">
        Desde
        <input
          name="date-start"
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value)}
        />
      </label>
      <label className="field-label">
        Hasta
        <input name="date-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
      </label>
      <label className="check-line">
        <input type="checkbox" checked={work} onChange={(e) => setWork(e.target.checked)} />
        Contar solo lunes a viernes
      </label>
      <button
        className="primary-button full"
        onClick={() =>
          calculate(
            () =>
              `${differenceDays(start, end, work)} días${work ? " laborables (sin festivos)" : ""}`,
          )
        }
      >
        Calcular diferencia
      </button>
      <label className="field-label">
        Sumar o restar días
        <input
          name="date-amount"
          type="number"
          min={-36600}
          max={36600}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <button
        className="secondary-button full"
        onClick={() => calculate(() => addDays(start, Number(amount)))}
      >
        Calcular fecha
      </button>
      {result && (
        <output className="life-result" aria-live="polite">
          {result}
        </output>
      )}
    </div>
  );
}
export function FocusTimer({ data, act, privateMode }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const seconds =
    runtime()?.focus_remaining(
      data.focus.deadline ? data.focus.deadline - now : NaN,
      data.focus.seconds,
    ) ??
    (data.focus.deadline
      ? Math.max(0, Math.ceil((data.focus.deadline - now) / 1000))
      : data.focus.seconds);
  const patch = (focus) => act("organizer", { focus });
  return (
    <div className="life-tools">
      <h2>Concentración</h2>
      <p className="drawer-intro">
        Un rato para una sola cosa. El tiempo se conserva al cambiar de pantalla; no programa
        notificaciones del sistema.
      </p>
      <Timer size={28} aria-hidden="true" />
      <output className="focus-clock" aria-live="off">
        {Math.floor(seconds / 60)
          .toString()
          .padStart(2, "0")}
        :{(seconds % 60).toString().padStart(2, "0")}
      </output>
      <div className="life-presets">
        {[5, 25, 50].map((minutes) => (
          <button
            className="secondary-button"
            key={minutes}
            disabled={privateMode}
            onClick={() => patch({ seconds: minutes * 60, deadline: 0 })}
          >
            {minutes} min
          </button>
        ))}
      </div>
      <button
        className="primary-button full"
        disabled={privateMode || seconds === 0}
        onClick={() =>
          patch(
            data.focus.deadline
              ? { deadline: 0, seconds }
              : { deadline: Date.now() + seconds * 1000, seconds },
          )
        }
      >
        {data.focus.deadline ? "Pausar" : "Empezar"}
      </button>
      {data.focus.deadline > 0 && seconds === 0 && (
        <p role="status">Sesión terminada. Haz una pausa.</p>
      )}
    </div>
  );
}

export function LifePanel({ kind, ...props }) {
  return kind === "habits" ? (
    <Habits {...props} />
  ) : kind === "focus" ? (
    <FocusTimer {...props} />
  ) : (
    <DateTools />
  );
}
