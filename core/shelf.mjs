export const shelfDefault = {
  cards: ["audio", "agenda", "focus"],
  width: 720,
  rows: 1,
  radius: 28,
  opacity: 96,
  blur: 18,
  border: 1,
  accent: "#858aff",
  base: "#050508",
  motion: "spring",
  tiles: {},
};
const num = (v, min, max, d) =>
  Number.isFinite(v) ? Math.round(Math.max(min, Math.min(max, v))) : d;
const color = (v, d) => (typeof v === "string" && /^#[a-f0-9]{6}$/i.test(v) ? v : d);
export function cleanShelf(input, widgets) {
  const s = input || {},
    d = shelfDefault;
  const cards = Array.isArray(s.cards)
    ? [...new Set(s.cards.filter((x) => typeof x === "string" && Object.hasOwn(widgets, x)))].slice(
        0,
        6,
      )
    : d.cards;
  const tiles = {};
  for (const key of Object.keys(widgets)) {
    const t = s.tiles?.[key];
    if (t && typeof t === "object")
      tiles[key] = {
        base: color(t.base, "#19191f"),
        accent: color(t.accent, d.accent),
        opacity: num(t.opacity, 15, 100, 90),
        radius: num(t.radius, 4, 36, 16),
        wide: t.wide === true,
      };
  }
  return {
    cards,
    tiles,
    rows: s.rows === 2 ? 2 : 1,
    width: num(s.width, 320, 1040, d.width),
    radius: num(s.radius, 10, 44, d.radius),
    opacity: num(s.opacity, 25, 100, d.opacity),
    blur: num(s.blur, 0, 32, d.blur),
    border: num(s.border, 0, 4, d.border),
    base: color(s.base, d.base),
    accent: color(s.accent, d.accent),
    motion: ["spring", "soft", "off"].includes(s.motion) ? s.motion : d.motion,
  };
}
export const tileStyle = (t) =>
  t
    ? {
        "--tile-bg":
          t.base +
          Math.round(t.opacity * 2.55)
            .toString(16)
            .padStart(2, "0"),
        "--tile-accent": t.accent,
        "--tile-radius": t.radius + "px",
      }
    : {};
export const shelfStyle = (s) =>
  s
    ? {
        "--s-width": s.width + "px",
        "--s-radius": s.radius + "px",
        "--s-blur": s.blur + "px",
        "--s-edge": s.border + "px",
        "--s-ink": s.accent,
        "--s-bg": s.base,
        "--s-alpha": s.opacity + "%",
      }
    : {};
