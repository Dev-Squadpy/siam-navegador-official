import React, { useEffect, useState } from "react";
import { cleanImage } from "../core/personalization.mjs";
import {
  WIDGETS,
  SURFACES,
  appearanceVariables,
  surfaceMode,
  shareSurface,
} from "../core/appearance.mjs";
export function SurfaceLayer({ target, settings }) {
  if (surfaceMode(settings, target) === "theme") return null;
  return (
    <div
      aria-hidden="true"
      className={`surface-layer surface-layer-${target}`}
      data-animated={settings.surfaceStyles?.[target]?.mode === "animated"}
      style={{
        "--skin-background": `var(--user-${target}-background)`,
        "--skin-blur": `var(--user-${target}-blur)`,
        "--skin-opacity": `var(--user-${target}-opacity)`,
        "--skin-tint": `var(--user-${target}-tint)`,
        "--skin-duration": `var(--user-${target}-duration)`,
      }}
    />
  );
}
export function useAppearance(settings) {
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [still, setStill] = useState({});
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(m.matches);
    m.addEventListener("change", change);
    return () => m.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    let cancelled = false;
    if (!reduced && settings?.animations && !settings?.reduceEffects) {
      setStill({});
      return;
    }
    Promise.all(
      Object.entries(settings?.surfaceStyles || {}).map(async ([key, s]) => {
        if (s.mode !== "image" || !s.image?.startsWith("data:image/gif;")) return [key, ""];
        try {
          const bitmap = await createImageBitmap(await (await fetch(s.image)).blob());
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext("2d").drawImage(bitmap, 0, 0);
          bitmap.close();
          return [
            key,
            `url("${canvas.toDataURL("image/png")}") ${s.position || "center"} / ${s.fit || "cover"} no-repeat`,
          ];
        } catch {
          return [key, "var(--panel)"];
        }
      }),
    ).then((entries) => {
      if (!cancelled) setStill(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [settings?.surfaceStyles, settings?.animations, settings?.reduceEffects, reduced]);
  if (!settings) return {};
  return {
    ...appearanceVariables(settings),
    ...Object.fromEntries(
      Object.entries(settings.surfaceStyles || {})
        .filter(
          ([, s]) =>
            s.mode === "image" &&
            (reduced || !settings.animations || settings.reduceEffects) &&
            s.image?.startsWith("data:image/gif;"),
        )
        .map(([k]) => [`--user-${k}-background`, still[k] || "var(--panel)"]),
    ),
    ...Object.fromEntries(
      Object.entries(still)
        .filter(([, v]) => v)
        .map(([k, v]) => [`--user-${k}-background`, v]),
    ),
  };
}
export function AppearanceEditor({ settings, update, notify }) {
  const previewVariables = useAppearance(settings);
  const [target, setTarget] = useState("page");
  const [imageBusy, setImageBusy] = useState(false);
  const surface = settings.surfaceStyles?.[target] || {
    mode: "theme",
    color: "#8b5cf6",
    secondary: "#38bdf8",
    angle: 135,
    speed: 18,
    image: "",
    blur: 0,
    opacity: 100,
    tint: 0,
    position: "center",
    fit: "cover",
  };
  const patch = (value) =>
    update({ surfaceStyles: { ...settings.surfaceStyles, [target]: { ...surface, ...value } } });
  const widgets = settings.homeWidgets || [];
  return (
    <details className="appearance-editor" open>
      <summary>Inicio, columna y widgets</summary>
      <div className="appearance-explainer">
        <strong>Tu fondo, a tu manera.</strong>
        <p>
          Empieza con un color liso. Usa una imagen en todo el navegador o diseña cada zona por
          separado. Los archivos se guardan en este dispositivo.
        </p>
      </div>
      <fieldset>
        <legend>Widgets opcionales</legend>
        <div className="appearance-presets">
          <button type="button" onClick={() => update({ homeWidgets: [] })}>
            Solo accesos
          </button>
          <button
            type="button"
            onClick={() => update({ homeWidgets: ["agenda", "tasks", "notes"] })}
          >
            Productividad
          </button>
          <button type="button" onClick={() => update({ homeWidgets: Object.keys(WIDGETS) })}>
            Todos los widgets
          </button>
        </div>
        <div className="appearance-widget-choices">
          {Object.entries(WIDGETS).map(([id, label]) => (
            <label className="personal-check" key={id}>
              <input
                type="checkbox"
                checked={widgets.includes(id)}
                onChange={(e) =>
                  update({
                    homeWidgets: e.target.checked
                      ? [...widgets, id]
                      : widgets.filter((k) => k !== id),
                  })
                }
              />
              {`Mostrar ${label}`}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field-label">
        Separación de los accesos{" "}
        <input
          aria-label="Separación de los accesos"
          type="range"
          min="0"
          max="24"
          value={settings.shortcutGap}
          onChange={(e) => update({ shortcutGap: +e.target.value })}
        />
        <output>{settings.shortcutGap} px</output>
      </label>
      <label className="field-label">
        Modo de columna
        <select
          aria-label="Modo de columna"
          value={settings.sidebarMode}
          onChange={(e) => update({ sidebarMode: e.target.value })}
        >
          <option value="full">Columna completa</option>
          <option value="rail">Solo iconos</option>
          <option value="edge">Solo un borde</option>
        </select>
      </label>
      <label className="field-label">
        Ancho de columna
        <input
          aria-label="Ancho de columna"
          type="range"
          min="180"
          max="420"
          value={settings.sidebarWidth}
          onChange={(e) => update({ sidebarWidth: +e.target.value })}
        />
        <output>{settings.sidebarWidth} px · también puedes arrastrar su borde</output>
      </label>
      <fieldset>
        <legend>Superficies</legend>
        <div
          className="surface-live-preview"
          aria-hidden="true"
          style={{
            ...previewVariables,
            background: `var(--user-${target}-background)`,
          }}
        >
          <span style={{ backdropFilter: `blur(${surface.blur || 0}px)` }}>
            siam <small>{SURFACES[target]}</small>
          </span>
        </div>
        <label className="field-label">
          Personalizar superficie
          <select
            aria-label="Personalizar superficie"
            value={target}
            disabled={imageBusy}
            onChange={(e) => setTarget(e.target.value)}
          >
            {Object.entries(SURFACES).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Estilo de superficie
          <select
            aria-label="Estilo de superficie"
            value={surface.mode}
            disabled={imageBusy}
            onChange={(e) => patch({ mode: e.target.value })}
          >
            <option value="theme">Seguir el tema</option>
            {target !== "global" && <option value="inherit">Usar el fondo general</option>}
            <option value="solid">Color</option>
            <option value="gradient">Degradado</option>
            <option value="animated">Degradado animado</option>
            <option value="image">Imagen o GIF local</option>
          </select>
        </label>
        {["solid", "gradient", "animated"].includes(surface.mode) && (
          <div className="surface-colors">
            <label>
              Color principal
              <input
                aria-label="Color principal de superficie"
                type="color"
                value={surface.color}
                onChange={(e) => patch({ color: e.target.value })}
              />
            </label>
            {surface.mode !== "solid" && (
              <label>
                Segundo color
                <input
                  aria-label="Segundo color de superficie"
                  type="color"
                  value={surface.secondary}
                  onChange={(e) => patch({ secondary: e.target.value })}
                />
              </label>
            )}
          </div>
        )}
        {["gradient", "animated"].includes(surface.mode) && (
          <label className="field-label">
            Ángulo del degradado
            <input
              aria-label="Ángulo del degradado"
              type="range"
              min="0"
              max="360"
              value={surface.angle}
              onChange={(e) => patch({ angle: +e.target.value })}
            />
          </label>
        )}
        {surface.mode === "animated" && (
          <label className="field-label">
            Duración de la animación
            <input
              aria-label="Duración de la animación"
              type="range"
              min="4"
              max="60"
              value={surface.speed}
              onChange={(e) => patch({ speed: +e.target.value })}
            />
            <output>{surface.speed} s</output>
          </label>
        )}
        {surface.mode === "image" && (
          <label className="field-label">
            Imagen o GIF de {SURFACES[target]}
            <input
              aria-label={`Imagen o GIF de ${SURFACES[target]}`}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={imageBusy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setImageBusy(true);
                try {
                  if (file.size > 8000000) throw Error("Usa una imagen de hasta 8 MB");
                  const bitmap = await createImageBitmap(file);
                  const valid =
                    bitmap.width <= 8192 &&
                    bitmap.height <= 8192 &&
                    bitmap.width * bitmap.height <= 32000000;
                  let asset = file;
                  if (valid && file.type !== "image/gif") {
                    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
                    const canvas = document.createElement("canvas");
                    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
                    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
                    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                    asset = await new Promise((resolve) =>
                      canvas.toBlob(resolve, "image/webp", 0.8),
                    );
                  }
                  bitmap.close();
                  if (!valid) throw Error("Máximo 8192 × 8192 píxeles y 32 megapíxeles");
                  if (!asset || asset.size > 512000)
                    throw Error(
                      "El fondo optimizado debe ocupar hasta 500 KB. Elige una imagen más pequeña; los GIF se conservan sin convertir.",
                    );
                  const data = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(asset);
                  });
                  if (!cleanImage(data)) throw Error("Imagen no válida");
                  await patch({ image: data });
                } catch (err) {
                  notify(err.message);
                } finally {
                  setImageBusy(false);
                }
              }}
            />
          </label>
        )}
        {surface.mode === "image" && (
          <div className="surface-layout-controls">
            <label className="field-label">
              Encuadre del fondo
              <select
                aria-label="Encuadre del fondo"
                value={surface.fit || "cover"}
                onChange={(e) => patch({ fit: e.target.value })}
              >
                <option value="cover">Rellenar</option>
                <option value="contain">Imagen completa</option>
              </select>
            </label>
            <label className="field-label">
              Posición del fondo
              <select
                aria-label="Posición del fondo"
                value={surface.position || "center"}
                onChange={(e) => patch({ position: e.target.value })}
              >
                {[
                  ["center", "Centro"],
                  ["top", "Arriba"],
                  ["bottom", "Abajo"],
                  ["left", "Izquierda"],
                  ["right", "Derecha"],
                ].map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {surface.mode !== "theme" && (
          <div className="surface-adjustments">
            <label className="field-label">
              Desenfoque
              <input
                aria-label="Desenfoque de superficie"
                type="range"
                min="0"
                max="32"
                value={surface.blur || 0}
                onChange={(e) => patch({ blur: +e.target.value })}
              />
              <output>{surface.blur || 0} px</output>
            </label>
            <label className="field-label">
              Opacidad del fondo
              <input
                aria-label="Opacidad del fondo"
                type="range"
                min="0"
                max="100"
                value={surface.opacity ?? 100}
                onChange={(e) => patch({ opacity: +e.target.value })}
              />
              <output>{surface.opacity ?? 100}%</output>
            </label>
            <label className="field-label">
              Velo para el contraste
              <input
                aria-label="Velo para el contraste"
                type="range"
                min="0"
                max="90"
                value={surface.tint || 0}
                onChange={(e) => patch({ tint: +e.target.value })}
              />
              <output>{surface.tint || 0}%</output>
            </label>
          </div>
        )}
        {!["theme", "inherit"].includes(surface.mode) && (
          <button
            className="secondary-button full"
            disabled={imageBusy}
            onClick={() =>
              update({ surfaceStyles: shareSurface(settings, surface), wallpaper: "none" })
            }
          >
            Usar este fondo en todo el navegador
          </button>
        )}
        {target === "widget" && (
          <label className="field-label">
            Opacidad de widgets
            <input
              aria-label="Opacidad de widgets"
              type="range"
              min="0"
              max="100"
              value={settings.widgetOpacity}
              onChange={(e) => update({ widgetOpacity: +e.target.value })}
            />
            <output>{settings.widgetOpacity}%</output>
          </label>
        )}
        {target === "frame" && (
          <label className="field-label">
            Grosor de los bordes
            <input
              aria-label="Grosor de los bordes"
              type="range"
              min="0"
              max="16"
              value={settings.frameWidth}
              onChange={(e) => update({ frameWidth: +e.target.value })}
            />
            <output>{settings.frameWidth} px</output>
          </label>
        )}
        <button className="text-button" onClick={() => patch({ mode: "theme", image: "" })}>
          Restablecer esta superficie
        </button>
        <button
          className="text-button"
          onClick={() => update({ surfaceStyles: {}, wallpaper: "none", wallpaperImage: "" })}
        >
          Quitar todos los fondos
        </button>
      </fieldset>
    </details>
  );
}
