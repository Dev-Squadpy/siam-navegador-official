import { useEffect } from "react";
export const sessionTime = new Map();
export const mobileShield = { blocked: 0 };
export const currentSong = { value: null };
export function useScreenTime(state, tab) {
  const host =
    state?.settings?.homeWidgets?.includes("screen") &&
    !tab?.private &&
    !state.tor?.enabled &&
    !state.managed &&
    tab?.url
      ?.match(/^https?:\/\/([^/]+)/i)?.[1]
      ?.split("@")
      .pop();
  useEffect(() => {
    if (!host) return;
    let last;
    const sync = () => {
      const now = performance.now();
      if (last) sessionTime.set(host, (sessionTime.get(host) || 0) + now - last);
      last = !document.hidden && document.hasFocus() ? now : 0;
    };
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      sync();
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [host]);
}
