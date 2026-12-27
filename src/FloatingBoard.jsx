import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minus } from "lucide-react";
import Universe from "./Universe";
import { HomeDashboard } from "./productivity";
import { WIDGETS } from "../core/appearance.mjs";
import { mobile, studioRequest } from "./mobile-bridge";
import "./floating.css";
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
