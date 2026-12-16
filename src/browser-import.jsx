import React, { useEffect, useRef, useState, useMemo } from "react";
const KINDS = { bookmark: "Marcadores", history: "Historial", password: "Contraseñas" };
export function BrowserImport({ state, desktop, act, notify, open }) {
  const [vaultPass, setVaultPass] = useState("");
  const [profiles, setProfiles] = useState([]),
    [selected, setSelected] = useState([]),
    [types, setTypes] = useState(["bookmark"]),
    [files, setFiles] = useState([]),
    [preview, setPreview] = useState(null),
    [ids, setIds] = useState(new Set()),
    [query, setQuery] = useState(""),
    [sourceFilter, setSourceFilter] = useState(""),
    [page, setPage] = useState(0),
    [busy, setBusy] = useState(false),
    [enableHistory, setEnableHistory] = useState(false),
    [done, setDone] = useState(null);
  const ticket = useRef(null);
  const filteredRows = useMemo(
    () =>
      (preview?.rows || []).filter(
        (r) =>
          (!sourceFilter || r.source === sourceFilter) &&
          `${r.title} ${r.url} ${r.source} ${r.username || ""}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [preview, sourceFilter, query],
  );
  const resetFilters = () => {
    setQuery("");
    setSourceFilter("");
    setPage(0);
    setEnableHistory(false);
    setDone(null);
  };
  useEffect(
    () => () => {
      if (ticket.current) act("import-browser-cancel", { ticket: ticket.current });
    },
    [],
  );
  const run = async (fn) => {
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const readFiles = async (list) => {
    const next = [];
    for (const file of Array.from(list).slice(0, 10)) {
      if (file.size > 5000000) throw Error("Máximo 5 MB por archivo");
      next.push({
        profile: `${file.name.slice(0, 50)} · ${next.length + 1}`,
        csv: await file.text(),
      });
    }
    setFiles(next);
  };
  return (
    <section className="browser-import">
      <h2>Importar de otros navegadores</h2>
      <p className="drawer-intro">
        Elige varios navegadores y perfiles, revisa los elementos y trae solo lo que necesitas.
      </p>
      {!preview && (
        <>
          {desktop ? (
            <>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    setProfiles((await act("import-browser-discover")) || []);
                  })
                }
              >
                Detectar perfiles
              </button>
              <div className="card-actions">
                {["chromium", "firefox"].map((kind) => (
                  <button
                    key={kind}
                    className="text-button"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const result = await act("import-browser-folder", { kind });
                        if (result) setProfiles(result);
                      })
                    }
                  >
                    Elegir carpeta{" "}
                    {kind === "chromium" ? "Chrome / Edge / Brave / Vivaldi" : "Firefox"}
                  </button>
                ))}
              </div>
              {profiles.length > 0 && (
                <>
                  <label className="personal-check">
                    <input
                      type="checkbox"
                      checked={selected.length === profiles.length}
                      onChange={(e) =>
                        setSelected(e.target.checked ? profiles.map((p) => p.id) : [])
                      }
                    />
                    Todos los perfiles
                  </label>
                  {profiles.map((p) => (
                    <label className="personal-check" key={p.id}>
                      <input
                        type="checkbox"
                        checked={selected.includes(p.id)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, p.id]
                              : selected.filter((id) => id !== p.id),
                          )
                        }
                      />
                      {p.label}
                    </label>
                  ))}
                </>
              )}
              <div className="card-actions">
                {["bookmark", "history"].map((kind) => (
                  <label key={kind} className="personal-check">
                    <input
                      type="checkbox"
                      checked={types.includes(kind)}
                      onChange={(e) =>
                        setTypes(
                          e.target.checked ? [...types, kind] : types.filter((k) => k !== kind),
                        )
                      }
                    />
                    {KINDS[kind]}
                  </label>
                ))}
              </div>
              {state.vault?.locked && (
                <fieldset className="import-vault">
                  <legend>Bóveda de destino</legend>
                  <p className="fineprint">
                    {state.vault.exists
                      ? "Desbloquea para importar contraseñas seleccionadas"
                      : "Crea una bóveda cifrada con una frase de al menos 16 caracteres"}
                  </p>
                  {(!state.vault.exists || state.vault.mode === "passphrase") && (
                    <label className="field-label">
                      Frase de la bóveda
                      <input
                        aria-label="Frase de la bóveda de importación"
                        type="password"
                        autoComplete="off"
                        value={vaultPass}
                        onChange={(e) => setVaultPass(e.target.value)}
                      />
                    </label>
                  )}
                  <button
                    className="secondary-button"
                    disabled={busy || (!state.vault.exists && vaultPass.length < 16)}
                    onClick={() =>
                      run(async () => {
                        const result = await act(
                          state.vault.exists ? "vault-unlock" : "vault-create",
                          { mode: "passphrase", pass: vaultPass },
                        );
                        if (result) setVaultPass("");
                      })
                    }
                  >
                    {state.vault.exists
                      ? "Desbloquear bóveda de importación"
                      : "Crear bóveda para importar"}
                  </button>
                </fieldset>
              )}
              <label className="field-label">
                CSV de contraseñas de uno o varios perfiles
                <input
                  aria-label="CSV de contraseñas para importar"
                  type="file"
                  accept=".csv,text/csv"
                  multiple
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files;
                    run(() => readFiles(f));
                    e.target.value = "";
                  }}
                />
              </label>
              {files.map((file, i) => (
                <label className="field-label" key={i}>
                  Perfil de origen del CSV {i + 1}
                  <input
                    aria-label={`Perfil de origen del CSV ${i + 1}`}
                    value={file.profile}
                    maxLength={60}
                    onChange={(e) =>
                      setFiles((old) =>
                        old.map((f, index) =>
                          index === i ? { ...f, profile: e.target.value } : f,
                        ),
                      )
                    }
                  />
                </label>
              ))}
              <p className="fineprint">
                Usa la exportación CSV del navegador de origen. Las bases de contraseñas protegidas
                no se descifran. Los CSV solo se mantienen en memoria durante la revisión.
              </p>
              <button className="text-button" onClick={() => open("vault")}>
                Crear o desbloquear la bóveda de destino
              </button>
              <button
                className="primary-button full"
                disabled={busy || (!selected.length && !files.length)}
                onClick={() =>
                  run(async () => {
                    if (ticket.current)
                      await act("import-browser-cancel", { ticket: ticket.current });
                    const result = await act("import-browser-preview", {
                      profiles: selected,
                      types,
                      passwordFiles: files,
                    });
                    if (result) {
                      ticket.current = result.ticket;
                      resetFilters();
                      setPreview(result);
                      setIds(new Set(result.rows.map((r) => r.id)));
                      setFiles([]);
                    }
                  })
                }
              >
                Revisar selección
              </button>
            </>
          ) : (
            <>
              <p>
                La detección de perfiles y la bóveda cifrada están disponibles en escritorio. Aquí
                puedes revisar una exportación HTML de marcadores o JSON de historial, sin subir
                archivos.
              </p>
              <label className="field-label">
                Exportaciones HTML o JSON
                <input
                  aria-label="Exportaciones de navegadores"
                  type="file"
                  multiple
                  accept=".html,.htm,.json"
                  onChange={(e) => {
                    const list = Array.from(e.target.files || []);
                    run(async () => {
                      const rows = [];
                      for (const file of list.slice(0, 10)) {
                        if (file.size > 5000000) throw Error("Máximo 5 MB por archivo");
                        const text = await file.text();
                        if (/\.html?$/i.test(file.name)) {
                          const doc = new DOMParser().parseFromString(text, "text/html");
                          for (const a of doc.querySelectorAll("a[href]")) {
                            try {
                              const u = new URL(a.getAttribute("href"));
                              if (
                                !["http:", "https:"].includes(u.protocol) ||
                                u.username ||
                                u.password
                              )
                                continue;
                              rows.push({
                                id: crypto.randomUUID(),
                                kind: "bookmark",
                                source: file.name,
                                title: a.textContent.trim().slice(0, 200) || u.hostname,
                                url: u.href,
                                folder: file.name.slice(0, 80),
                              });
                            } catch {}
                          }
                        } else {
                          const data = JSON.parse(text);
                          const list = Array.isArray(data) ? data : data["Browser History"];
                          if (!Array.isArray(list)) throw Error("JSON de historial no reconocido");
                          for (const r of list.slice(0, 2000)) {
                            try {
                              const u = new URL(r.url);
                              const stamp = r.visitedAt || r.time_usec / 1000;
                              if (
                                ["http:", "https:"].includes(u.protocol) &&
                                !u.username &&
                                !u.password &&
                                Number.isFinite(stamp)
                              )
                                rows.push({
                                  id: crypto.randomUUID(),
                                  kind: "history",
                                  source: file.name,
                                  title: String(r.title || u.hostname).slice(0, 200),
                                  url: u.href,
                                  visitedAt: stamp,
                                });
                            } catch {}
                          }
                        }
                      }
                      if (rows.length > 15000) throw Error("Demasiados elementos");
                      setPreview({ rows, errors: [] });
                      resetFilters();
                      setIds(new Set(rows.map((r) => r.id)));
                    });
                    e.target.value = "";
                  }}
                />
              </label>
            </>
          )}
        </>
      )}
      {preview && (
        <>
          <p>
            {preview.rows.length} elementos disponibles · {ids.size} seleccionados
          </p>
          {(preview.errors || []).map((e, i) => (
            <p role="status" key={i}>
              {e}
            </p>
          ))}
          <div className="card-actions">
            <button onClick={() => setIds(new Set(preview.rows.map((r) => r.id)))}>
              Seleccionar todos
            </button>
            <button onClick={() => setIds(new Set())}>Ninguno</button>
            {Object.entries(KINDS).map(([kind, label]) => (
              <button
                key={kind}
                onClick={() =>
                  setIds(new Set(preview.rows.filter((r) => r.kind === kind).map((r) => r.id)))
                }
              >
                Solo {label.toLowerCase()}
              </button>
            ))}
          </div>
          <label className="field-label">
            Perfil de origen
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos los perfiles de origen</option>
              {[...new Set(preview.rows.map((r) => r.source))].map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </label>
          <div className="card-actions">
            <button
              disabled={busy || !filteredRows.length}
              onClick={() => setIds((old) => new Set([...old, ...filteredRows.map((r) => r.id)]))}
            >
              Seleccionar resultados filtrados
            </button>
            <button
              disabled={busy || !filteredRows.length}
              onClick={() => {
                const removed = new Set(filteredRows.map((r) => r.id));
                setIds((old) => new Set([...old].filter((id) => !removed.has(id))));
              }}
            >
              Quitar resultados filtrados
            </button>
          </div>
          <p className="fineprint" role="status">
            {filteredRows.length} resultados · {filteredRows.filter((r) => ids.has(r.id)).length}{" "}
            seleccionados en este filtro
          </p>
          <label className="field-label">
            Filtrar elementos
            <input
              aria-label="Filtrar elementos de importación"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <div className="import-rows">
            {filteredRows.slice(page * 100, (page + 1) * 100).map((r) => (
              <label className="import-row" key={r.id}>
                <input
                  type="checkbox"
                  checked={ids.has(r.id)}
                  onChange={(e) =>
                    setIds((old) => {
                      const next = new Set(old);
                      e.target.checked ? next.add(r.id) : next.delete(r.id);
                      return next;
                    })
                  }
                />
                <span>
                  <strong>{r.title}</strong>
                  <small>
                    {KINDS[r.kind]} · {r.source} · {r.url}
                    {r.username ? ` · ${r.username}` : ""}
                  </small>
                </span>
              </label>
            ))}
          </div>
          <div className="card-actions">
            <button disabled={!page} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <span>Página {page + 1}</span>
            <button
              disabled={(page + 1) * 100 >= filteredRows.length}
              onClick={() => setPage(page + 1)}
            >
              Siguiente
            </button>
          </div>
          {preview.rows.some((r) => r.kind === "history" && ids.has(r.id)) && (
            <label className="personal-check">
              <input
                type="checkbox"
                checked={enableHistory}
                onChange={(e) => setEnableHistory(e.target.checked)}
              />
              Importar historial y activar su conservación (hasta 90 días; se aplica el plazo actual
              si ya está activado)
            </label>
          )}
          <button
            className="primary-button full"
            disabled={
              busy ||
              !ids.size ||
              (preview.rows.some((r) => r.kind === "history" && ids.has(r.id)) && !enableHistory)
            }
            onClick={() =>
              run(async () => {
                const result = await act(
                  desktop ? "import-browser-apply" : "import-browser-apply-web",
                  desktop
                    ? { ticket: preview.ticket, ids: [...ids], enableHistory }
                    : { rows: preview.rows.filter((r) => ids.has(r.id)), enableHistory },
                );
                if (result) {
                  ticket.current = null;
                  setDone(result);
                  setPreview(null);
                  notify("Importación completada");
                }
              })
            }
          >
            Importar elementos seleccionados
          </button>
          <button
            className="text-button"
            onClick={() => {
              if (ticket.current) act("import-browser-cancel", { ticket: ticket.current });
              ticket.current = null;
              setPreview(null);
              setFiles([]);
            }}
          >
            Cancelar revisión
          </button>
        </>
      )}
      {done && <p role="status">Datos importados en el espacio actual</p>}
    </section>
  );
}
