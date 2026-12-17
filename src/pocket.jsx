import React, { useEffect, useState } from "react";
import {
  BatteryCharging,
  BookOpen,
  Globe,
  Bus,
  Timer,
  Heart,
  Wallet,
  Trophy,
  Radio,
  Sun,
  ChevronLeft,
} from "lucide-react";
import { duration, route, progress, elapsed, changeTimer } from "../core/pocket.mjs";
const modes = {
  clock: ["Relojes", Globe],
  timer: ["Cronómetro", Timer],
  energy: ["Batería", BatteryCharging],
  net: ["Conexión", Radio],
  route: ["Transporte", Bus],
  book: ["Lectura", BookOpen],
  water: ["Agua", Heart],
  score: ["Marcador", Trophy],
  cost: ["Presupuesto", Wallet],
  day: ["Mi día", Sun],
};
const empty = { since: null, accumulated: 0 };
export function Pocket({ data, set, launch, blocked }) {
  const [mode, pick] = useState(""),
    [now, tick] = useState(Date.now),
    [battery, charge] = useState(null);
  const update = (patch) => set((prev) => ({ ...prev, ...patch }));
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (mode !== "energy") return;
    let alive = true,
      b;
    const read = () => charge({ level: Math.round(b.level * 100), charging: b.charging });
    navigator
      .getBattery?.()
      .then((v) => {
        if (!alive) return;
        b = v;
        read();
        b.addEventListener("levelchange", read);
        b.addEventListener("chargingchange", read);
      })
      .catch(() => {});
    return () => {
      alive = false;
      b?.removeEventListener("levelchange", read);
      b?.removeEventListener("chargingchange", read);
    };
  }, [mode]);
  const t = data.timer || empty,
    ms = elapsed(t, now),
    date = new Date(now);
  const number = (k, label, max = 99999999) => (
    <label>
      {label}
      <input
        type="number"
        min="0"
        max={max}
        value={data[k] ?? ""}
        onChange={(e) =>
          update({ [k]: e.target.value === "" ? "" : Math.min(max, Math.max(0, +e.target.value)) })
        }
      />
    </label>
  );
  const meter = (v, caption) => (
    <div className="p-meter">
      <b>{caption}</b>
      <progress max="100" value={v} aria-label={caption} />
    </div>
  );
  const counter = (k, label) => (
    <div className="p-counter">
      <span>{label}</span>
      <button
        aria-label={"Restar " + label}
        onClick={() => update({ [k]: Math.max(0, (data[k] || 0) - 1) })}
      >
        −
      </button>
      <b>{data[k] || 0}</b>
      <button aria-label={"Sumar " + label} onClick={() => update({ [k]: (data[k] || 0) + 1 })}>
        +
      </button>
    </div>
  );
  if (!mode)
    return (
      <div className="p-grid">
        {Object.entries(modes).map(([key, [name, Icon]]) => (
          <button key={key} onClick={() => pick(key)}>
            <Icon size={18} />
            {name}
          </button>
        ))}
      </div>
    );
  return (
    <section className="p-card">
      <button className="p-back" onClick={() => pick("")}>
        <ChevronLeft size={16} />
        {modes[mode][0]}
      </button>
      {mode === "clock" &&
        ["America/Asuncion", "America/New_York", "Europe/Madrid", "Asia/Tokyo"].map((zone) => (
          <div key={zone} className="p-counter">
            {zone.split("/")[1].replace("_", " ")}
            <b>
              {date.toLocaleTimeString("es", {
                timeZone: zone,
                hour: "2-digit",
                minute: "2-digit",
              })}
            </b>
          </div>
        ))}
      {mode === "timer" && (
        <>
          <output>{duration(ms)}</output>
          <div className="p-counter">
            <button
              onClick={() => {
                const n = Date.now();
                tick(n);
                update({ timer: changeTimer(t, n) });
              }}
            >
              {t.since !== null ? "Pausar" : ms ? "Continuar" : "Iniciar"}
            </button>
            <button onClick={() => update({ timer: empty })}>Reiniciar</button>
          </div>
        </>
      )}
      {mode === "energy" &&
        (battery ? (
          meter(
            battery.level,
            battery.level + " % · " + (battery.charging ? "Conectado" : "Con batería"),
          )
        ) : (
          <p>El sistema todavía no informa del nivel de batería.</p>
        ))}
      {mode === "net" && (
        <>
          <output>{navigator.onLine ? "En línea" : "Sin conexión"}</output>
          <small>
            {navigator.connection?.effectiveType
              ? "Red estimada · " + navigator.connection.effectiveType.toUpperCase()
              : "Tipo de red no disponible"}
          </small>
        </>
      )}
      {mode === "day" &&
        ["Día", "Mes", "Año"].map((label, i) => {
          const y = date.getFullYear(),
            m = date.getMonth(),
            d = date.getDate(),
            a = +new Date(y, i === 2 ? 0 : m, i ? 1 : d),
            b = +new Date(
              y + (i === 2 ? 1 : 0),
              i === 2 ? 0 : m + (i === 1 ? 1 : 0),
              i ? 1 : d + 1,
            ),
            v = progress(now - a, b - a);
          return <div key={label}>{meter(v, label + " · " + Math.floor(v) + " %")}</div>;
        })}
      {mode === "score" && (
        <>
          {counter("local", "Local")}
          {counter("away", "Visitante")}
          <button onClick={() => update({ local: 0, away: 0 })}>Poner a cero</button>
        </>
      )}
      {mode === "water" && (
        <>
          {counter("cups", "Vasos")}
          {number("goal", "Meta personal", 100)}
          {data.goal > 0 && meter(progress(data.cups || 0, data.goal), "Mi registro")}
          <button onClick={() => update({ cups: 0 })}>Reiniciar registro</button>
        </>
      )}
      {mode === "book" && (
        <>
          {number("page", "Página actual")}
          {number("pages", "Total de páginas")}
          {data.pages > 0 &&
            meter(
              progress(data.page || 0, data.pages),
              Math.round(progress(data.page || 0, data.pages)) + " % leído",
            )}
        </>
      )}
      {mode === "cost" && (
        <>
          {number("limit", "Presupuesto")}
          {number("spent", "Gastos")}
          {data.limit > 0 &&
            meter(
              progress(data.spent || 0, data.limit),
              "Saldo · " +
                (data.limit - (data.spent || 0)).toLocaleString("es", { maximumFractionDigits: 2 }),
            )}
        </>
      )}
      {mode === "route" && (
        <>
          {["Origen", "Destino"].map((k) => (
            <input
              key={k}
              aria-label={k}
              placeholder={k}
              maxLength={150}
              value={data[k] || ""}
              onChange={(e) => update({ [k]: e.target.value })}
            />
          ))}
          <select
            aria-label="Transporte"
            value={data.travel || "transit"}
            onChange={(e) => update({ travel: e.target.value })}
          >
            <option value="transit">Transporte público</option>
            <option value="walking">A pie</option>
            <option value="bicycling">Bici</option>
            <option value="driving">Coche</option>
          </select>
          <button
            disabled={blocked || !data.Origen?.trim() || !data.Destino?.trim()}
            onClick={() => launch(route(data.Origen, data.Destino, data.travel || "transit"))}
          >
            Consultar ruta en Google Maps ↗
          </button>
        </>
      )}
      {["water", "score", "book", "cost"].includes(mode) && (
        <small>Registro manual · Solo durante esta sesión</small>
      )}
    </section>
  );
}
