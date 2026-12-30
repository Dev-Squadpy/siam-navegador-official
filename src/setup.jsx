import { catalog } from "../core/board-sdk.mjs";
import { ControlCenter } from "./control-center";
import { ECOSYSTEMS } from "../core/experience.mjs";
import { ProfilePhoto } from "./quick-personalize";
import React, { useRef, useState, useEffect } from "react";
import { Check, ShieldCheck, SlidersHorizontal, ArrowRight, Terminal, Leaf } from "lucide-react";
import { SETUP_LAYOUTS, FREE_SOFTWARE_NOTICE } from "../core/setup.mjs";
import { BrowserImport } from "./browser-import";
import "./setup.css";

const THEMES = [
  ["paper", "Claro"],
  ["dusk", "Anochecer"],
  ["forest", "Bosque"],
  ["sand", "Duna"],
];
export function Setup({ state, act, notify, desktop, open, close }) {
  const [step, setStep] = useState(0),
    [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(() => ({ ...state.settings }));
  const [layout, setLayout] = useState(null);
  const title = useRef(null);
  useEffect(() => {
    title.current?.focus();
  }, [step]);
  const change = (patch) => setDraft((old) => ({ ...old, ...patch }));
  const save = async (complete = false) => {
    setBusy(true);
    const result = await act("settings", { ...draft, setupComplete: complete });
    setBusy(false);
    if (!result) return false;
    return true;
  };
  return (
    <div className="setup">
      <div className="setup-intro">
        <span className="setup-eyebrow">HECHO A TU MANERA</span>
        <h2 ref={title} tabIndex={-1}>
          {
            ["Tu navegador. Tus reglas.", "Decide qué conservar.", "Trae tus espacios contigo."][
              step
            ]
          }
        </h2>
        <p>
          {
            [
              "Un espacio tranquilo para explorar. Elige cómo se ve y dónde vive cada control.",
              "Empieza con privacidad y añade solo lo que necesitas. Sin cuenta obligatoria.",
              "Importa varios perfiles en una sola revisión. Tú eliges cada dato antes de guardarlo.",
            ][step]
          }
        </p>
      </div>
      <ol className="setup-steps" aria-label="Progreso de configuración">
        {["Diseño", "Privacidad", "Tus datos"].map((label, i) => (
          <li key={label} aria-current={step === i ? "step" : undefined}>
            <span>{i < step ? <Check size={14} aria-hidden="true" /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <>
          {desktop && (
            <button
              className="secondary-button"
              disabled={busy}
              onClick={async () => {
                if (await save()) setStep(2);
              }}
            >
              Contraseñas y perfiles · Importar o exportar
            </button>
          )}
          <div className="setup-ecosystem">
            <label className="field-label">
              Ecosistema
              <select
                value={draft.ecosystem}
                onChange={(e) => {
                  const id = e.target.value;
                  change({
                    ecosystem: id,
                    searchEngine: ECOSYSTEMS[id].searchEngine || "duckduckgo",
                  });
                }}
              >
                {Object.entries(ECOSYSTEMS).map(([id, provider]) => (
                  <option value={id} key={id}>
                    {provider.name}
                  </option>
                ))}
              </select>
            </label>
            <ProfilePhoto value={draft.profilePhoto} update={change} notify={notify} />
          </div>
          <fieldset className="setup-fieldset">
            <legend>Haz espacio para tu forma de navegar</legend>
            <div className="setup-layouts">
              {SETUP_LAYOUTS.map((p) => (
                <button
                  key={p.id}
                  className={`setup-layout ${layout === p.id ? "selected" : ""}`}
                  aria-pressed={layout === p.id}
                  onClick={() => {
                    setLayout(p.id);
                    change(p.settings);
                  }}
                >
                  <span className={`layout-sketch sketch-${p.id}`} aria-hidden="true">
                    <i className="sketch-tabs" />
                    <i className="sketch-address" />
                    <i className="sketch-sidebar" />
                    <i className="sketch-page">
                      <b />
                      <b />
                      <b />
                    </i>
                  </span>
                  <strong>
                    {p.name}
                    {layout === p.id && <Check size={15} aria-hidden="true" />}
                  </strong>
                  <small>{p.detail}</small>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="setup-fieldset">
            <legend>Inicio rápido</legend>
            <div className="pack-shelf">
              {catalog.slice(-3).map((item, i) => (
                <button
                  key={item.name}
                  aria-pressed={draft.widgetPack === item.name}
                  onClick={() =>
                    change({
                      ...item.style,
                      homeWidgets: item.widgets,
                      dockPins: item.widgets.slice(0, 3),
                      theme: ["paper", "forest", "dusk"][i],
                    })
                  }
                >
                  {["Lectura", "Viaje", "Trabajo"][i]}
                </button>
              ))}
              <button onClick={() => change({ homeWidgets: [], dockPins: [] })}>Vacío</button>
            </div>
          </fieldset>
          <fieldset className="setup-fieldset">
            <legend>El ambiente</legend>
            <div className="setup-themes">
              {THEMES.map(([id, name]) => (
                <button
                  className={`setup-theme theme-${id}`}
                  key={id}
                  aria-pressed={draft.theme === id}
                  onClick={() => change({ theme: id })}
                >
                  <span aria-hidden="true" />
                  {name}
                  {draft.theme === id && <Check size={14} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="setup-sliders">
            <label>
              Altura de pestañas <output>{draft.tabHeight} px</output>
              <input
                aria-label="Altura de pestañas"
                type="range"
                min="28"
                max="52"
                value={draft.tabHeight}
                onChange={(e) => change({ tabHeight: Number(e.target.value) })}
              />
            </label>
            <label>
              Ancho de columna <output>{draft.sidebarWidth} px</output>
              <input
                aria-label="Ancho de columna"
                type="range"
                min="180"
                max="420"
                value={draft.sidebarWidth}
                onChange={(e) => change({ sidebarWidth: Number(e.target.value) })}
              />
            </label>
          </div>
          <p className="setup-note">
            <SlidersHorizontal size={16} aria-hidden="true" /> Después puedes mover barras, ajustar
            superficies, fuentes, sonidos y widgets desde Personalizar.
          </p>
        </>
      )}
      {step === 1 && (
        <div className="setup-privacy">
          <div className="setup-promise">
            <ShieldCheck size={30} aria-hidden="true" />
            <div>
              <strong>El control empieza en tu equipo</strong>
              <p>
                Los perfiles tienen sus propios datos. Las pestañas privadas no se añaden al
                historial.
              </p>
            </div>
          </div>
          <label className="setup-option">
            <span>
              <strong>Bloquear rastreadores</strong>
              <small>Usa las listas locales de bloqueo del navegador.</small>
            </span>
            <input
              type="checkbox"
              checked={draft.blockTrackers}
              onChange={(e) => change({ blockTrackers: e.target.checked })}
            />
          </label>
          <label className="setup-option">
            <span>
              <strong>Conservar historial</strong>
              <small>Elige el plazo para este perfil.</small>
            </span>
            <select
              value={draft.historyDays}
              onChange={(e) => change({ historyDays: Number(e.target.value) })}
            >
              {[0, 1, 7, 30, 90].map((d) => (
                <option key={d} value={d}>
                  {d ? `${d} ${d === 1 ? "día" : "días"}` : "Desactivado"}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-option">
            <span>
              <strong>Restaurar pestañas al iniciar</strong>
              <small>Guarda las direcciones de las pestañas normales.</small>
            </span>
            <input
              type="checkbox"
              checked={draft.restoreTabs}
              onChange={(e) => change({ restoreTabs: e.target.checked })}
            />
          </label>
          <label className="setup-option">
            <span>
              <strong>
                <Leaf size={16} aria-hidden="true" /> Solo software libre
              </strong>
              <small>{FREE_SOFTWARE_NOTICE}</small>
            </span>
            <input
              type="checkbox"
              checked={draft.freeSoftwareOnly}
              onChange={(e) => change({ freeSoftwareOnly: e.target.checked })}
            />
          </label>
          {draft.freeSoftwareOnly && (
            <p className="setup-note" role="status">
              Al aplicar, se cierran las extensiones cargadas y se recargan las páginas abiertas.
              Guarda antes los formularios. No desinstala programas del equipo.
            </p>
          )}
        </div>
      )}
      {step === 2 && (
        <>
          <div className="setup-saved" role="status">
            <Check size={17} aria-hidden="true" /> Diseño y privacidad guardados para este perfil.
          </div>
          {desktop && (
            <details className="setup-import-extensions">
              <summary>Contraseñas · Exportar una copia cifrada</summary>
              <p>
                Elige un perfil de tu bóveda de Siam. Para traer claves de otro navegador, exporta
                un CSV desde su gestor de contraseñas e impórtalo abajo. Elimina el CSV después.
              </p>
              <ControlCenter
                section="vault"
                state={state}
                tab={state.tabs.find((t) => t.id === state.activeId)}
                act={act}
                notify={notify}
                desktop={desktop}
                onClose={close}
              />
            </details>
          )}
          <BrowserImport state={state} desktop={desktop} act={act} notify={notify} open={open} />
          {desktop && (
            <details className="setup-import-extensions">
              <summary>Elegir extensiones</summary>
              <p>
                Elige una extensión de otro perfil o una carpeta desempaquetada y revisa sus
                permisos.
              </p>
              <ControlCenter
                section="extensions"
                state={state}
                tab={state.tabs.find((t) => t.id === state.activeId)}
                desktop={desktop}
                act={act}
                notify={notify}
                onClose={() => {}}
              />
            </details>
          )}
          <div className="setup-terminal">
            <Terminal size={19} aria-hidden="true" />
            <div>
              <strong>También desde la terminal</strong>
              <code>npm run siam -- --profile=default --layout=left</code>
              <small>Usa --help para perfiles, modo libre y configuración inicial.</small>
            </div>
          </div>
        </>
      )}
      <footer className="setup-footer">
        <span>
          {step === 2 ? "La importación es opcional." : "Puedes cambiar estas opciones después."}
        </span>
        <div>
          {step > 0 && (
            <button className="secondary-button" disabled={busy} onClick={() => setStep(step - 1)}>
              Atrás
            </button>
          )}
          <button
            className="primary-button"
            disabled={busy}
            onClick={async () => {
              if (step === 0) setStep(1);
              else if (step === 1) {
                if (await save()) setStep(2);
              } else if (await act("settings", { setupComplete: true })) {
                notify("Tu espacio está listo");
                close();
              }
            }}
          >
            {busy
              ? "Guardando…"
              : ["Elegir privacidad", "Aplicar y elegir datos", "Empezar a navegar"][step]}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
