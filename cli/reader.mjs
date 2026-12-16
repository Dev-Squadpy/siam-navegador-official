import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";

// Strip terminal control characters from untrusted web text (including escape sequences).
export function plainText(text) {
  return String(text)
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "")
    .trim();
}
export function extractArticle(html, url) {
  const dom = new JSDOM(html, { url }); // No script execution or external resource loading.
  const document = dom.window.document;
  const title = document.title;
  document
    .querySelectorAll("script,style,noscript,iframe,svg,form,nav,footer,header")
    .forEach((node) => node.remove());
  const links = [...document.querySelectorAll("a[href]")]
    .map((a) => ({
      title: plainText(a.textContent).slice(0, 300),
      url: a.href,
    }))
    .filter((a) => /^https?:\/\//.test(a.url))
    .slice(0, 200);
  const article = new Readability(document.cloneNode(true)).parse();
  const text = article?.textContent || document.body?.textContent || "";
  const result = {
    url,
    title: plainText(article?.title || title),
    text: plainText(text)
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n"),
    links,
  };
  dom.window.close();
  return result;
}
export async function readPage(input, { timeout = 15000, maxBytes = 2_000_000 } = {}) {
  let url = new URL(input);
  const signal = AbortSignal.timeout(timeout);
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password)
      throw new Error("Usa una URL HTTP o HTTPS sin credenciales.");
    const response = await fetch(url, {
      signal,
      redirect: "manual",
      headers: {
        "User-Agent": "BrumaReader/0.1",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get("location");
      if (!location) throw new Error("Redirección sin destino.");
      url = new URL(location, url);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`HTTP ${response.status}`);
    }
    if (!/text\/html|application\/xhtml\+xml/.test(response.headers.get("content-type") || "")) {
      await response.body?.cancel();
      throw new Error("La respuesta no es una página HTML.");
    }
    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > maxBytes) throw new Error("Página demasiado grande (máximo 2 MB).");
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    return extractArticle(Buffer.concat(chunks).toString("utf8"), url.href);
  }
  throw new Error("Demasiadas redirecciones.");
}
