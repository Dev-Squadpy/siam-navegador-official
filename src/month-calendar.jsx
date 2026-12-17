import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { localDay } from "../core/life-tools.mjs";
export function MonthCalendar({ events, onChoose }) {
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selected, setSelected] = useState(localDay());
  const [week, setWeek] = useState(false);
  const anchor = new Date(selected + "T12:00:00");
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - ((anchor.getDay() + 6) % 7));
  function choose(d) {
    setSelected(localDay(d));
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    onChoose(localDay(d));
  }
  function shift(by) {
    if (week) {
      const d = new Date(anchor);
      d.setDate(d.getDate() + by * 7);
      choose(d);
    } else choose(new Date(month.getFullYear(), month.getMonth() + by, 1));
  }
  const agenda = events
    .filter((e) => localDay(new Date(e.start)) === selected)
    .sort((a, b) => new Date(a.start) - new Date(b.start));

  const leading = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <section className="month-calendar" aria-label="Calendario mensual">
      <header>
        <button
          aria-label={week ? "Semana anterior" : "Mes anterior"}
          className="icon-button"
          onClick={() => shift(-1)}
        >
          <ChevronLeft size={18} />
        </button>
        <strong>
          {new Intl.DateTimeFormat("es", { month: "long", year: "numeric" }).format(month)}
        </strong>
        <button
          aria-label={week ? "Semana siguiente" : "Mes siguiente"}
          className="icon-button"
          onClick={() => shift(1)}
        >
          <ChevronRight size={18} />
        </button>
      </header>
      <div className="date-mode">
        <button onClick={() => choose(new Date())}>Hoy</button>
        <button aria-pressed={week} onClick={() => setWeek(!week)}>
          {week ? "Ver mes" : "Ver semana"}
        </button>
      </div>
      <div className="calendar-grid">
        {["L", "M", "X", "J", "V", "S", "D"].map((x) => (
          <small key={x}>{x}</small>
        ))}
        {Array.from({ length: week ? 0 : leading }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: week ? 7 : days }, (_, i) => {
          const current = week
            ? new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
            : new Date(month.getFullYear(), month.getMonth(), i + 1);
          const date = localDay(current),
            count = events.filter((e) => localDay(new Date(e.start)) === date).length;
          return (
            <button
              key={date}
              aria-label={`${date}${count ? `, ${count} eventos` : ""}`}
              aria-current={date === localDay() ? "date" : undefined}
              aria-pressed={selected === date}
              onClick={() => {
                choose(current);
              }}
            >
              {current.getDate()}
              {count > 0 && <i aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div className="agenda-day">
        <strong>
          {anchor.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}
        </strong>
        {agenda.length ? (
          agenda.map((e) => (
            <div key={e.id}>
              <time>
                {new Date(e.start).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
              </time>{" "}
              {e.title}
            </div>
          ))
        ) : (
          <small>Sin eventos</small>
        )}
      </div>
    </section>
  );
}
