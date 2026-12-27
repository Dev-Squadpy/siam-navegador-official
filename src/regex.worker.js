self.onmessage = ({ data: [pattern, text] }) => {
  try {
    const matches = [];
    for (const m of text.matchAll(new RegExp(pattern, "gu"))) {
      matches.push(m[0].slice(0, 120));
      if (matches.length >= 30) break;
    }
    self.postMessage(matches.length ? matches.join(" · ") : "Sin coincidencias");
  } catch {
    self.postMessage("Expresión no válida");
  }
};
