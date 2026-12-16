const { JSDOM } = require("jsdom");
const { localWebURL } = require("./organizer.mjs");
function parseFeed(xml, base) {
  if (
    typeof xml !== "string" ||
    Buffer.byteLength(xml) > 1000000 ||
    /<!DOCTYPE|<!ENTITY/i.test(xml)
  )
    throw Error("Fuente XML no válida o demasiado grande.");
  let dom;
  try {
    dom = new JSDOM(xml, { contentType: "text/xml", url: base });
    const doc = dom.window.document;
    const root = doc.documentElement.localName;
    if (!["rss", "feed", "RDF"].includes(root)) throw Error("Se requiere RSS o Atom.");
    const plain = (value) =>
      String(value || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const items = [...doc.querySelectorAll("item,entry")].slice(0, 50).flatMap((n) => {
      const link = n.querySelector("link[rel='alternate']") || n.querySelector("link");
      let url = "";
      try {
        url = localWebURL(
          new URL(link?.getAttribute("href") || link?.textContent || "", base).href,
        );
      } catch {}
      return url
        ? [
            {
              title: plain(n.querySelector("title")?.textContent).slice(0, 250) || url,
              url,
              summary: plain(n.querySelector("description,summary,content")?.textContent).slice(
                0,
                1200,
              ),
              date: plain(n.querySelector("pubDate,published,updated")?.textContent).slice(0, 100),
            },
          ]
        : [];
    });
    return {
      title:
        plain(doc.querySelector("channel > title,feed > title")?.textContent).slice(0, 160) ||
        new URL(base).hostname,
      items,
    };
  } catch (err) {
    throw Error(
      err.message.startsWith("Se requiere") ? err.message : "No se pudo leer esta fuente RSS/Atom.",
    );
  } finally {
    dom?.window.close();
  }
}
async function fetchFeed(input, { fetcher, allowed = () => true } = {}) {
  let url = localWebURL(input);
  if (!url) throw Error("Dirección de fuente no válida.");
  const signal = AbortSignal.timeout(15000);
  for (let i = 0; i < 4; i++) {
    if (!allowed(url)) throw Error("Fuente bloqueada por política.");
    const res = await fetcher(url, {
      signal,
      redirect: "manual",
      credentials: "omit",
      headers: { Accept: "application/rss+xml,application/atom+xml,application/xml,text/xml" },
    });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      await res.body?.cancel();
      url = localWebURL(new URL(res.headers.get("location"), url).href);
      if (!url) throw Error("Redirección no válida.");
      continue;
    }
    if (!res.ok) throw Error(`La fuente respondió HTTP ${res.status}.`);
    let size = 0;
    const chunks = [];
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > 1000000) throw Error("Fuente demasiado grande.");
      chunks.push(Buffer.from(chunk));
    }
    return parseFeed(Buffer.concat(chunks).toString("utf8"), url);
  }
  throw Error("Demasiadas redirecciones en la fuente.");
}
module.exports = { parseFeed, fetchFeed };
