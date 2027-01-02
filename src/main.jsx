import HomePulse, { PulseControls } from "./HomePulse";
import { studioRequest } from "./mobile-bridge";
import FloatingBoard from "./FloatingBoard";
import { clearJobs } from "./agent-session";
import Universe from "./Universe";
import { TypeStyles } from "./type-library.jsx";
import { HomeShortcut } from "./home-shortcut";
import { ActivityIsland, useSystemActivity } from "./activity-island";
import { AI_SERVICES, activeIslandPlacement, shortcutURL } from "../core/experience.mjs";
import React, { useCallback, useEffect, useRef, useState, lazy, Suspense } from "react";
import { version as brumaVersion } from "../package.json";
import searchEngines from "../core/search-engines.json";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  Plus,
  X,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Bookmark,
  Globe2,
  Leaf,
  Terminal,
  Network,
  Settings2,
  LockKeyhole,
  RotateCw,
  LayoutGrid,
  Check,
  ChevronDown,
  MoreHorizontal,
  Trash2,
  ExternalLink,
  CircleHelp,
  Layers,
  EyeOff,
  BookOpen,
  Palette,
  LoaderCircle,
  Github,
  Code2,
  Clock3,
  Download,
  PanelLeft,
  UserRound,
  Puzzle,
} from "lucide-react";
import { desktop, mobile, invoke, subscribe } from "./bridge";
import { Brand, ShaderSurface, useAmbientMusic } from "./studio";
import "./styles.css";
import "./refinement.css";
import "./workbench.css";
import "./productivity.css";
import "./minimal.css";
import "./browser-shell.css";
import "./dashboard.css";
import "./customization.css";
import "./integrations.css";
import "./surfaces-menu.css";
import "./preferences.css";
import { MobileTabs } from "./mobile-tabs";
import "./visual-019.css";
import "./experience.css";
import { Setting, Toggle } from "./settings-controls";
const PreferencesScreen = lazy(() =>
  import("./preferences-screen").then((m) => ({ default: m.PreferencesScreen })),
);
import { useAppearance, SurfaceLayer } from "./appearance";
import { surfaceAttributes, surfaceMode } from "../core/appearance.mjs";
import { BrowserMenu } from "./browser-menu";
const QuickPersonalize = lazy(() =>
  import("./quick-personalize.jsx").then((m) => ({ default: m.QuickPersonalize })),
);
const LifePanel = lazy(() => import("./life-tools.jsx").then((m) => ({ default: m.LifePanel })));
import "./life-tools.css";
import "./orbit.css";
import "./planner.css";
import "./finish.css";
import "./island/deck.css";
const ServiceCenter = lazy(() =>
  import("./service-center.jsx").then((m) => ({ default: m.ServiceCenter })),
);
import defaultLinks from "../core/default-links.json";
import { PrivacyStatus } from "./privacy-status";
import { FREE_SOFTWARE_NOTICE } from "../core/setup.mjs";
const Setup = lazy(() => import("./setup").then((m) => ({ default: m.Setup })));
const Molly = lazy(() => import("./molly").then((m) => ({ default: m.Molly })));
const BrowserImport = lazy(() =>
  import("./browser-import").then((m) => ({ default: m.BrowserImport })),
);
import { WorkspaceSidebar } from "./workspace-sidebar";
import { TabsView, TabsPanel } from "./tabs";
import { ControlCenter, SharingBanner } from "./control-center";
import {
  UtilityRail,
  ToolsPanel,
  OrganizerPanel,
  HomeDashboard,
  PERSONAL_SECTIONS,
  CONTROL_SECTIONS,
  SiamGlyph,
} from "./productivity";
import { SiteIcon, faviconFor, useWorkbenchTheme } from "./workbench";
import { ResearchWorkspace } from "./research";
import { MediaStudio } from "./media-studio";
import { services, useSiamEffects } from "./personalization";

const shortcuts = [
  {
    title: "Wikipedia",
    host: "wikipedia.org",
    icon: BookOpen,
    color: "silver",
    brand: "wikipedia",
  },
  { title: "GitHub", host: "github.com", icon: Github, color: "violet", brand: "github" },
  {
    title: "MDN Web Docs",
    host: "developer.mozilla.org",
    icon: Code2,
    color: "blue",
    brand: "mdnwebdocs",
  },
  {
    title: "OpenStreetMap",
    host: "openstreetmap.org",
    icon: Globe2,
    color: "green",
    brand: "openstreetmap",
  },
  { title: "YouTube", host: "youtube.com", icon: Globe2, color: "red", brand: "youtube" },
  { title: "Figma", host: "www.figma.com", icon: Globe2, color: "violet", brand: "figma" },
  { title: "Notion", host: "www.notion.so", icon: Globe2, color: "silver", brand: "notion" },
  { title: "Drive", host: "drive.google.com", icon: Globe2, color: "blue", brand: "google-drive" },
  { title: "Slack", host: "slack.com", icon: Globe2, color: "violet", brand: "slack" },
];
const themes = [
  { id: "paper", name: "Claro", color: "#e9eae7" },
  { id: "dusk", name: "Anochecer", color: "#b9a5ed" },
  { id: "forest", name: "Bosque", color: "#9fc7b0" },
  { id: "sand", name: "Duna", color: "#e4bf8c" },
];

function tabGroup(tab) {
  if (tab.group) return tab.group;
  if (tab.private) return "Privadas";
  try {
    return new URL(tab.url).protocol === "bruma:" ? "Inicio" : new URL(tab.url).hostname;
  } catch {
    return "Otros";
  }
}

