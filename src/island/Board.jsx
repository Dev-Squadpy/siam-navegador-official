import React, { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  SlidersHorizontal,
  Plus,
  Check,
  Timer,
  Music2,
  ChevronRight,
  CalendarPlus,
  StickyNote,
  PanelTop,
} from "lucide-react";
import { WIDGETS } from "../../core/appearance.mjs";
import { tileStyle, shelfDefault } from "../../core/shelf.mjs";
import { runtime } from "../../core/runtime.mjs";
import { CalendarFace, Gauge, Song } from "./Mini";
import { HomeDashboard } from "../productivity";

function BoardCard({ id, state, act, clock, go, player, query, control, select, launch, detail }) {
  const { focus = {}, tasks = [], events = [], notes = [] } = state.organizer || {};
  const left = focus.deadline
    ? Math.max(0, Math.ceil((focus.deadline - clock.getTime()) / 1000))
    : focus.seconds || 1500;
  const running = !!(left && focus.deadline);

  const widget = () => detail(id);
  const s = state.settings.islandShelf || shelfDefault;
  const tile = s.tiles[id];
  const agenda = events
    .filter((x) => Date.parse(x.end) > clock.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))[0];

  return (
    <section className="mt-panel" data-module={id} data-wide={!!tile?.wide} style={tileStyle(tile)}>
      <button className="mt-cap" onClick={widget} title={WIDGETS[id]}>
        {id === "audio"
          ? "Música"
          : id === "focus"
            ? "Enfoque"
            : id === "agenda"
              ? clock.toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" })
              : WIDGETS[id]}
        <ArrowUpRight size={13} />
      </button>
      {id === "focus" ? (
        <button
          className="mt-trigger"
          aria-label={running ? "Pausar sesión" : "Iniciar sesión de enfoque"}
          onClick={() =>
            act("organizer", {
              focus: {
                deadline: running ? 0 : Date.now() + (left || 1500) * 1000,
                seconds: left || 1500,
              },
            })
          }
        >
          <Gauge left={left} active={running} />
        </button>
      ) : id === "audio" ? (
        <Song
          {...{ player, query, control }}
          open={() => (player ? select("Música") : go("media")())}
        />
      ) : id === "agenda" ? (
        <button className="mt-agenda" onClick={go("calendar")}>
          <CalendarFace clock={clock} />
          {agenda && (
            <small>
              {new Date(agenda.start).toLocaleTimeString("es", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              · {agenda.title}
            </small>
          )}
        </button>
      ) : id === "clock" ? (
        <button className="mt-time" onClick={go("calendar")}>
          {clock.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
          <small>
            {clock.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}
          </small>
        </button>
      ) : id === "tasks" ? (
        <div className="mt-tasks">
          {tasks.slice(0, 3).map((t) => (
            <button
              key={t.id}
              aria-pressed={t.done}
              onClick={() =>
                act("organizer", {
                  tasks: tasks.map((item) =>
                    item.id === t.id ? { ...item, done: !t.done } : item,
                  ),
                })
              }
            >
              <i>{t.done && <Check size={10} />}</i>
              <span>{t.title || t.text}</span>
            </button>
          ))}
          <button onClick={go("tasks")}>
            <Plus size={13} />
            Añadir tarea
          </button>
        </div>
      ) : id === "notes" ? (
        <button className="mt-note" onClick={go("notes")}>
          <StickyNote size={18} />
          {notes[0]?.title || "Abrir notas"}
          <small>{notes[0]?.body?.slice(0, 64)}</small>
        </button>
      ) : (
        <div className="widgetdock mt-live">
          <HomeDashboard
            state={{
              ...state,
              settings: {
                ...state.settings,
                ecosystem: "",
                homeWidgets: [id],
                wideWidgets: [],
                studioLayout: "grid",
              },
            }}
            clock={clock}
            act={act}
            navigate={launch}
            open={(n) => go(n)()}
          />
        </div>
      )}
    </section>
  );
}
export function Board(props) {
  const s = props.state.settings.islandShelf || shelfDefault;
  const ref = useRef(null),
    [width, size] = useState(s.width - 40);
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => size(Math.round(entry.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const columns = runtime()?.shelf_columns(width, s.cards.length, s.rows) ?? 1;
  const rows = Math.min(s.rows, s.cards.length || 1);
  const slots = s.cards.reduce((n, id) => n + (s.tiles[id]?.wide && columns > 1 ? 2 : 1), 0);
  const span = slots <= columns * rows && rows === 1 ? slots : columns;
  return (
    <div
      className="mt-board"
      ref={ref}
      data-columns={span}
      style={{ "--mt-columns": span, "--mt-rows": rows }}
    >
      {s.cards.map((id) => (
        <BoardCard key={id} id={id} {...props} />
      ))}
      {!s.cards.length && (
        <button className="mt-empty" onClick={props.go("personalize:cards")}>
          <Plus />
          Añadir widgets a la isla
        </button>
      )}
    </div>
  );
}
