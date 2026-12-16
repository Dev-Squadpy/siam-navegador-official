import test from "node:test";
import assert from "node:assert/strict";
import { cleanSettings } from "../core/browser.cjs";
import { cleanProfile, rememberVisit, cleanHistory, normalTabs } from "../core/profile.cjs";
import { cleanPermissions, permissionAllowed } from "../core/permissions.cjs";

test("old profiles migrate without enabling history or restoring private tabs", () => {
  const profile = cleanProfile({
    settings: { theme: "forest" },
    bookmarks: [
      { id: "a", title: "Docs", url: "https://example.com" },
      { id: "b", title: "Bad", url: "file:///etc/passwd" },
      null,
    ],
    savedTabs: [{ url: "https://example.com" }],
  });
  assert.equal(profile.settings.theme, "forest");
  assert.equal(profile.settings.historyDays, 0);
  assert.equal(profile.settings.restoreTabs, false);
  assert.deepEqual(profile.savedTabs, []);
  assert.deepEqual(profile.bookmarks, [
    { id: "a", title: "Docs", url: "https://example.com/", folder: "" },
  ]);
  assert.equal(cleanSettings({ historyDays: -1 }).historyDays, 0);
  assert.deepEqual(cleanProfile(null).history, []);
});
test("history obeys opt-in, retention and private-mode boundaries", () => {
  const now = Date.now();
  const tab = { url: "https://example.com/", title: "Public", private: false };
  assert.deepEqual(rememberVisit([], tab, 0, now), []);
  const history = rememberVisit([], tab, 7, now);
  assert.equal(history.length, 1);
  assert.deepEqual(
    rememberVisit(history, { ...tab, url: "https://private.example/", private: true }, 7, now),
    history,
  );
  assert.deepEqual(rememberVisit(history, { ...tab, error: "TLS failure" }, 7, now), history);
  assert.deepEqual(cleanHistory(history, 0, now), []);
  assert.deepEqual(cleanHistory(history, 1, now + 86400001), []);
  assert.equal(rememberVisit(history, { ...tab, title: "New" }, 7, now + 1)[0].title, "New");
  assert.equal(rememberVisit(history, tab, 7, now + 1).length, 1);
  assert.deepEqual(
    normalTabs([tab, { ...tab, private: true }, { url: "file:///etc/passwd" }], true),
    [{ url: tab.url }],
  );
  assert.deepEqual(normalTabs([tab], false), []);
  assert.equal(normalTabs(Array(100).fill(tab), true).length, 50);
});
test("permissions require a secure exact origin and main frame, unknown permissions remain denied", () => {
  const grants = cleanPermissions({
    "https://example.com": { camera: true, microphone: false, notifications: true, usb: true },
    "http://remote.test": { camera: true },
    "https://other.test/path": { camera: true },
  });
  assert.equal(Object.keys(grants).length, 1);
  const check = (permission, details = {}, requester = "https://example.com") =>
    permissionAllowed(grants, "https://example.com/page", requester, permission, {
      isMainFrame: true,
      ...details,
    });
  assert.equal(check("notifications"), true);
  assert.equal(check("notifications", {}, "https://example.com.evil.test"), false);
  assert.equal(check("notifications", {}, "https://example.com:444"), false);
  assert.equal(check("notifications", { isMainFrame: false }), false);
  assert.equal(check("notifications", { embeddingOrigin: "https://other.test" }), false);
  assert.equal(check("usb"), false);
  assert.equal(check("media", { mediaTypes: ["video"] }), true);
  assert.equal(check("media", { mediaType: "video" }), true);
  assert.equal(check("media", { mediaTypes: ["video", "audio"] }), false);
  assert.equal(check("media", { mediaTypes: [] }), false);
  assert.equal(check("media", { mediaType: "unknown" }), false);
  assert.equal(
    permissionAllowed({}, "https://example.com", "https://example.com", "notifications", {
      isMainFrame: true,
    }),
    false,
  );
});
