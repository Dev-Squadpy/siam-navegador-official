window.testCard = async (id) => {
  const q = (s) => document.querySelector(".pocket main " + s),
    body = () => document.querySelector(".pocket main").innerText,
    wait = (n) => new Promise((r) => setTimeout(r, n)),
    click = (s = "button") => q(s).click(),
    input = async (v, s = "input") => {
      const e = q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set.call(e, v);
      e.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(140);
    },
    check = async (f, msg = id) => {
      for (let i = 0; i < 25; i++) {
        if (f()) return;
        await wait(110);
      }
      throw Error(msg);
    },
    has = (s) => check(() => body().includes(s), s);
  if (id.startsWith("metric")) {
    await input("12", ".measure input");
    await input("4", ".measure input:nth-of-type(2)");
    await check(() => q(".measure output")?.textContent.trim().length > 0);
    const before = q(".measure output").textContent;
    await input("24", ".measure input");
    await check(() => q(".measure output").textContent !== before);
    return "OK";
  }
  switch (id) {
    case "breathe":
      click(".mt-breathe button");
      await has("Detener");
      click(".mt-breathe button");
      await has("Empezar");
      break;
    case "prompter":
      await input("Hola mundo", ".mt-tool textarea");
      click(".mt-tool button");
      await has("mundo");
      await check(() => q(".mt-reading b")?.innerText === "mundo");
      break;
    case "clips":
      await input("#90ffce", ".mt-tool input");
      click(".mt-tool button");
      await has("#90ffce");
      click(".mt-tool [aria-label='Quitar recorte']");
      await check(() => !q(".mt-clip"));
      break;
    case "habits":
    case "agenda":
    case "tasks":
    case "notes":
      await input("Prueba isla", ".quick-add input");
      if (id === "agenda") {
        const d = new Date(Date.now() + 3600000);
        await input(
          new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
          "input[name=when]",
        );
      }
      click(".quick-add button");
      await check(() => q(".workspace-dashboard").innerText.includes("Prueba isla"));
      const stored = JSON.parse(localStorage.getItem("bruma-preferences"));
      if (stored.organizer[id === "agenda" ? "events" : id][0]?.title !== "Prueba isla")
        throw Error("Persistencia");
      if (id === "habits") {
        click(".mini-habit button");
        await check(() => q(".mini-habit button").getAttribute("aria-pressed") === "true");
      }
      if (id === "tasks") {
        click("input[type=checkbox]");
        await check(() => q("input[type=checkbox]").checked);
      }
      break;
    case "focus":
    case "clock":
    case "tracker":
      if (id === "tracker") click(".studio-body button");
      if (id === "clock") {
        const d = new Date();
        await has(
          String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"),
        );
        break;
      }
      {
        const before = body();
        await check(() => before !== body() && /\d+:\d+/.test(body()));
        break;
      }
    case "world":
      for (const zone of ["Europe/Madrid", "Asia/Tokyo", "America/Asuncion"])
        await has(
          new Intl.DateTimeFormat("es-ES", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: zone,
          }).format(new Date()),
        );
      break;
    case "pet":
      click(".studio-pet");
      await has("Miau");
      break;
    case "aquarium":
      click(".aquarium");
      await check(() => q(".aquarium").children.length === 3);
      break;
    case "calc":
      await input("24+6*2");
      await has("36");
      q("select").value = "Longitud";
      q("select").dispatchEvent(new Event("change", { bubbles: true }));
      await wait(220);
      await input("2500");
      await check(() => /2[,.]5/.test(body()));
      break;

    case "flash":
      await input("Uno|Dos", "textarea");
      click(".studio-body button");
      await has("Dos");
      break;
    case "json":
      await input('{"a":2}', "textarea");
      click(".studio-body button");
      await check(() => q("textarea").value.includes('  "a": 2'));
      break;
    case "snippets":
    case "clip":
      await input("Siam QA", "textarea");
      click(".studio-body button:last-of-type");
      await wait(400);
      await has("Copiado");
      if (id === "clip") {
        await input("Otro", "textarea");
        click(".studio-body button");
        await check(() => q("textarea").value === "Siam QA");
      }
      break;
    case "palette":
      await has("4.99");
      await has("4.21");
      break;
    case "qr":
      await input("Siam");
      await check(() => q(".studio-body svg path:last-of-type")?.getAttribute("d").length > 40);
      break;
    case "ambient":
      click(".studio-body button");
      await has("Detener");
      click(".studio-body button");
      await has("Ruido suave");
      break;
    case "game":
      click(".studio-body button");
      await check(() => q(".studio-body button").innerText !== "?");
      break;
    case "battery": {
      const b = await navigator.getBattery();
      await has(Math.round(b.level * 100) + "%");
      break;
    }
    case "network":
      await has(navigator.onLine ? "En línea" : "Sin conexión");
      break;
    case "cpu":
    case "ram":
    case "tabRam":
      await check(() => (id === "cpu" ? /\d+\s*%/ : /[1-9]\d* MB/).test(body()));
      break;
    case "gpu":
      await has("Aceleración");
      break;
    case "garden":
      await has("1 de 1");
      break;
    case "progress":
      await has("100%");
      break;
    case "launcher":
      await input("https://example.org/");
      click(".studio-body button");
      await has("example.org");
      break;
    case "countdown":
      await check(
        () =>
          Array.from(q(".date-strip").querySelectorAll("b")).every((b, i) => {
            const d = new Date();
            d.setDate(d.getDate() + i);
            return Number(b.innerText) === d.getDate();
          }) && q(".date-strip").children.length === 7,
      );
      break;
    case "photos": {
      let c = document.createElement("canvas"),
        d = new DataTransfer();
      d.items.add(
        new File([await new Promise((r) => c.toBlob(r))], "qa.png", { type: "image/png" }),
      );
      q("input").files = d.files;
      q("input").dispatchEvent(new Event("change", { bubbles: true }));
      await check(() => q(".studio-body img")?.naturalWidth === 300);
      break;
    }
    case "sketch": {
      const c = q("canvas"),
        rect = c.getBoundingClientRect(),
        before = c.toDataURL();
      for (let [type, n] of [
        ["pointerdown", 10],
        ["pointermove", 50],
        ["pointerup", 50],
      ])
        c.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 1,
            clientX: rect.x + n,
            clientY: rect.y + n,
            bubbles: true,
          }),
        );
      await check(() => before !== c.toDataURL());
      click(".studio-body button");
      break;
    }
    case "regex":
      await input("abc");
      await input("abcabc", "textarea");
      click(".studio-body button");
      await has("abc · abc");
      break;
    case "translate":
    case "models":
    case "monitor":
    case "creator":
    case "molly":
    case "summary":
    case "chat":
    case "searchAI":
      if (q("textarea")) await input("islaQA", "textarea");
      click(".studio-body button");
      await has(
        id === "creator"
          ? "Añadir selección"
          : ["monitor", "models"].includes(id)
            ? "qa-model"
            : "pet",
      );
      return "CONTRATO IA";
    case "usage":
      await has("16");
      break;
    case "alerts":
      await has("listo");
      break;
    case "screen":
      await has("example.org");
      return "EVENTO";
    case "shield":
      await check(() => q("output").innerText === "7");
      return "EVENTO";
    case "recents":
      await has("Sitio QA");
      return "EVENTO";
    case "voice":
      await input("Prueba", "textarea");
      click(".studio-body button");
      await wait(500);
      click(".studio-row button:last-child");
      return "SOLICITUD VOZ";
    case "local":
      await input("65536");
      await check(() => q(".studio-body button")?.disabled);
      await input("5173");
      await check(() => q(".studio-body button")?.disabled === false);
      return "PUERTO";
    case "video": {
      const c = document.createElement("canvas"),
        ctx = c.getContext("2d"),
        stream = c.captureStream(10),
        rec = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" }),
        chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      const done = new Promise((r) => (rec.onstop = r));
      rec.start();
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(i * 10, 0, 10, 10);
        await wait(120);
      }
      rec.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());
      const data = new DataTransfer();
      data.items.add(new File(chunks, "qa.webm", { type: "video/webm" }));
      q("input").files = data.files;
      q("input").dispatchEvent(new Event("change", { bubbles: true }));
      await check(() => q("video").videoWidth === 300);
      break;
    }
    case "lyrics":
    case "audio":
    case "visual": {
      const bytes = new Uint8Array(16044),
        v = new DataView(bytes.buffer);
      for (let [at, s] of [
        [0, "RIFF"],
        [8, "WAVEfmt "],
        [36, "data"],
      ])
        bytes.set(new TextEncoder().encode(s), at);
      for (let [at, n] of [
        [4, 16036],
        [16, 16],
        [20, 65537],
        [24, 8000],
        [28, 16000],
        [32, 1048578],
        [40, 16000],
      ])
        v.setUint32(at, n, true);
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], "silence.wav", { type: "audio/wav" }));
      q("input").files = dt.files;
      q("input").dispatchEvent(new Event("change", { bubbles: true }));
      await check(() => q("audio")?.duration === 1);
      if (id === "lyrics") {
        const lyrics = new DataTransfer();
        lyrics.items.add(
          new File(["[00:00.00]Inicio\n[00:00.50]Final"], "prueba.lrc", { type: "text/plain" }),
        );
        const field = q('input[accept*="lrc"]');
        field.files = lyrics.files;
        field.dispatchEvent(new Event("change", { bubbles: true }));
        await has("Letra lista");
        q("audio").currentTime = 0.75;
        await has("Final");
      } else {
        q("audio").currentTime = 0.4;
        await check(() => q("audio").currentTime > 0.35);
      }
      break;
    }
    case "github":
    case "issues":
    case "api":
    case "server":
    case "news":
    case "weather":
      if (id !== "news")
        await input(
          id === "weather"
            ? "Madrid"
            : id === "github"
              ? "octocat"
              : id === "issues"
                ? "octocat/Hello-World"
                : "https://api.github.com/repos/octocat/Hello-World",
        );
      click(id === "weather" ? "article button" : ".studio-body button");
      for (let i = 0; i < 32; i++) {
        if (id === "weather") {
          const city = [...q("article").querySelectorAll("button")].find((b) =>
            b.innerText.includes("Madrid, España"),
          );
          if (city) city.click();
          if (/-?\d+°C/.test(body())) return "RED OK";
        } else if (/200 ·|Sin actividad pública reciente/.test(body())) return "RED OK";
        await wait(320);
      }
      return "RED sin verificar " + body().slice(-110);
    case "terminal":
    case "spaces":
    case "agents":
    case "tools":
    case "services":
    case "tabs":
    case "transfers":
    case "trending":
      return "COMPROBAR DESTINO";
    default:
      throw Error("Sin prueba " + id);
  }
  return "OK";
};
