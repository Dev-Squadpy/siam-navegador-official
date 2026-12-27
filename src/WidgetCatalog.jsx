import React, { useState } from "react";
import { packs, modules } from "../core/widget-studio.mjs";
import { WIDGETS } from "../core/appearance.mjs";
import { Check, Plus, Search } from "lucide-react";
import "./studio.css";
export function WidgetCatalog({ settings, update }) {
  const [filter, search] = useState("");
  const list = settings.homeWidgets || [];
  return (
    <div className="studio-catalog">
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
        <button onClick={() => update({ homeWidgets: [] })}>Quitar todos</button>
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
