import test from "node:test";
import assert from "node:assert/strict";

test("Android receives local island artwork only for visible non-private activities", async () => {
  const origin = "https://appassets.androidplatform.net";
  const image = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
  const settings = {
    animations: true,
    activityPlacement: "top",
    surfaceStyles: { island: { mode: "image", image } },
  };
  let connect, sent;
  const mocks = {
    location: { origin, href: origin + "/index.html?siam-android=1" },
    window: {
      addEventListener: (_, cb) => {
        connect = cb;
      },
    },
    document: { documentElement: {} },
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    matchMedia: () => ({ matches: true }),
  };
  const saved = Object.getOwnPropertyDescriptors(globalThis);
  try {
    Object.assign(globalThis, mocks);
    const { openMobilePage } = await import("../src/mobile-bridge.js");
    connect({
      data: "siam-native-port",
      ports: [
        {
          postMessage: (value) => {
            sent = JSON.parse(value);
          },
        },
      ],
    });
    const url = "https://example.org/";
    await openMobilePage(url, settings);
    assert.equal(sent.islandImage, image);
    assert.equal(sent.activityMotion, false);
    await openMobilePage(url, settings, true, Date.now() + 10000);
    assert.equal(sent.islandImage, "");
    assert.equal(sent.focusDeadline, 0);
    assert.equal(sent.activityPlacement, "off");
    await openMobilePage(url, { ...settings, activityPlacement: "hidden" });
    assert.equal(sent.islandImage, "");
  } finally {
    for (const key of Object.keys(mocks)) {
      if (saved[key]) Object.defineProperty(globalThis, key, saved[key]);
      else delete globalThis[key];
    }
  }
});
