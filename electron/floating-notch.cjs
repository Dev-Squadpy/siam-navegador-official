const { BrowserWindow, screen } = require("electron");
const { readSystemMedia } = require("./system-media.cjs");
module.exports = function attachNotch(owner, source, openBoard) {
  if (process.platform !== "win32") return;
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
          : side
            ? 56
            : s.notchSize === "mini"
              ? 112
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
          if (input.type === "mouseWheel") {
            index = (index + 1) % rows.length;
            tick();
          }
        });
        view.on("focus", () => {
          if (!owner.isDestroyed()) {
            if (!owner.isVisible() || owner.isMinimized()) {
              openBoard();
              return;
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
          '<meta http-equiv="Content-Security-Policy" content="default-src ' +
          String.fromCharCode(39) +
          "none" +
          String.fromCharCode(39) +
          ";style-src " +
          String.fromCharCode(39) +
          "unsafe-inline" +
          String.fromCharCode(39) +
          ';img-src data:"><style>body{margin:0;display:grid;place-content:center;height:100vh;background:#030304 center/cover;color:white;font:600 14px system-ui;cursor:pointer;text-align:center}strong,small{display:block;width:90vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}small{color:#c7c4ce;margin-top:4px;font-size:12px;font-weight:450}body{overflow:hidden}body:has(small:not(:empty)){box-shadow:inset 0 0 0 1000px #000b}strong:not(:empty){letter-spacing:-.25px}body[data-song=true] strong{color:#d8c9ff}body[data-song=true]:has(small:not(:empty))::after{content:"";margin:6px auto 0;width:150px;height:9px;background:repeating-linear-gradient(90deg,#c6a2ff 0 3px,transparent 3px 6px);mask:radial-gradient(ellipse,#000,transparent 78%)}</style><strong></strong><small></small>';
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
            "document.body.style.backgroundImage=" + JSON.stringify("url(" + art.image + ")"),
          );
          if (token !== epoch || !allowed()) return;
        }
      }
      const [icon, title, detail] = rows[index % rows.length];
      const radius = !edge
        ? "24px"
        : side
          ? "20px 0 0 20px"
          : lower
            ? "20px 20px 0 0"
            : "0 0 20px 20px";
      const data = [
        grow || s.notchContent === "live" ? (side && !grow ? icon : icon + "  " + title) : "",
        grow ? detail + "   ·   Abrir Siam" : "",
        radius,
        icon === "♫",
      ];
      const key = JSON.stringify(data);
      if (last !== key) {
        view.setBounds(bounds);
        await view.webContents.executeJavaScript(
          "((a)=>{document.querySelector('strong').textContent=a[0];document.querySelector('small').textContent=a[1];document.body.style.borderRadius=a[2];document.body.dataset.song=a[3]})(" +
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
      timer = setInterval(tick, 350);
      tick();
    }
  }
  owner.on("hide", start);
  owner.on("blur", start);
  owner.on("minimize", start);
  owner.on("focus", stop);
  owner.on("closed", stop);
};