function IconButton({ icon: Icon, label, onClick, active, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`icon-button ${active ? "active" : ""} ${className}`}
      title={label}
      aria-label={label}
      onClick={onClick}
      {...props}
    >
      <Icon size={17} />
    </button>
  );
}
import { useScreenTime } from "./studio-session";
function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [smallScreen, setSmallScreen] = useState(() => matchMedia("(max-width: 700px)").matches);
  useEffect(() => {
    const m = matchMedia("(max-width: 700px)");
    const change = () => setSmallScreen(m.matches);
    m.addEventListener("change", change);
    const tabs = () => setPanel("tabs");
    window.addEventListener("siam-show-tabs", tabs);
    return () => {
      m.removeEventListener("change", change);
      window.removeEventListener("siam-show-tabs", tabs);
    };
  }, []);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 701px)");
    const close = () => setSidebarOpen(false);
    wide.addEventListener("change", close);
    const escape = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", escape);
    return () => {
      wide.removeEventListener("change", close);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  const [state, setState] = useState(null),
    [panel, setPanel] = useState(null),
    [address, setAddress] = useState(""),
    [query, setQuery] = useState("");
  const [mediaAdvanced, setMediaAdvanced] = useState(false);
  const lastMediaSource = useRef(null);
  const [toast, setToast] = useState(""),
    [clock, setClock] = useState(new Date()),
    [bookmarkForm, setBookmarkForm] = useState(false);
  const [editingShortcut, setEditingShortcut] = useState(null);
  const [customizePage, setCustomizePage] = useState("root");
  const [expandedActivity, setExpandedActivity] = useState("");
  const closeActivity = useCallback(() => setExpandedActivity(""), []);
  const [mediaEntry, setMediaEntry] = useState("download");
  const [bookmarkTitle, setBookmarkTitle] = useState(""),
    [bookmarkUrl, setBookmarkUrl] = useState(""),
    [bookmarkFolder, setBookmarkFolder] = useState(""),
    [bookmarkSearch, setBookmarkSearch] = useState(""),
    [folderFilter, setFolderFilter] = useState(""),
    [historySearch, setHistorySearch] = useState("");
  const [assistantInput, setAssistantInput] = useState(""),
    [messages, setMessages] = useState([]),
    [busy, setBusy] = useState(false);
  const [sameAppearance, setSameAppearance] = useState(false);
  const [settingsPage, setSettingsPage] = useState("overview");
  const [identityName, setIdentityName] = useState(""),
    [identityTheme, setIdentityTheme] = useState("forest");
  const [torSource, setTorSource] = useState("managed"),
    [torPort, setTorPort] = useState("9152"),
    [torBusy, setTorBusy] = useState(false);
  const [androidVPN, setAndroidVPN] = useState("Comprueba la red del dispositivo.");
  const [vpnBusy, setVpnBusy] = useState(false),
    [vpnConsent, setVpnConsent] = useState(false);
  const [networkHost, setNetworkHost] = useState("example.com"),
    [networkResult, setNetworkResult] = useState(null),
    [networkBusy, setNetworkBusy] = useState(false);
  const contentRef = useRef(null),
    addressRef = useRef(null);
  const userAppearance = useAppearance(state?.settings);
  const music = useAmbientMusic(
    state?.settings,
    state?.tabs.some((t) => t.audible),
    setToast,
  );
  const gesture = useRef(null);
  const [welcome, setWelcome] = useState(false);
  const welcomed = useRef(false);
  const setupShown = useRef(false);
  useEffect(() => {
    if (!state || setupShown.current) return;
    setupShown.current = true;
    if (
      (desktop || mobile) &&
      !state.settings.setupComplete &&
      !state.managed &&
      !state.tor?.enabled
    )
      setPanel("setup");
  }, [!!state]);
  useSiamEffects(state?.settings, state?.activeId, toast);
  useWorkbenchTheme(state?.settings, state?.tabs.find((t) => t.id === state.activeId)?.pageColor);
  useEffect(() => {
    if (!state || welcomed.current) return;
    welcomed.current = true;
    if (
      !state.settings.splash ||
      !state.settings.animations ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    setWelcome(true);
    const timer = setTimeout(() => setWelcome(false), 1100);
    return () => clearTimeout(timer);
  }, [!!state]);
  useEffect(
    () =>
      window.bruma?.onShortcut((action) => {
        if (["history", "downloads"].includes(action)) setPanel(action);
        if (action === "tools") setPanel("tools");
        if (action === "address") {
          addressRef.current?.focus();
          addressRef.current?.select();
        }
        if (action === "assistant") setPanel("assistant");
      }),
    [],
  );
  useEffect(() => window.bruma?.onNotice?.(setToast), []);
  useEffect(
    () =>
      window.bruma?.onSelectionNote?.(async (value) => {
        const notes = state?.organizer?.notes || [];
        if (notes.length >= 100) {
          setToast("Máximo 100 notas.");
          return;
        }
        const result = await act("organizer", {
          notes: [
            {
              id: crypto.randomUUID(),
              title: value.title,
              body: value.text,
              url: value.url,
              updatedAt: Date.now(),
            },
            ...notes,
          ],
        });
        if (result) setPanel("notes");
      }),
    [state?.organizer],
  );
  useEffect(() => {
    if (!panel && !bookmarkForm) return;
    const previous = document.activeElement;
    const dialogs = [...document.querySelectorAll('[role="dialog"]')];
    const dialog = dialogs.at(-1);
    const background = [
      ...document.querySelectorAll(
        ".workspace-sidebar, .sidebar, .siam-sidebar, .utility-rail, .main-shell",
      ),
      ...dialogs.slice(0, -1),
    ];
    background.forEach((element) => {
      element.inert = true;
    });
    const focusable = () =>
      [
        ...(dialog?.querySelectorAll(
          "button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],summary",
        ) || []),
      ].filter((element) => {
        const container = element.matches("summary")
          ? element.parentElement?.parentElement
          : element;
        return (
          !container?.closest("details:not([open])") &&
          (element.checkVisibility?.() ?? element.getClientRects().length > 0)
        );
      });
    focusable()[0]?.focus();
    const trap = (event) => {
      if (event.key !== "Tab") return;
      const items = focusable(),
        first = items[0],
        last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      background.forEach((element) => {
        element.inert = false;
      });
      if (previous?.isConnected) previous.focus();
    };
  }, [panel, bookmarkForm]);
  useEffect(() => {
    const id = state?.media?.pending;
    if (id && id !== lastMediaSource.current) {
      lastMediaSource.current = id;
      setPanel("media");
    }
  }, [state?.media?.pending]);
  useEffect(() => {
    if (!desktop) return;
    const over = (e) => {
      if (e.shiftKey && Array.from(e.dataTransfer?.types || []).includes("Files"))
        e.preventDefault();
    };
    const drop = async (e) => {
      if (e.defaultPrevented || !e.shiftKey || !e.dataTransfer?.files.length) return;
      e.preventDefault();
      setMediaAdvanced(e.altKey);
      try {
        await window.bruma.importFiles(Array.from(e.dataTransfer.files));
        setPanel("media");
      } catch (error) {
        setToast(error.message);
      }
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, []);
  async function act(action, data) {
    try {
      return await invoke(action, data);
    } catch (error) {
      setToast(error.message.replace(/^Error invoking remote method '[^']+': Error: /, ""));
      return null;
    }
  }
  useEffect(() => {
    if (!state) return;
    if (state.startupLayout || state.settings.setupComplete === false) return;
    // Move the previous release's default sidebar to the new dashboard once.
    // Later layout choices, tree tabs and customized layouts remain persistent.
    try {
      if (localStorage.getItem("siam-dashboard-layout-v1")) return;
      localStorage.setItem("siam-dashboard-layout-v1", "1");
    } catch {
      return;
    }
    const s = state.settings;
    if (
      s.tabLayout === "vertical" &&
      s.tabMode === "flat" &&
      s.minimalUI &&
      s.tabWidth === 198 &&
      s.tabSide === "left" &&
      s.addressPosition === "top" &&
      !s.focusTabs &&
      !state.managed?.locked.includes("tabLayout")
    ) {
      act("settings", { tabLayout: "horizontal" });
    }
  }, [!!state]);
  useEffect(() => {
    const unsub = subscribe(setState);
    invoke("state").then(setState);
    let timer;
    let sleeping = false;
    function clockMode(e) {
      if (e?.type === "siam-floating") sleeping = e.detail === "sleep";
      clearInterval(timer);
      if (!sleeping && (!document.hidden || e?.type === "siam-floating")) {
        setClock(new Date());
        timer = setInterval(() => setClock(new Date()), 1000);
      }
    }
    document.addEventListener("visibilitychange", clockMode);
    clockMode();
    if (mobile) window.addEventListener("siam-floating", clockMode);
    return () => {
      unsub();
      document.removeEventListener("visibilitychange", clockMode);
      window.removeEventListener("siam-floating", clockMode);
      clearInterval(timer);
    };
  }, []);
  const tab = state?.tabs.find((t) => t.id === state.activeId),
    settings = state?.settings;
  useScreenTime(state, tab);
  useEffect(() => {
    if (mobile && state && !tab?.private)
      studioRequest("deadline", String(state.organizer?.focus?.deadline || 0)).catch(() => {});
  }, [state?.organizer?.focus?.deadline, tab?.private]);
  const [floating, float] = useState(false);
  useEffect(() => {
    function show(value) {
      float(value);
      if (value) {
        setPanel(null);
        setExpandedActivity("");
        setSidebarOpen(false);
      }
    }
    const off = window.bruma?.onFloating?.(show);
    const event = (e) => show(e.detail === "sleep" ? "sleep" : e.detail === true);
    if (mobile) window.addEventListener("siam-floating", event);
    return () => {
      off?.();
      window.removeEventListener("siam-floating", event);
    };
  }, []);
  useEffect(() => {
    if (tab?.private || state?.managed || state?.tor?.enabled) clearJobs();
    else if (settings && (!settings.assistantEnabled || settings.freeSoftwareOnly)) clearJobs(true);
  }, [
    tab?.private,
    state?.managed,
    state?.tor?.enabled,
    settings?.assistantEnabled,
    settings?.freeSoftwareOnly,
  ]);

  useEffect(() => {
    closeActivity();
  }, [tab?.id, tab?.url, settings?.activityPlacement, settings?.simpleLayout, closeActivity]);
  useEffect(() => {
    if (panel || bookmarkForm) closeActivity();
  }, [panel, bookmarkForm, closeActivity]);
  useEffect(() => {
    setAddress(tab?.url === "bruma://inicio" ? "" : tab?.url || "");
  }, [tab?.url, tab?.id]);
  useEffect(() => {
    if (settings) {
      const root = document.documentElement;
      // Theme, schedule and system changes are managed by the workbench hook.
      root.dataset.accent = settings.accent;
      root.dataset.motion = settings.animations && !settings.reduceEffects ? "on" : "off";
    }
  }, [settings?.theme, settings?.accent, settings?.animations, settings?.reduceEffects]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const lastMediaPending = useRef(null);
  useEffect(() => {
    const pending = state?.media?.pending;
    if (pending && pending !== lastMediaPending.current) {
      setMediaEntry("convert");
      setPanel("media");
    }
    lastMediaPending.current = pending;
  }, [state?.media?.pending]);
  useEffect(() => {
    act("overlay", !!panel || bookmarkForm || sidebarOpen || !!expandedActivity);
  }, [panel, bookmarkForm, sidebarOpen, expandedActivity]);
  useEffect(() => {
    if (!contentRef.current) return;
    const update = () => {
      if (!contentRef.current) return;
      const r = contentRef.current.getBoundingClientRect();
      const shell = contentRef.current.closest(".main-shell");
      if (shell) {
        const box = shell.getBoundingClientRect();
        shell.style.setProperty("--page-top", Math.max(0, r.top - box.top) + "px");
        shell.style.setProperty("--page-bottom", Math.max(0, box.bottom - r.bottom) + "px");
      }
      invoke("bounds", {
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
      }).catch(() => {});
    };
    const observer = new ResizeObserver(update);
    observer.observe(contentRef.current);
    update();
    return () => observer.disconnect();
  }, [
    !!state,
    settings?.compact,
    settings?.tabLayout,
    settings?.sidebarPosition,
    settings?.addressPosition,
    settings?.tabSide,
    settings?.tabsBottom,
    settings?.focusTabs,
    settings?.tabWidth,
    settings?.tabHeight,
    floating,
    settings?.toolbarPresentation,
  ]);
  useEffect(() => {
    const handler = (e) => {
      if (e.defaultPrevented) return;
      if (tab && !tab.private && (e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "y") {
          e.preventDefault();
          openPanel("personalize:cards");
          return;
        }
        if (k === "b" && activeIslandPlacement(settings) !== "off") {
          e.preventDefault();
          const pos = activeIslandPlacement(settings);
          setExpandedActivity((prev) => (prev ? "" : pos === "both" ? "top" : pos));
          return;
        }
      }
      if (
        !e.altKey &&
        !e.shiftKey &&
        (e.ctrlKey || e.metaKey) &&
        !Object.values(settings?.shortcuts || {}).includes(e.key.toLowerCase())
      ) {
        const key = e.key.toLowerCase();
        if (/^[1-9]$/.test(key)) {
          e.preventDefault();
          const t = state?.tabs.at(key === "9" ? -1 : Number(key) - 1);
          if (t) act("activate", t.id);
          return;
        }
        if (["pageup", "pagedown"].includes(key)) {
          e.preventDefault();
          act("cycle-tab", key === "pageup" ? -1 : 1);
          return;
        }
        if (["h", "j"].includes(key)) {
          e.preventDefault();
          setPanel(key === "h" ? "history" : "downloads");
          return;
        }
      }
      if (e.key === "F6" || (e.altKey && e.key.toLowerCase() === "d")) {
        e.preventDefault();
        addressRef.current?.focus();
        addressRef.current?.select();
        return;
      }
      if (e.key === "F12") {
        e.preventDefault();
        act("tool", { type: "inspect" });
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        ["f", "p", "u", "s"].includes(e.key.toLowerCase())
      ) {
        const key = e.key.toLowerCase();
        if (!Object.values(settings?.shortcuts || {}).includes(key)) {
          e.preventDefault();
          if (key === "f") setPanel("tools");
          else act("tool", { type: { p: "print", u: "source", s: "save-page" }[key] });
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Tab") {
        e.preventDefault();
        act("cycle-tab", e.shiftKey ? -1 : 1);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        act("reopen-tab");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        act("new-tab", { private: true });
        return;
      }
      if (e.key === "Escape") {
        setPanel(null);
        setBookmarkForm(false);
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === settings?.shortcuts.address) {
          e.preventDefault();
          addressRef.current?.focus();
          addressRef.current?.select();
        }
        if (e.key.toLowerCase() === settings?.shortcuts.newTab) {
          e.preventDefault();
          act("new-tab", { private: e.shiftKey });
        }
        if (e.key.toLowerCase() === settings?.shortcuts.assistant) {
          e.preventDefault();
          setPanel((p) => (p === "assistant" ? null : "assistant"));
        }
        if (e.key.toLowerCase() === settings?.shortcuts.closeTab) {
          e.preventDefault();
          act("close-tab", state?.activeId);
        }
        if (e.key.toLowerCase() === settings?.shortcuts.reload) {
          e.preventDefault();
          act("reload");
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    state?.activeId,
    state?.tabs,
    settings?.shortcuts,
    settings?.activityPlacement,
    settings?.simpleLayout,
  ]);
  useEffect(() => {
    if (!state) return;
    const bar = document.querySelector(".tab-strip");
    if (!bar) return;
    const wheel = (e) => {
      if (e.altKey) {
        e.preventDefault();
        act("cycle-tab", e.deltaY > 0 ? 1 : -1);
      }
    };
    bar.addEventListener("wheel", wheel, { passive: false });
    return () => bar.removeEventListener("wheel", wheel);
  }, [!!state, floating]);
  const activities = activeIslandPlacement(settings);
  const externalActivity = useSystemActivity(
    desktop &&
      !!settings?.systemActivities &&
      settings.notchWidgets?.includes("media") &&
      settings.notchContent === "live" &&
      activities !== "off" &&
      !tab?.private &&
      !state?.managed &&
      !state?.tor?.enabled,
    act,
  );
  useEffect(() => {
    if (!mobile || !settings) return;
    const requestAI = () => openAI();
    const showFocus = () => setPanel("focus");
    window.addEventListener("siam-activity-ai", requestAI);
    window.addEventListener("siam-activity-focus", showFocus);
    return () => {
      window.removeEventListener("siam-activity-ai", requestAI);
      window.removeEventListener("siam-activity-focus", showFocus);
    };
  }, [settings?.aiService, tab?.id, tab?.private, state?.tor?.enabled]);
  if (!state || !tab)
    return (
      <div className="loading-screen">
        siam<span>Preparando tu espacio…</span>
      </div>
    );
  const navigate = async (input) => {
    const result = await act("navigate", input);
    if (result) {
      setQuery("");
      setPanel(null);
    }
  };
  const updateSettings = (patch) => act("settings", patch);
  const homeLinks = [
    ...shortcuts.flatMap((item) => {
      const key = "https://" + item.host;
      if (settings.hiddenDefaultLinks?.includes(key)) return [];
      const edit = settings.shortcutEdits?.[key];
      return [
        {
          ...item,
          ...edit,
          key,
          defaultKey: key,
          url: edit?.url || key,
          host: edit ? new URL(edit.url).hostname : item.host,
          brand: edit ? null : item.brand,
        },
      ];
    }),
    ...state.bookmarks
      .filter(
        (b) =>
          !settings.hiddenHomeBookmarks?.includes(b.id) &&
          (!settings.dialFolder || b.folder === settings.dialFolder),
      )
      .slice(0, 24)
      .map((b) => ({
        ...b,
        key: b.id,
        host: new URL(b.url).hostname,
        icon: Bookmark,
        color: "custom",
      })),
  ];
  const openMedia = (mode) => {
    setMediaEntry(mode);
    setPanel("media");
  };
  const newShortcut = () => {
    setEditingShortcut(null);
    setBookmarkTitle("");
    setBookmarkUrl("");
    setBookmarkFolder("");
    setBookmarkForm(true);
  };
  const editShortcut = (link) => {
    setEditingShortcut(link);
    setBookmarkTitle(link.title);
    setBookmarkUrl(link.url);
    setBookmarkFolder(link.folder || "");
    setBookmarkForm(true);
  };
  const removeShortcut = async (link) => {
    const result = link.defaultKey
      ? await updateSettings({
          hiddenDefaultLinks: [...settings.hiddenDefaultLinks, link.defaultKey],
        })
      : await updateSettings({ hiddenHomeBookmarks: [...settings.hiddenHomeBookmarks, link.id] });
    if (result) setToast("Acceso quitado.");
  };
  async function openAI(service = settings?.aiService) {
    if (!tab || tab.private || state.tor?.enabled) {
      setToast("La ayuda con IA está disponible en las pestañas normales fuera de Tor.");
      return;
    }
    const [, url] = Object.hasOwn(AI_SERVICES, service) ? AI_SERVICES[service] : AI_SERVICES.molly;
    if (!url) {
      setPanel(mobile ? "ai-providers" : "molly");
      return;
    }
    if (await act("new-tab")) await navigate(url);
  }
  const island = (position) => (
    <ActivityIsland
      launch={navigate}
      position={position}
      paired={activities === "both"}
      expanded={expandedActivity === position}
      onToggle={() => setExpandedActivity((current) => (current === position ? "" : position))}
      onDismiss={closeActivity}
      state={state}
      act={act}
      open={(name) => (name === "media" ? openMedia("convert") : openPanel(name))}
      askAI={
        !state.tor?.enabled && (activities !== "both" || position === "top")
          ? () => {
              closeActivity();
              openAI();
            }
          : null
      }
      clock={clock}
      music={music}
      external={externalActivity}
    />
  );

  const openPanel = (name) => {
    if (name.startsWith("personalize:")) {
      setCustomizePage(name.slice(12));
      setPanel("personalize");
      return;
    }
    if (name === "personalize") setCustomizePage("root");
    if (name.startsWith("settings:")) {
      setSettingsPage(name.slice(9));
      setPanel("settings");
    } else {
      if (name === "settings") setSettingsPage("overview");
      setPanel(panel === name ? null : name);
    }
  };
  const engines = {
    ...searchEngines,
    ...Object.fromEntries(settings.customSearchEngines.map((e) => [e.id, e])),
  };
  const groupedTabs = [...state.tabs].sort(
    (a, b) =>
      Number(!!b.pinned) - Number(!!a.pinned) ||
      (settings.groupTabs ? tabGroup(a).localeCompare(tabGroup(b)) : 0),
  );
  const blocked = tab.private
    ? tab.blocked || 0
    : state.tabs.reduce((sum, t) => sum + (t.private ? 0 : t.blocked || 0), 0);
  const bookmarked = state.bookmarks.some((b) => b.url === tab.url);
  const folders = [...new Set(state.bookmarks.map((b) => b.folder).filter(Boolean))].sort();
  const matchingBookmarks = state.bookmarks.filter(
    (b) =>
      (!folderFilter || b.folder === folderFilter) &&
      `${b.title} ${b.url} ${b.folder || ""}`
        .toLocaleLowerCase()
        .includes(bookmarkSearch.toLocaleLowerCase()),
  );
  const matchingHistory = (state.history || []).filter((h) =>
    `${h.title} ${h.url}`.toLocaleLowerCase().includes(historySearch.toLocaleLowerCase()),
  );
  async function sendMessage(e) {
    e?.preventDefault();
    const text = assistantInput.trim();
    if (!text || busy) return;
    if (text.startsWith("{")) {
      try {
        const proposal = JSON.parse(text);
        const result = await act("propose-action", proposal);
        if (result) setAssistantInput("");
      } catch {
        setToast("Propuesta JSON inválida.");
      }
      return;
    }
    setAssistantInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    let reply;
    const normalized = text.toLowerCase();
    if (/^(tema |cambia (el )?tema a )/.test(normalized)) {
      const theme = themes.find((t) => normalized.includes(t.name.toLowerCase()));
      if (theme) {
        await updateSettings({ theme: theme.id });
        reply = `Listo. Tu espacio ahora usa el tema ${theme.name}.`;
      } else reply = "Puedes elegir: tema Claro, tema Anochecer, tema Bosque o tema Duna.";
    } else if (normalized === "modo ligero" || normalized === "modo equilibrado") {
      await updateSettings({
        mode: normalized === "modo ligero" ? "minimal" : "balanced",
      });
      reply = `Activé el ${normalized}.`;
    } else if (normalized === "nueva pestaña privada") {
      const opened = await act("new-tab", { private: true });
      reply = opened
        ? "Abrí una pestaña privada. Sus datos web se eliminarán al cerrarla."
        : "No se pudo abrir una sesión privada. Usa la aplicación de Siam para Windows o Android.";
    } else if (normalized === "interfaz compacta" || normalized === "interfaz amplia") {
      await updateSettings({ compact: normalized === "interfaz compacta" });
      reply = "Actualicé la densidad de la interfaz.";
    } else {
      if (!desktop || !settings.assistantEnabled)
        reply =
          "Los comandos de personalización funcionan sin IA. Para conversar con un modelo, abre la aplicación de escritorio y conecta Ollama en Ajustes → Asistente local.";
      else {
        setBusy(true);
        try {
          reply = await invoke("assistant", text);
        } catch (error) {
          reply = `No pude conectar con Ollama. Comprueba que está iniciado y que el modelo ${settings.model} está instalado. ${error.message}`;
        }
        setBusy(false);
      }
    }
    setMessages((m) => [...m, { role: "assistant", text: reply }]);
  }
  function exportSettings() {
    const blob = new Blob([JSON.stringify({ settings, bookmarks: state.bookmarks }, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "siam-preferencias.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  if (floating === "sleep") return null;
  if (floating)
    return tab.private || state.managed || state.tor?.enabled ? (
      <div>Isla pausada</div>
    ) : (
      <FloatingBoard {...{ state, act, clock, navigate }} open={openPanel} />
    );
  return (
    <div
      className={`app dashboard-ui ${sidebarOpen ? "sidebar-open" : ""} ${settings.compact ? "compact" : ""} layout-${settings.tabLayout} ${settings.minimalUI ? "minimal-ui" : ""} mode-${settings.tabMode} sidebar-${settings.sidebarPosition} address-${settings.addressPosition} tabside-${settings.tabSide} ${settings.tabsBottom ? "tabs-bottom" : ""} ${settings.focusTabs ? "focus-tabs" : ""} ${settings.glassChrome ? "glass-chrome" : ""} edition-${settings.edition} transition-${settings.transitionStyle}`}
      data-column={settings.sidebarMode}
      data-island-finish={settings.islandFinish}
      data-island-type={settings.islandTypeface}
      data-icon-weight={settings.iconWeight}
      data-motion={settings.animations && !settings.reduceEffects ? "on" : "off"}
      data-presentation={settings.toolbarPresentation}
      data-simple={settings.simpleLayout}
      data-activity={tab.private ? "off" : activities}
      data-activity-reserve={desktop && tab.url !== "bruma://inicio"}
      data-on-start={tab.url === "bruma://inicio"}
      data-native={mobile ? "android" : desktop ? "desktop" : "web"}
      data-home-readability={settings.homeReadability}
      data-nav-bottom={
        settings.toolbarPresentation === "dock" ||
        (settings.toolbarPresentation !== "notch" && settings.addressPosition === "bottom")
      }
      data-home-surface={
        surfaceMode(settings, "page") !== "theme" || settings.wallpaper !== "none"
          ? "custom"
          : "plain"
      }
      data-effects={settings.reduceEffects ? "reduced" : "full"}
      {...surfaceAttributes(settings)}
      style={{
        ...userAppearance,
        cursor: settings.customCursor
          ? `url("${settings.customCursor}") 0 0, auto`
          : settings.cursor,
        "--siam-cursor": settings.customCursor
          ? `url("${settings.customCursor}") 0 0, auto`
          : settings.cursor,
        fontFamily: settings.customFont ? "SiamCustom, sans-serif" : undefined,
        "--siam-radius": `${settings.cornerRadius}px`,
        "--siam-tab-height": `${settings.tabHeight}px`,
        "--siam-tab-width": `${settings.tabWidth}px`,
      }}
      onPointerDown={(e) => {
        if (settings.gestures && e.button === 2) gesture.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const start = gesture.current;
        gesture.current = null;
        if (!start || e.button !== 2) return;
        const dx = e.clientX - start.x,
          dy = e.clientY - start.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 70) return;
        if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? "back" : "forward");
        else if (dy > 0) act("close-tab", state.activeId);
      }}
      onContextMenu={(e) => {
        if (settings.gestures) e.preventDefault();
      }}
    >
      <TypeStyles settings={settings} />
      <SurfaceLayer target="global" settings={settings} />
      {settings.customFont && (
        <style>{`@font-face {font-family: SiamCustom; src: url("${settings.customFont}"); font-display: swap;}`}</style>
      )}
      {welcome && (
        <div className="siam-welcome" aria-hidden="true">
          <strong>
            <Brand variant={settings.brandVariant} customIcon={settings.customAppIcon} />
            siam
          </strong>
        </div>
      )}
      {settings.tabLayout !== "vertical" && (!settings.simpleLayout || sidebarOpen) && (
        <WorkspaceSidebar
          state={state}
          active={panel}
          privateMode={tab.private}
          notify={setToast}
          act={act}
          open={(id) => {
            setSidebarOpen(false);
            openPanel(id);
          }}
          navigate={(url) => {
            setSidebarOpen(false);
            navigate(url);
          }}
          addBookmark={(folder) => {
            setSidebarOpen(false);
            setEditingShortcut(null);
            setBookmarkTitle("");
            setBookmarkUrl("");
            setBookmarkFolder(folder);
            setBookmarkForm(true);
          }}
        />
      )}
      {settings.sidebar.length > 0 && (
        <aside className="siam-sidebar" aria-label="Accesos laterales">
          <button aria-label="Personalizar barra lateral" onClick={() => openPanel("settings")}>
            <SlidersHorizontal size={17} />
          </button>
          {services
            .filter(([id]) => settings.sidebar.includes(id))
            .map(([id, name, url, mark]) => (
              <button
                key={id}
                aria-label={`Abrir ${name}`}
                title={name}
                onClick={async () => {
                  const previous = state.activeId;
                  await act("new-tab");
                  const result = await act("navigate", url);
                  if (result && desktop && settings.sidebarSplit) await act("split", previous);
                  setPanel(null);
                }}
              >
                {faviconFor(state, url) ? (
                  <SiteIcon value={faviconFor(state, url)} size={20} />
                ) : [
                    "whatsapp",
                    "telegram",
                    "discord",
                    "messenger",
                    "instagram",
                    "x",
                    "tiktok",
                    "spotify",
                    "deezer",
                    "youtube",
                    "gemini",
                  ].includes(id) ? (
                  <img src={`./icons/service-${id}.svg`} width="20" height="20" alt="" />
                ) : (
                  <SiteIcon value={faviconFor(state, url)} size={20} />
                )}
              </button>
            ))}
        </aside>
      )}
      <audio
        ref={music.audio}
        loop
        preload="metadata"
        data-testid="ambient-audio"
        onError={() => {
          if (music.ready) setToast("No se pudo decodificar la pista de audio.");
        }}
      />
      {sidebarOpen && (
        <button
          className="sidebar-dismiss"
          aria-label="Cerrar pestañas laterales"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className="main-shell">
        {!tab.private && ["top", "both"].includes(activities) && island("top")}
        {!tab.private && activities === "side" && island("side")}
        <SharingBanner sharing={state.sharing} act={act} />
        <header className="browser-chrome">
          <div
            className="tab-strip"
            onClick={(e) => {
              if (e.target.closest(".tab-select")) setSidebarOpen(false);
            }}
          >
            <SurfaceLayer
              target={settings.tabLayout === "vertical" ? "sidebar" : "chrome"}
              settings={settings}
            />
            {settings.tabLayout === "vertical" && (
              <>
                <button
                  className="workspace-switch"
                  aria-label={`${state.identity?.name || "Personal"} · Gestionar espacios`}
                  onClick={() => {
                    setSidebarOpen(false);
                    openPanel("workspaces");
                  }}
                >
                  <span className="workspace-avatar">
                    {settings.profilePhoto ? (
                      <img src={settings.profilePhoto} width="26" height="26" alt="" />
                    ) : (
                      <UserRound size={15} />
                    )}
                  </span>
                  <span>{state.identity?.name || "Personal"}</span>
                  <ChevronDown size={13} />
                </button>
                {(state.bookmarks.length > 0 ||
                  shortcuts.some(
                    (s) => !settings.hiddenDefaultLinks?.includes(`https://${s.host}`),
                  )) && (
                  <nav className="sidebar-favorites" aria-label="Accesos rápidos">
                    {[
                      ...state.bookmarks.map((b) => ({ ...b, favicon: faviconFor(state, b.url) })),
                      ...shortcuts
                        .filter((s) => !settings.hiddenDefaultLinks?.includes(`https://${s.host}`))
                        .map((s) => ({ ...s, url: `https://${s.host}` })),
                    ]
                      .filter((s, i, all) => all.findIndex((other) => other.url === s.url) === i)
                      .slice(0, 6)
                      .map((s) => (
                        <button
                          key={s.url}
                          aria-label={`Ir a ${s.title}`}
                          title={s.title}
                          onClick={() => {
                            navigate(s.url);
                            setSidebarOpen(false);
                          }}
                        >
                          {s.brand && !faviconFor(state, s.url) ? (
                            <img src={`./icons/${s.brand}.svg`} width="20" height="20" alt="" />
                          ) : (
                            <SiteIcon value={faviconFor(state, s.url) || s.favicon} size={20} />
                          )}
                        </button>
                      ))}
                    <button
                      aria-label="Organizar accesos rápidos"
                      title="Organizar accesos rápidos"
                      onClick={() => {
                        setSidebarOpen(false);
                        openPanel("bookmarks");
                      }}
                    >
                      <Bookmark size={17} />
                    </button>
                  </nav>
                )}
              </>
            )}
            <button className="chrome-brand" aria-label="Inicio" onClick={() => act("home")}>
              <Brand variant={settings.brandVariant} customIcon={settings.customAppIcon} />
            </button>
            <TabsView
              tabs={groupedTabs}
              activeId={state.activeId}
              settings={settings}
              act={act}
              clock={clock}
            />
            <button
              className="new-tab-button"
              aria-label="Nueva pestaña"
              title="Nueva pestaña"
              onClick={() => {
                act("new-tab");
                setSidebarOpen(false);
              }}
            >
              <Plus size={16} />
              <span>Nueva pestaña</span>
            </button>
            {settings.tabLayout === "vertical" && (
              <UtilityRail
                active={panel}
                open={(id) => {
                  setSidebarOpen(false);
                  openPanel(id);
                }}
              />
            )}
          </div>
          <div
            className="address-row"
            role="navigation"
            aria-label={
              settings.toolbarPresentation === "notch"
                ? "Isla de navegación"
                : settings.toolbarPresentation === "dock"
                  ? "Dock de navegación"
                  : "Barra de navegación"
            }
          >
            <SurfaceLayer target="chrome" settings={settings} />
            {settings.tabLayout !== "vertical" && (
              <button
                className="workspace-mobile-toggle icon-button"
                aria-label={sidebarOpen ? "Ocultar colecciones" : "Mostrar colecciones"}
                aria-expanded={sidebarOpen}
                onClick={() => {
                  if (!settings.simpleLayout && settings.sidebarMode === "edge" && innerWidth > 700)
                    updateSettings({ sidebarMode: "full" });
                  else setSidebarOpen(!sidebarOpen);
                }}
              >
                <PanelLeft size={18} />
              </button>
            )}
            {settings.tabLayout === "vertical" && (
              <button
                className="sidebar-toggle icon-button"
                aria-label={sidebarOpen ? "Ocultar pestañas" : "Mostrar pestañas"}
                aria-expanded={sidebarOpen}
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                <PanelLeft size={17} />
              </button>
            )}
            <IconButton
              icon={ArrowLeft}
              label="Atrás"
              disabled={!tab.canBack}
              onClick={() => act("back")}
            />
            <IconButton
              icon={ArrowRight}
              label="Adelante"
              disabled={!tab.canForward}
              onClick={() => act("forward")}
            />
            <IconButton icon={RotateCw} label="Recargar" onClick={() => act("reload")} />
            <form
              className="address-field"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(address);
              }}
            >
              <span className="address-icon">
                {tab.private ? <EyeOff size={14} /> : <Search size={14} />}
              </span>
              <input
                ref={addressRef}
                aria-label="Dirección web"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Buscar o escribir una dirección"
                spellCheck="false"
              />
              <span className="address-shortcut">
                Ctrl {settings.shortcuts.address.toUpperCase()}
              </span>
              <IconButton
                icon={Bookmark}
                label={bookmarked ? "Quitar marcador" : "Guardar marcador"}
                active={bookmarked}
                onClick={() =>
                  bookmarked
                    ? act("remove-bookmark", state.bookmarks.find((b) => b.url === tab.url).id)
                    : act("bookmark")
                }
              />
            </form>
            <IconButton
              className="ai-toolbar"
              icon={Sparkles}
              label={"IA · " + (AI_SERVICES[settings.aiService] || AI_SERVICES.molly)[0]}
              onClick={() => openAI()}
            />
            <button
              className="mobile-tab-switch icon-button"
              aria-label={
                state.tabs.length === 1 ? "Ver 1 pestaña" : `Ver ${state.tabs.length} pestañas`
              }
              onClick={() => openPanel("tabs")}
            >
              <span>{state.tabs.length}</span>
            </button>
            {settings.toolbarPresentation === "notch" && activities === "off" && !tab.private && (
              <button
                className="island-status"
                aria-label="Abrir concentración desde la isla"
                onClick={() => openPanel("focus")}
              >
                {state.organizer?.focus?.deadline > clock.getTime() ? (
                  <>
                    <Clock3 size={13} />
                    {Math.ceil((state.organizer.focus.deadline - clock.getTime()) / 60000)} min
                  </>
                ) : (
                  clock.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })
                )}
              </button>
            )}
            <IconButton
              icon={ShieldCheck}
              label="Protección de privacidad"
              active={(desktop || mobile) && settings.blockTrackers}
              onClick={() => openPanel("privacy")}
            />
            <button
              className={`vpn-button ${state.vpn?.status === "connected" && state.vpn.verifiedUntil > clock.getTime() ? "connected" : ""}`}
              aria-label="VPN gratuita"
              onClick={() => openPanel("vpn")}
            >
              <LockKeyhole size={14} />
              <span>VPN</span>
            </button>
            <IconButton
              icon={Puzzle}
              label="Gestionar extensiones"
              onClick={() => openPanel("extensions")}
            />
            <IconButton
              icon={MoreHorizontal}
              label="Opciones del navegador"
              active={panel === "menu"}
              onClick={() => openPanel("menu")}
            />
          </div>
        </header>
        <main className="content" ref={contentRef}>
          {state.splitIds ? (
            <div className={`split-surface ${state.splitIds.length > 2 ? "mosaic-grid" : ""}`}>
              {state.splitIds.map((id) => {
                const t = state.tabs.find((t) => t.id === id);
                return (
                  <section
                    key={id}
                    className={`split-pane ${id === state.activeId ? "focused" : ""}`}
                    aria-label={`Panel ${t?.title}`}
                  >
                    <button
                      className="split-heading"
                      onClick={() => act("activate", id)}
                      aria-pressed={id === state.activeId}
                    >
                      {t?.private ? "Privada · " : ""}
                      {t?.title}
                    </button>
                    {(t?.url === "bruma://inicio" || t?.error) && (
                      <p>{t?.error || "Selecciona este panel y escribe una dirección."}</p>
                    )}
                  </section>
                );
              })}
            </div>
          ) : tab.url === "bruma://inicio" ? (
            <div
              className={`home wallpaper-${settings.wallpaper} dial-${settings.dialSize}`}
              style={
                settings.wallpaper === "image" &&
                settings.wallpaperImage &&
                surfaceMode(settings, "page") === "theme"
                  ? {
                      backgroundImage: `linear-gradient(var(--wallpaper-veil), var(--wallpaper-veil)), url("${settings.wallpaperImage}")`,
                    }
                  : undefined
              }
            >
              <SurfaceLayer target="page" settings={settings} />
              {settings.wallpaper === "shader" && surfaceMode(settings, "page") === "theme" && (
                <ShaderSurface
                  source={settings.shaderSource}
                  speed={settings.shaderSpeed}
                  animate={settings.animations && !settings.reduceEffects}
                />
              )}
              <div className="home-workspace">
                <span>{state.identity?.name || "Inicio"}</span>
                <span>
                  {clock.toLocaleDateString("es", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </span>
              </div>
              <div className="home-center">
                <div className="home-identity">
                  <div className="home-brand" aria-hidden="true">
                    <Brand variant={settings.brandVariant} customIcon={settings.customAppIcon} />
                  </div>
                  <div>
                    <h1 className="sr-only">siam</h1>
                  </div>
                </div>
                {tab.private && (
                  <span className="private-label">
                    <EyeOff size={15} /> Navegación privada · La sesión se elimina al cerrar
                  </span>
                )}
                <form
                  className="search-box"
                  onSubmit={(e) => {
                    e.preventDefault();
                    navigate(query);
                  }}
                >
                  <SurfaceLayer target="search" settings={settings} />
                  <select
                    aria-label="Buscador"
                    value={settings.searchEngine || "duckduckgo"}
                    disabled={state.managed?.locked.includes("searchEngine")}
                    onChange={(e) => updateSettings({ searchEngine: e.target.value })}
                  >
                    {Object.entries(engines).map(([id, engine]) => (
                      <option key={id} value={id}>
                        {engine.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Buscar en Internet"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar en la web"
                    autoComplete="off"
                  />
                  <button aria-label="Buscar" type="submit">
                    <ArrowRight size={19} />
                  </button>
                </form>
                {!tab.private &&
                  settings.shortcutsMode !== "hide" &&
                  (homeLinks.length > 0 || settings.shortcutsMode === "show") && (
                    <section className="shortcuts-section" aria-label="Accesos favoritos">
                      <div className="favorites-heading">
                        <span>Accesos rápidos</span>
                        <button onClick={newShortcut}>
                          <Plus size={16} />
                          Añadir
                        </button>
                      </div>
                      <div className="shortcuts">
                        {homeLinks.map((link) => (
                          <HomeShortcut
                            key={link.key}
                            shortcut={link}
                            navigate={navigate}
                            edit={editShortcut}
                            remove={removeShortcut}
                          >
                            <span className={"shortcut-icon " + link.color}>
                              {link.brand && !faviconFor(state, link.url) ? (
                                <img
                                  className="original-site-mark"
                                  src={"./icons/" + link.brand + ".svg"}
                                  width="28"
                                  height="28"
                                  alt=""
                                />
                              ) : (
                                <SiteIcon
                                  value={faviconFor(state, link.url)}
                                  size={22}
                                  fallback={link.icon}
                                />
                              )}
                            </span>
                            <strong>{link.title}</strong>
                          </HomeShortcut>
                        ))}
                      </div>
                    </section>
                  )}
                {!tab.private && (
                  <div className="home-customize-actions">
                    <button
                      onClick={() => openPanel("personalize:cards")}
                      aria-label="Widgets de inicio"
                    >
                      <LayoutGrid size={16} />
                      Widgets
                    </button>
                    <PulseControls state={state} act={act} />
                    <Universe state={state} act={act} navigate={navigate} />
                    <button onClick={() => openPanel("personalize")}>
                      <SlidersHorizontal size={16} />
                      Personalizar
                    </button>
                    {(settings.shortcutsMode === "hide" || !homeLinks.length) && (
                      <button onClick={newShortcut}>
                        <Plus size={16} />
                        Añadir acceso
                      </button>
                    )}
                  </div>
                )}
                {!tab.private && (
                  <HomePulse act={act} state={state} clock={clock} open={openPanel} />
                )}
                <HomeDashboard
                  state={state}
                  act={act}
                  navigate={navigate}
                  open={openPanel}
                  clock={clock}
                  privateMode={tab.private}
                />
                <div className="home-hint">
                  <kbd>Ctrl / ⌘ + {settings.shortcuts.address.toUpperCase()}</kbd>
                  <span>Buscar o abrir una dirección</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="web-placeholder">
              <Globe2 size={44} />
              <h2>
                {desktop
                  ? tab.error
                    ? "Esta página no está disponible"
                    : "Cargando tu destino…"
                  : "Tu destino está listo"}
              </h2>
              <p>
                {tab.error ||
                  (desktop
                    ? tab.url
                    : mobile
                      ? "Tu página se abre dentro de Siam. Puedes volver al inicio cuando quieras."
                      : "La navegación real se ejecuta en la aplicación de escritorio, con pestañas aisladas sobre Chromium.")}
              </p>
              {mobile ? (
                <button className="primary-button" onClick={() => navigate(tab.url)}>
                  Continuar en Siam <ExternalLink size={15} />
                </button>
              ) : (
                !desktop && (
                  <>
                    <code>{tab.url}</code>
                    <p>
                      Inicia Siam en tu equipo con <code>npm start</code>.
                    </p>
                    <a href={tab.url} target="_blank" rel="noreferrer" className="primary-button">
                      Abrir en el navegador actual <ExternalLink size={15} />
                    </a>
                  </>
                )
              )}
              {desktop && tab.error && (
                <button className="primary-button" onClick={() => act("reload")}>
                  Reintentar
                </button>
              )}
              <button className="text-button" onClick={() => act("home")}>
                Volver a inicio
              </button>
            </div>
          )}
        </main>
        {!tab.private && ["bottom", "both"].includes(activities) && island("bottom")}
      </div>
      {music.playing && activities === "off" && (
        <button className="music-mini" aria-label="Pausar música de fondo" onClick={music.toggle}>
          ♫ Pausar música
        </button>
      )}
      {panel && (
        <div
          className={`panel-backdrop ${panel === "menu" ? "menu-backdrop" : ""}`}
          onClick={() => setPanel(null)}
        >
          <section
            className={`drawer ${["calendar", "weather", "notes"].includes(panel) ? "planner-drawer full-planner" : ""} ${panel === "setup" ? "setup-drawer" : ""} ${panel === "assistant" ? "assistant-drawer" : ""} ${panel === "menu" ? "menu-drawer" : ""} ${panel === "media" ? "media-drawer" : ""} ${panel === "research" ? "research-drawer" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={
              panel === "setup"
                ? "Configurar mi navegador"
                : panel === "settings"
                  ? "Ajustes"
                  : panel === "research"
                    ? "Investigación"
                    : panel
            }
            onClick={(e) => e.stopPropagation()}
          >
            <SurfaceLayer target="menu" settings={settings} />
            <div className="drawer-header">
              <span className="drawer-label">
                {panel === "menu" ? "siam" : panel === "settings" ? "Preferencias" : "siam"}
              </span>
              <IconButton icon={X} label="Cerrar panel" onClick={() => setPanel(null)} />
            </div>
            {panel === "ai-providers" && (
              <>
                <h2>Pedir ayuda a la IA</h2>
                <p className="drawer-intro">
                  Cada servicio se abre en una pestaña sin adjuntar la página actual.
                </p>
                <div className="privacy-actions">
                  {Object.entries(AI_SERVICES)
                    .filter(([, [, url]]) => url)
                    .map(([id, [name]]) => (
                      <button key={id} className="secondary-button" onClick={() => openAI(id)}>
                        {name}
                      </button>
                    ))}
                </div>
              </>
            )}
            {panel === "molly" && (
              <Suspense fallback={<p>Cargando Molly…</p>}>
                <Molly state={state} tab={tab} act={act} notify={setToast} desktop={desktop} />
              </Suspense>
            )}
            {panel === "setup" && (
              <Suspense fallback={<p role="status">Cargando configuración…</p>}>
                <Setup
                  state={state}
                  act={act}
                  notify={setToast}
                  desktop={desktop}
                  open={openPanel}
                  close={() => setPanel(null)}
                />
              </Suspense>
            )}
            {panel === "import" && (
              <Suspense fallback={<p>Cargando importación…</p>}>
                <BrowserImport
                  state={state}
                  act={act}
                  notify={setToast}
                  open={openPanel}
                  desktop={desktop}
                />
              </Suspense>
            )}
            {panel === "tabs" &&
              (smallScreen ? (
                <MobileTabs
                  state={state}
                  act={act}
                  close={() => setPanel(null)}
                  navigate={navigate}
                />
              ) : (
                <TabsPanel
                  state={state}
                  act={act}
                  settings={settings}
                  update={updateSettings}
                  notify={setToast}
                />
              ))}
            {CONTROL_SECTIONS.some(([id]) => id === panel && id !== "tabs") && (
              <ControlCenter
                key={panel}
                section={panel}
                state={state}
                tab={tab}
                act={act}
                notify={setToast}
                onClose={() => setPanel(null)}
                desktop={desktop}
              />
            )}
            {panel === "research" && (
              <ResearchWorkspace
                state={state}
                tab={tab}
                act={act}
                notify={setToast}
                desktop={desktop}
              />
            )}
            {panel === "media" && (
              <MediaStudio
                key={mediaEntry}
                initialMode={mediaEntry}
                state={state}
                tab={tab}
                act={act}
                notify={setToast}
                desktop={desktop}
                dropAdvanced={mediaAdvanced}
              />
            )}
            {panel === "tools" && (
              <ToolsPanel
                onClose={() => setPanel(null)}
                tab={tab}
                tabs={state.tabs}
                state={state}
                act={act}
                notify={setToast}
                desktop={desktop}
              />
            )}
            {panel === "personalize" && (
              <Suspense fallback={<p role="status">Cargando personalización…</p>}>
                <QuickPersonalize
                  key={customizePage}
                  initialPage={customizePage}
                  navigate={navigate}
                  addShortcut={newShortcut}
                  desktop={desktop}
                  themes={themes}
                  settings={settings}
                  update={updateSettings}
                  open={openPanel}
                  notify={setToast}
                />
              </Suspense>
            )}
            {panel === "services" && (
              <Suspense fallback={<p role="status">Cargando servicios…</p>}>
                <ServiceCenter
                  open={openPanel}
                  navigate={navigate}
                  act={act}
                  notify={setToast}
                  desktop={desktop}
                  privateMode={tab.private}
                />
              </Suspense>
            )}
            {["habits", "dates", "focus"].includes(panel) && (
              <Suspense fallback={<p role="status">Cargando herramientas…</p>}>
                <LifePanel
                  kind={panel}
                  data={state.organizer}
                  act={act}
                  notify={setToast}
                  privateMode={tab.private}
                />
              </Suspense>
            )}
            {panel === "privacy-screen" && (
              <div className="privacy-screen">
                <ShieldCheck size={44} />
                <h2>Contenido oculto</h2>
                <p>
                  La ventana está cubierta. Esta pantalla no bloquea el dispositivo ni sustituye su
                  contraseña.
                </p>
                <button className="primary-button full" onClick={() => setPanel(null)}>
                  Volver a Siam
                </button>
                <button
                  className="secondary-button full"
                  onClick={async () => {
                    for (const t of state.tabs.filter((t) => t.private))
                      await act("close-tab", t.id);
                    await act("home");
                    setPanel(null);
                  }}
                >
                  Cerrar pestañas privadas y volver al inicio
                </button>
              </div>
            )}
            {PERSONAL_SECTIONS.some(([id]) => id === panel && id !== "tools") && (
              <OrganizerPanel
                onClose={() => setPanel(null)}
                key={panel}
                section={panel}
                organizer={state.organizer}
                act={act}
                notify={setToast}
                navigate={navigate}
                tab={tab}
                state={state}
                desktop={desktop}
              />
            )}
            {panel === "menu" && (
              <BrowserMenu
                collections={
                  smallScreen && settings.tabLayout !== "vertical"
                    ? () => {
                        setPanel(null);
                        setSidebarOpen(true);
                      }
                    : null
                }
                state={state}
                tab={tab}
                desktop={desktop}
                open={openPanel}
                act={act}
                close={() => setPanel(null)}
                version={brumaVersion}
              />
            )}
            {panel === "vpn" && mobile && (
              <>
                <h2>VPN de Android</h2>
                <p className="drawer-intro">
                  Usa el proveedor instalado en el teléfono. Android informa del transporte de red.
                  Esto no verifica la salida ni la dirección IP.
                </p>
                <p className="info-card" role="status">
                  {androidVPN}
                </p>
                {["vpn-status", "vpn-settings"].map((kind, i) => (
                  <button
                    key={kind}
                    className="secondary-button full"
                    disabled={vpnBusy || tab.private}
                    onClick={async () => {
                      setVpnBusy(true);
                      try {
                        const connected = await studioRequest(kind);
                        setAndroidVPN(
                          i
                            ? "Comprueba la red al volver."
                            : connected
                              ? "Android detectó una VPN activa en esta red."
                              : "Android no detectó una VPN activa en esta red.",
                        );
                      } catch {
                        setAndroidVPN("No se pudo consultar la red de Android.");
                      } finally {
                        setVpnBusy(false);
                      }
                    }}
                  >
                    {i ? "Ajustes de VPN" : "Comprobar red"}
                  </button>
                ))}
                {tab.private && <p>Abre una pestaña normal para consultar la red.</p>}
              </>
            )}
            {panel === "vpn" && !mobile && (
              <>
                <h2>VPN gratuita</h2>
                <p className="drawer-intro">
                  Conecta el equipo con el cliente oficial Cloudflare WARP. El indicador se activa
                  al verificar el túnel.
                </p>
                <div className="vpn-state" role="status">
                  <span
                    className={`connection-dot ${state.vpn?.status === "connected" && state.vpn.verifiedUntil > clock.getTime() ? "on" : ""}`}
                  />
                  <strong>
                    {vpnBusy
                      ? "Comprobando…"
                      : state.vpn?.status === "connected" &&
                          state.vpn.verifiedUntil > clock.getTime()
                        ? "Túnel verificado"
                        : state.vpn?.status === "connecting"
                          ? "Conectando…"
                          : "Sin túnel verificado"}
                  </strong>
                </div>
                <p className="fineprint">
                  {(state.vpn?.verifiedUntil > 0 && state.vpn.verifiedUntil <= clock.getTime()
                    ? "La verificación ha caducado. Vuelve a comprobar el túnel."
                    : state.vpn?.message) ||
                    "Instala WARP y completa su configuración inicial en la aplicación oficial."}
                </p>
                <button
                  className="secondary-button full"
                  disabled={!desktop || state.tor?.enabled || !!state.managed || vpnBusy}
                  onClick={async () => {
                    setVpnBusy(true);
                    await act("vpn", { action: "status" });
                    setVpnBusy(false);
                  }}
                >
                  Comprobar estado
                </button>
                <label className="consent-row">
                  <input
                    type="checkbox"
                    checked={vpnConsent}
                    onChange={(e) => setVpnConsent(e.target.checked)}
                  />
                  <span>
                    Permitir que Conectar y Desconectar cambien la conexión de todo el equipo.
                  </span>
                </label>
                <div className="button-pair">
                  {[
                    ["connect", "Conectar"],
                    ["disconnect", "Desconectar"],
                  ].map(([action, title]) => (
                    <button
                      key={action}
                      className={action === "connect" ? "primary-button" : "secondary-button"}
                      disabled={
                        !desktop || state.tor?.enabled || !!state.managed || vpnBusy || !vpnConsent
                      }
                      onClick={async () => {
                        setVpnBusy(true);
                        await act("vpn", { action, consent: vpnConsent });
                        setVpnBusy(false);
                      }}
                    >
                      {title}
                    </button>
                  ))}
                </div>
                <button
                  className="text-button"
                  disabled={!desktop || state.tor?.enabled || !!state.managed}
                  onClick={() => act("vpn-download")}
                >
                  Instalar WARP desde su web oficial <ExternalLink size={13} />
                </button>
                <p className="fineprint">
                  Siam controla el cliente oficial instalado, no incorpora una VPN propia. No acepta
                  sus términos ni modifica cuentas por ti. Comprobar estado consulta Cloudflare. La
                  verificación dura un minuto y no conserva tu IP. Si usas un proxy, la comprobación
                  puede no confirmar el túnel. En ventanas Tor y perfiles administrados estos
                  controles están desactivados.
                </p>
              </>
            )}
            {panel === "settings" && (
              <Suspense fallback={<p role="status">Cargando configuración…</p>}>
                <PreferencesScreen
                  initialPage={settingsPage}
                  state={state}
                  settings={settings}
                  updateSettings={updateSettings}
                  setPanel={setPanel}
                  openPanel={openPanel}
                  engines={engines}
                  themes={themes}
                  music={music}
                  setToast={setToast}
                  tab={tab}
                  act={act}
                  desktop={desktop}
                  exportSettings={exportSettings}
                />
              </Suspense>
            )}
            {panel === "privacy" && (
              <>
                <span className="drawer-emblem">
                  <ShieldCheck size={30} />
                </span>
                <h2>Protección</h2>
                <p className="drawer-intro">
                  {tab.private
                    ? "Estás en una sesión privada."
                    : "Consulta qué guarda Siam y controla los datos de este espacio."}
                </p>
                <div className="privacy-actions">
                  {(desktop || mobile) && (
                    <button
                      className="secondary-button"
                      onClick={async () => {
                        if (await act("new-tab", { private: true })) setPanel(null);
                      }}
                    >
                      <EyeOff size={17} aria-hidden="true" /> Nueva pestaña privada
                    </button>
                  )}
                  {desktop && state.site?.origin && (
                    <button className="secondary-button" onClick={() => openPanel("site")}>
                      <LockKeyhole size={16} aria-hidden="true" /> Permisos del sitio
                    </button>
                  )}
                  {desktop && !tab.private && (
                    <button className="secondary-button" onClick={() => openPanel("settings:data")}>
                      <Clock3 size={17} aria-hidden="true" /> Historial y sesiones
                    </button>
                  )}
                </div>
                {(desktop || mobile) && (
                  <Setting
                    title="Bloqueo de anuncios y rastreadores"
                    description={
                      desktop
                        ? "Filtra solicitudes y oculta anuncios con listas locales."
                        : "Filtra dominios de las listas locales cuando abres páginas."
                    }
                  >
                    <Toggle
                      value={settings.blockTrackers}
                      label="Bloqueo de anuncios y rastreadores"
                      onChange={(v) => updateSettings({ blockTrackers: v })}
                    />
                  </Setting>
                )}
                {[
                  [
                    "cleanLinks",
                    "Limpiar enlaces",
                    "Quita identificadores de campaña al abrir enlaces desde Siam. Conserva firmas y códigos de acceso conocidos.",
                  ],
                  ...(desktop
                    ? [
                        [
                          "blockPings",
                          "Bloquear balizas",
                          "Frena solicitudes de tipo ping. Algunas estadísticas de sitios dejarán de funcionar.",
                        ],
                        [
                          "privacySignal",
                          "Global Privacy Control",
                          "Envía Sec-GPC para pedir que no se vendan ni compartan tus datos. Se omite en Tor.",
                        ],
                      ]
                    : []),
                ].map(([key, title, description]) => (
                  <Setting key={key} title={title} description={description}>
                    <Toggle
                      label={title}
                      value={key === "cleanLinks" ? settings[key] !== false : !!settings[key]}
                      onChange={(v) => updateSettings({ [key]: v })}
                    />
                  </Setting>
                ))}
                {desktop ? (
                  <div className="info-card">
                    <strong>{state.blocking?.name}</strong>
                    {state.blocking?.mode === "easyprivacy" ? (
                      <>
                        <p>
                          {state.blocking.ruleCount.toLocaleString("es")} reglas de red · versión{" "}
                          {state.blocking.version}
                        </p>
                        <p className="fineprint">
                          Copia incluida en esta versión de Siam. No se actualiza por red al
                          arrancar. Oculta elementos mediante CSS; no ejecuta scripts de las listas.
                        </p>
                      </>
                    ) : (
                      <p role="alert">
                        La lista completa no está disponible. Solo está activo el bloqueo básico de
                        respaldo.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="fineprint">
                    {mobile
                      ? "El menú de la página muestra su contador de dominios bloqueados."
                      : "Esta vista web no bloquea solicitudes del navegador anfitrión."}
                  </p>
                )}
                {desktop && state.site?.origin && (
                  <Setting
                    title="Desactivar bloqueo en este sitio"
                    description={`${state.site.origin}. Recarga las pestañas afectadas; el modo ligero sigue aplicándose.`}
                  >
                    <Toggle
                      label="Desactivar bloqueo en este sitio"
                      value={state.blocking?.excepted === true}
                      onChange={(disabled) =>
                        act("tracker-exception", { origin: state.site.origin, disabled })
                      }
                    />
                  </Setting>
                )}
                {desktop && (
                  <>
                    <p className="fineprint">
                      {tab.private
                        ? "Las excepciones de esta pestaña privada se eliminan al cerrarla y no heredan las del perfil."
                        : "Las excepciones normales se guardan por protocolo, dominio y puerto."}
                    </p>
                    {(state.blocking?.exceptions || []).length > 0 && (
                      <p className="fineprint">
                        Sitios exceptuados: {state.blocking.exceptions.join(", ")}
                      </p>
                    )}
                    <button
                      className="secondary-button full"
                      onClick={() => act("reset-tracker-exceptions")}
                    >
                      Restablecer bloqueo en todos los sitios
                    </button>
                  </>
                )}
                {desktop && (
                  <div className="info-card">
                    <strong>{blocked} solicitudes bloqueadas</strong>
                    <p>
                      {tab.private
                        ? "En esta pestaña privada."
                        : "En las pestañas normales abiertas de este espacio."}
                    </p>
                  </div>
                )}
                {(desktop || mobile) && (
                  <p className="fineprint">
                    {desktop
                      ? "Al cerrar una pestaña privada se descarta su almacenamiento temporal. Tu red y los sitios todavía pueden ver tu dirección IP."
                      : "Android aísla las páginas privadas en un proceso separado y programa la limpieza de sus datos al cerrarlas."}
                  </p>
                )}
                {desktop && <PrivacyStatus state={state} desktop={desktop} act={act} />}
                <h4>Datos de navegación</h4>
                {mobile && (
                  <p className="fineprint">
                    Para eliminar cookies y caché de sitios en Android, usa el menú de una página
                    web.
                  </p>
                )}
                <p className="drawer-intro">
                  {desktop
                    ? "Cierra las pestañas del espacio y elimina su historial, cookies, caché y almacenamiento web."
                    : "Cierra las pestañas de Siam y elimina el historial guardado en esta interfaz."}
                </p>
                <button className="danger-button" onClick={() => setPanel("clear-confirm")}>
                  <Trash2 size={16} />{" "}
                  {desktop ? "Borrar datos de navegación" : "Borrar historial de Siam"}
                </button>
              </>
            )}
            {panel === "clear-confirm" && (
              <>
                <h2>{desktop ? "¿Borrar los datos web?" : "¿Borrar el historial de Siam?"}</h2>
                <p className="drawer-intro">
                  {desktop
                    ? "Se cerrarán las pestañas y las sesiones de los sitios de este espacio. Se conservan los archivos descargados, marcadores y preferencias."
                    : "Se eliminará el historial local y se cerrarán las pestañas de la interfaz de Siam. Se conservan tus marcadores y preferencias."}
                </p>
                <button
                  className="danger-button"
                  onClick={async () => {
                    const result = await act("clear-data");
                    if (result) {
                      setPanel(null);
                      setToast(
                        desktop
                          ? "Datos web eliminados. Tu espacio está limpio."
                          : "Historial local de Siam eliminado.",
                      );
                    }
                  }}
                >
                  Sí, borrar datos y cerrar pestañas
                </button>
                <button className="secondary-button full" onClick={() => setPanel("privacy")}>
                  Cancelar
                </button>
              </>
            )}
            {panel === "modes" && (
              <>
                <h2>Rendimiento</h2>
                <p className="drawer-intro">Elige cuánto necesita cargar la web.</p>
                {[
                  {
                    id: "balanced",
                    icon: ShieldCheck,
                    title: "Equilibrado",
                    text: "Compatibilidad con las páginas modernas. JavaScript e imágenes habilitados.",
                  },
                  {
                    id: "minimal",
                    icon: Leaf,
                    title: "Ligero",
                    text: "JavaScript desactivado. Bloquea imágenes, fuentes y medios. Algunas páginas dejarán de funcionar.",
                  },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    className={`mode-option ${settings.mode === mode.id ? "chosen" : ""}`}
                    onClick={() => updateSettings({ mode: mode.id })}
                  >
                    <mode.icon size={25} />
                    <div>
                      <strong>{mode.title}</strong>
                      <p>{mode.text}</p>
                    </div>
                    {settings.mode === mode.id && <Check size={19} />}
                  </button>
                ))}
                <p className="fineprint">
                  Cambiar de modo vuelve a cargar las pestañas abiertas. La interfaz respeta la
                  preferencia de movimiento reducido de tu sistema.
                </p>
                <div className="info-card">
                  <LockKeyhole size={17} />
                  <strong>Un motor real, sin atajos</strong>
                  <p>
                    Esta versión usa Chromium a través de Electron. El modo Tor se abre desde Red.
                    Gecko y la gestión corporativa remota siguen pendientes.
                  </p>
                </div>
              </>
            )}
            {panel === "free-software-confirm" && (
              <>
                <h2>Activar Solo software libre</h2>
                <p>{FREE_SOFTWARE_NOTICE}</p>
                <p>
                  Las extensiones cargadas se desactivarán y las páginas abiertas se recargarán.
                  Guarda antes tus formularios.
                </p>
                <button
                  className="primary-button full"
                  onClick={async () => {
                    if (await updateSettings({ freeSoftwareOnly: true })) setPanel("settings");
                  }}
                >
                  Activar y recargar páginas
                </button>
                <button className="secondary-button full" onClick={() => setPanel("settings")}>
                  Cancelar
                </button>
              </>
            )}
            {panel === "bookmarks" && (
              <>
                <h2>Marcadores</h2>
                <p className="drawer-intro">Guardados en este equipo.</p>
                <button className="secondary-button full" onClick={() => setBookmarkForm(true)}>
                  <Plus size={16} /> Añadir marcador
                </button>
                <label className="field-label">
                  Buscar marcadores
                  <input
                    type="search"
                    value={bookmarkSearch}
                    onChange={(e) => setBookmarkSearch(e.target.value)}
                  />
                </label>
                <label className="field-label">
                  Filtrar carpeta
                  <select value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)}>
                    <option value="">Todas las carpetas</option>
                    {folders.map((folder) => (
                      <option key={folder} value={folder}>
                        {folder}
                      </option>
                    ))}
                  </select>
                </label>
                <datalist id="bookmark-folders">
                  {folders.map((folder) => (
                    <option key={folder} value={folder} />
                  ))}
                </datalist>
                <section aria-label="Accesos incluidos">
                  <h3>Accesos incluidos</h3>
                  <p className="fineprint">
                    Quita los que no uses del inicio y la columna. Se recuerda en este espacio.
                  </p>
                  <div className="bookmark-list">
                    {defaultLinks
                      .filter(
                        (link) =>
                          !settings.hiddenDefaultLinks?.includes(link.url) &&
                          `${link.title} ${link.url}`
                            .toLocaleLowerCase()
                            .includes(bookmarkSearch.toLocaleLowerCase()),
                      )
                      .map((link) => (
                        <div key={link.url} className="bookmark-entry">
                          <button onClick={() => navigate(link.url)}>
                            <span>
                              <strong>{link.title}</strong>
                              <small>{new URL(link.url).hostname}</small>
                            </span>
                          </button>
                          <IconButton
                            icon={Trash2}
                            label={`Quitar acceso incluido ${link.title}`}
                            onClick={() =>
                              updateSettings({
                                hiddenDefaultLinks: [
                                  ...(settings.hiddenDefaultLinks || []),
                                  link.url,
                                ],
                              })
                            }
                          />
                        </div>
                      ))}
                  </div>
                  <button
                    className="secondary-button full"
                    disabled={!settings.hiddenDefaultLinks?.length}
                    onClick={() => updateSettings({ hiddenDefaultLinks: [] })}
                  >
                    Restaurar accesos incluidos
                  </button>
                </section>
                <h3>Mis marcadores</h3>
                {!matchingBookmarks.length ? (
                  <div className="empty-state">
                    <Bookmark size={35} />
                    <h3>
                      {state.bookmarks.length
                        ? "No hay coincidencias"
                        : "Tu colección empieza aquí"}
                    </h3>
                    <p>Guarda una página con el icono de marcador en la barra de direcciones.</p>
                  </div>
                ) : (
                  <div className="bookmark-list">
                    {matchingBookmarks.map((b) => (
                      <div key={b.id} className="bookmark-entry">
                        <button onClick={() => navigate(b.url)}>
                          <SiteIcon value={faviconFor(state, b.url)} size={19} />
                          <span>
                            <strong>{b.title}</strong>
                            <small>{new URL(b.url).hostname}</small>
                          </span>
                        </button>
                        <IconButton
                          icon={ArrowUp}
                          label={`Subir ${b.title}`}
                          onClick={() => act("reorder-bookmark", { id: b.id, direction: "up" })}
                          disabled={state.bookmarks[0]?.id === b.id}
                        />
                        <IconButton
                          icon={ChevronDown}
                          label={`Bajar ${b.title}`}
                          onClick={() => act("reorder-bookmark", { id: b.id, direction: "down" })}
                          disabled={state.bookmarks.at(-1)?.id === b.id}
                        />
                        <label className="bookmark-folder">
                          Carpeta
                          <input
                            aria-label={`Carpeta de ${b.title}`}
                            list="bookmark-folders"
                            key={`${b.id}-${b.folder}`}
                            defaultValue={b.folder || ""}
                            maxLength={80}
                            onBlur={(e) => {
                              if (e.target.value !== (b.folder || ""))
                                act("move-bookmark", { id: b.id, folder: e.target.value });
                            }}
                          />
                        </label>
                        <IconButton
                          icon={Trash2}
                          label={`Eliminar ${b.title}`}
                          onClick={() => act("remove-bookmark", b.id)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {panel === "history" && (
              <>
                <h2>Historial</h2>
                <p className="drawer-intro">
                  {settings.historyDays
                    ? `Últimos ${settings.historyDays} días, hasta 2000 direcciones. Las pestañas privadas no se registran.`
                    : "El historial está desactivado. Puedes activarlo en Ajustes."}
                </p>
                <label className="field-label">
                  Buscar historial
                  <input
                    type="search"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                  />
                </label>
                <button className="secondary-button full" onClick={() => setPanel("settings")}>
                  Configurar historial
                </button>
                <button
                  className="danger-button"
                  disabled={!state.history?.length}
                  onClick={() => setPanel("history-confirm")}
                >
                  Borrar historial
                </button>
                <div className="bookmark-list">
                  {matchingHistory.slice(0, 100).map((h) => (
                    <div key={h.url}>
                      <button onClick={() => navigate(h.url)}>
                        <SiteIcon value={faviconFor(state, h.url)} size={18} />
                        <span>
                          <strong>{h.title}</strong>
                          <small>{h.url}</small>
                          <small>{new Date(h.visitedAt).toLocaleString("es")}</small>
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
                {!matchingHistory.length && <p>No hay visitas guardadas que coincidan.</p>}
                {matchingHistory.length > 100 && (
                  <p className="fineprint">
                    Se muestran las 100 visitas más recientes. Usa la búsqueda para encontrar otras.
                  </p>
                )}
              </>
            )}
            {panel === "history-confirm" && (
              <>
                <h2>¿Borrar el historial?</h2>
                <p>
                  Esta acción elimina las visitas guardadas. No cierra pestañas ni borra marcadores.
                </p>
                <button
                  className="danger-button"
                  onClick={async () => {
                    if (await act("clear-history")) setPanel("history");
                  }}
                >
                  Sí, borrar historial
                </button>
                <button className="secondary-button full" onClick={() => setPanel("history")}>
                  Cancelar
                </button>
              </>
            )}
            {panel === "downloads" && (
              <>
                <h2>Descargas</h2>
                <div className="download-tools">
                  <button onClick={() => openMedia("download")} disabled={!desktop}>
                    <Download size={21} />
                    Descargador
                  </button>
                  <button onClick={() => openMedia("convert")} disabled={!desktop}>
                    <Layers size={21} />
                    Convertidor
                  </button>
                </div>
                <label className="media-capture">
                  <input
                    type="checkbox"
                    checked={state.media?.capture === true}
                    disabled={
                      tab.private || state.tor?.enabled || state.managed?.downloads === false
                    }
                    onChange={(e) => act("media-capture", e.target.checked)}
                  />
                  <span>Convertir las próximas descargas antes de guardar</span>
                </label>
                <p className="drawer-intro">
                  Cada archivo requiere elegir dónde guardarlo. Siam nunca lo abre automáticamente.
                  El registro es temporal; los archivos permanecen en tu equipo, incluso los de
                  pestañas privadas.
                </p>
                <button className="secondary-button full" onClick={() => act("clear-downloads")}>
                  Limpiar descargas terminadas
                </button>
                {!(state.downloads || []).length && <p>No hay descargas en esta sesión.</p>}
                {(state.downloads || []).map((d) => (
                  <div className="info-card" key={d.id}>
                    <strong>{d.filename}</strong>
                    <p className="download-origin">
                      {new URL(d.url).origin}
                      {d.private ? " · Privada" : ""}
                    </p>
                    <p role="status">
                      {{
                        confirming: "Esperando confirmación",
                        progressing: "Descargando",
                        interrupted: "Interrumpida",
                        completed: "Completada",
                        ready: "Lista en el taller para convertir",
                        cancelled: "Cancelada",
                      }[d.status] || d.status}{" "}
                      · {Math.round(d.received / 1024)} KB
                      {d.total > 0 ? ` / ${Math.round(d.total / 1024)} KB` : ""}
                    </p>
                    {["confirming", "progressing", "interrupted"].includes(d.status) && (
                      <button
                        className="secondary-button"
                        onClick={() => act("cancel-download", d.id)}
                      >
                        Cancelar descarga
                      </button>
                    )}
                  </div>
                ))}
                <p className="fineprint">
                  Solo descargas HTTP/HTTPS. Máximo 3 confirmaciones simultáneas y 100 entradas por
                  sesión; limpia las terminadas para continuar.
                </p>
              </>
            )}
            {panel === "site" && (
              <>
                <h2>Permisos del sitio</h2>
                <p className="drawer-intro">{state.site?.origin}</p>
                <p>
                  Solo se conceden a la página principal. Los marcos incrustados y los permisos no
                  listados permanecen bloqueados. Cambiar un permiso recarga las pestañas afectadas.
                </p>
                {!state.site?.configurable && <p>Los permisos requieren HTTPS o un sitio local.</p>}
                {[
                  ["camera", "Cámara"],
                  ["microphone", "Micrófono"],
                  ["geolocation", "Ubicación"],
                  ["notifications", "Notificaciones"],
                ].map(([permission, label]) => (
                  <Setting
                    key={permission}
                    title={label}
                    description={
                      state.site?.permissions?.[permission]
                        ? "Permitido para este origen"
                        : "Bloqueado"
                    }
                  >
                    <Toggle
                      label={`Permitir ${label.toLocaleLowerCase()}`}
                      disabled={!state.site?.configurable}
                      value={state.site?.permissions?.[permission] === true}
                      onChange={(allow) =>
                        act("permission", { permission, allow, origin: state.site.origin })
                      }
                    />
                  </Setting>
                ))}
                <p className="fineprint">
                  {tab.private
                    ? "Los permisos de esta pestaña privada se eliminan al cerrarla."
                    : "Los permisos se guardan en este perfil. El sistema operativo puede solicitar autorización adicional."}
                </p>
                <button className="secondary-button full" onClick={() => act("reset-permissions")}>
                  Revocar todos los permisos
                </button>
                <h4>Certificados y contraseñas</h4>
                <p>
                  Se usa la validación TLS de Chromium y del sistema. No se permite ignorar
                  certificados inválidos. La bóveda local cifra las contraseñas y permite
                  rellenarlas en el origen HTTPS exacto, sin enviar el formulario.
                </p>
              </>
            )}
            {panel === "assistant" && (
              <>
                <span className="drawer-emblem">
                  <Sparkles size={29} />
                </span>
                <h2>Asistente</h2>
                <button className="secondary-button full" onClick={() => openPanel("molly")}>
                  Abrir Molly · chat, motores y biblioteca
                </button>
                <p className="drawer-intro">
                  Cambia ajustes con comandos o conecta tu modelo de Ollama desde Preferencias.
                </p>
                <div className="assistant-prompts">
                  {["Tema Bosque", "Modo ligero", "Nueva pestaña privada", "Interfaz compacta"].map(
                    (text) => (
                      <button key={text} onClick={() => setAssistantInput(text)}>
                        {text}
                        <ArrowUpRight size={13} />
                      </button>
                    ),
                  )}
                </div>
                <div className="messages" aria-live="polite">
                  {messages.map((m, i) => (
                    <div className={`message ${m.role}`} key={i}>
                      <small>{m.role === "user" ? "TÚ" : "BRUMA"}</small>
                      <p>{m.text}</p>
                    </div>
                  ))}
                  {busy && (
                    <div className="message">
                      <LoaderCircle className="spin" size={17} /> Consultando tu modelo local…
                    </div>
                  )}
                </div>
                {desktop && (
                  <>
                    <button
                      className="secondary-button full"
                      onClick={async () => {
                        const selection = await act("page-selection");
                        if (typeof selection === "string") setAssistantInput(selection);
                      }}
                    >
                      Preparar selección de la página
                    </button>
                    <p className="fineprint">
                      Revisa el texto antes de enviarlo. Las propuestas JSON admiten navigate (url,
                      requiere aprobación) y appearance (theme).
                    </p>
                    {(state.proposals || []).map((p) => (
                      <div className="info-card" key={p.id}>
                        <strong>Navegación propuesta</strong>
                        <p>{p.action.url}</p>
                        <button
                          className="secondary-button"
                          onClick={() => act("decide-action", { id: p.id, approve: true })}
                        >
                          Aprobar navegación
                        </button>
                        <button
                          className="secondary-button"
                          onClick={() => act("decide-action", { id: p.id, approve: false })}
                        >
                          Rechazar
                        </button>
                      </div>
                    ))}
                    <p className="fineprint">
                      {state.operations?.length || 0} operaciones en memoria. El registro no guarda
                      mensajes ni direcciones.
                    </p>
                  </>
                )}
                <form className="assistant-compose" onSubmit={sendMessage}>
                  <textarea
                    aria-label="Mensaje al asistente"
                    value={assistantInput}
                    onChange={(e) => setAssistantInput(e.target.value)}
                    placeholder="¿Qué cambiamos hoy?"
                    maxLength={12000}
                  />
                  <div>
                    <span>
                      <LockKeyhole size={12} />
                      {settings.assistantEnabled ? "Ollama local" : "Comandos sin conexión"}
                    </span>
                    <button
                      type="submit"
                      aria-label="Enviar mensaje"
                      disabled={busy || !assistantInput.trim()}
                    >
                      <ArrowUp size={18} />
                    </button>
                  </div>
                </form>
                <p className="fineprint">
                  Los comandos solo cambian ajustes conocidos. Las respuestas de IA no ejecutan
                  código ni acciones.
                </p>
              </>
            )}
            {panel === "network" && (
              <>
                <span className="drawer-emblem">
                  <Network size={28} />
                </span>
                <h2>Red y Tor</h2>
                <h3>Conexión Tor</h3>
                <p className="drawer-intro">
                  Abre una ventana temporal separada. Necesitas Tor instalado o un proxy Tor local.
                  Siam no incluye las defensas de huella digital de Tor Browser.
                </p>
                {state.tor?.enabled ? (
                  <>
                    <div className="info-card" role="status">
                      <strong>
                        {state.tor.status === "ready"
                          ? "Tor conectado"
                          : state.tor.status === "connecting"
                            ? `Conectando Tor · ${state.tor.progress}%`
                            : "Navegación bloqueada"}
                      </strong>
                      <p>{state.tor.message || "Esperando una salida Tor verificada."}</p>
                      {state.tor.verifiedAt && (
                        <p>Verificado: {new Date(state.tor.verifiedAt).toLocaleString("es")}</p>
                      )}
                    </div>
                    <button
                      className="primary-button full"
                      disabled={torBusy || state.tor.status === "connecting"}
                      onClick={async () => {
                        setTorBusy(true);
                        await act("connect-tor");
                        setTorBusy(false);
                      }}
                    >
                      Comprobar o reconectar Tor
                    </button>
                    <p className="fineprint">
                      La comprobación consulta check.torproject.org por el proxy. DNS del sistema y
                      Ollama están desactivados en esta ventana. Cierra la ventana para terminar la
                      sesión.
                    </p>
                  </>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setTorBusy(true);
                      await act("open-tor", { source: torSource, port: torPort });
                      setTorBusy(false);
                    }}
                  >
                    <label className="field-label">
                      Servicio Tor
                      <select
                        value={torSource}
                        onChange={(e) => {
                          setTorSource(e.target.value);
                          setTorPort(e.target.value === "managed" ? "9152" : "9050");
                        }}
                      >
                        <option value="managed">Iniciar Tor instalado</option>
                        <option value="external">Usar proxy Tor ya iniciado</option>
                      </select>
                    </label>
                    <label className="field-label">
                      Puerto SOCKS local
                      <input
                        type="number"
                        min="1"
                        max="65535"
                        required
                        value={torPort}
                        onChange={(e) => setTorPort(e.target.value)}
                      />
                    </label>
                    <button className="primary-button full" disabled={!desktop || torBusy}>
                      Abrir ventana Tor
                    </button>
                    <p className="fineprint">
                      Solo se admite 127.0.0.1. La ventana normal conserva su conexión habitual. Si
                      falta Tor, la nueva ventana explica cómo instalarlo y mantiene la navegación
                      bloqueada.
                    </p>
                  </form>
                )}
                <p className="drawer-intro">
                  Consulta las direcciones DNS de un dominio desde tu equipo.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setNetworkBusy(true);
                    setNetworkResult(null);
                    const result = await act("network", networkHost);
                    setNetworkResult(result);
                    setNetworkBusy(false);
                  }}
                >
                  <label className="field-label">
                    Dominio
                    <input
                      value={networkHost}
                      onChange={(e) => setNetworkHost(e.target.value)}
                      required
                      placeholder="example.com"
                    />
                  </label>
                  <button
                    className="primary-button full"
                    disabled={networkBusy || !desktop || state.tor?.enabled}
                  >
                    {networkBusy ? "Consultando…" : "Consultar DNS"}
                    <ArrowRight size={16} />
                  </button>
                </form>
                {!desktop && (
                  <div className="info-card">Disponible en la aplicación de escritorio.</div>
                )}
                {networkResult && (
                  <div className="network-results">
                    <h4>{networkResult.hostname}</h4>
                    {networkResult.addresses.map((a) => (
                      <div key={a.address}>
                        <span>IPv{a.family}</span>
                        <code>{a.address}</code>
                      </div>
                    ))}
                    <p className="fineprint">{networkResult.note}</p>
                  </div>
                )}
                <h4>Investigación conectable</h4>
                <p className="drawer-intro">
                  Las integraciones con Dymo, Snatch y servicios externos aún no están
                  implementadas. No se consulta ni se comparte información con esos servicios.
                </p>
              </>
            )}
            {panel === "terminal" && (
              <>
                <span className="drawer-emblem">
                  <Terminal size={29} />
                </span>
                <h2>Lector de terminal</h2>
                <p className="drawer-intro">
                  Un lector de terminal para personas y herramientas. Sin ejecutar JavaScript.
                </p>
                <div className="terminal-example">
                  <span>~/navegador</span>
                  <code>$ npm run terminal -- https://example.com</code>
                  <code>$ npm run terminal -- https://example.com --json</code>
                </div>
                <p className="drawer-intro">
                  Extrae el contenido principal y sus enlaces. La salida JSON permite conectarlo con
                  tus scripts y agentes.
                </p>
                <div className="info-card">
                  <strong>Simple por diseño</strong>
                  <p>
                    No representa aplicaciones que requieran JavaScript, no hereda las sesiones del
                    escritorio y no es un servidor MCP. Ejecuta estos comandos desde una terminal de
                    tu equipo.
                  </p>
                </div>
              </>
            )}
            {panel === "split" && (
              <>
                <h2>Vista dividida</h2>
                <p>
                  Selecciona la segunda pestaña. La barra de direcciones actúa sobre el panel
                  enfocado.
                </p>
                {state.tabs
                  .filter((t) => t.id !== state.activeId)
                  .map((t) => (
                    <button
                      key={t.id}
                      className="secondary-button full"
                      onClick={async () => {
                        if (await act("split-tab", t.id)) setPanel(null);
                      }}
                    >
                      {t.private ? "Privada · " : ""}
                      {t.title}
                    </button>
                  ))}
              </>
            )}
            {panel === "workspaces" && (
              <>
                <h2>Espacios</h2>
                <p className="drawer-intro">
                  Cada espacio de escritorio abre una ventana independiente con sus cookies,
                  historial, marcadores, permisos y preferencias. Las políticas administradas se
                  aplican a todos.
                </p>
                {!desktop && (
                  <p className="fineprint">
                    En la web se separan los datos de Siam. El aislamiento de cookies de los sitios
                    está disponible en escritorio.
                  </p>
                )}
                <>
                  <button
                    className="secondary-button full"
                    onClick={() => act("refresh-identities")}
                  >
                    Actualizar espacios
                  </button>
                  {(state.identities || []).map((i) => (
                    <div className="info-card" key={i.id}>
                      <strong>{i.name}</strong>
                      <p>
                        {i.id === state.identity?.id ? "Espacio actual" : "Perfil independiente"}
                      </p>
                      <button
                        className="secondary-button"
                        disabled={i.id === state.identity?.id}
                        onClick={() => act("open-identity", i.id)}
                      >
                        Abrir {i.name}
                      </button>
                    </div>
                  ))}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (
                        await act("create-identity", {
                          name: identityName,
                          theme: identityTheme,
                          sameAppearance,
                        })
                      )
                        setIdentityName("");
                    }}
                  >
                    <label className="field-label">
                      Nombre del espacio
                      <input
                        value={identityName}
                        onChange={(e) => setIdentityName(e.target.value)}
                        maxLength={80}
                        required
                      />
                    </label>
                    <label className="field-label">
                      Tema inicial
                      <select
                        value={sameAppearance ? settings.theme : identityTheme}
                        disabled={sameAppearance}
                        onChange={(e) => setIdentityTheme(e.target.value)}
                      >
                        {themes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="personal-check">
                      <input
                        type="checkbox"
                        checked={sameAppearance}
                        onChange={(e) => setSameAppearance(e.target.checked)}
                      />
                      Usar la misma apariencia en la nueva ventana
                    </label>
                    <button className="primary-button full" type="submit">
                      Crear espacio
                    </button>
                  </form>
                </>
                <p className="fineprint">
                  Los espacios son una separación local de datos. No ocultan tu IP ni sustituyen
                  usuarios distintos del sistema operativo. Los archivos descargados permanecen en
                  las ubicaciones elegidas.
                </p>
              </>
            )}
            {panel === "about" && (
              <>
                <div className="about-logo">bruma.</div>
                <h2>Acerca de Siam</h2>
                <p className="drawer-intro">
                  Navegador basado en Electron y Chromium. Tus datos se guardan en este equipo.
                </p>
                <div className="info-card">
                  <strong>Versión {brumaVersion} · Alfa</strong>
                  <p>
                    Pestañas, sesiones privadas, marcadores, temas, modo ligero, DNS, lector de
                    terminal y conexión opcional con Ollama.
                  </p>
                </div>
                <p className="drawer-intro">
                  No es una distribución de Ungoogled Chromium ni un sustituto de Tor Browser. No
                  incluye varios motores, extensiones, sincronización, personalización por imagen ni
                  gestión empresarial remota. Los permisos están bloqueados por defecto y se
                  administran por sitio.
                </p>
              </>
            )}
          </section>
        </div>
      )}
      {bookmarkForm && (
        <div className="modal-backdrop">
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={editingShortcut ? "Editar acceso" : "Añadir marcador"}
            onSubmit={async (e) => {
              e.preventDefault();
              const url = shortcutURL(bookmarkUrl),
                title = bookmarkTitle.trim();
              if (!url || !title) {
                setToast("Introduce un nombre y una dirección HTTP o HTTPS.");
                return;
              }
              const result = editingShortcut?.defaultKey
                ? await updateSettings({
                    shortcutEdits: {
                      ...settings.shortcutEdits,
                      [editingShortcut.defaultKey]: { url, title },
                    },
                  })
                : editingShortcut
                  ? await act("edit-bookmark", { id: editingShortcut.id, url, title })
                  : await act("bookmark", { title, url, folder: bookmarkFolder });
              if (result && !editingShortcut && settings.shortcutsMode === "hide")
                await updateSettings({ shortcutsMode: "auto" });
              if (result) {
                setEditingShortcut(null);
                setBookmarkForm(false);
                setBookmarkTitle("");
                setBookmarkUrl("");
                setBookmarkFolder("");
                setToast("Marcador guardado.");
              }
            }}
          >
            <div className="drawer-header">
              <Bookmark size={23} />
              <IconButton
                icon={X}
                label="Cerrar formulario"
                onClick={() => setBookmarkForm(false)}
              />
            </div>
            <h2>{editingShortcut ? "Editar acceso" : "Añadir marcador"}</h2>
            <label className="field-label">
              Nombre
              <input
                autoFocus
                value={bookmarkTitle}
                onChange={(e) => setBookmarkTitle(e.target.value)}
                placeholder="Mi rincón favorito"
                required
                maxLength={200}
              />
            </label>
            <label className="field-label">
              Dirección
              <input
                value={bookmarkUrl}
                onChange={(e) => setBookmarkUrl(e.target.value)}
                placeholder="https://ejemplo.com"
                required
              />
            </label>
            <label className="field-label">
              Carpeta (opcional)
              <input
                value={bookmarkFolder}
                onChange={(e) => setBookmarkFolder(e.target.value)}
                maxLength={80}
                placeholder="Sin carpeta"
              />
            </label>
            <button type="submit" className="primary-button full">
              {editingShortcut ? "Guardar cambios" : "Guardar marcador"}
            </button>
          </form>
        </div>
      )}
      {state.tor?.enabled && (
        <div className="tor-status" role="status">
          <button onClick={() => setPanel("network")}>
            Tor ·{" "}
            {state.tor.status === "ready"
              ? "conectado"
              : state.tor.status === "connecting"
                ? `conectando ${state.tor.progress}%`
                : "navegación bloqueada"}{" "}
            · sesión temporal
          </button>
        </div>
      )}
      {state.storageError && (
        <div className="storage-error" role="alert">
          {state.storageError}
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <CircleHelp size={17} />
          {toast}
          <IconButton icon={X} label="Cerrar aviso" onClick={() => setToast("")} />
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
