import React, { useState } from "react";
import { packs, modules } from "../core/widget-studio.mjs";
import { WIDGETS } from "../core/appearance.mjs";
import { Check, Plus, Search } from "lucide-react";
import "./studio.css";
export function WidgetCatalog({ settings, update }) {
  const [filter, search] = useState("");
  const pulse = settings.homePulse || [];
  const list = settings.homeWidgets || [];
  return (
    <div className="studio-catalog">
      <h3>Resumen de inicio</h3>
      <small>Estas tarjetas aparecen bajo el buscador, incluso con la isla apagada.</small>
      {Object.entries({
        week: "Esta semana",
        todos: "Tareas completadas",
        shield: "Bloqueos por sesión",
        memo: "Última nota",
      }).map(([key, title]) => (
        <button
          key={key}
          aria-pressed={pulse.includes(key)}
          onClick={() =>
            update({
              homePulse: pulse.includes(key) ? pulse.filter((k) => k !== key) : [...pulse, key],
            })
          }
        >
          {title}
          {pulse.includes(key) ? <Check size={17} /> : <Plus size={17} />}
        </button>
      ))}
      <h3>Widget Studio</h3>
      <small>Elige un estilo o aplica su colección completa.</small>
      <div className="pack-shelf">
        {Object.keys(packs).map((k) => (
          <button
            key={k}
            data-pack={k}
            aria-pressed={settings.widgetPack === k}
            onClick={() => update({ widgetPack: k })}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="studio-row">
        <button onClick={() => update({ homeWidgets: packs[settings.widgetPack || "Glass"] })}>
          Aplicar colección
        </button>
        <button onClick={() => update({ homeWidgets: [], homePulse: [] })}>Quitar todos</button>
      </div>
      <label>
        <Search size={15} />
        <input
          aria-label="Buscar widgets"
          placeholder="Buscar widgets"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <small>
        {list.length} activos · Las tarjetas de Studio se pueden arrastrar y ampliar en Inicio.
      </small>
      {Object.entries(WIDGETS)
        .filter(([, name]) =>
          name
            .normalize("NFD")
            .replace(/\p{M}/gu, "")
            .toLowerCase()
            .includes(filter.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()),
        )
        .map(([k, name]) => (
          <button
            key={k}
            aria-pressed={list.includes(k)}
            onClick={() =>
              update({ homeWidgets: list.includes(k) ? list.filter((x) => x !== k) : [...list, k] })
            }
          >
            <span>
              {name}
              {modules[k] && <small>Studio</small>}
            </span>
            {list.includes(k) ? <Check size={17} /> : <Plus size={17} />}
          </button>
        ))}
    </div>
  );
}
