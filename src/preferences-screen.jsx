import React from "react";
import { Check, ArrowUpRight } from "lucide-react";
import {
  SettingsWorkspace,
  SettingsSection,
  NavigationSettings,
  PerformanceSettings,
} from "./settings-workspace";
import { Setting, Toggle } from "./settings-controls";
import { Workbench } from "./workbench";
import { AdvancedStudio } from "./studio";
import { Personalization } from "./personalization";
import { FREE_SOFTWARE_NOTICE } from "../core/setup.mjs";
export function PreferencesScreen({
  state,
  settings,
  updateSettings,
  setPanel,
  openPanel,
  engines,
  themes,
  music,
  setToast,
  tab,
  act,
  desktop,
  exportSettings,
  initialPage,
}) {
  return (
    <SettingsWorkspace
      initialPage={initialPage}
      settings={settings}
      update={updateSettings}
      open={openPanel}
    >
      <SettingsSection
        id="general"
        title="General y privacidad"
        keywords="buscador software libre configuración inicial"
      >
        <button className="secondary-button full" onClick={() => openPanel("setup")}>
          Configurar mi navegador
        </button>
        <Setting title="Solo software libre" description={FREE_SOFTWARE_NOTICE}>
          <Toggle
            label="Solo software libre"
            value={settings.freeSoftwareOnly}
            onChange={(v) => {
              if (v) setPanel("free-software-confirm");
              else updateSettings({ freeSoftwareOnly: false });
            }}
          />
        </Setting>
        {state.managed && (
          <p role="status">
            Perfil administrado. Ajustes bloqueados: {state.managed.locked.join(", ") || "ninguno"}.
          </p>
        )}
        <label className="field-label">
          Buscador predeterminado
          <select
            value={settings.searchEngine || "duckduckgo"}
            disabled={state.managed?.locked.includes("searchEngine")}
            onChange={(e) => updateSettings({ searchEngine: e.target.value })}
          >
            {Object.entries(engines).map(([id, engine]) => (
              <option key={id} value={id}>
                {engine.name}
              </option>
            ))}
          </select>
        </label>
      </SettingsSection>
      <SettingsSection
        id="appearance"
        title="Apariencia"
        keywords="temas colores contraste claro oscuro"
      >
        <div className="theme-options">
          {themes.map((t) => (
            <button
              key={t.id}
              className={settings.theme === t.id ? "chosen" : ""}
              onClick={() => updateSettings({ theme: t.id })}
            >
              <span style={{ background: t.color }}>
                {settings.theme === t.id && <Check size={19} />}
              </span>
              {t.name}
            </button>
          ))}
        </div>
        <Setting title="Interfaz compacta" description="Más espacio para lo que estás explorando.">
          <Toggle
            value={settings.compact}
            label="Interfaz compacta"
            onChange={(v) => updateSettings({ compact: v })}
          />
        </Setting>
      </SettingsSection>
      <SettingsSection
        id="navigation"
        title="Barras y distribución"
        keywords="dock notch flotante izquierda derecha arriba abajo tamaño"
      >
        <NavigationSettings settings={settings} update={updateSettings} />
        <Workbench
          settings={settings}
          update={updateSettings}
          notify={setToast}
          tab={tab}
          tabs={state.tabs}
          act={act}
          desktop={desktop}
        />
      </SettingsSection>
      <SettingsSection
        id="studio"
        title="Colección, shaders y música"
        keywords="sonidos temas animados"
      >
        <AdvancedStudio
          settings={settings}
          update={updateSettings}
          notify={setToast}
          music={music}
        />
      </SettingsSection>
      <SettingsSection
        id="home"
        title="Inicio y personalización"
        keywords="fondos imagen columna widgets accesos pestañas sonidos teclado fuentes"
      >
        <button className="primary-button" onClick={() => openPanel("personalize")}>
          Personalizar Siam
        </button>
        <details className="advanced-personalization">
          <summary>Apariencia avanzada</summary>
          <Personalization settings={settings} update={updateSettings} notify={setToast} />
        </details>
      </SettingsSection>
      <SettingsSection
        id="performance"
        title="Rendimiento"
        keywords="optimizar suspender recursos memoria efectos ligero"
      >
        <PerformanceSettings state={state} update={updateSettings} act={act} desktop={desktop} />
      </SettingsSection>
      <SettingsSection id="assistant" title="Asistente local" keywords="Ollama modelo IA">
        <Setting
          title="Conectar con Ollama"
          description="Solo el texto que revises y envíes en el asistente llega a 127.0.0.1:11434. Puedes preparar una selección explícita de la página."
        >
          <Toggle
            value={settings.assistantEnabled}
            label="Conectar con Ollama"
            disabled={!desktop}
            onChange={(v) => updateSettings({ assistantEnabled: v })}
          />
        </Setting>
        <label className="field-label">
          Modelo instalado
          <input
            value={settings.model}
            onChange={(e) => updateSettings({ model: e.target.value })}
            placeholder="llama3.2"
          />
        </label>
        <p className="fineprint">
          Ollama debe estar instalado y en ejecución en tu equipo. La vista web no conecta con
          modelos.
        </p>
      </SettingsSection>
      <SettingsSection
        id="data"
        title="Datos y sesiones"
        keywords="historial restaurar exportar preferencias marcadores"
      >
        <Setting
          title="Restaurar pestañas normales"
          description="Al abrir Siam, vuelve a cargar hasta 50 pestañas normales. Nunca restaura pestañas privadas."
        >
          <Toggle
            label="Restaurar pestañas normales"
            value={settings.restoreTabs === true}
            disabled={!desktop}
            onChange={(v) => updateSettings({ restoreTabs: v })}
          />
        </Setting>
        <label className="field-label">
          Conservar historial
          <select
            value={settings.historyDays || 0}
            disabled={!desktop}
            onChange={(e) => updateSettings({ historyDays: Number(e.target.value) })}
          >
            <option value={0}>No guardar historial</option>
            {[1, 7, 30, 90].map((days) => (
              <option key={days} value={days}>
                {days} días
              </option>
            ))}
          </select>
        </label>
        <p className="fineprint">
          Desactivar el historial elimina el registro guardado. Las pestañas privadas nunca se
          añaden. Restaurar pestañas conserva sus direcciones por separado.
        </p>
        <button className="secondary-button full" onClick={exportSettings}>
          Exportar preferencias y marcadores <ArrowUpRight size={15} />
        </button>
        <p className="fineprint">No exporta cookies ni sesiones privadas.</p>
      </SettingsSection>
    </SettingsWorkspace>
  );
}
