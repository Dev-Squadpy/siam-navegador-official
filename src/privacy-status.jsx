import React, { useState } from "react";
export function PrivacyStatus({ state, desktop, act }) {
  const [result, setResult] = useState(null),
    [busy, setBusy] = useState(false);
  return (
    <details className="local-utilities">
      <summary>Red y aislamiento · Windows, Linux y macOS</summary>
      <label className="field-label">
        DNS del navegador
        <select
          aria-label="DNS del navegador"
          value={state.settings.secureDNS}
          disabled={!desktop || state.tor?.enabled || !!state.managed}
          onChange={(e) => act("settings", { secureDNS: e.target.value })}
        >
          <option value="system">Del sistema</option>
          <option value="cloudflare">Cloudflare · DNS sobre HTTPS estricto</option>
          <option value="quad9">Quad9 · DNS sobre HTTPS estricto</option>
        </select>
      </label>
      <p className="fineprint">
        En modo estricto, una consulta DNS cifrada fallida no vuelve a DNS sin cifrar. Tor usa
        resolución por su proxy y sesiones temporales separadas. Estos controles se aplican al motor
        del navegador; los servicios de IA son independientes.
      </p>
      <button
        className="secondary-button"
        disabled={!desktop || busy}
        onClick={async () => {
          setBusy(true);
          setResult(await act("privacy-diagnostics"));
          setBusy(false);
        }}
      >
        Comprobar configuración de privacidad
      </button>
      {result && (
        <dl className="network-results">
          {Object.entries(result).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{String(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="fineprint">
        Tor se verifica contra check.torproject.org al conectar; si no se confirma o se cierra el
        proxy administrado, Siam bloquea la navegación. El diagnóstico de configuración no es una
        prueba exhaustiva de fugas ni protección de huella digital equivalente a Tor Browser.
      </p>
    </details>
  );
}
