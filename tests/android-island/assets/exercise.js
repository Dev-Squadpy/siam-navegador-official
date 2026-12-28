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
  switch (id) {
    case "tasks":
    case "notes":
      await input("Prueba isla", ".quick-add input");
      click(".quick-add button");
      await check(() => q(".workspace-dashboard").innerText.includes("Prueba isla"));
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
      if (!body().includes("Copiado")) return "DEPENDENCIA permiso de portapapeles";
      break;
    case "palette":
      await has("4.99");
      await has("4.21");
      break;
    case "qr":
      await input("Siam");
      await check(() => q(".studio-body svg path")?.getAttribute("d").length > 40);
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
      await has(String(new Date().getDate()));
      break;
    case "agenda":
      await has(String(new Date().getDate()));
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
      await wait(700);
      return "REVISAR " + body();
    case "translate":
    case "models":
    case "monitor":
    case "creator":
    case "molly":
    case "summary":
    case "chat":
    case "searchAI":
      await has("Ollama");
      return "DEPENDENCIA Ollama";
    case "github":
    case "issues":
    case "api":
    case "server":
    case "news":
    case "weather":
      if (id !== "news")
        await input(
          id === "weather" ? "Madrid" : id === "github" ? "octocat" : "octocat/Hello-World",
        );
      click(id === "weather" ? "article button" : ".studio-body button");
      await wait(1800);
      return "RED " + body().slice(0, 135);
    default:
      return "PENDIENTE " + id;
  }
  return "OK";
};
