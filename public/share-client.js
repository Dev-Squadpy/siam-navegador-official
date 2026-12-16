const token = decodeURIComponent(location.hash.slice(1));
history.replaceState(null, "", location.pathname);
const image = document.querySelector("#screen"),
  status = document.querySelector("#status");
let frame = "",
  paused = false,
  lastURL = "",
  working = false;
const request = (path, options = {}) =>
  fetch(path, {
    ...options,
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, ...options.headers },
  });
async function poll() {
  if (paused || working) return;
  working = true;
  try {
    const res = await request("/frame");
    if (!res.ok) throw Error();
    const blob = await res.blob();
    frame = res.headers.get("X-Siam-Frame");
    if (lastURL) URL.revokeObjectURL(lastURL);
    lastURL = URL.createObjectURL(blob);
    image.src = lastURL;
    status.textContent = "Vista en directo · aprobación local para controlar";
  } catch {
    status.textContent = "Vista pausada, no autorizada o sesión finalizada";
  } finally {
    working = false;
  }
}
async function control(action) {
  try {
    const res = await request("/control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frame, action }),
    });
    status.textContent = res.ok
      ? "Solicitud enviada: espera la aprobación local"
      : "No se pudo solicitar: actualiza la vista";
  } catch {
    status.textContent = "La conexión terminó";
  }
}
image.addEventListener("click", (e) => {
  if (!frame || document.querySelector("#controls").hidden) return;
  const r = image.getBoundingClientRect();
  control({ kind: "click", x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
});
document.querySelector("#pause").onclick = () => {
  paused = !paused;
  document.querySelector("#pause").textContent = paused ? "Reanudar vista" : "Pausar vista";
};
document.querySelector("#send").onclick = () => {
  const field = document.querySelector("#text");
  if (field.value) {
    control({ kind: "text", text: field.value });
    field.value = "";
  }
};
document.querySelector("#enter").onclick = () => control({ kind: "key", key: "Enter" });
document.querySelector("#scroll").onclick = () => control({ kind: "wheel", dx: 0, dy: 400 });
request("/status")
  .then(async (res) => {
    if (!res.ok) throw Error();
    const info = await res.json();
    document.querySelector("#controls").hidden = !info.allowControl;
    await poll();
    setInterval(poll, 1500);
  })
  .catch(() => {
    status.textContent = "Enlace sin autorización o sesión finalizada";
  });
