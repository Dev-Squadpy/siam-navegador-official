function localWebURL(value) {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}
export function cleanSessions(value) {
  const ids = new Set();
  return (Array.isArray(value) ? value : []).slice(0, 20).flatMap((s) => {
    if (
      !s ||
      typeof s.id !== "string" ||
      !/^[a-z0-9-]{1,64}$/i.test(s.id) ||
      ids.has(s.id) ||
      !Array.isArray(s.tabs)
    )
      return [];
    ids.add(s.id);
    const indices = new Map();
    const tabs = s.tabs.slice(0, 100).flatMap((t, i) => {
      const url = localWebURL(t?.url);
      if (url) indices.set(i, indices.size);
      return url
        ? [
            {
              url,
              title: typeof t.title === "string" ? t.title.slice(0, 200) : new URL(url).hostname,
              group: typeof t.group === "string" ? t.group.trim().slice(0, 40) : "",
              pinned: t.pinned === true,
              parentIndex:
                Number.isInteger(t.parentIndex) && t.parentIndex >= 0 && t.parentIndex < i
                  ? (indices.get(t.parentIndex) ?? -1)
                  : -1,
            },
          ]
        : [];
    });
    return tabs.length
      ? [
          {
            id: s.id,
            name: typeof s.name === "string" ? s.name.trim().slice(0, 80) || "Sesión" : "Sesión",
            tabs,
            active: indices.get(s.active) ?? 0,
            tiled: Array.isArray(s.tiled)
              ? [
                  ...new Set(s.tiled.filter((i) => indices.has(i)).map((i) => indices.get(i))),
                ].slice(0, 4)
              : [],
          },
        ]
      : [];
  });
}
export function snapshotTabs(name, tabs, activeId, splitIds) {
  const keep = tabs.filter((t) => !t.private && localWebURL(t.url)).slice(0, 100);
  if (!keep.length) throw Error("No hay pestañas web normales para guardar.");
  const mapped = keep.map((t) => ({
    url: t.url,
    title: t.title,
    group: t.group,
    pinned: t.pinned,
    parentIndex: keep.findIndex((p) => p.id === t.parentId),
  }));
  return cleanSessions([
    {
      id: crypto.randomUUID(),
      name,
      tabs: mapped,
      active: Math.max(
        0,
        keep.findIndex((t) => t.id === activeId),
      ),
      tiled: splitIds?.map((id) => keep.findIndex((t) => t.id === id)).filter((i) => i >= 0) || [],
    },
  ])[0];
}
export function tabRows(tabs, mode, collapsed = new Set(), groupSites = false) {
  const groups = new Map(),
    groupKey = (t) =>
      `${t.private ? "p" : "n"}:${
        t.group ||
        (mode === "accordion" || groupSites
          ? (() => {
              try {
                return new URL(t.url).hostname || "Inicio";
              } catch {
                return "Pestañas";
              }
            })()
          : "")
      }`;
  for (const t of tabs) {
    const key = groupKey(t);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  const rows = [];
  for (const [key, members] of groups) {
    const name = key.slice(2),
      groupId = `group:${key}`,
      active = members.find((t) => t.active);
    if (name) {
      rows.push({
        type: "group",
        id: groupId,
        name,
        private: members[0].private,
        count: members.length,
        active: !!active,
        collapsed: collapsed.has(groupId),
      });
      if (collapsed.has(groupId)) continue;
    }
    if (mode !== "tree") {
      for (const tab of members) rows.push({ type: "tab", tab, depth: 0, children: false });
      continue;
    }
    const ids = new Set(members.map((t) => t.id)),
      visited = new Set();
    function visit(tab, depth) {
      if (visited.has(tab.id)) return;
      visited.add(tab.id);
      const children = members.filter((t) => t.parentId === tab.id);
      rows.push({
        type: "tab",
        tab,
        depth: Math.min(6, depth),
        children: children.length > 0,
        collapsed: collapsed.has(tab.id),
      });
      if (!collapsed.has(tab.id)) for (const child of children) visit(child, depth + 1);
      else {
        const hide = (t) => {
          if (visited.has(t.id)) return;
          visited.add(t.id);
          for (const c of members.filter((m) => m.parentId === t.id)) hide(c);
        };
        for (const child of children) hide(child);
      }
    }
    for (const tab of members.filter((t) => !ids.has(t.parentId))) visit(tab, 0);
    for (const tab of members) if (!visited.has(tab.id)) visit(tab, 0);
  }
  return rows;
}
