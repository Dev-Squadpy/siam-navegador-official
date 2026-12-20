// Relative spectral peaks in 64 ms windows, sampled every 32 ms at 8 kHz.
const bins = Array.from({ length: 80 }, (_, i) => 2 * Math.cos((Math.PI * 2 * (8 + i * 2)) / 512));
const windowing = Float32Array.from(
  { length: 512 },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 511),
);
export function fingerprint(samples) {
  const frames = [],
    frame = new Float32Array(512);
  for (let t = 0; t + 512 <= samples.length; t += 256) {
    for (let i = 0; i < 512; i++) frame[i] = samples[t + i] * windowing[i];
    const peaks = [];
    for (let band = 0; band < 4; band++) {
      let max = 0.005,
        peak = -1;
      for (let k = 20 * band; k < 20 * band + 20; k++) {
        let a = 0,
          b = 0,
          c = bins[k];
        for (let j = 0; j < 512; j++) {
          let next = frame[j] + c * a - b;
          b = a;
          a = next;
        }
        let power = a * a + b * b - c * a * b;
        if (power > max) {
          max = power;
          peak = k;
        }
      }
      peaks.push(peak);
    }
    frames.push(peaks);
  }
  const hashes = [];
  for (let i = 0; i + 9 < frames.length; i++) {
    for (let band = 0; band < 4; band++) {
      const a = frames[i][band],
        b = frames[i + 4][(band + 1) % 4],
        c = frames[i + 9][band];
      if (Math.min(a, b, c) >= 0) hashes.push([a * 6400 + b * 80 + c, i]);
    }
  }
  return hashes;
}
export function recognize(query, tracks) {
  const scores = tracks
    .map((track) => {
      const index = new Map(),
        votes = new Map();
      for (const [h, t] of track.hashes) {
        if (!index.has(h)) index.set(h, []);
        const group = index.get(h);
        if (group.length < 31) group.push(t);
      }
      for (const [h, t] of query) {
        const group = index.get(h);
        if (!group || group.length > 30) continue;
        for (const ref of group) {
          const offset = ref - t;
          if (!votes.has(offset)) votes.set(offset, new Set());
          votes.get(offset).add(h);
        }
      }
      let score = 0;
      for (const v of votes.values()) score = Math.max(score, v.size);
      return { score, title: track.title, artist: track.artist };
    })
    .sort((a, b) => b.score - a.score);
  return scores[0]?.score >= 25 && scores[0].score > 1.4 * (scores[1]?.score || 0)
    ? scores[0]
    : null;
}
export function wav(samples) {
  const n = Math.min(samples.length, 8000 * 12),
    buf = new ArrayBuffer(44 + 2 * n),
    v = new DataView(buf);
  for (const [at, str] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ])
    for (let i = 0; i < str.length; i++) v.setUint8(at + i, str.charCodeAt(i));
  for (const [k, x] of [
    [4, 36 + 2 * n],
    [16, 16],
    [24, 8000],
    [28, 16000],
    [40, 2 * n],
  ])
    v.setUint32(k, x, true);
  for (const [k, x] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    v.setUint16(k, x, true);
  for (let i = 0; i < n; i++)
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new Blob([buf], { type: "audio/wav" });
}
