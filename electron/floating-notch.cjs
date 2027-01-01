const { BrowserWindow, screen } = require("electron");
const { readSystemMedia } = require("./system-media.cjs");
module.exports = function attachNotch(owner, source, openBoard) {
  if (process.platform !== "win32") return;
  let rowCount = 1,
    hover = false;
  let view,
    timer,
    busy = false,
    last = "",
    lastMedia = 0,
    media = null,
    index = 0,
    epoch = 0;
  function stop() {
    epoch++;
    hover = false;
    clearInterval(timer);
    timer = null;
    last = "";
    media = null;
    lastMedia = 0;
    const old = view;
    view = null;
    if (old && !old.isDestroyed()) old.destroy();
  }
  const allowed = () => !owner.isDestroyed() && !owner.isFocused() && source();
  async function tick() {
    const info = allowed();
    if (!info) {
      stop();
      return;
    }
    if (busy) return;
    busy = true;
    const token = epoch;
    try {
      const { settings: s, deadline, audio, transfer } = info;
      const enabled = (k) => s.notchWidgets?.includes(k);
      const now = Date.now();
      if (
        s.systemActivities &&
        enabled("media") &&
        s.notchContent === "live" &&
        now - lastMedia > 5000
      ) {
        lastMedia = now;
        media = await readSystemMedia();
      }
      if (token !== epoch || !allowed()) return;
      const rows = [];
      if (transfer && enabled("download")) rows.push(["↓", "Descarga", transfer]);
      if (enabled("media") && (audio || media?.playing))
        rows.push(["♫", audio || media.title, audio ? "Siam" : media.artist || media.app]);
      if (deadline > now && enabled("focus")) {
        const sec = Math.ceil((deadline - now) / 1000);
        rows.push(["◷", "Enfoque", Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0")]);
      }
      rows.push([
        "◷",
        new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }),
        new Date().toLocaleDateString("es", { weekday: "short", day: "numeric" }),
      ]);
      const area = screen.getDisplayMatching(owner.getBounds()).workArea;
      const edge = s.notchShape === "edge",
        side = s.activityPlacement === "side",
        lower = s.activityPlacement === "bottom";
      rowCount = rows.length;
      const mouse = screen.getCursorScreenPoint(),
        rect = view?.getBounds();
      const over =
        rect &&
        mouse.x >= rect.x &&
        mouse.y >= rect.y &&
        mouse.x < rect.x + rect.width &&
        mouse.y < rect.y + rect.height;
      const grow = !!(s.notchHover && over);
      const w = grow
          ? 292
          : s.notchSize === "mini"
            ? 42
            : side
              ? 56
              : s.notchSize === "wide"
                ? 274
                : 194,
        h = grow ? 74 : 42,
        gap = edge ? 0 : 8;
      const bounds = {
        width: w,
        height: h,
        x: area.x + (side ? area.width - w - gap : Math.round((area.width - w) / 2)),
        y:
          area.y + (side ? Math.round((area.height - h) / 2) : lower ? area.height - h - gap : gap),
      };
      if (!view) {
        view = new BrowserWindow({
          ...bounds,
          frame: false,
          show: false,
          transparent: true,
          resizable: false,
          alwaysOnTop: true,
          skipTaskbar: true,
          hasShadow: false,
          webPreferences: {
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
            devTools: false,
          },
        });
        view.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
        view.webContents.on("will-navigate", (e) => e.preventDefault());
        view.webContents.on("before-mouse-event", (_event, input) => {
          if (
            input.type === "mouseEnter" ||
            input.type === "mouseLeave" ||
            input.type === "mouseMove"
          ) {
            const next = input.type !== "mouseLeave";
            if (hover !== next) {
              hover = next;
              tick();
            }
          }
          if (input.type === "mouseWheel") {
            index = (index + 1) % rowCount;
            tick();
          }
        });
        view.on("focus", () => {
          if (!owner.isDestroyed()) {
            if (source()?.settings?.keepIsland) {
              if (openBoard()) {
                stop();
                return;
              }
            }
            owner.restore();
            owner.show();
            owner.focus();
          }
          stop();
        });
        view.on("closed", () => {
          if (view?.isDestroyed()) stop();
        });
        const html =
          '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><style>\n:root{color-scheme:dark;font:600 14px/1.15 "Segoe UI Variable",system-ui,sans-serif;user-select:none}\nbody{margin:0;overflow:hidden;background:transparent}\nbutton{width:100vw;height:100vh;padding:0 13px;display:flex;align-items:center;justify-content:center;gap:11px;cursor:pointer;overflow:hidden;background:black center/cover;border:none;color:white;font:inherit;letter-spacing:-.18px;box-shadow:inset 0 0 0 1px #ffffff0d;--tone:#70edc4}\nbutton[data-mini=true]{padding:0}button[data-mini=true]:after{content:"";box-sizing:border-box;width:27px;height:27px;border-radius:100%;border:3px solid #6ee9cc;border-left-color:#424249;background:radial-gradient(circle,#fff 2px,transparent 3px)}button:focus-visible{outline:2px solid var(--tone);outline-offset:-3px}\nspan{display:grid;min-width:0;gap:4px;text-align:left;font-variant-numeric:tabular-nums}\nstrong,small{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\nstrong{font-weight:620}small{color:#b6b7be;font-size:12px;font-weight:450}\nsmall:empty,button[data-empty=true]>*{display:none}\nbutton[data-art=true]:not([data-empty=true]){box-shadow:inset 0 0 0 200px #000a}\nbutton[data-kind=media]{--tone:#c5a4ff}button[data-kind=focus]{--tone:#ffbd62}\nsvg{display:none;width:20px;height:20px;flex:none;color:var(--tone)}\n[data-kind=media] .media,[data-kind=time] .time,[data-kind=focus] .focus,[data-kind=transfer] .transfer,[data-kind=pet] .pet{display:block}\n[data-kind=pet] .pet{color:#e8c7a9;width:25px;height:25px}\nem{display:flex;gap:2px;align-items:center;height:24px;color:var(--tone);margin-left:auto}\ni{display:block;width:3px;border-radius:3px;height:5px;background:currentColor}\ni:nth-child(2){height:13px;animation-delay:-.21s}i:nth-child(3){height:9px;animation-delay:-.45s}i:nth-child(4){height:16px;animation-delay:-.17s}\n@media(max-width:145px){button{gap:7px;padding:0 6px}em{display:none}}\n@media(max-width:70px){span{display:none}}\n@media(prefers-reduced-motion:no-preference){[data-move=true]{animation:rise .2s ease-out} [data-move=true][data-kind=media] i{animation-name:level;animation-duration:.65s;animation-direction:alternate;animation-iteration-count:infinite} [data-move=true] svg{transition:transform .18s ease-out}button:hover svg{transform:scale(1.1)} }\n@keyframes rise{from{opacity:0;transform:translateY(-4px) scale(.94)}}\n@keyframes level{from{transform:scaleY(.4)}to{transform:scaleY(1.25)}}\n</style></head><body><button aria-label="Abrir Siam">\n<svg aria-hidden="true" class="time" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg><svg aria-hidden="true" class="pet" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none"><path fill="currentColor" d="M3 13 4 3 9 7Q12 6 15 7L20 3 21 13Q21 21 12 21T3 13"/><path stroke="#2e2424" fill="#392f32" d="M7 13Q8 10 12 12Q16 10 17 13Q16 18 12 18T7 13"/><path stroke="#9df6ff" d="M9 14h.5M14.5 14h.5"/></svg><svg aria-hidden="true" class="media" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/></svg><svg aria-hidden="true" class="focus" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none"><circle cx="12" cy="14" r="8"/><path d="M10 2h4M12 14l3-3M18 8l2-2"/></svg><svg aria-hidden="true" class="transfer" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>\n<span><strong></strong><small></small></span><em aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></em></button></body></html>';
        await view.loadURL("data:text/html;charset=UTF-8," + encodeURIComponent(html));
        if (token !== epoch || !allowed()) return;
      }
      if (!last && s.notchContent === "picture") {
        const local = s.surfaceStyles?.island;
        const art = !local || local.mode === "inherit" ? s.surfaceStyles?.global : local;
        if (
          art?.mode === "image" &&
          /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(art.image)
        ) {
          await view.webContents.executeJavaScript(
            "document.querySelector('button').style.backgroundImage=" +
              JSON.stringify("url(" + art.image + ")"),
          );
          if (token !== epoch || !allowed()) return;
        }
      }
      const [icon, title, detail] = rows[index % rows.length];
      const radius =
        !edge || (s.notchSize === "mini" && !grow)
          ? "24px"
          : side
            ? "20px 0 0 20px"
            : lower
              ? "20px 20px 0 0"
              : "0 0 20px 20px";
      const kind =
        icon === "♫"
          ? "media"
          : icon === "↓"
            ? "transfer"
            : title === "Enfoque"
              ? "focus"
              : s.notchShape === "siamese"
                ? "pet"
                : "time";
      const data = [
        grow || (s.notchContent === "live" && s.notchSize !== "mini")
          ? kind === "focus" && !grow
            ? detail
            : title
          : "",
        grow ? detail || "Siam" : "",
        radius,
        kind,
        s.animations !== false && !s.reduceEffects,
        s.notchContent === "picture",
        s.dockTone === "mono" ? "#fafafa" : s.dockTone === "sunset" ? "#ffb584" : "",
        !grow && s.notchSize === "mini" && s.notchContent === "live",
      ];
      const key = JSON.stringify(data);
      if (last !== key) {
        view.setBounds(bounds);
        await view.webContents.executeJavaScript(
          "((a)=>{const b=document.querySelector('button');b.querySelector('strong').textContent=a[0];b.querySelector('small').textContent=a[1];b.style.borderRadius=a[2];b.dataset.kind=a[3];b.dataset.move=a[4];b.dataset.art=a[5];b.dataset.empty=!a[0];b.dataset.mini=a[7];b.style.setProperty('--tone',a[6])})(" +
            key +
            ")",
        );
        if (token !== epoch || !allowed()) return;
        last = key;
        view.showInactive();
      }
    } catch {
      if (token === epoch) stop();
    } finally {
      busy = false;
    }
  }
  function start() {
    if (!timer && allowed()) {
      index = 0;
      timer = setInterval(tick, 1000);
      tick();
    }
  }
  owner.on("hide", start);
  owner.on("blur", start);
  owner.on("minimize", start);
  owner.on("focus", stop);
  owner.on("closed", stop);
};
