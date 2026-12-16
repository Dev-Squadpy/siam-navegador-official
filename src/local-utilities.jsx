import React, { useState } from "react";
export function LocalUtilities({ notify }) {
  const [text, setText] = useState(""),
    [other, setOther] = useState(""),
    [result, setResult] = useState(""),
    [hash, setHash] = useState(""),
    [needle, setNeedle] = useState("");
  return (
    <details className="local-utilities">
      <summary>Utilidades locales · archivos y texto</summary>
      <p className="fineprint">
        Disponibles en Windows, Linux, macOS y web. Los archivos se procesan en este equipo.
      </p>
      <label className="field-label">
        Archivo para SHA-256
        <input
          aria-label="Archivo para SHA-256"
          type="file"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              if (f.size > 50000000) throw Error("Máximo 50 MB por archivo");
              const bytes = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
              setHash(
                `${f.name}\n` +
                  [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, "0")).join(""),
              );
            } catch (err) {
              notify(err.message);
            }
          }}
        />
      </label>
      {hash && <pre className="utility-output">{hash}</pre>}
      <label className="field-label">
        Texto o JSON
        <textarea
          aria-label="Texto de utilidades locales"
          value={text}
          maxLength={200000}
          rows={5}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <label className="field-label">
        Buscar líneas
        <input
          aria-label="Buscar líneas de texto"
          value={needle}
          maxLength={200}
          onChange={(e) => setNeedle(e.target.value)}
        />
      </label>
      <div className="card-actions">
        <button
          onClick={() =>
            setResult(
              text
                .split("\n")
                .map((line, i) => ({ line, i }))
                .filter((r) => r.line.toLocaleLowerCase().includes(needle.toLocaleLowerCase()))
                .slice(0, 1000)
                .map((r) => `${r.i + 1}: ${r.line}`)
                .join("\n"),
            )
          }
        >
          Filtrar líneas
        </button>
        <button
          onClick={() => {
            try {
              setResult(JSON.stringify(JSON.parse(text), null, 2));
            } catch {
              notify("JSON no válido");
            }
          }}
        >
          Formatear JSON
        </button>
        <button onClick={() => setResult(encodeURIComponent(text))}>Codificar URL</button>
      </div>
      <label className="field-label">
        Texto para comparar
        <textarea
          aria-label="Texto para comparar"
          value={other}
          maxLength={200000}
          rows={4}
          onChange={(e) => setOther(e.target.value)}
        />
      </label>
      <button
        onClick={() => {
          const a = text.split("\n"),
            b = other.split("\n");
          if (a.length > 1000 || b.length > 1000)
            return notify("Compara hasta 1000 líneas por texto");
          setResult(
            Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
              a[i] === b[i]
                ? `  ${a[i] || ""}`
                : [a[i] !== undefined ? `- ${a[i]}` : "", b[i] !== undefined ? `+ ${b[i]}` : ""]
                    .filter(Boolean)
                    .join("\n"),
            ).join("\n"),
          );
        }}
      >
        Comparar por número de línea
      </button>
      {result && (
        <>
          <label className="field-label">
            Resultado
            <textarea
              aria-label="Resultado de utilidades locales"
              rows={8}
              readOnly
              value={result}
            />
          </label>
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(result)
                .then(() => notify("Resultado copiado"))
                .catch(() => notify("Selecciona y copia el resultado"))
            }
          >
            Copiar resultado
          </button>
        </>
      )}
    </details>
  );
}
