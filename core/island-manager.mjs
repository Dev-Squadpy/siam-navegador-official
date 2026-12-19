// Prioritize explicit user actions, then time-sensitive activities. Only trusted shell data enters here.
export function activeCards(candidates, enabled) {
  const rank = { confirming: 100, ready: 95, completed: 90, progressing: 80, media: 65, focus: 50 };
  const eligible = candidates.filter((c) => c && !c.private && enabled(c.kind));
  const score = (c) =>
    c.kind === "focus" && c.remaining <= 60 ? 85 : rank[c.motionKey] || rank[c.kind] || 0;
  return eligible.sort((a, b) => score(b) - score(a));
}
export function shelfFiles(current, added) {
  const result = [...current];
  let size = result.reduce((n, f) => n + f.size, 0);
  for (const f of added) {
    if (
      result.length >= 8 ||
      size + f.size > 32000000 ||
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
