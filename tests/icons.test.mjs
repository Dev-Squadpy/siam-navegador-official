import test from "node:test";
import assert from "node:assert/strict";
import { iconCandidates, cleanFavicon } from "../core/icons.cjs";
import { cleanProfile, rememberVisit } from "../core/profile.cjs";

const icon =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGklEQVR4nGNoWPD/PyWYYdSAUQNGDRguBgAAZPweLu+tah0AAAAASUVORK5CYII=";
test("rank declared scalable and adequate raster icons, resolve URLs, keep Apple icons and fallback", () => {
  assert.deepEqual(
    iconCandidates(
      [
        { href: "small.png", sizes: "16x16" },
        { href: "//cdn.example/apple.png", rel: "apple-touch-icon", sizes: "180x180" },
        { href: "/large.png", sizes: "64x64" },
        { href: "../brand.svg", type: "image/svg+xml", sizes: "any" },
        { href: "https://cdn.example/apple.png", sizes: "180x180" },
        { href: "/feed", rel: "alternate" },
        { href: "http://example.com/insecure.png" },
        { href: "https://user:password@example.com/icon.png" },
        ...["file:///secret", "javascript:alert(1)", "data:image/svg+xml,<svg/>"].map((href) => ({
          href,
        })),
      ],
      "https://example.com/docs/page",
    ),
    [
      "https://example.com/brand.svg",
      "https://example.com/large.png",
      "https://cdn.example/apple.png",
      "https://example.com/docs/small.png",
      "https://example.com/favicon.ico",
    ],
  );
});
test("only bounded normalized PNGs survive profile loading; private visits never contribute icons", () => {
  assert.equal(cleanFavicon(icon), icon);
  for (const value of [
    "https://tracker.example/icon.png",
    "data:image/svg+xml,<svg/>",
    "data:image/png;base64,AAAA",
    "data:image/png;base64," + "A".repeat(30000),
  ]) {
    assert.equal(cleanFavicon(value), "");
  }
  const now = Date.now();
  const tab = { url: "https://example.com/", title: "Example", favicon: icon };
  const history = rememberVisit([], tab, 7, now);
  const saved = cleanProfile({
    settings: { historyDays: 7 },
    history,
    bookmarks: [
      { id: "a", ...tab },
      { id: "b", ...tab, favicon: "https://tracker.example" },
    ],
  });
  assert.equal(saved.history[0].favicon, icon);
  assert.equal(saved.bookmarks[0].favicon, icon);
  assert.equal(saved.bookmarks[1].favicon, undefined);
  assert.deepEqual(rememberVisit([], { ...tab, private: true }, 7, now), []);
});
