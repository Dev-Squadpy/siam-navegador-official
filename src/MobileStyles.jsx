import React, { useState } from "react";
import { stylesFor, inspectStyle } from "../core/mobile-styles.mjs";
export default function MobileStyles({ state, tab }) {
  const id = state.identity?.id;
  const locked = tab.private || !!state.managed || state.settings.freeSoftwareOnly;
  const [items, set] = useState(() => stylesFor(id, state.settings, locked, true)),
    [review, show] = useState(null),
    [msg, tell] = useState("");
  function save(next) {
    if (!id || locked || next.length > 4) return;
    try {
      if (JSON.stringify(next).length > 62000) {
        tell("El conjunto supera el límite de 62 KB. Quita una extensión.");
        return;
      }
      localStorage.setItem("siam-reading-" + id, JSON.stringify(next));
      set(next);
      show(null);
      tell("Cambios guardados. Abre la página de nuevo.");
    } catch {
      tell("No se pudo guardar la extensión.");
    }
  }
  return (
    <>
      <h2>Extensiones de Android</h2>
      {locked ? (
        <p>Abre un perfil normal sin restricciones para gestionar extensiones.</p>
      ) : (
        <>
          <p className="drawer-intro">
            Añade hasta cuatro paquetes ZIP o XPI sin firmar. Admite estilos de lectura HTTPS y
            filtros de dominios de Manifest V3. Sin scripts. No se aplican en privado.
          </p>
          <label className="field-label">
            Revisar archivo
            <input
              type="file"
              disabled={items.length >= 4}
              accept=".zip,.xpi"
              onChange={async (e) => {
                const file = e.target.files[0];
                e.target.value = "";
                show(null);
                tell("");
                if (!file) return;
                try {
                  if (file.size > 500000) throw Error("Máximo 500 KB.");
                  show(await inspectStyle(new Uint8Array(await file.arrayBuffer())));
                } catch (err) {
                  tell("No se pudo importar. " + err.message.slice(0, 100));
                }
              }}
            />
          </label>
          {review && (
            <div className="info-card">
              <strong>{review.name}</strong>
              <p>
                {review.type === "block"
                  ? "Bloquea recursos de estos dominios y sus subdominios en todas las páginas normales. No impide abrir la página principal."
                  : "Estilo para estos sitios HTTPS"}
              </p>
              <p style={{ overflowWrap: "anywhere" }}>{review.sites.join(", ")}</p>
              <pre style={{ maxHeight: 145, overflow: "auto", whiteSpace: "pre-wrap" }}>
                {review.css}
              </pre>
              <button className="primary-button full" onClick={() => save([...items, review])}>
                Instalar extensión
              </button>
              <button className="secondary-button full" onClick={() => show(null)}>
                Cancelar
              </button>
            </div>
          )}
          {items.map((item, i) => (
            <div className="info-card" key={i}>
              <strong>{item.name}</strong>
              <p>
                {item.type === "block" ? "Filtro de dominios" : "Estilo de lectura"} ·{" "}
                {item.disabled ? "Inactivo" : "Activo"}
              </p>
              <details>
                <summary>{item.sites.length} dominios</summary>
                <p style={{ overflowWrap: "anywhere" }}>{item.sites.join(", ")}</p>
              </details>
              <button
                className="secondary-button"
                onClick={() =>
                  save(items.map((s, k) => (i === k ? { ...s, disabled: !s.disabled } : s)))
                }
              >
                {item.disabled ? "Activar" : "Desactivar"}
              </button>
              <button
                className="secondary-button"
                onClick={() => save(items.filter((_, k) => k !== i))}
              >
                Quitar
              </button>
            </div>
          ))}
          <p role="status">{msg}</p>
        </>
      )}
    </>
  );
}
