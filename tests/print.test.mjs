import test from "node:test";
import assert from "node:assert/strict";
import { fingerprint, recognize, wav } from "../src/island/print.mjs";
function song(seed) {
  const f = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let notes;
  return Float32Array.from({ length: 80000 }, (_, i) => {
    if (i % 1300 === 0) notes = [0, 1, 2, 3].map((b) => 0.1 + 0.5 * b + f() * 0.42);
    return notes.reduce((s, n) => s + Math.sin(n * i) * 0.18, 0);
  });
}
test("identifica fragmento desplazado con ruido y descarta silencio, otra pista y empate", () => {
  const a = song(36),
    b = song(79),
    q = a.slice(18553, 52000).map((x, i) => x * 0.7 + 0.015 * Math.sin(i * i));
  const tracks = [
    { title: "B", hashes: fingerprint(b) },
    { title: "A", hashes: fingerprint(a) },
  ];
  assert.equal(recognize(fingerprint(q), tracks)?.title, "A");
  assert.equal(recognize(fingerprint(q), [tracks[1], tracks[1]]), null);
  assert.equal(recognize(fingerprint(song(31)), tracks), null);
  assert.equal(recognize(fingerprint(new Float32Array(32000)), tracks), null);
  assert.equal(wav(new Float32Array(150000)).size, 192044);
});
