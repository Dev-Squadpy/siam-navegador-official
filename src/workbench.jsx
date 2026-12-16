import React, { useEffect, useState } from "react";
import { LAYOUT_PRESETS, cleanSiteCSS, hexColor, resolveTheme } from "../core/workbench.mjs";
import { convertTheme, importThemePackage } from "../core/theme-import.mjs";
import { colorHex, readableText, ensureContrast } from "../core/colors.mjs";
import {
  Globe2,
  Gamepad2,
  PanelsTopLeft,
  Monitor,
  Download,
  Check,
  MoveHorizontal,
  Moon,
  Pause,
  VolumeX,
} from "lucide-react";
export function useWorkbenchTheme(settings, pageColor) {
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement,
      media = matchMedia("(prefers-color-scheme: dark)");
    const refresh = () => {
      root.dataset.theme = resolveTheme(settings, media.matches);
      root.dataset.edition = settings.edition;
      const accent = settings.pageAccent && hexColor(pageColor) ? pageColor : settings.customAccent;
      for (const key of [
        "--accent",
        "--accent-rgb",
        "--on-accent",
        "--bg",
        "--chrome",
        "--panel",
        "--surface",
        "--text",
        "--muted",
        "--border",
        "--hover",
      ])
        root.style.removeProperty(key);
      const theme = getComputedStyle(root);
      const background = colorHex(
        settings.customBackground || theme.getPropertyValue("--bg").trim(),
        "#f4f5f5",
      );
      const panel =
        settings.customBackground || colorHex(theme.getPropertyValue("--panel").trim(), background);
      const text = ensureContrast(
        settings.customForeground || theme.getPropertyValue("--text").trim(),
        background,
        7,
      );
      const muted = ensureContrast(theme.getPropertyValue("--muted").trim(), panel, 5.5);
      const safeAccent = ensureContrast(
        accent || theme.getPropertyValue("--accent").trim(),
        panel,
        7,
      );
      root.dataset.uiTone = readableText(background) === "#ffffff" ? "dark" : "light";
      root.style.setProperty(
        "--mono-filter",
        root.dataset.uiTone === "dark" ? "invert(1)" : "none",
      );
      {
        const rgb = [1, 3, 5].map((i) => parseInt(safeAccent.slice(i, i + 2), 16));
        root.style.setProperty("--accent", safeAccent);
        root.style.setProperty("--accent-rgb", rgb.join(", "));
        root.style.setProperty("--on-accent", readableText(safeAccent));
      }
      if (settings.customBackground) {
        const bg = settings.customBackground;
        root.style.setProperty("--bg", bg);
        root.style.setProperty("--chrome", bg);
        root.style.setProperty("--panel", bg);
        root.style.setProperty("--surface", `color-mix(in srgb, ${bg}, ${text} 8%)`);
        root.style.setProperty("--hover", `color-mix(in srgb, ${bg}, ${text} 14%)`);
        root.style.setProperty("--border", `color-mix(in srgb, ${bg}, ${text} 25%)`);
      }
      root.style.setProperty("--text", text);
      root.style.setProperty("--muted", muted);
    };
    refresh();
    media.addEventListener("change", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      clearInterval(timer);
      media.removeEventListener("change", refresh);
    };
  }, [
    settings?.theme,
    settings?.themeMode,
    settings?.dayStart,
    settings?.nightStart,
    settings?.edition,
    settings?.accent,
    settings?.customAccent,
    settings?.customBackground,
    settings?.customForeground,
    settings?.pageAccent,
    pageColor,
  ]);
}
// Exact page URLs avoid confusing different applications on the same host.
export function faviconFor(state, url) {
  let key;
  try {
    key = new URL(url).href;
  } catch {
    return "";
  }
  return (
    state.favicons?.[key] ||
    state.tabs?.find((t) => !t.private && t.url === key)?.favicon ||
    state.bookmarks?.find((b) => b.url === key)?.favicon ||
    state.history?.find((h) => h.url === key)?.favicon ||
    ""
  );
}
export function SiteIcon({ value, size = 18, fallback: Fallback = Globe2 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [value]);
  return !failed && typeof value === "string" && value.startsWith("data:image/png;base64,") ? (
    <img
      className="site-icon"
      width={size}
      height={size}
      alt=""
      src={value}
      onError={() => setFailed(true)}
    />
  ) : (
    <Fallback size={size} />
  );
}
export function Workbench({ settings, update, notify, tab, tabs, act, desktop }) {
  const [pending, setPending] = useState(null),
    [css, setCSS] = useState(""),
    [domain, setDomain] = useState(""),
    [busy, setBusy] = useState(false);
  let origin = "";
  try {
    const u = new URL(tab.url);
    if (["http:", "https:"].includes(u.protocol)) origin = u.origin;
  } catch {}
  useEffect(
    () => setCSS(settings.siteStyles.find((s) => s.origin === origin)?.css || ""),
    [origin, settings.siteStyles],
  );
  const patch = (k, v) => update({ [k]: v });
  const select = (k, label, options) => (
    <label className="field-label">
      {label}
      <select value={settings[k]} onChange={(e) => patch(k, e.target.value)}>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const check = (k, label) => (
    <label className="personal-check">
      <input type="checkbox" checked={settings[k]} onChange={(e) => patch(k, e.target.checked)} />
      {label}
    </label>
  );
  const range = (k, label, min, max) => (
    <label className="field-label">
      {label}: {settings[k]} px
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={settings[k]}
        onChange={(e) => patch(k, Number(e.target.value))}
      />
    </label>
  );
  return (
    <section className="workbench" id="siam-workbench">
      <label className="personal-check">
        <input
          type="checkbox"
          checked={settings.minimalUI}
          onChange={(e) => patch("minimalUI", e.target.checked)}
        />
        Interfaz minimalista
      </label>
      <div className="workbench-heading">
        <span className="eyebrow">TU NAVEGADOR, A TU MANERA</span>
        <h3>Diseña tu espacio.</h3>
        <p>Un lienzo flexible. Un rincón tranquilo. O todo el neón que quieras.</p>
      </div>
      <div className="layout-presets">
        {LAYOUT_PRESETS.map((p) => (
          <button
            key={p.id}
            className={`layout-preset preset-${p.id}`}
            onClick={() => update({ ...p.settings, themeMode: "manual" })}
            title={`Aplicar diseño ${p.name}`}
          >
            <span className="preset-preview" aria-hidden="true">
              <i />
              <span>
                <b />
                <b />
                <b />
              </span>
            </span>
            <strong>
              {p.name}
              {p.id === "gamer" && <Gamepad2 size={15} />}
            </strong>
            <small>{p.description}</small>
          </button>
        ))}
      </div>
      <details open>
        <summary>
          <PanelsTopLeft size={16} /> Distribución y edición
        </summary>
        {select("edition", "Edición de Siam", [
          ["standard", "Estándar"],
          ["gamer", "Siam GX · gamer"],
        ])}
        {select("sidebarPosition", "Ubicación de accesos laterales", [
          ["left", "Izquierda"],
          ["right", "Derecha"],
          ["bottom", "Abajo"],
        ])}
        {select("addressPosition", "Ubicación de la barra de direcciones", [
          ["top", "Arriba"],
          ["bottom", "Abajo"],
        ])}
        {select("tabSide", "Lado de las pestañas verticales", [
          ["left", "Izquierda"],
          ["right", "Derecha"],
        ])}
        {check("tabsBottom", "Pestañas horizontales abajo")}
        {check("focusTabs", "Pestañas verticales compactas (expandir al enfocar)")}
        {range("tabHeight", "Altura de pestañas", 28, 52)}
        {range("tabWidth", "Ancho de pestañas", 120, 280)}
        {range("cornerRadius", "Redondeado", 0, 24)}
        {check("glassChrome", "Acabado de cristal")}
        {select("transitionStyle", "Transiciones", [
          ["soft", "Suaves"],
          ["slide", "Deslizar"],
          ["instant", "Instantáneas"],
        ])}
      </details>
      <details>
        <summary>
          <Monitor size={16} /> Color y horario
        </summary>
        {select("themeMode", "Cambio de tema", [
          ["manual", "Manual"],
          ["system", "Seguir al sistema"],
          ["schedule", "Horario local"],
        ])}
        {settings.themeMode === "schedule" && (
          <div className="color-fields">
            {[
              ["dayStart", "Claro desde"],
              ["nightStart", "Oscuro desde"],
            ].map(([k, l]) => (
              <label className="field-label" key={k}>
                {l}
                <select value={settings[k]} onChange={(e) => patch(k, Number(e.target.value))}>
                  {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i}>
                      {String(i).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <div className="color-fields">
          {[
            ["customAccent", "Acento HEX", "#b5a5ff"],
            ["customBackground", "Fondo HEX", "#11131b"],
            ["customForeground", "Texto HEX", "#f1f2f8"],
          ].map(([key, label, fallback]) => (
            <label className="field-label" key={key}>
              {label}
              <input
                type="color"
                aria-label={label}
                value={settings[key] || fallback}
                onChange={(e) => patch(key, e.target.value)}
              />
              <code>{settings[key] || "Del tema"}</code>
              <button className="text-button" onClick={() => patch(key, "")}>
                Restaurar {label}
              </button>
            </label>
          ))}
        </div>
        {check("pageAccent", "Acento del color declarado por la página")}
        <p className="fineprint">
          El horario usa la zona del equipo. El texto y el acento se ajustan para mantener el
          contraste con el fondo. Puedes restaurar los colores aquí.
        </p>
      </details>
      <details>
        <summary>
          <Download size={16} /> Temas de Chrome, Firefox y Opera GX
        </summary>
        <p className="fineprint">
          Importa un tema ZIP/XPI o su manifest.json. Revisa los colores, el fondo y los efectos
          compatibles antes de aplicarlos. El código y los permisos de extensiones se rechazan.
        </p>
        <label className="field-label">
          Importar tema externo
          <input
            aria-label="Importar tema externo"
            type="file"
            accept=".zip,.xpi,.json"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setBusy(true);
              try {
                if (file.size > 10000000) throw Error("Máximo 10 MB por paquete.");
                setPending(
                  file.name.endsWith(".json")
                    ? convertTheme(JSON.parse(await file.text()))
                    : importThemePackage(new Uint8Array(await file.arrayBuffer())),
                );
              } catch (err) {
                notify(err.message || "Paquete no válido.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {pending && (
          <div className="info-card" role="status">
            <strong>{pending.name}</strong>
            <p>{pending.source} → Siam</p>
            <div className="import-swatches">
              {[
                pending.appearance.customAccent,
                pending.appearance.customBackground,
                pending.appearance.customForeground,
              ]
                .filter(Boolean)
                .map((c, i) => (
                  <span key={i} style={{ background: c }} title={c} />
                ))}
            </div>
            <p>Se aplicará: {Object.keys(pending.appearance).join(", ")}</p>
            {pending.warnings.map((w, i) => (
              <p className="fineprint" key={i}>
                {w}
              </p>
            ))}
            <button
              className="primary-button"
              onClick={async () => {
                if (await update(pending.appearance)) {
                  setPending(null);
                  notify("Tema convertido y aplicado.");
                }
              }}
            >
              Aplicar tema importado
            </button>
            <button className="text-button" onClick={() => setPending(null)}>
              Cancelar importación
            </button>
          </div>
        )}
        <p className="fineprint">
          Las tiendas Chrome Web Store/Opera Add-ons y las extensiones ejecutables de Firefox no se
          instalan. Los mods de código de Zen/Floorp tampoco son compatibles con Chromium.
        </p>
      </details>
      <details>
        <summary>
          <Moon size={16} /> Estilos web y bloqueo personal
        </summary>
        {check("forceDarkPages", "Oscurecer páginas web")}
        {check("protectWebRTC", "Evitar conexiones UDP de WebRTC fuera del proxy")}
        <p className="fineprint">
          WebRTC usa TCP salvo que el proxy permita UDP. Puede afectar a videollamadas; en Tor esta
          protección permanece activada.
        </p>
        <p className="fineprint">
          Oscurecimiento visual por inversión, sin alterar el contenido guardado. Puede cambiar
          algunos colores de páginas ya oscuras.
        </p>
        <label className="field-label">
          CSS para este sitio {origin || "(abre una página)"}
          <textarea
            aria-label="CSS para este sitio"
            value={css}
            disabled={!origin || !desktop}
            maxLength={16000}
            rows={5}
            placeholder=".anuncio { display: none !important; }"
            onChange={(e) => setCSS(e.target.value)}
          />
        </label>
        <button
          className="secondary-button full"
          disabled={!origin || !desktop}
          onClick={async () => {
            const cleaned = cleanSiteCSS(css);
            if (css.trim() && !cleaned)
              return notify("CSS local sin URLs, @reglas, comentarios ni escapes. Máximo 16 KB.");
            const styles = settings.siteStyles.filter((s) => s.origin !== origin);
            if (cleaned && styles.length >= 16) return notify("Máximo 16 sitios con estilos.");
            if (cleaned) styles.push({ origin, css: cleaned });
            if (await patch("siteStyles", styles))
              notify(cleaned ? "Estilo aplicado a este sitio." : "Estilo eliminado.");
          }}
        >
          Guardar estilo del sitio
        </button>
        <label className="field-label">
          Bloquear dominio
          <input
            value={domain}
            maxLength={253}
            placeholder="ads.example.com"
            onChange={(e) => setDomain(e.target.value.toLowerCase().trim())}
          />
        </label>
        <button
          className="secondary-button full"
          onClick={async () => {
            if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain))
              return notify("Escribe solo el dominio, sin https:// ni rutas.");
            if (settings.blockedDomains.length >= 128) return notify("Máximo 128 dominios.");
            await patch("blockedDomains", [...new Set([...settings.blockedDomains, domain])]);
            setDomain("");
          }}
        >
          Añadir bloqueo
        </button>
        {settings.blockedDomains.map((d) => (
          <div className="engine-row" key={d}>
            <code>{d}</code>
            <button
              className="text-button"
              onClick={() =>
                patch(
                  "blockedDomains",
                  settings.blockedDomains.filter((v) => v !== d),
                )
              }
            >
              Quitar {d}
            </button>
          </div>
        ))}
        <p className="fineprint">
          Los dominios propios se suman a EasyList y EasyPrivacy. Respetan el interruptor de
          protección y las excepciones por sitio. Recarga para aplicar a solicitudes existentes.
        </p>
      </details>
      <details>
        <summary>
          <Gamepad2 size={16} /> Control de pestañas
        </summary>
        <p className="fineprint">
          Libera los procesos de pestañas inactivas. Al volver se recargan y se pierde el estado no
          guardado. Las pestañas privadas, en reproducción, cargando o en vista dividida no se
          suspenden. No establece límites duros de CPU/RAM.
        </p>
        {tabs
          .filter((t) => t.url !== "bruma://inicio")
          .map((t) => (
            <div className="performance-tab" key={t.id}>
              <span>
                <SiteIcon value={t.favicon} />
                <strong>{t.title}</strong>
                <small>
                  {t.suspended ? "Suspendida" : t.audible ? "Audio activo" : "Disponible"}
                </small>
              </span>
              <button
                className="text-button"
                disabled={!desktop}
                onClick={() => act("mute-tab", t.id)}
              >
                <VolumeX size={14} />
                {t.muted ? "Activar audio" : "Silenciar"}
              </button>
              <button
                className="text-button"
                disabled={
                  !desktop || t.id === tab.id || t.private || t.audible || t.loading || t.suspended
                }
                onClick={() => act("suspend-tab", t.id)}
              >
                <Pause size={14} />
                Suspender
              </button>
            </div>
          ))}
      </details>
    </section>
  );
}
