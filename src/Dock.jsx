import React from "react";
import { Pin, PinOff } from "lucide-react";
import { WIDGETS } from "../core/appearance.mjs";
export function Dock({ state, act, id, pick }) {
  const pins = state.settings.dockPins ?? ["focus", "calc", "pet"],
    pinned = pins.includes(id);
  return (
    <div className="dockrail">
      <button
        type="button"
        disabled={!pinned && pins.length >= 6}
        title={pinned ? "Desanclar" : "Anclar hasta seis widgets"}
        aria-label={pinned ? "Desanclar" : "Anclar"}
        aria-pressed={pinned}
        onClick={() =>
          act("settings", { dockPins: pinned ? pins.filter((k) => k !== id) : [...pins, id] })
        }
      >
        {pinned ? <PinOff size={16} /> : <Pin size={16} />}
      </button>
      {pins.map((k) => (
        <button key={k} type="button" aria-pressed={id === k} onClick={() => pick(k)}>
          {{ calc: "Calcular", focus: "Enfoque", metric5: "Lectura" }[k] || WIDGETS[k]}
        </button>
      ))}
    </div>
  );
}
