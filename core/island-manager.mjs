import { runtime } from "./runtime.mjs";
// Prioritize explicit user actions, then time-sensitive activities. Only trusted shell data enters here.
export function activeCards(candidates, enabled) {
  const rank = { confirming: 100, ready: 95, completed: 90, progressing: 80, media: 65, focus: 50 };
  const eligible = candidates.filter((c) => c && !c.private && enabled(c.kind));
  const wasm = runtime();
  const code = { confirming: 1, ready: 2, completed: 3, progressing: 4, media: 5, focus: 6 };
  const score = wasm
    ? (c) => wasm.rank(code[c.kind], code[c.motionKey], Number(c.remaining))
    : (c) =>
        c.kind === "focus" && c.remaining <= 60 ? 85 : rank[c.motionKey] || rank[c.kind] || 0;
  return eligible.sort((a, b) => score(b) - score(a));
}
export function shelfFiles(current, added) {
  const result = [...current];
  let size = result.reduce((n, f) => n + f.size, 0);
  const wasm = runtime();
  for (const f of added) {
    if (
      (wasm
        ? !wasm.accept_file(result.length, size, f.size)
        : result.length >= 8 || size + f.size > 32000000) ||
      result.some(
        (x) => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified,
      )
    )
      continue;
    result.push(f);
    size += f.size;
  }
  return result;
}
