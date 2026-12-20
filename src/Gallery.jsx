import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import "./gallery.css";
const palettes = [
  ["Aurora", "#121537", "#61e2c1", "#fde4be", "#37305f"],
  ["Duna", "#952e59", "#f79973", "#ffebae", "#511932"],
  ["Lago", "#162d57", "#80c3e7", "#ffffff", "#182643"],
  ["Malva", "#4b3583", "#c0a1fc", "#fbddff", "#2c1948"],
  ["Bosque", "#143f44", "#a4cf98", "#ffeebe", "#0c292e"],
  ["Luna", "#07091d", "#4c5174", "#f5fbff", "#090a18"],
];
function landscape([, top, sky, sun, base], i, width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width * 0.625;
  const c = canvas.getContext("2d");
  c.scale(width / 1600, width / 1600);
  const g = c.createLinearGradient(0, 0, 0, 800);
  g.addColorStop(0, top);
  g.addColorStop(0.85, sky);
  g.addColorStop(1, sun);
  c.fillStyle = g;
  c.fillRect(0, 0, 1600, 1000);
  const x = i % 2 ? 560 : 1020,
    y = 396 + i * 18;
  c.shadowColor = sun;
  c.shadowBlur = width * 0.06;
  c.fillStyle = sun;
  c.beginPath();
  c.arc(x, y, 110 + i * 9, 0, Math.PI * 2);
  c.fill();
  c.shadowBlur = 0;
  for (let j = 0; j < 6; j++) {
    c.beginPath();
    c.moveTo(0, 1000);
    for (let k = 0; k <= 1600; k += 4)
      c.lineTo(
        k,
        535 +
          j * 72 +
          Math.sin(k / 240 + i + j) * 100 +
          Math.cos(k / 119 + j * 4) * 32 +
          Math.sin(k / 55 + j) * 9,
      );
    c.lineTo(1600, 1000);
    c.closePath();
    c.globalAlpha = 0.21 + j * 0.135;
    c.fillStyle = base;
    c.fill();
  }
  return canvas.toDataURL("image/jpeg", 0.92);
}
export function Gallery({ apply, navigate }) {
  const [previews] = useState(() => palettes.map((p, i) => landscape(p, i, 240)));
  return (
    <section aria-label="Galería de fondos">
      <div className="art-grid">
        {palettes.map((p, i) => (
          <button key={p[0]} onClick={() => apply({ mode: "image", image: landscape(p, i, 1920) })}>
            <img alt="" src={previews[i]} />
            {p[0]}
          </button>
        ))}
      </div>
      <div className="font-stores">
        {[
          ["Unsplash", "https://unsplash.com/wallpapers"],
          ["Pexels", "https://www.pexels.com/es-es/buscar/fondos/"],
        ].map(([name, url]) => (
          <button key={name} className="secondary-button" onClick={() => navigate(url)}>
            {name}
            <ArrowUpRight size={15} />
          </button>
        ))}
      </div>
    </section>
  );
}
