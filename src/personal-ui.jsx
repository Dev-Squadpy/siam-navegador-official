import React, { useState, useSyncExternalStore } from "react";
import { SlidersHorizontal } from "lucide-react";
import "./personal-ui.css";

function subscribe(update) {
  window.addEventListener("storage", update);
  window.addEventListener("siam-personal-change", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("siam-personal-change", update);
  };
}
// Keep unfinished work separate from exported data. Notify other mounted widgets as well.
export function useLocalPanel(profile, area, disabled = false) {
  const key = "siam.personal.v1." + encodeURIComponent(profile || "default") + "." + area;
  const [temporary, temp] = useState(null);
  function snapshot() {
    try {
      return disabled ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  const raw = useSyncExternalStore(subscribe, snapshot);
  function decode(s) {
    try {
      const v = JSON.parse(s);
      if (v && typeof v === "object" && !Array.isArray(v)) return v;
    } catch {}
    return {};
  }
  const fallback = temporary?.key === key ? temporary : null;
  function save(patch) {
    if (disabled) return false;
    const value = patch === null ? null : { ...(fallback?.value || decode(snapshot())), ...patch };
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      temp(null);
      window.dispatchEvent(new Event("siam-personal-change"));
      return true;
    } catch {
      temp({ key, value: value || {} });
      return false;
    }
  }
  return [disabled ? {} : fallback?.value || decode(raw), save, !disabled && !!fallback];
}
export function Options({ name, children }) {
  return (
    <details className="personal-options">
      <summary>
        <SlidersHorizontal size={16} />
        Personalizar {name}
      </summary>
      <div>{children}</div>
    </details>
  );
}
export function Choice({ label, value, choices, change }) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {Object.entries(choices).map(([v, title]) => (
          <option key={v} value={v}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
}
export function StorageWarning() {
  return (
    <p role="alert">No se pudo guardar en este dispositivo. Copia los cambios antes de salir.</p>
  );
}
