import React, { useState } from "react";
import { Plus, X, Search, EyeOff, Home, Globe2, ArrowUpRight } from "lucide-react";
export function MobileTabs({ state, act, close, navigate }) {
  const [query, setQuery] = useState(""),
    [privateOnly, setPrivateOnly] = useState(false);
  const rows = state.tabs.filter(
    (t) =>
      !!t.private === privateOnly &&
      `${t.title} ${t.url}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="mobile-tabs-overview">
      <header>
        <h2>Pestañas</h2>
        <button
          className="primary-button"
          aria-label="Nueva pestaña en vista de pestañas"
          onClick={async () => {
            await act("new-tab", { private: privateOnly });
            close();
          }}
        >
          <Plus size={20} />
        </button>
      </header>
      <div className="tabs-mode">
        <button aria-pressed={!privateOnly} onClick={() => setPrivateOnly(false)}>
          Normales · {state.tabs.filter((t) => !t.private).length}
        </button>
        <button aria-pressed={privateOnly} onClick={() => setPrivateOnly(true)}>
          <EyeOff size={16} />
          Privadas · {state.tabs.filter((t) => t.private).length}
        </button>
      </div>
      <label className="tabs-search">
        <Search size={18} />
        <input
          type="search"
          name="tabs-search"
          autoComplete="off"
          placeholder="Busca en tus pestañas…"
          aria-label="Buscar pestañas"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="mobile-tab-grid">
        {rows.map((t) => (
          <article key={t.id} className={t.id === state.activeId ? "selected" : ""}>
            <header>
              <span>
                {t.private ? (
                  <EyeOff size={16} />
                ) : t.url === "bruma://inicio" ? (
                  <Home size={16} />
                ) : (
                  <Globe2 size={16} />
                )}
                <strong>{t.title}</strong>
              </span>
              <button
                className="icon-button"
                aria-label={`Cerrar ${t.title}`}
                disabled={t.pinned}
                onClick={() => act("close-tab", t.id)}
              >
                <X size={18} />
              </button>
            </header>
            <button
              className="tab-card-body"
              aria-label={`Abrir pestaña ${t.title}`}
              onClick={async () => {
                await act("activate", t.id);
                close();
              }}
            >
              {t.url === "bruma://inicio" ? <Home size={36} /> : <Globe2 size={36} />}
              <strong>{t.title}</strong>
              <small>
                {t.url === "bruma://inicio" ? "Inicio de Siam" : new URL(t.url).hostname}
              </small>
              <span>
                {t.private ? "Sesión privada" : "Abrir"}
                <ArrowUpRight size={15} />
              </span>
            </button>
          </article>
        ))}
      </div>
      {!rows.length && <p className="empty-personal">No hay pestañas aquí.</p>}
      <p className="widget-caption">
        Tarjetas sin capturas de las páginas para preservar su contenido.
      </p>
    </section>
  );
}
