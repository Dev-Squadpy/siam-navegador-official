import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { localDay } from "../core/life-tools.mjs";
export function MonthCalendar({ events, onChoose }) {
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selected, setSelected] = useState("");
  const leading = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <section className="month-calendar" aria-label="Calendario mensual">
      <header>
        <button
          aria-label="Mes anterior"
          className="icon-button"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
        >
          <ChevronLeft size={18} />
        </button>
        <strong>
          {new Intl.DateTimeFormat("es", { month: "long", year: "numeric" }).format(month)}
        </strong>
        <button
          aria-label="Mes siguiente"
          className="icon-button"
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </header>
      <div className="calendar-grid">
        {["L", "M", "X", "J", "V", "S", "D"].map((x) => (
          <small key={x}>{x}</small>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = localDay(new Date(month.getFullYear(), month.getMonth(), i + 1)),
            count = events.filter((e) => localDay(new Date(e.start)) === date).length;
          return (
            <button
              key={date}
              aria-label={`${date}${count ? `, ${count} eventos` : ""}`}
              aria-current={date === localDay() ? "date" : undefined}
              aria-pressed={selected === date}
              onClick={() => {
                setSelected(date);
                onChoose(date);
              }}
            >
              {i + 1}
              {count > 0 && <i aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
