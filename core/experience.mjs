export const notchOptions = {
  media: "Música",
  download: "Descargas",
  focus: "Enfoque",
  agenda: "Agenda",
  power: "Batería",
  network: "Conexión",
  ai: "Asistente IA",
};
export const ECOSYSTEMS = {
  independent: { name: "Independiente", links: [] },
  google: {
    name: "Google",
    searchEngine: "google",
    links: [
      ["Gmail", "https://mail.google.com/"],
      ["Calendar", "https://calendar.google.com/"],
      ["Drive", "https://drive.google.com/"],
    ],
  },
  microsoft: {
    name: "Microsoft",
    searchEngine: "bing",
    links: [
      ["Outlook", "https://outlook.live.com/"],
      ["OneDrive", "https://onedrive.live.com/"],
      ["OneNote", "https://www.onenote.com/"],
    ],
  },
  mozilla: {
    name: "Mozilla / Firefox",
    links: [
      ["Firefox", "https://www.mozilla.org/firefox/"],
      ["Mozilla Monitor", "https://monitor.mozilla.org/"],
      ["Thunderbird", "https://www.thunderbird.net/"],
    ],
  },
  apple: {
    name: "Apple",
    links: [
      ["iCloud", "https://www.icloud.com/"],
      ["Apple Music", "https://music.apple.com/"],
    ],
  },
  notion: {
    name: "Notion",
    links: [
      ["Notion", "https://www.notion.so/"],
      ["Notion Calendar", "https://calendar.notion.so/"],
    ],
  },
  proton: {
    name: "Proton",
    links: [
      ["Proton Mail", "https://mail.proton.me/"],
      ["Proton Calendar", "https://calendar.proton.me/"],
      ["Proton Drive", "https://drive.proton.me/"],
    ],
  },
};
export const AI_SERVICES = {
  molly: ["Molly", ""],
  chatgpt: ["ChatGPT", "https://chatgpt.com/"],
  gemini: ["Gemini", "https://gemini.google.com/"],
  claude: ["Claude", "https://claude.ai/"],
  copilot: ["Copilot", "https://copilot.microsoft.com/"],
};
export function activeIslandPlacement(settings = {}) {
  const { activityPlacement, simpleLayout } = settings;
  if (activityPlacement === "hidden") return "off";
  if (["top", "bottom", "both", "side"].includes(activityPlacement)) return activityPlacement;
  if (activityPlacement === "off" && !simpleLayout) return "off";
  return simpleLayout ? "both" : "top";
}
export function shortcutURL(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 8192) return "";
  const address = value.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(address) && !/^https?:\/\//i.test(address)) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(address) ? address : "https://" + address);
    return url.username || url.password ? "" : url.href;
  } catch {
    return "";
  }
}
export function cleanExperience(input, cleanImage, defaults) {
  const shortcutEdits = {};
  for (const item of defaults) {
    const entry = input.shortcutEdits?.[item.url];
    const url = shortcutURL(entry?.url);
    if (url && typeof entry.title === "string" && entry.title.trim())
      shortcutEdits[item.url] = { url, title: entry.title.trim().slice(0, 200) };
  }
  return {
    shortcutEdits,
    hiddenHomeBookmarks: Array.isArray(input.hiddenHomeBookmarks)
      ? [
          ...new Set(
            input.hiddenHomeBookmarks.filter((id) => typeof id === "string" && id.length <= 100),
          ),
        ].slice(0, 5000)
      : [],
    shortcutsMode: ["auto", "show", "hide"].includes(input.shortcutsMode)
      ? input.shortcutsMode
      : "auto",
    simpleLayout: input.simpleLayout === true,
    activityPlacement: ["auto", "hidden", "top", "bottom", "both", "side"].includes(
      input.activityPlacement,
    )
      ? input.activityPlacement
      : input.activityPlacement === "off" && !input.simpleLayout
        ? "hidden"
        : "auto",
    notchShape: ["edge", "siamese"].includes(input.notchShape) ? input.notchShape : "pill",
    notchSize: ["mini", "wide"].includes(input.notchSize) ? input.notchSize : "normal",
    notchContent: ["clean", "picture"].includes(input.notchContent) ? input.notchContent : "live",
    notchDesktop: input.notchDesktop === true,
    keepIsland: input.notchDesktop === true && input.keepIsland === true,
    notchHover: input.notchHover === true,
    notchWidgets: Array.isArray(input.notchWidgets)
      ? Object.keys(notchOptions).filter((k) => input.notchWidgets.includes(k))
      : Object.keys(notchOptions),
    islandFinish: ["ink", "aurora", "paper"].includes(input.islandFinish)
      ? input.islandFinish
      : "ink",
    iconWeight: ["fine", "bold"].includes(input.iconWeight) ? input.iconWeight : "regular",
    islandTypeface: ["rounded", "mono", "serif"].includes(input.islandTypeface)
      ? input.islandTypeface
      : "inherit",
    systemActivities: input.systemActivities === true,
    aiService: Object.hasOwn(AI_SERVICES, input.aiService) ? input.aiService : "molly",
    ecosystem: Object.hasOwn(ECOSYSTEMS, input.ecosystem) ? input.ecosystem : "independent",
    profilePhoto:
      typeof input.profilePhoto === "string" && input.profilePhoto.length <= 240000
        ? cleanImage(input.profilePhoto)
        : "",
  };
}
