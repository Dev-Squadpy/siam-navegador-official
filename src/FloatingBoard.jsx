import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minus, Timer, ListChecks } from "lucide-react";
import { cleanOrganizer } from "../core/organizer.mjs";
import { Board } from "./island/Board";
import { shelfStyle } from "../core/shelf.mjs";
import Universe from "./Universe";
import { HomeDashboard } from "./productivity";
import { WIDGETS } from "../core/appearance.mjs";
import { mobile, studioRequest } from "./mobile-bridge";
import "./floating.css";
import { Dock, Overview } from "./Dock";
function QuickAdd({ id, state, act }) {
  const [message, setMessage] = useState("");
  const [key, label, limit, length] = {
    notes: ["notes", "Nota rápida", 100, 120],
    tasks: ["tasks", "Nueva tarea", 200, 200],
    agenda: ["events", "Evento de 30 min", 250, 160],
    habits: ["habits", "Nuevo hábito", 50, 60],
  }[id];
  return (
    <form
      className="quick-add"
      onSubmit={async (e) => {
        e.preventDefault();
        const field = e.currentTarget.elements.title,
          title = field.value.trim();
        if (!title) return;
        const items = cleanOrganizer(state.organizer)[key];
        if (items.length >= limit) return setMessage("Sin espacio");
        let extra = {};
        if (key === "events") {
          const start = new Date(e.currentTarget.elements.when.value);
          if (!(start.getTime() > Date.now()) || start.getFullYear() > 2099)
            return setMessage("Elige una fecha futura hasta 2099");
          extra = {
            start: start.toISOString(),
            end: new Date(start.getTime() + 1800000).toISOString(),
          };
        }
        const item = {
          id: crypto.randomUUID(),
          title,
          ...(key === "notes" ? { updatedAt: Date.now() } : extra),
        };
        const ok = await act("organizer", { [key]: [item, ...items] });
        if (ok && field.value.trim() === title) field.value = "";
        setMessage(ok ? "Guardado" : "No se pudo guardar");
      }}
    >
      <input
        name="title"
        aria-label={label}
        placeholder={label + "…"}
        maxLength={length}
        onChange={() => setMessage("")}
        required
      />
      <button>Guardar</button>
      {key === "events" && (
        <input
          style={{ gridColumn: "1/-1" }}
          type="datetime-local"
          name="when"
          aria-label="Inicio del evento"
          required
        />
      )}
      <small role="status">{message}</small>
    </form>
  );
}
export default function FloatingBoard({ state, clock, open, navigate, act }) {
  const [shelf, showShelf] = useState(false);
  const ids = [
    ...new Set([
      ...(state.settings.homeWidgets || []),
      "focus",
      "tasks",
      "clock",
      ...Object.keys(WIDGETS),
    ]),
  ].filter((k) => Object.hasOwn(WIDGETS, k));
  const [id, pick] = useState(() => {
    try {
      const recent = sessionStorage.getItem("siam-last-widget");
      return ids.includes(recent) ? recent : "";
    } catch {
      return ids[0];
    }
  });
  React.useEffect(() => {
    try {
      sessionStorage.setItem("siam-last-widget", id);
    } catch {}
  }, [id]);
  function move(n) {
    const pages = ["", ...ids];
    pick(pages[(pages.indexOf(id) + n + pages.length) % pages.length]);
  }
  function control(kind) {
    return mobile ? studioRequest(kind).catch(() => false) : act("floating-control", kind);
  }
  async function restore(fn) {
    if (await control("restore")) fn();
  }
  const visit = (url) => restore(() => navigate(url));
  return (
    <div
      className="app dashboard-ui pocket"
      style={shelfStyle(state.settings.islandShelf)}
      data-dock-tone={state.settings.dockTone}
      data-motion={state.settings.animations !== false && !state.settings.reduceEffects}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          control("hide");
        }
      }}
    >
      <nav aria-label="Isla de Siam">
        <button aria-label="Anterior" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        <select aria-label="Widget" value={id} onChange={(e) => pick(e.target.value)}>
          <option value="">Resumen</option>
          {ids.map((k) => (
            <option key={k} value={k}>
              {WIDGETS[k]}
            </option>
          ))}
        </select>
        <button aria-label="Siguiente" onClick={() => move(1)}>
          <ChevronRight />
        </button>
        <button aria-label="Abrir Siam" onClick={() => control("restore")}>
          <Maximize2 />
        </button>
        <button aria-label="Contraer" onClick={() => control("hide")}>
          <Minus />
        </button>
      </nav>
      <Dock {...{ state, act, id, pick }} />
      <main key={id}>
        {["tasks", "notes", "agenda", "habits"].includes(id) && (
          <QuickAdd id={id} state={state} act={act} />
        )}
        {!id ? (
          <>
            <button className="mt-switch" aria-pressed={shelf} onClick={() => showShelf(!shelf)}>
              {shelf ? "Volver al resumen" : "Mi isla"}
            </button>
            {shelf ? (
              <Board
                state={state}
                clock={clock}
                act={(kind, ...args) =>
                  kind === "activate" && mobile
                    ? restore(() => act(kind, ...args))
                    : act(kind, ...args)
                }
                launch={visit}
                go={(name) => () => restore(() => open(name))}
                detail={pick}
              />
            ) : (
              <Overview {...{ state, clock, pick }} />
            )}
          </>
        ) : (
          <HomeDashboard
            state={{
              ...state,
              settings: {
                ...state.settings,
                homeWidgets: [id],
                wideWidgets: [],
                studioLayout: "grid",
                ecosystem: "",
              },
            }}
            open={(name) => restore(() => open(name))}
            clock={clock}
            act={(kind, ...args) =>
              kind === "activate" && mobile ? restore(() => act(kind, ...args)) : act(kind, ...args)
            }
            navigate={visit}
          />
        )}
      </main>
      <footer>
        <button onClick={() => pick("focus")}>
          <Timer /> Enfoque
        </button>
        <button onClick={() => pick("tasks")}>
          <ListChecks /> Tareas
        </button>
        <Universe compact state={state} act={act} navigate={visit} />
      </footer>
    </div>
  );
}
