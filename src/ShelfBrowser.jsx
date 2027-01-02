import React, { useState, useEffect } from "react";
import { FolderOpen, Image, AudioLines, FileText, Files, Search, Download } from "lucide-react";
const folders = [
  ["Todo", FolderOpen, "#addaff"],
  ["Fotos", Image, "#ffc392"],
  ["Media", AudioLines, "#e6adff"],
  ["Docs", FileText, "#8ee4ce"],
  ["Otros", Files, "#ff9fa3"],
];
const kind = (f) =>
  f.type.startsWith("image/")
    ? 1
    : /^(video|audio)\//.test(f.type)
      ? 2
      : /^(text\/|application\/pdf)/.test(f.type)
        ? 3
        : 4;
function Preview({ file }) {
  const [img, set] = useState("");
  const Icon = folders[kind(file)][1];
  useEffect(() => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 2500000) return;
    const url = URL.createObjectURL(file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return img ? <img alt="" loading="lazy" src={img} onError={() => set("")} /> : <Icon size={16} />;
}
function save(file) {
  const url = URL.createObjectURL(file),
    link = document.createElement("a");
  link.download = file.name;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function ShelfBrowser({ files, remove }) {
  const [group, pick] = useState(0),
    [text, filter] = useState("");
  const visible = files
    .filter(
      (f) =>
        (group === 0 || kind(f) === group) &&
        f.name.toLowerCase().includes(text.trim().toLowerCase()),
    )
    .reverse();
  return (
    <section className="file-drawer">
      <header>
        <Search size={15} />
        <input
          type="search"
          placeholder="Buscar en el estante"
          aria-label="Buscar en el estante"
          value={text}
          onChange={(e) => filter(e.target.value)}
        />
      </header>
      <nav>
        {folders.map(([name, Icon, tone], i) => (
          <button
            key={name}
            style={{ "--tab": tone }}
            aria-pressed={group === i}
            onClick={() => pick(i)}
          >
            <Icon size={16} />
            <b>{name}</b>
            <small>{files.filter((f) => !i || kind(f) === i).length}</small>
          </button>
        ))}
      </nav>
      {visible.length ? (
        <>
          <small>Recientes</small>
          <section>
            {visible.map((f) => (
              <article key={f.name + "-" + f.size + "-" + f.lastModified}>
                <button aria-label={"Guardar " + f.name} title={f.name} onClick={() => save(f)}>
                  <Preview file={f} />
                  <span>{f.name}</span>
                  <Download size={14} />
                </button>
                <button aria-label={"Quitar " + f.name} onClick={() => remove(f)}>
                  ×
                </button>
              </article>
            ))}
          </section>
        </>
      ) : (
        <small>
          {files.length ? "Sin coincidencias" : "Elige archivos para organizar el estante"}
        </small>
      )}
    </section>
  );
}
