const domain = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
export function domainRulesFromLists(lists) {
  const deny = new Set(),
    allow = new Set();
  for (const text of lists) {
    if (typeof text !== "string" || text.length > 6000000)
      throw Error("Lista de dominios no válida.");
    for (const line of text.split(/\r?\n/)) {
      // Only unconditional hostname rules. Options, URLs, regex and cosmetic rules keep their native desktop meaning.
      const match = /^(@@)?\|\|([a-z0-9.-]+)\^$/i.exec(line.trim());
      if (!match || !domain.test(match[2]) || match[2].length > 253) continue;
      (match[1] ? allow : deny).add(match[2].toLowerCase());
    }
  }
  if (deny.size > 100000 || allow.size > 100000) throw Error("Demasiadas reglas de dominios.");
  return { deny: [...deny].sort(), allow: [...allow].sort() };
}
