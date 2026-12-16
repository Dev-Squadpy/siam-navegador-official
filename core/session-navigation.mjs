const HOME = "bruma://inicio";
export function sessionVisit(tab, url, title = "") {
  const stack = Array.isArray(tab.trail) ? tab.trail.slice(-100) : [tab.url || HOME];
  const at = Number.isInteger(tab.trailAt)
    ? Math.max(0, Math.min(stack.length - 1, tab.trailAt))
    : stack.length - 1;
  if (stack[at] !== url) {
    tab.trail = [...stack.slice(0, at + 1), url].slice(-100);
    tab.trailAt = tab.trail.length - 1;
  } else {
    tab.trail = stack;
    tab.trailAt = at;
  }
  tab.url = url;
  tab.title = title || (url === HOME ? "Nueva pestaña" : new URL(url).hostname);
  tab.canBack = tab.trailAt > 0;
  tab.canForward = tab.trailAt < tab.trail.length - 1;
  return tab;
}
export function sessionMove(tab, direction) {
  if (![-1, 1].includes(direction) || !Array.isArray(tab.trail)) return "";
  const at = tab.trailAt + direction;
  if (at < 0 || at >= tab.trail.length) return "";
  tab.trailAt = at;
  tab.url = tab.trail[at];
  tab.title = tab.url === HOME ? "Nueva pestaña" : new URL(tab.url).hostname;
  tab.canBack = at > 0;
  tab.canForward = at < tab.trail.length - 1;
  return tab.url;
}
