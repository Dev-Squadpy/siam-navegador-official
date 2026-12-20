import React, { useState } from "react";
import fonts from "../core/typefaces.json";
const zones = {
  app: ["Interfaz", ".app"],
  sidebar: ["Columna", ".app :is(.workspace-sidebar,.sidebar,.tab-strip,.siam-sidebar)"],
  island: ["Isla y notch", ".app .activity-slot .activity-island"],
  search: ["Buscador", ".app .search-box"],
  calendar: ["Agenda y clima", ".app .planner-drawer"],
  chrome: ["Barra y pestañas", ".app :is(.address-bar,.address-row,.toolbar,.browser-toolbar)"],
};
const known = new Set(fonts.map(([id]) => id));
function rule(id, selector) {
  if (!known.has(id) && id !== "local-file") return "";
  const face = id === "local-file" ? "SiamCustom" : "Siam-" + id;
  return (
    (id === "local-file"
      ? ""
      : "@font-face{font-family:" +
        face +
        ';src:url("./typefaces/' +
        id +
        '.woff2") format("woff2");font-display:swap}') +
    selector +
    "," +
    selector +
    " :is(input,button,textarea,select,h1,h2,h3,span,strong,small,label,div,p){font-family:" +
    face +
    ",system-ui!important}"
  );
}
export function TypeStyles({ settings }) {
  return (
    <style>
      {Object.entries(zones)
        .map(([k, [, selector]]) => rule(settings.typeZones?.[k], selector))
        .join("\n")}
    </style>
  );
}
export function TypeLibrary({ settings, update }) {
  const [zone, setZone] = useState("app"),
    [filter, search] = useState("");
  const [page, turn] = useState(0);
  const matches = fonts.filter(([, name]) =>
    name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const shown = matches.slice(page * 6, page * 6 + 6);
  const id = settings.typeZones?.[zone] || "";
  return (
    <div className="type-library">
      <label className="field-label">
        Aplicar en
        <select value={zone} onChange={(e) => setZone(e.target.value)}>
          {Object.entries(zones).map(([k, [label]]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="field-label">
        Buscar entre {fonts.length} fuentes locales
        <input
          type="search"
          value={filter}
          placeholder="Inter, Lora, Poppins…"
          onChange={(e) => {
            search(e.target.value);
            turn(0);
          }}
        />
      </label>
      <div className="type-cards">
        {shown.map(([k, title]) => (
          <button
            key={k}
            aria-pressed={id === k}
            onClick={() => update({ typeZones: { ...settings.typeZones, [zone]: k } })}
          >
            <style>{rule(k, ".app .type-cards .demo-" + k)}</style>
            <strong className={"demo-" + k}>Siam Aa</strong>
            {title}
          </button>
        ))}
      </div>
      <div className="type-pager">
        <button disabled={!page} onClick={() => turn(page - 1)}>
          Anterior
        </button>
        <small>
          {matches.length ? page + 1 + " / " + Math.ceil(matches.length / 6) : "Sin resultados"}
        </small>
        <button disabled={(page + 1) * 6 >= matches.length} onClick={() => turn(page + 1)}>
          Siguiente
        </button>
      </div>
      <label className="field-label">
        Familia
        <select
          value={id}
          onChange={(e) => update({ typeZones: { ...settings.typeZones, [zone]: e.target.value } })}
        >
          <option value="">Predeterminada</option>
          {settings.customFont && <option value="local-file">{settings.fontName}</option>}
          {fonts
            .filter(
              ([k, name]) => k === id || name.toLowerCase().includes(filter.trim().toLowerCase()),
            )
            .map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
        </select>
      </label>
      <style>{rule(id, ".app .type-sample")}</style>
      <div className="type-sample">Mañana, café y música · 09:30</div>
      <small>
        Google Fonts vía Fontsource · OFL 1.1 · Sin conexión. Para otras familias, importa un
        archivo con permiso de uso.
      </small>
    </div>
  );
}
