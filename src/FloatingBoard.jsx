import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minus } from "lucide-react";
import { cleanOrganizer } from "../core/organizer.mjs";
import Universe from "./Universe";
import { HomeDashboard } from "./productivity";
import { WIDGETS } from "../core/appearance.mjs";
import { mobile, studioRequest } from "./mobile-bridge";
import "./floating.css";
function QuickAdd({ id, state, act }) {
  const [message, setMessage] = useState("");
  const note = id === "notes";
  return (
    <form
      className="quick-add"
      onSubmit={async (e) => {
        e.preventDefault();
        const field = e.currentTarget.elements.title,
          title = field.value.trim();
        if (!title) return;
        const items = cleanOrganizer(state.organizer)[id];
        if (items.length >= (note ? 100 : 200)) return setMessage("Sin espacio");
        const item = {
          id: crypto.randomUUID(),
          title,
          ...(note ? { body: "", updatedAt: Date.now() } : { done: false }),
        };
        const ok = await act("organizer", { [id]: [item, ...items] });
        if (ok && field.value.trim() === title) field.value = "";
        setMessage(ok ? "Guardado" : "No se pudo guardar");
      }}
    >
      <input
        name="title"
        aria-label={note ? "Nota rápida" : "Nueva tarea"}
        placeholder={note ? "Anota una idea…" : "Nueva tarea…"}
        maxLength={note ? 120 : 200}
        onChange={() => setMessage("")}
        required
      />
      <button>Guardar</button>
      <small role="status">{message}</small>
    </form>
  );
}
export default function FloatingBoard({ state, clock, open, navigate, act }) {
  const ids = [
    ...new Set([
      ...(state.settings.homeWidgets || []),
      "focus",
      "tasks",
      "clock",
      ...Object.keys(WIDGETS),
    ]),
  ].filter((k) => Object.hasOwn(WIDGETS, k));
  const [id, pick] = useState(ids[0]);
  function move(n) {
    pick(ids[(ids.indexOf(id) + n + ids.length) % ids.length]);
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
      <main key={id}>
        {(id === "tasks" || id === "notes") && <QuickAdd id={id} state={state} act={act} />}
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
          act={act}
          navigate={visit}
        />
      </main>
      <footer>
        <button onClick={() => pick("focus")}>Enfoque</button>
        <button onClick={() => pick("tasks")}>Tareas</button>
        <Universe compact state={state} act={act} navigate={visit} />
      </footer>
    </div>
  );
}
