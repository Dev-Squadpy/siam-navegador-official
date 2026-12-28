import { Choice, Options, useLocalPanel, StorageWarning } from "./personal-ui";
import React, { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Clock3,
  ListChecks,
  X,
  Trash2,
  ArrowDownUp,
  Search,
} from "lucide-react";
import { localDay } from "../core/life-tools.mjs";
import { cleanOrganizer, localWebURL } from "../core/organizer.mjs";
const day = (d, n = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const pad = (n) => String(n).padStart(2, "0");
const time = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes());
const stamp = (d) => localDay(d) + "T" + time(d);
const fmt = (d, options) => d.toLocaleDateString("es", options);
const month = (d) => fmt(d, { month: "long", year: "numeric" }).replace(" de ", " ");
const pretty = (d) => fmt(d, { weekday: "long", day: "numeric", month: "long" });
const minutes = (d) => d.getHours() * 60 + d.getMinutes();
const tint = (e) => Array.from(e.title).reduce((n, c) => n + c.charCodeAt(0), 0) % 5;
function blocks(events, d) {
  const start = +day(d),
    end = +day(d, 1);
  const list = events
    .filter((e) => Date.parse(e.start) < end && Date.parse(e.end) > start)
    .map((e) => {
      const a = new Date(e.start),
        b = new Date(e.end),
        from = a < start ? 0 : minutes(a),
        to = b >= end ? 1440 : minutes(b);
      return {
        e,
        from,
        to: Math.max(from + 40, to),
        hours: (a < start ? "00:00" : time(a)) + " – " + (b >= end ? "24:00" : time(b)),
      };
    })
    .sort((a, b) => a.from - b.from || b.to - a.to);
  let group = [],
    until = -1,
    lanes = [];
  for (const block of list) {
    if (block.from >= until) {
      group = [];
      lanes = [];
      until = -1;
    }
    let lane = lanes.findIndex((n) => n <= block.from);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = block.to;
    block.lane = lane;
    group.push(block);
    until = Math.max(until, block.to);
    for (const member of group) member.count = lanes.length;
  }
  return list;
}
export function MonthCalendar({ onClose, profile, data, patch, notify, tab, children }) {
  const [prefs, set, issue] = useLocalPanel(profile, "calendar");
  const [saved, remember, failed] = useLocalPanel(profile, "calendar-draft");
  const offset = prefs.first === "sun" ? 0 : 6;
  const hour = [7, 8, 9, 12, 15, 18].includes(+prefs.hour) ? +prefs.hour : 9;
  const duration = [15, 30, 45, 60, 90, 120].includes(+prefs.duration) ? +prefs.duration : 60;
  const initial = ["Día", "Semana", "Mes", "Agenda"].includes(prefs.view) ? prefs.view : "Semana";
  const [selected, pick] = useState(() => day(new Date())),
    [view, changeView] = useState(initial),
    [draft, show] = useState(() =>
      typeof saved.start === "string" &&
      typeof saved.end === "string" &&
      typeof saved.title === "string" &&
      (!saved.id || data.events.some((e) => e.id === saved.id))
        ? saved
        : null,
    ),
    [q, search] = useState(""),
    [clock, tick] = useState(new Date()),
    [confirm, ask] = useState(false),
    [task, setTask] = useState(typeof prefs.task === "string" ? prefs.task : "");
  function leaveEditor() {
    if (!draft.title.trim() && !draft.notes?.trim()) return edit(null);
    if (failed) return notify("Guarda el evento antes de salir.");
    onClose?.();
  }
  function mode(view) {
    changeView(view);
    set({ view });
  }
  function edit(next) {
    show(next);
    remember(
      next
        ? {
            id: next.id || "",
            title: next.title,
            notes: next.notes || "",
            start: next.start,
            end: next.end,
          }
        : null,
    );
  }
  const [narrow, resize] = useState(() => innerWidth < 800),
    scroll = useRef(null);
  useEffect(() => {
    const change = () => resize(innerWidth < 800);
    window.addEventListener("resize", change);
    const id = setInterval(() => tick(new Date()), 30000);
    return () => {
      clearInterval(id);
      window.removeEventListener("resize", change);
    };
  }, []);
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1),
    monday = day(selected, -((selected.getDay() + offset) % 7)),
    week = Array.from({ length: 7 }, (_, i) => day(monday, i));
  const dates = Array.from({ length: 42 }, (_, i) =>
    day(first, i - ((first.getDay() + offset) % 7)),
  );
  const events = data.events
    .filter(
      (e) =>
        view !== "Agenda" ||
        (e.title + " " + e.notes).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const today = localDay(clock),
    key = localDay(selected),
    single = narrow || view === "Día",
    cols = single ? [selected] : week;
  const agenda = q.trim() ? events : events.filter((e) => Date.parse(e.end) > +selected);
  const done = data.tasks.filter((t) => t.done).length;
  useEffect(() => {
    if (scroll.current) {
      let first = cols.flatMap((d) => blocks(events, d)).sort((a, b) => a.from - b.from)[0];
      scroll.current.scrollTop = Math.max(
        0,
        ((first?.from ?? (key === today ? minutes(clock) : 540)) / 60 - 1.25) * 66,
      );
    }
  }, [key, view, narrow, q, data.events.length]);
  function shift(dir) {
    pick(
      view === "Mes"
        ? new Date(first.getFullYear(), first.getMonth() + dir, 1)
        : day(selected, dir * (view === "Semana" ? 7 : 1)),
    );
  }
  function create(d = selected, h = hour) {
    const a = day(d);
    a.setHours(h);
    pick(day(d));
    ask(false);
    edit({ title: "", notes: "", start: stamp(a), end: stamp(new Date(+a + duration * 60000)) });
  }
  function open(e) {
    ask(false);
    edit({ ...e, start: stamp(new Date(e.start)), end: stamp(new Date(e.end)) });
  }
  async function save(ev) {
    ev.preventDefault();
    if (!draft.title.trim()) return;
    if (!draft.id && data.events.length >= 250) return notify("Máximo 250 eventos.");
    if (!Number.isFinite(Date.parse(draft.start)) || !Number.isFinite(Date.parse(draft.end)))
      return notify("Completa las fechas del evento.");
    const e = {
      ...draft,
      title: draft.title.trim(),
      id: draft.id || crypto.randomUUID(),
      start: new Date(draft.start).toISOString(),
      end: new Date(draft.end).toISOString(),
      url: draft.id
        ? data.events.find((item) => item.id === draft.id)?.url
        : tab.private
          ? ""
          : localWebURL(tab.url),
    };
    if (e.end <= e.start || !cleanOrganizer({ events: [e] }).events.length)
      return notify(
        "Revisa las fechas. El fin debe ser posterior al inicio y el año debe estar entre 2000 y 2100.",
      );
    if (
      !(await patch(
        "events",
        draft.id ? data.events.map((x) => (x.id === e.id ? e : x)) : [...data.events, e],
      ))
    )
      return notify("No se guardó el evento. Revisa el espacio disponible.");
    pick(day(new Date(e.start)));
    search("");
    edit(null);
  }
  const dateButton = (d, mini = false) => {
    let k = localDay(d),
      items = blocks(events, d);
    return (
      <button
        key={k}
        aria-label={pretty(d) + ", " + items.length + " eventos"}
        aria-pressed={k === key}
        aria-current={k === today ? "date" : undefined}
        data-muted={d.getMonth() !== first.getMonth()}
        onClick={() => {
          pick(d);
          if (!mini || view === "Agenda") mode("Día");
        }}
      >
        <b>{d.getDate()}</b>
        {mini ? (
          items.length > 0 && <i />
        ) : (
          <>
            {items.slice(0, 2).map(({ e }) => (
              <span key={e.id} data-tone={tint(e)}>
                {e.title}
              </span>
            ))}
            {items.length > 2 && <small>+{items.length - 2}</small>}
          </>
        )}
      </button>
    );
  };
  const days = (
    <>
      {(offset ? ["L", "M", "X", "J", "V", "S", "D"] : ["D", "L", "M", "X", "J", "V", "S"]).map(
        (x) => (
          <small key={x}>{x}</small>
        ),
      )}
    </>
  );
  return (
    <section data-paper={prefs.tone || "lilac"} className="plan" aria-label="Calendario y agenda">
      <header>
        <h2>Mi calendario</h2>
        <div className="plan-modes">
          {["Día", "Semana", "Mes", "Agenda"].map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => mode(v)}>
              {v}
            </button>
          ))}
        </div>
        <button className="plan-new" onClick={() => create()}>
          <Plus size={17} />
          Nuevo evento
        </button>
      </header>
      <Options name="calendario">
        <Choice
          label="Inicio de semana"
          value={prefs.first || "mon"}
          choices={{ mon: "Lunes", sun: "Domingo" }}
          change={(first) => set({ first })}
        />
        <Choice
          label="Hora de nuevos eventos"
          value={hour}
          choices={Object.fromEntries([7, 8, 9, 12, 15, 18].map((x) => [x, x + ":00"]))}
          change={(hour) => set({ hour })}
        />
        <Choice
          label="Duración inicial"
          value={duration}
          choices={Object.fromEntries([15, 30, 45, 60, 90, 120].map((x) => [x, x + " min"]))}
          change={(duration) => set({ duration })}
        />
        <Choice
          label="Paleta"
          value={prefs.tone || "lilac"}
          choices={{ lilac: "Lavanda", mint: "Menta", sand: "Arena" }}
          change={(tone) => set({ tone })}
        />
      </Options>
      {issue && <StorageWarning />}
      <div className="plan-layout">
        <aside>
          <div className="plan-mini">
            <div className="plan-bar">
              <strong>{month(first)}</strong>
              <button aria-label="Mes anterior" onClick={() => pick(day(first, -1))}>
                <ChevronLeft />
              </button>
              <button
                aria-label="Mes siguiente"
                onClick={() => pick(new Date(first.getFullYear(), first.getMonth() + 1, 1))}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="plan-dates">
              {days}
              {dates.map((d) => dateButton(d, true))}
            </div>
          </div>
          <div className="plan-tasks">
            <div className="plan-bar">
              <ListChecks />
              <strong>Mis tareas</strong>
              <span>
                {done}/{data.tasks.length}
              </span>
            </div>
            <progress value={done} max={data.tasks.length || 1} aria-label="Tareas terminadas" />
            <div>
              {data.tasks.map((t) => (
                <label key={t.id}>
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() =>
                      patch(
                        "tasks",
                        data.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)),
                      )
                    }
                  />
                  <span>{t.title}</span>
                </label>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!task.trim()) return;
                if (data.tasks.length >= 200) return notify("Máximo 200 tareas.");
                if (
                  !(await patch("tasks", [
                    ...data.tasks,
                    { id: crypto.randomUUID(), title: task.trim(), done: false },
                  ]))
                )
                  return notify("No se pudo guardar la tarea.");
                setTask("");
                set({ task: "" });
              }}
            >
              <input
                aria-label="Nueva tarea"
                maxLength={200}
                placeholder="Nueva tarea"
                value={task}
                onChange={(e) => {
                  setTask(e.target.value);
                  set({ task: e.target.value });
                }}
              />
              <button aria-label="Crear tarea">
                <Plus />
              </button>
            </form>
          </div>
          <details>
            <summary>
              <ArrowDownUp /> Importar y exportar
            </summary>
            {children}
            <small>Eventos ICS locales, sin sincronización ni avisos automáticos.</small>
          </details>
        </aside>
        <main>
          <div className="plan-bar">
            <strong>{view === "Mes" ? month(first) : pretty(selected)}</strong>
            <button onClick={() => pick(day(new Date()))}>Hoy</button>
            <button aria-label="Anterior" onClick={() => shift(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="Siguiente" onClick={() => shift(1)}>
              <ChevronRight />
            </button>
          </div>
          {view === "Mes" ? (
            <div className="plan-dates plan-month">
              {days}
              {dates.map((d) => dateButton(d))}
            </div>
          ) : view === "Agenda" ? (
            <div className="plan-list">
              <label>
                <Search />
                <input
                  aria-label="Buscar eventos"
                  placeholder="Buscar en toda la agenda"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              {agenda.map((e) => (
                <button key={e.id} data-tone={tint(e)} onClick={() => open(e)}>
                  <CalendarDays />
                  <span>
                    <strong>{e.title}</strong>
                    <small>
                      {pretty(new Date(e.start))} · {time(new Date(e.start))} –{" "}
                      {time(new Date(e.end))}
                    </small>
                    {e.notes}
                  </span>
                </button>
              ))}
              {!agenda.length && (
                <p>{q ? "No hay coincidencias." : "No tienes eventos a partir de esta fecha."}</p>
              )}
            </div>
          ) : (
            <>
              <div className="plan-week" data-one={view === "Día"}>
                {(view === "Día" ? [selected] : week).map((d) => (
                  <button key={+d} aria-pressed={key === localDay(d)} onClick={() => pick(d)}>
                    <small>{fmt(d, { weekday: "short" }).replace(".", "")}</small>
                    <b>{d.getDate()}</b>
                    {blocks(events, d).length > 0 && <i />}
                  </button>
                ))}
              </div>
              <div className="plan-scroll" ref={scroll}>
                <div className="plan-lines">
                  <div>
                    {Array.from({ length: 24 }, (_, h) => (
                      <time key={h}>{pad(h)}:00</time>
                    ))}
                  </div>
                  {cols.map((d) => (
                    <div key={+d} data-picked={localDay(d) === key}>
                      {Array.from({ length: 24 }, (_, h) => (
                        <button
                          key={h}
                          className="plan-cell"
                          aria-label={"Crear evento el " + pretty(d) + " a las " + h + ":00"}
                          onClick={() => create(d, h)}
                        />
                      ))}
                      {blocks(events, d).map(({ e, from, to, lane, count, hours }) => (
                        <button
                          key={e.id}
                          title={e.title + " · " + hours}
                          data-tone={tint(e)}
                          className="plan-item"
                          onClick={() => open(e)}
                          style={{
                            top: from * 1.1,
                            height: (to - from) * 1.1 - 2,
                            left: (lane * 100) / count + "%",
                            width: 100 / count + "%",
                          }}
                        >
                          <strong>{e.title}</strong>
                          <small>{hours}</small>
                          {to - from > 75 && <span>{e.notes}</span>}
                        </button>
                      ))}
                      {localDay(d) === today && (
                        <i className="plan-now" style={{ top: minutes(clock) * 1.1 }} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
      {draft && (
        <div
          className="plan-shade"
          onKeyDown={(ev) => {
            if (ev.key === "Escape") {
              ev.stopPropagation();
              leaveEditor();
            }
          }}
          onClick={() => {
            if (draft.title.trim() || draft.notes?.trim())
              notify("Borrador guardado. Usa Cancelar para descartarlo.");
            else edit(null);
          }}
        >
          <form className="plan-edit" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <div className="plan-bar">
              <Clock3 />
              <strong>{draft.id ? "Editar evento" : "Nuevo evento"}</strong>
              <button
                type="button"
                aria-label="Cancelar edición"
                title="Descartar borrador"
                onClick={() => edit(null)}
              >
                <X />
              </button>
            </div>
            {["title", "start", "end", "notes"].map((field, i) => {
              let Tag = i === 3 ? "textarea" : "input";
              return (
                <label key={field}>
                  {
                    [
                      "Título del evento",
                      "Inicio del evento",
                      "Fin del evento",
                      "Detalles del evento",
                    ][i]
                  }
                  <Tag
                    autoFocus={!i}
                    type={i === 1 || i === 2 ? "datetime-local" : "text"}
                    maxLength={i === 3 ? 2000 : 160}
                    value={draft[field] || ""}
                    onChange={(e) => edit({ ...draft, [field]: e.target.value })}
                  />
                </label>
              );
            })}
            <div className="time-presets">
              {[15, 30, 60, 90].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={!Number.isFinite(Date.parse(draft.start))}
                  onClick={() =>
                    edit({ ...draft, end: stamp(new Date(Date.parse(draft.start) + n * 60000)) })
                  }
                >
                  {n} min
                </button>
              ))}
            </div>
            {failed ? (
              <StorageWarning />
            ) : (
              <small>Hora local · Borrador guardado al escribir. Cancelar lo descarta.</small>
            )}
            {onClose && (
              <button
                type="button"
                onClick={leaveEditor}
                disabled={failed || (!draft.title.trim() && !draft.notes?.trim())}
              >
                Continuar más tarde
              </button>
            )}
            <button className="plan-new" disabled={!draft.title.trim()}>
              {draft.id ? "Guardar cambios" : "Añadir evento"}
            </button>
            {draft.id && (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm) return ask(true);
                  if (
                    !(await patch(
                      "events",
                      data.events.filter((e) => e.id !== draft.id),
                    ))
                  )
                    return notify("No se pudo eliminar el evento.");
                  edit(null);
                }}
              >
                <Trash2 />
                {confirm ? "Confirmar eliminación" : "Eliminar evento"}
              </button>
            )}
          </form>
        </div>
      )}
    </section>
  );
}
