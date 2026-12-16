export function colorHex(value, fallback = "#11131b") {
  if (/^#[a-f\d]{6}$/i.test(value || "")) return value.toLowerCase();
  if (/^#[a-f\d]{3}$/i.test(value || ""))
    return "#" + [...value.slice(1)].map((c) => c + c).join("");
  return fallback;
}
export function luminance(color) {
  const c = colorHex(color).slice(1);
  return [0, 2, 4].reduce((sum, offset, i) => {
    const v = parseInt(c.slice(offset, offset + 2), 16) / 255;
    return (
      sum + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]
    );
  }, 0);
}
export function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function readableText(background) {
  if (contrast("#11131b", background) >= 7) return "#11131b";
  return contrast("#000000", background) >= contrast("#ffffff", background) ? "#000000" : "#ffffff";
}
export function ensureContrast(foreground, background, minimum = 4.5) {
  const fg = colorHex(foreground),
    bg = colorHex(background);
  if (contrast(fg, bg) >= minimum) return fg;
  const target = readableText(bg);
  for (let step = 1; step <= 100; step++) {
    const hex =
      "#" +
      [1, 3, 5]
        .map((i) =>
          Math.round(
            parseInt(fg.slice(i, i + 2), 16) * (1 - step / 100) +
              (parseInt(target.slice(i, i + 2), 16) * step) / 100,
          )
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    if (contrast(hex, bg) >= minimum) return hex;
  }
  return target;
}
