import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { activeIslandPlacement } from "../core/experience.mjs";
import engines from "../core/search-engines.json" with { type: "json" };
const source = (await readFile(new URL("../src/mobile-bridge.js", import.meta.url), "utf8"))
  .replace('import { activeIslandPlacement } from "../core/experience.mjs";', "")
  .replace(/^import engines from .*$/m, "")
  .replace("export const mobile", "const mobile")
  .replaceAll("export async function", "async function")
  .replaceAll("export function", "function");
function host(href) {
  const events = new Map(),
    sent = [];
  const window = { addEventListener: (type, fn) => events.set(type, fn), dispatchEvent() {} };
  const context = vm.createContext({
    window,
    engines,
    location: new URL(href),
    URL,
    Promise,
    setTimeout,
    clearTimeout,
    activeIslandPlacement,
    document: { documentElement: {} },
    getComputedStyle: () => ({ getPropertyValue: () => "#11131b" }),
  });
  vm.runInContext(
    source +
      ";globalThis.api={mobile,openMobilePage,openMobileIntegration,saveMobileFile,mobileIsland}",
    context,
  );
  return { api: context.api, window, events, sent };
}
test("Android bridge activates only on the bundled origin and accepts a top-frame native channel", async () => {
  assert.equal(host("https://example.org/?siam-android=1").api.mobile, false);
  const h = host("https://appassets.androidplatform.net/index.html?siam-android=1");
  assert.equal(h.api.mobile, true);
  const port = { postMessage: (message) => h.sent.push(JSON.parse(message)) };
  h.events.get("message")({ source: {}, data: "siam-native-port", ports: [port] });
  assert.equal(port.onmessage, undefined);
  h.events.get("message")({ source: null, data: "siam-native-port", ports: [port] });
  await h.api.openMobilePage("https://example.org", {
    toolbarPresentation: "dock",
    searchEngine: "perplexity",
  });
  assert.equal(h.sent[0].searchTemplate, "https://www.perplexity.ai/search?q={searchTerms}");
  assert.equal(h.sent[0].bottom, true);
  assert.equal(h.sent[0].url, "https://example.org/");
  assert.equal(h.sent[0].blockDomains, true);
  assert.equal(h.sent[0].activityPlacement, "top");
  const deadline = Date.now() + 60000;
  await h.api.openMobilePage(
    "https://example.org/private",
    { activityPlacement: "both" },
    true,
    deadline,
    [{ name: "normal", css: "p{color:red}", sites: ["example.org"] }],
  );
  assert.deepEqual(h.sent[1].readingStyles, []);
  assert.equal(h.sent[1].private, true);
  assert.equal(h.sent[1].activityPlacement, "off");
  assert.equal(h.sent[1].focusDeadline, 0);
  for (const url of [
    "javascript:alert(1)",
    "file:///tmp/test",
    "https://user:password@example.org",
  ])
    await assert.rejects(h.api.openMobilePage(url, {}), /permitida/);
  assert.equal(h.sent.length, 2);
  await h.api.openMobileIntegration("proton-vpn");
  assert.equal(h.sent[2].id, "proton-vpn");
  await assert.rejects(h.api.openMobileIntegration("https://evil.test"), /válido/);
  await h.api.saveMobileFile("transfer", "encrypted payload");
  assert.equal(h.sent[3].action, "save-file");
  await assert.rejects(h.api.saveMobileFile("arbitrary", "x"), /válido/);
  await h.api.openMobilePage(
    "https://example.org",
    { activityPlacement: "hidden" },
    false,
    deadline,
  );
  assert.equal(h.sent[4].activityPlacement, "off");
  assert.equal(h.sent[4].focusDeadline, deadline);
  await h.api.mobileIsland();
  assert.deepEqual(h.sent[5], { action: "island-window" });
  await assert.rejects(host("https://example.org/?siam-android=1").api.mobileIsland(), /Android/);
});
