import { Mini } from "./island/Mini";
import { ShelfEditor } from "./island/ShelfEditor";
import { shelfDefault } from "../core/shelf.mjs";
import { pulseNames } from "./HomePulse";
import React, { useState } from "react";
import { packs, modules } from "../core/widget-studio.mjs";
import { WIDGETS } from "../core/appearance.mjs";
import { Check, Plus, Search } from "lucide-react";
import "./studio.css";
export function WidgetCatalog({ settings, update, islandFirst }) {
  const [filter, search] = useState("");
  const pulse = settings.homePulse || [];
  const [target, setTarget] = useState(islandFirst ? "island" : "home");
  const island = target === "island";
  const shelf = settings.islandShelf || shelfDefault;
  const list = island ? shelf.cards : settings.homeWidgets || [];
  return (
    <div className="studio-catalog mt-gallery">
      <div className="mt-toggle">
        <button aria-pressed={!island} onClick={() => setTarget("home")}>
          Inicio
        </button>
        <button aria-pressed={island} onClick={() => setTarget("island")}>
          Isla dinámica
        </button>
      </div>
      {island ? (
        <ShelfEditor settings={settings} update={update} />
      ) : (
        <>
          <h3>Resumen de inicio</h3>
          <small>Estas tarjetas aparecen bajo el buscador, incluso con la isla apagada.</small>
          {Object.entries(pulseNames).map(([key, title]) => (
            <button
              key={key}
              aria-pressed={pulse.includes(key)}
              onClick={() =>
                update({
                  homePulse: pulse.includes(key) ? pulse.filter((k) => k !== key) : [...pulse, key],
                })
              }
            >
              <Mini id={key} />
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
        </>
      )}
      <label>
        <Search size={15} />
        <input
          aria-label="Buscar widgets"
          placeholder="Buscar widgets"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <small>{list.length} activos · Vistas previas con datos de ejemplo.</small>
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
            data-preview={k}
            disabled={island && !list.includes(k) && list.length >= 6}
            aria-label={name}
            aria-pressed={list.includes(k)}
            onClick={() =>
              island
                ? update({
                    islandShelf: {
                      ...shelf,
                      cards: list.includes(k) ? list.filter((x) => x !== k) : [...list, k],
                    },
                  })
                : update({
                    homeWidgets: list.includes(k) ? list.filter((x) => x !== k) : [...list, k],
                  })
            }
          >
            <Mini id={k} tile={shelf.tiles[k]} />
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
