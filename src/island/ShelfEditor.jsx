import React, { useState } from "react";
import { ArrowLeft, ArrowRight, X, Check, Plus, SlidersHorizontal } from "lucide-react";
import { Mini } from "./Mini";
import { WIDGETS } from "../../core/appearance.mjs";
import { shelfDefault, shelfStyle } from "../../core/shelf.mjs";
import { runtime } from "../../core/runtime.mjs";

const presets = [
  ["Estudio", ["audio", "agenda", "focus"], "#858aff", "#030308"],
  ["Diario", ["clock", "tasks", "notes"], "#59e0ba", "#071411"],
  ["Sistema", ["cpu", "ram", "battery"], "#70baff", "#09111c"],
  ["Lectura", ["agenda", "tasks", "focus", "notes"], "#ffab69", "#140c09"],
];
export function ShelfEditor({ settings, update }) {
  const s = settings.islandShelf || shelfDefault,
    cards = s.cards;
  const [selected, select] = useState(cards[0] || "audio"),
    [mode, choose] = useState("island");
  const id = Object.hasOwn(WIDGETS, selected) ? selected : "audio";
  const tile = s.tiles[id] || {
    base: "#19191f",
    accent: s.accent,
    opacity: 90,
    radius: 16,
    wide: false,
  };
  const patch = (values) => update({ islandShelf: { ...s, ...values } });
  function move(from, to) {
    if (from < 0 || to < 0 || from >= cards.length || to >= cards.length) return;
    const packed = runtime()?.shelf_reorder(0x543210, from, to, cards.length);
    const next = cards.slice();
    if (packed === undefined) next.splice(to, 0, ...next.splice(from, 1));
    else for (let i = 0; i < cards.length; i++) next[i] = cards[(packed >>> (4 * i)) & 15];
    patch({ cards: next });
  }
  const isTile = mode === "tile",
    current = isTile ? tile : s;
  const save = (v) =>
    isTile ? patch({ tiles: { ...s.tiles, [id]: { ...tile, ...v } } }) : patch(v);
  const range = (key, label, min, max, unit = "px") => (
    <label>
      {label}
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={current[key]}
        onChange={(e) => save({ [key]: +e.target.value })}
      />
      <output>
        {current[key]}
        {unit}
      </output>
    </label>
  );
  function toggle(k) {
    select(k);
    patch({ cards: cards.includes(k) ? cards.filter((item) => item !== k) : [...cards, k] });
  }
  const i = cards.indexOf(id);
  return (
    <section className="mt-editor">
      <div className="mt-presets">
        {presets.map(([name, ids, accent, base]) => (
          <button
            key={name}
            onClick={() => {
              select(ids[0]);
              patch({ cards: ids, accent, base, rows: ids.length > 3 ? 2 : 1 });
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="mt-stage" style={shelfStyle(s)}>
        <div
          style={{
            width: Math.max(55, s.width / 10.4) + "%",
            gridTemplateRows: "repeat(" + s.rows + ",auto)",
          }}
        >
          {cards.map((k, j) => (
            <button
              type="button"
              draggable
              key={k}
              aria-label={"Editar " + WIDGETS[k]}
              aria-pressed={id === k}
              onDragStart={(e) => e.dataTransfer.setData("application/x-siam-index", String(j))}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const x = e.dataTransfer.getData("application/x-siam-index");
                if (/^[0-5]$/.test(x)) move(+x, j);
              }}
              onClick={() => {
                select(k);
                choose("tile");
              }}
              style={{ gridColumn: s.tiles[k]?.wide ? "span 2" : undefined }}
            >
              <Mini id={k} tile={s.tiles[k]} />
            </button>
          ))}
          {!cards.length && <span>Elige hasta seis widgets</span>}
        </div>
      </div>
      <div className="mt-toggle">
        {[
          ["island", "Isla"],
          ["tile", "Tarjeta"],
        ].map(([k, label]) => (
          <button key={k} aria-pressed={mode === k} onClick={() => choose(k)}>
            {label}
          </button>
        ))}
      </div>
      {isTile ? (
        <>
          <select
            aria-label="Personalizar widget"
            value={id}
            onChange={(e) => select(e.target.value)}
          >
            {Object.entries(WIDGETS).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </select>
          <div className="mt-presets">
            <button
              aria-label="Mover a la izquierda"
              disabled={i <= 0}
              onClick={() => move(i, i - 1)}
            >
              <ArrowLeft size={16} />
            </button>
            <button
              aria-label="Mover a la derecha"
              disabled={i < 0 || i === cards.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowRight size={16} />
            </button>
            <button aria-pressed={tile.wide} onClick={() => save({ wide: !tile.wide })}>
              {tile.wide ? "Doble" : "Normal"}
            </button>
            <button disabled={i < 0 && cards.length >= 6} onClick={() => toggle(id)}>
              {i < 0 ? "Añadir" : "Quitar"}
            </button>
          </div>
          {i < 0 && <Mini id={id} tile={tile} />}
        </>
      ) : (
        <>
          <div className="mt-presets">
            {[1, 2].map((n) => (
              <button key={n} aria-pressed={s.rows === n} onClick={() => patch({ rows: n })}>
                {n === 1 ? "Una fila" : "Dos filas"}
              </button>
            ))}
            <select
              aria-label="Animación de isla"
              value={s.motion}
              onChange={(e) => patch({ motion: e.target.value })}
            >
              <option value="spring">Elástica</option>
              <option value="soft">Suave</option>
              <option value="off">Sin animación</option>
            </select>
          </div>
          {range("width", "Ancho", 320, 1040)}
          {range("blur", "Desenfoque", 0, 32)}
          {range("border", "Borde", 0, 4)}
        </>
      )}
      {range("radius", "Esquinas", isTile ? 4 : 10, isTile ? 36 : 44)}
      {range("opacity", "Opacidad", isTile ? 15 : 25, 100, "%")}
      <div className="mt-presets">
        {[
          ["base", "Fondo"],
          ["accent", "Acento"],
        ].map(([key, label]) => (
          <label key={key}>
            <input
              aria-label={label}
              type="color"
              value={current[key]}
              onChange={(e) => save({ [key]: e.target.value })}
            />
            {label}
          </label>
        ))}
        <button
          onClick={() => {
            if (isTile) {
              const tiles = { ...s.tiles };
              delete tiles[id];
              patch({ tiles });
            } else patch({ ...shelfDefault, tiles: s.tiles });
          }}
        >
          Restablecer
        </button>
      </div>
      <small>
        {cards.length} de 6 · Toca una miniatura para editarla. Desliza la fila para ver más.
      </small>
    </section>
  );
}
