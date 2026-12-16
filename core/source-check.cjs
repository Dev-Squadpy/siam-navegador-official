const crypto = require("node:crypto");
const { localWebURL } = require("./organizer.mjs");
async function checkSource(input, { fetcher, allowed = () => true }) {
  let url = localWebURL(input);
  if (!url) throw Error("Usa una dirección HTTP(S) sin credenciales.");
  const signal = AbortSignal.timeout(15000);
  for (let i = 0; i < 4; i++) {
    if (!allowed(url)) throw Error("Fuente bloqueada por política.");
    const response = await fetcher(url, {
      signal,
      redirect: "manual",
      credentials: "omit",
      cache: "no-store",
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      const next = response.headers.get("location");
      if (!next) throw Error("Redirección sin destino.");
      url = localWebURL(new URL(next, url).href);
      if (!url) throw Error("Destino no válido.");
      continue;
    }
    if (!response.ok) throw Error(`La fuente respondió HTTP ${response.status}.`);
    const type = response.headers.get("content-type") || "";
    if (!/text\/html|application\/xhtml\+xml|text\/plain/i.test(type))
      throw Error("Se requiere HTML o texto.");
    const chunks = [];
    let size = 0;
    for await (const part of response.body) {
      size += part.length;
      if (size > 2000000) throw Error("La fuente supera 2 MB.");
      chunks.push(Buffer.from(part));
    }
    const bytes = Buffer.concat(chunks),
      text = bytes.toString("utf8");
    const article = /html/i.test(type)
      ? require("../cli/reader.mjs").extractArticle(text, url)
      : { title: new URL(url).hostname, text };
    return {
      url,
      origin: new URL(url).origin,
      https: new URL(url).protocol === "https:",
      status: response.status,
      checkedAt: Date.now(),
      sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
      title: String(article.title).slice(0, 200),
      excerpt: String(article.text).slice(0, 6000),
      notice:
        "Comprueba origen, respuesta y contenido recuperado. No certifica que una afirmación sea verdadera.",
    };
  }
  throw Error("Demasiadas redirecciones.");
}
module.exports = { checkSource };
