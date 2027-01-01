import React, { useState, useEffect } from "react";
import {
  LockKeyhole,
  Puzzle,
  Share2,
  ShieldCheck,
  Bot,
  UserRound,
  ExternalLink,
} from "lucide-react";
export function SharingBanner({ sharing, act }) {
  if (!sharing?.active) return null;
  const pending = sharing.pending?.[0];
  return (
    <div className="sharing-banner" role="status">
      <Share2 size={14} />
      <strong>Compartiendo · {sharing.scope === "tab" ? "pestaña" : "navegador"}</strong>
      {pending && (
        <>
          <span>
            {pending.action.kind === "text"
              ? `Escribir: ${pending.action.text}`
              : pending.action.kind === "click"
                ? `Clic (${Math.round(pending.action.x * 100)}%, ${Math.round(pending.action.y * 100)}%)`
                : pending.action.kind === "key"
                  ? `Tecla ${pending.action.key}`
                  : "Desplazar página"}
          </span>
          <button onClick={() => act("sharing-decide", { id: pending.id, approve: true })}>
            Aprobar esta acción
          </button>
          <button onClick={() => act("sharing-decide", { id: pending.id, approve: false })}>
            Rechazar
          </button>
        </>
      )}
      <button className="stop-sharing" onClick={() => act("sharing-stop")}>
        Detener
      </button>
    </div>
  );
}
import "./studio.css";
import { mobile } from "./mobile-bridge";
import MobileStyles from "./MobileStyles";
export function ControlCenter({ section, state, tab, act, notify, onClose, desktop }) {
  const [exportProfile, chooseExport] = useState("");
  const [extensionSources, setExtensionSources] = useState(null);
  const [pass, setPass] = useState(""),
    [mode, setMode] = useState("passphrase"),
    [source, setSource] = useState("Chrome · Personal"),
    [preview, setPreview] = useState(null),
    [revealed, setRevealed] = useState(null),
    [pendingExt, setPendingExt] = useState(null),
    [approveExt, setApproveExt] = useState(false),
    [busy, setBusy] = useState(false),
    [shareScope, setShareScope] = useState("tab"),
    [lan, setLan] = useState(false),
    [control, setControl] = useState(false),
    [port, setPort] = useState("0"),
    [consent, setConsent] = useState(false),
    [checkURL, setCheckURL] = useState(""),
    [evidence, setEvidence] = useState(null),
    [query, setQuery] = useState("");
  const normal = desktop && !tab.private && !state.tor?.enabled,
    allowed = (key) =>
      normal &&
      !(key === "extensions" && state.settings.freeSoftwareOnly) &&
      (!state.managed || state.managed.features?.[key] === true),
    vault = state.vault || { exists: false, locked: true, entries: [] },
    shared = state.sharing?.active;
  useEffect(() => {
    setRevealed(null);
  }, [section, tab.id, vault.locked]);
  useEffect(() => {
    if (!revealed) return;
    const t = setTimeout(() => setRevealed(null), 30000);
    return () => clearTimeout(t);
  }, [revealed]);
  const call = async (name, data) => {
    setBusy(true);
    try {
      return await act(name, data);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="control-center">
      {section === "vault" && (
        <>
          <div className="control-title">
            <LockKeyhole />
            <h2>Contraseñas</h2>
          </div>
          <p className="drawer-intro">
            Importa los CSV que exportes desde uno o más perfiles de Chrome, Edge o Firefox. Se
            cifran en este espacio y no se envían a ningún servidor.
          </p>
          {(!allowed("passwords") || shared) && (
            <p role="status">
              Abre una pestaña normal, detén compartir y comprueba los permisos del perfil para usar
              la bóveda.
            </p>
          )}
          {vault.error && <p role="alert">{vault.error}</p>}
          {!vault.exists && (
            <>
              <label className="field-label">
                Protección de la bóveda
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="passphrase">Frase propia · cifrado AES-256-GCM</option>
                  <option value="os">Almacén seguro del sistema</option>
                </select>
              </label>
              {mode === "passphrase" && (
                <label className="field-label">
                  Frase de la bóveda
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={pass}
                    minLength={16}
                    maxLength={256}
                    onChange={(e) => setPass(e.target.value)}
                  />
                </label>
              )}
              <button
                className="primary-button full"
                disabled={
                  !allowed("passwords") ||
                  shared ||
                  busy ||
                  (mode === "passphrase" && pass.length < 16)
                }
                onClick={async () => {
                  await call("vault-create", { mode, pass });
                  setPass("");
                }}
              >
                Crear bóveda cifrada
              </button>
            </>
          )}
          {vault.exists && vault.locked && (
            <>
              {vault.mode === "passphrase" && (
                <label className="field-label">
                  Frase de la bóveda
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={pass}
                    maxLength={256}
                    onChange={(e) => setPass(e.target.value)}
                  />
                </label>
              )}
              <button
                className="primary-button full"
                disabled={
                  !allowed("passwords") ||
                  shared ||
                  busy ||
                  (vault.mode === "passphrase" && pass.length < 16)
                }
                onClick={async () => {
                  await call("vault-unlock", { pass });
                  setPass("");
                }}
              >
                Desbloquear bóveda
              </button>
            </>
          )}
          {!vault.locked && (
            <>
              <label className="field-label">
                Copia cifrada de contraseñas
                <select value={exportProfile} onChange={(e) => chooseExport(e.target.value)}>
                  <option value="">Todos los perfiles</option>
                  {[...new Set(vault.entries.map((r) => r.profile))].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <div className="card-actions">
                <button
                  className="secondary-button"
                  onClick={() => {
                    setRevealed(null);
                    act("vault-lock");
                  }}
                >
                  Bloquear ahora
                </button>
                <button
                  className="text-button"
                  disabled={state.managed?.downloads === false}
                  onClick={async () => {
                    if (await call("vault-export", exportProfile ? { profile: exportProfile } : {}))
                      notify("Copia cifrada guardada");
                  }}
                >
                  Exportar bóveda cifrada
                </button>
              </div>
              <label className="field-label">
                Perfil de origen
                <input value={source} maxLength={60} onChange={(e) => setSource(e.target.value)} />
              </label>
              <label className="field-label">
                Revisar CSV de contraseñas
                <input
                  aria-label="Revisar CSV de contraseñas"
                  type="file"
                  accept=".csv,text/csv"
                  disabled={busy}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      if (f.size > 5000000) throw Error("Máximo 5 MB.");
                      const result = await call("vault-preview", {
                        csv: await f.text(),
                        profile: source,
                      });
                      if (result) setPreview(result);
                    } catch (err) {
                      notify(err.message);
                    }
                  }}
                />
              </label>
              {preview && (
                <div className="info-card">
                  <strong>Revisar importación</strong>
                  <p>
                    {preview.count} credenciales · {preview.skipped} filas omitidas ·{" "}
                    {preview.duplicates} coincidencias del mismo perfil que se actualizarán.
                  </p>
                  <button
                    className="primary-button"
                    onClick={async () => {
                      await call("vault-apply", { ticket: preview.ticket });
                      setPreview(null);
                    }}
                  >
                    Importar y cifrar estas contraseñas
                  </button>
                  <button className="text-button" onClick={() => setPreview(null)}>
                    Cancelar importación
                  </button>
                </div>
              )}
              <label className="field-label">
                Buscar credenciales
                <input value={query} onChange={(e) => setQuery(e.target.value)} maxLength={200} />
              </label>
              {vault.entries
                .filter((r) =>
                  `${r.origin} ${r.username} ${r.profile}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((r) => (
                  <article className="credential-row" key={r.id}>
                    <strong>{r.origin}</strong>
                    <small>
                      {r.username || "Sin usuario"} · {r.profile}
                    </small>
                    {revealed?.id === r.id && (
                      <code className="revealed-secret">{revealed.text}</code>
                    )}
                    <div className="card-actions">
                      <button
                        className="text-button"
                        onClick={async () => {
                          const text = await call("vault-reveal", { id: r.id });
                          if (typeof text === "string") setRevealed({ id: r.id, text });
                        }}
                      >
                        Ver durante 30 s
                      </button>
                      <button
                        className="text-button"
                        onClick={() => call("vault-copy", { id: r.id })}
                      >
                        Copiar contraseña
                      </button>
                      <button
                        className="secondary-button"
                        disabled={
                          !tab.url.startsWith("https:") ||
                          (() => {
                            try {
                              return new URL(tab.url).origin !== r.origin;
                            } catch {
                              return true;
                            }
                          })()
                        }
                        onClick={async () => {
                          if (await call("vault-fill", { id: r.id })) onClose();
                        }}
                      >
                        Rellenar en este sitio
                      </button>
                      <button
                        className="text-button"
                        onClick={() => call("vault-remove", { id: r.id })}
                      >
                        Eliminar credencial {r.username || r.origin}
                      </button>
                    </div>
                  </article>
                ))}
            </>
          )}
          <p className="fineprint">
            La bóveda se bloquea tras cinco minutos sin uso y al entrar en privado. No se descifran
            bases de datos ajenas ni se importan cookies. El CSV original es texto plano: guárdalo
            de forma segura o elimínalo cuando hayas terminado. La copia al portapapeles se limpia
            después de 30 segundos si no ha cambiado. El rellenado exige el origen HTTPS exacto, un
            único campo visible y no envía el formulario. El modo del sistema depende de tu
            usuario/equipo; no se usa una alternativa en texto plano.
          </p>
        </>
      )}
      {section === "extensions" && mobile && (
        <MobileStyles key={state.identity?.id + ":" + !!tab.private} {...{ state, tab }} />
      )}
      {section === "extensions" && !mobile && (
        <>
          <div className="control-title">
            <Puzzle />
            <h2>Tienda de extensiones</h2>
          </div>
          <p className="drawer-intro">
            Colección de Siam · Solo estilos para páginas HTTPS. Revisa los sitios antes de
            instalar.
          </p>
          <div className="si-catalog">
            {[
              ["reading", "Lectura cómoda", "Más aire entre líneas", "Aa"],
              ["motion", "Menos movimiento", "Reduce las animaciones", "Ⅱ"],
              ["links", "Enlaces visibles", "Subrayado y foco de teclado", "↗"],
              ["print", "Impresión limpia", "Oculta menús al imprimir", "▤"],
            ].map(([id, name, desc, icon]) => {
              const installed = state.extensions?.entries?.some((e) => e.name === name);
              return (
                <button
                  key={id}
                  disabled={installed || busy || !allowed("extensions")}
                  onClick={async () => {
                    const result = await call("extensions-store", { id });
                    if (result) {
                      setPendingExt(result);
                      setApproveExt(false);
                    }
                  }}
                >
                  <b>{icon}</b>
                  <strong>{name}</strong>
                  <small>{desc}</small>
                  <span>{installed ? "Instalada" : "Revisar →"}</span>
                </button>
              );
            })}
          </div>
          {state.settings.freeSoftwareOnly && (
            <p role="status">
              Solo software libre está activo. Las extensiones locales permanecen bloqueadas hasta
              que exista un catálogo de licencias verificadas.
            </p>
          )}
          <p className="drawer-intro">
            Chrome, Edge, Brave, Vivaldi y Opera · Elige una carpeta, un perfil o un ZIP de
            contenido compatible con Manifest V3. También puedes revisar estilos de Firefox V2 con
            metadatos Gecko. Solo pestañas normales. Se permiten scripts de página aislados, CSS y
            almacenamiento local. Las actualizaciones son manuales.
          </p>
          <button
            className="primary-button full"
            disabled={!allowed("extensions") || busy}
            onClick={async () => {
              const result = await call("extensions-prepare");
              if (result) {
                setPendingExt(result);
                setApproveExt(false);
              }
            }}
          >
            Elegir carpeta desempaquetada
          </button>
          <button
            className="secondary-button full"
            disabled={!allowed("extensions") || busy}
            onClick={async () => {
              const result = await call("extensions-package");
              if (result) {
                setPendingExt(result);
                setApproveExt(false);
              }
            }}
          >
            Revisar ZIP o XPI sin firma
          </button>
          <button
            className="secondary-button full"
            disabled={!allowed("extensions") || busy}
            onClick={async () => {
              setExtensionSources((await call("extensions-discover")) || []);
            }}
          >
            Buscar extensiones en otros perfiles
          </button>
          {extensionSources?.length === 0 && (
            <p role="status">No se encontraron candidatos. Puedes elegir una carpeta.</p>
          )}
          {extensionSources?.length > 0 && (
            <div className="extension-candidates">
              {extensionSources.map((ext) => (
                <button
                  className="secondary-button"
                  disabled={busy}
                  key={ext.id}
                  onClick={async () => {
                    const preview = await call("extensions-review-profile", { id: ext.id });
                    if (preview) {
                      setPendingExt(preview);
                      setApproveExt(false);
                    }
                  }}
                >
                  <span>{ext.name}</span>
                  <small>
                    {ext.profile} · {ext.version}
                  </small>
                </button>
              ))}
            </div>
          )}
          {pendingExt && (
            <div className="info-card">
              <strong>
                {pendingExt.name} · {pendingExt.version}
              </strong>
              <p>Puede leer y modificar páginas que coincidan con:</p>
              <ul>
                {pendingExt.origins.map((o) => (
                  <li key={o}>
                    <code>{o}</code>
                  </li>
                ))}
              </ul>
              <p className="fineprint">SHA-256: {pendingExt.digest}</p>
              <label className="personal-check">
                <input
                  type="checkbox"
                  checked={approveExt}
                  onChange={(e) => setApproveExt(e.target.checked)}
                />
                Confío en este código y acepto sus permisos
              </label>
              <p className="fineprint">
                Las pestañas normales se recargarán al instalar o quitar. Puede perderse contenido
                no guardado. No es una revisión antivirus.
              </p>
              <button
                className="primary-button"
                disabled={!approveExt || busy}
                onClick={async () => {
                  await call("extensions-install", { ticket: pendingExt.ticket });
                  setPendingExt(null);
                }}
              >
                Instalar extensión revisada
              </button>
              <button className="text-button" onClick={() => setPendingExt(null)}>
                Cancelar instalación
              </button>
            </div>
          )}
          {state.extensions?.error && <p role="alert">{state.extensions.error}</p>}
          {(state.extensions?.entries || []).map((e) => (
            <article className="personal-card" key={e.id}>
              <strong>
                {e.name} · {e.version}
              </strong>
              <small>
                {e.status === "enabled"
                  ? "Activa en páginas normales"
                  : "Bloqueada por integridad o incompatibilidad"}
              </small>
              <button
                className="secondary-button"
                disabled={!allowed("extensions") || state.managed?.downloads === false}
                onClick={() => call("extensions-export", e.id)}
              >
                Exportar extensión {e.name}
              </button>
              <button
                className="text-button"
                disabled={!allowed("extensions")}
                onClick={() => call("extensions-remove", e.id)}
              >
                Quitar extensión {e.name}
              </button>
            </article>
          ))}
          <p className="fineprint">
            Máximo cuatro extensiones, 8 MB cada una. Se comprueba la integridad al arrancar. No se
            instalan directamente archivos CRX ni XPI firmados. Electron no ofrece compatibilidad
            universal. Para temas y mods de apariencia usa Personalizar.
          </p>
        </>
      )}
      {section === "sharing" && (
        <>
          <div className="control-title">
            <Share2 />
            <h2>Compartir con permiso</h2>
          </div>
          <p className="drawer-intro">
            Una sesión HTTPS temporal, de quince minutos. Comparte esta pestaña o la ventana de
            Siam; nunca el escritorio del sistema. Cualquier acción de control exige tu aprobación
            local.
          </p>
          {!shared ? (
            <>
              <label className="field-label">
                Qué compartir
                <select value={shareScope} onChange={(e) => setShareScope(e.target.value)}>
                  <option value="tab">Esta pestaña web</option>
                  <option value="browser">Ventana del navegador</option>
                </select>
              </label>
              <label className="field-label">
                Puerto (0 = automático)
                <input
                  type="number"
                  min="0"
                  max="65535"
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                />
              </label>
              <label className="personal-check">
                <input type="checkbox" checked={lan} onChange={(e) => setLan(e.target.checked)} />
                Permitir conexiones en mi red local
              </label>
              <label className="personal-check">
                <input
                  type="checkbox"
                  checked={control}
                  onChange={(e) => setControl(e.target.checked)}
                />
                Permitir solicitar clics, texto y desplazamiento
              </label>
              <label className="personal-check">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                Acepto compartir lo visible y revisar la huella del certificado
              </label>
              <button
                className="primary-button full"
                disabled={!allowed("sharing") || !consent || busy || !/^https?:/.test(tab.url)}
                onClick={async () => {
                  const result = await call("sharing-start", {
                    scope: shareScope,
                    port: Number(port),
                    lan,
                    allowControl: control,
                    consent,
                  });
                  if (result) onClose();
                }}
              >
                Iniciar sesión temporal
              </button>
            </>
          ) : (
            <>
              <p role="status">
                Sesión activa ·{" "}
                {state.sharing.allowControl
                  ? "solicitudes de control con aprobación"
                  : "solo vista"}
              </p>
              {state.sharing.urls.map((url, i) => (
                <label className="field-label" key={i}>
                  Enlace de acceso {i + 1}
                  <input readOnly value={url} onFocus={(e) => e.target.select()} />
                </label>
              ))}
              <p className="fineprint">
                El enlace contiene una clave de acceso: compártelo solo con la persona elegida. La
                IP debe ser accesible desde su equipo.
              </p>
              <p>Huella SHA-256 del certificado</p>
              <code className="fingerprint">{state.sharing.fingerprint}</code>
              <p className="fineprint">
                Comprueba esta huella por un canal de confianza antes de aceptar el certificado
                temporal en el cliente. No desactives TLS globalmente. El enlace no crea un túnel ni
                modifica tu router o cortafuegos.
              </p>
              <button className="danger-button full" onClick={() => act("sharing-stop")}>
                Detener y revocar enlace
              </button>
            </>
          )}
          <p className="fineprint">
            Se pausa al abrir paneles y no comparte pestañas privadas/Tor. El control se limita al
            contenido de la página: nunca ajustes, bóveda, barra de direcciones o autorizaciones de
            agentes. Cierra este panel para ver y aprobar las solicitudes en la banda superior. No
            hay acceso desatendido.
          </p>
        </>
      )}
      {section === "enterprise" && (
        <>
          <div className="control-title">
            <ShieldCheck />
            <h2>Empresa y agentes</h2>
          </div>
          <p className="drawer-intro">
            Políticas locales, propuestas de un solo uso y lecturas explícitas. Las páginas no
            pueden llamar al puente de control.
          </p>
          <div className="info-card">
            <strong>{state.managed ? "Perfil administrado" : "Perfil personal"}</strong>
            <p>
              {state.managed
                ? "Las funciones sensibles requieren permiso expreso de la política del administrador."
                : "Puedes iniciar con --siam-policy=/ruta/politica.json desde el ejecutable o la CLI."}
            </p>
            {state.managed && <pre>{JSON.stringify(state.managed.features, null, 2)}</pre>}
          </div>
          <button
            className="secondary-button full"
            onClick={() => act("agents-pause", !state.agentsPaused)}
          >
            {state.agentsPaused
              ? "Reanudar propuestas de agentes"
              : "Pausar agentes y revocar propuestas"}
          </button>
          <button
            className="primary-button full"
            disabled={!allowed("agents") || state.agentsPaused || !/^https?:/.test(tab.url)}
            onClick={() => act("agent-read-proposal")}
          >
            Proponer lectura de esta página
          </button>
          {(state.proposals || []).map((p) => (
            <article className="personal-card" key={p.id}>
              <strong>
                {p.action.type} · {p.action.scope}
              </strong>
              <p>{p.action.url}</p>
              <small>Caduca en un minuto y se consume al decidir.</small>
              <button
                className="primary-button"
                onClick={() => act("decide-action", { id: p.id, approve: true })}
              >
                Aprobar propuesta
              </button>
              <button
                className="text-button"
                onClick={() => act("decide-action", { id: p.id, approve: false })}
              >
                Rechazar propuesta
              </button>
            </article>
          ))}
          {state.lastAgentRead && (
            <article className="personal-card">
              <strong>Lectura local autorizada</strong>
              <small>{state.lastAgentRead.url}</small>
              <pre className="agent-excerpt">{state.lastAgentRead.text}</pre>
            </article>
          )}
          <h4>Contrastar una fuente</h4>
          <label className="field-label">
            URL de la fuente
            <input
              value={checkURL}
              maxLength={8192}
              onChange={(e) => setCheckURL(e.target.value)}
              placeholder="https://"
            />
          </label>
          <button
            className="secondary-button full"
            disabled={!allowed("agents") || busy}
            onClick={async () => {
              const r = await call("verify-source", checkURL);
              if (r) setEvidence(r);
            }}
          >
            Comprobar origen y recuperar texto
          </button>
          {evidence && (
            <article className="personal-card">
              <strong>{evidence.title}</strong>
              <small>{evidence.url}</small>
              <p>
                {evidence.https ? "HTTPS" : "HTTP sin cifrar"} · respuesta {evidence.status}
              </p>
              <small>{new Date(evidence.checkedAt).toLocaleString("es")}</small>
              <pre className="agent-excerpt">{evidence.excerpt}</pre>
              <p>{evidence.notice}</p>
              <code className="fingerprint">SHA-256: {evidence.sha256}</code>
            </article>
          )}
          <p className="fineprint">
            Recuperar una fuente no certifica la verdad de sus afirmaciones. Contrasta autoría,
            fecha y fuentes independientes. Las lecturas de agentes son locales, limitadas a 6000
            caracteres y vinculadas a la URL y documento aprobados; nunca incluyen contraseñas ni
            cookies. No se expone una API remota de agentes.
          </p>
        </>
      )}
      {section === "accounts" && (
        <>
          <div className="control-title">
            <UserRound />
            <h2>Cuentas y perfiles</h2>
          </div>
          <p className="drawer-intro">
            Abre tus servicios con sus iconos y usa espacios separados para mantener cuentas
            independientes. Iniciar sesión ocurre en la web del proveedor; no crea una cuenta de
            sincronización de Siam.
          </p>
          {[
            ["Google", "https://accounts.google.com/"],
            ["Microsoft", "https://login.live.com/"],
            ["GitHub", "https://github.com/login"],
            ["Correo Proton", "https://mail.proton.me/"],
            ["Calendario Google", "https://calendar.google.com/"],
          ].map(([name, url]) => (
            <button
              className="account-link"
              key={name}
              disabled={!desktop}
              onClick={async () => {
                await act("new-tab");
                if (await act("navigate", url)) onClose();
              }}
            >
              <span>{name}</span>
              <ExternalLink size={14} />
            </button>
          ))}
          <p className="fineprint">
            Algunos proveedores no admiten Electron o requieren configuración adicional. No se
            eluden sus comprobaciones ni se solicita tu contraseña de Google en la interfaz de Siam.
            Correo web, agenda local y paneles siguen disponibles; no hay cliente IMAP/SMTP ni OAuth
            propio sin un servicio configurado.
          </p>
        </>
      )}
    </section>
  );
}
