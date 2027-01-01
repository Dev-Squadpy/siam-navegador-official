import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { navigationTarget, isTracker, cleanSettings } from "../core/browser.cjs";
import { extractArticle, plainText, readPage } from "../cli/reader.mjs";

test("navigation accepts web addresses and encodes searches", () => {
  assert.equal(navigationTarget("example.com/docs"), "https://example.com/docs");
  assert.equal(navigationTarget("localhost:3000"), "http://localhost:3000/");
  assert.equal(navigationTarget("diseño libre"), "https://duckduckgo.com/?q=dise%C3%B1o%20libre");
  assert.equal(navigationTarget(""), "bruma://inicio");
});
test("navigation rejects privileged schemes and embedded credentials", () => {
  for (const value of [
    "javascript:alert(1)",
    "file:///etc/passwd",
    "data:text/html,test",
    "ftp://example.com",
    "https://user:pass@example.com",
  ])
    assert.throws(() => navigationTarget(value));
});
test("tracker matching uses domain boundaries and supported path rules", () => {
  assert.equal(isTracker("https://stats.google-analytics.com/collect"), true);
  assert.equal(isTracker("https://google-analytics.com.evil.example/"), false);
  assert.equal(isTracker("https://notgoogle-analytics.com/"), false);
  assert.equal(isTracker("https://facebook.com/tr?id=1"), true);
  assert.equal(isTracker("https://facebook.com/about"), false);
});
test("settings accept only supported states", () => {
  assert.equal(cleanSettings({ mode: "tor", theme: "unknown" }).mode, "balanced");
  assert.equal(cleanSettings({ mode: "minimal", assistantEnabled: true }).mode, "minimal");
  assert.equal(
    cleanSettings({ assistantEnabled: "yes", model: "../bad\ncommand" }).assistantEnabled,
    false,
  );
});
test("reader extracts content without script execution or unsafe links", () => {
  const result = extractArticle(
    '<title>Una idea</title><main><h1>Hola</h1><p>Contenido de prueba.</p><script>throw Error("ran")</script><a href="/next">Siguiente</a><a href="javascript:alert(1)">Malo</a></main>',
    "https://example.com",
  );
  assert.equal(result.title, "Una idea");
  assert.match(result.text, /Contenido de prueba/);
  assert.doesNotMatch(result.text, /throw Error/);
  assert.deepEqual(result.links, [{ title: "Siguiente", url: "https://example.com/next" }]);
  assert.equal(plainText("\x1b[31mHola\x07"), "Hola");
});
test("reader fetches HTML, follows redirects and enforces content and size limits", async () => {
  const server = http.createServer((req, res) => {
    if (req.url === "/redirect") {
      res.writeHead(302, { location: "/" });
      res.end();
    } else if (req.url === "/bad") {
      res.writeHead(200, { "content-type": "application/octet-stream" });
      res.end("bad");
    } else {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<title>Bruma</title><p>Una web independiente.</p>");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const result = await readPage(`${base}/redirect`);
    assert.equal(result.title, "Bruma");
    assert.match(result.text, /independiente/);
    await assert.rejects(readPage(`${base}/bad`), /no es una página HTML/);
    await assert.rejects(readPage(base, { maxBytes: 10 }), /demasiado grande/);
    await assert.rejects(readPage("file:///etc/passwd"), /HTTP o HTTPS/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("all search choices encode input and preserve web addresses; invalid choices fall back", () => {
  const q = "bruma & privacidad",
    encoded = encodeURIComponent(q);
  const prefixes = {
    duckduckgo: "https://duckduckgo.com/?q=",
    perplexity: "https://www.perplexity.ai/search?q=",
    google: "https://www.google.com/search?q=",
    bing: "https://www.bing.com/search?q=",
    brave: "https://search.brave.com/search?q=",
    ecosia: "https://www.ecosia.org/search?q=",
    startpage: "https://www.startpage.com/sp/search?query=",
  };
  for (const [id, prefix] of Object.entries(prefixes)) {
    assert.equal(navigationTarget(q, id), prefix + encoded);
    assert.equal(navigationTarget("https://example.com/a?q=b", id), "https://example.com/a?q=b");
    assert.equal(cleanSettings({ searchEngine: id }).searchEngine, id);
  }
  assert.equal(cleanSettings({ searchEngine: "__proto__" }).searchEngine, "duckduckgo");
  assert.equal(navigationTarget(q, "javascript:evil"), prefixes.duckduckgo + encoded);
});
