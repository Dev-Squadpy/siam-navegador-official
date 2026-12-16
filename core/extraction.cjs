const { execFile } = require("node:child_process"),
  path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");
function cleanSnapshot(html) {
  if (typeof html !== "string" || Buffer.byteLength(html) > 1800000)
    throw Error("HTML de hasta 1,8 MB");
  const dom = new JSDOM(html, { virtualConsole: new VirtualConsole() });
  const doc = dom.window.document;
  doc.querySelectorAll("[style]").forEach((el) => {
    if (el.style.display === "none" || el.style.visibility === "hidden" || el.style.opacity === "0")
      el.remove();
  });
  doc
    .querySelectorAll(
      "script,style,noscript,template,form,input,textarea,select,iframe,object,embed,[contenteditable],[hidden],[aria-hidden='true']",
    )
    .forEach((e) => e.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const a of [...el.attributes])
      if (!["class", "id", "href", "src", "alt", "title", "role"].includes(a.name))
        el.removeAttribute(a.name);
  });
  const result = {
    html: doc.documentElement.outerHTML,
    content: (doc.body?.textContent || "").replace(/\s+/g, " ").slice(0, 100000),
  };
  dom.window.close();
  return result;
}
async function extract(
  input,
  {
    python = process.env.SIAM_PYTHON || (process.platform === "win32" ? "python" : "python3"),
  } = {},
) {
  const clean = cleanSnapshot(input?.html);
  if (
    !["css", "xpath"].includes(input.mode || "css") ||
    typeof (input.selector || "") !== "string" ||
    (input.selector || "").length > 300
  )
    throw Error("Selector no válido");
  return new Promise((resolve, reject) => {
    const child = execFile(
      python,
      [
        path
          .join(__dirname, "scrapling-worker.py")
          .replace(/([\\/])app\.asar([\\/])/, "$1app.asar.unpacked$2"),
      ],
      { timeout: 15000, maxBuffer: 4000000, windowsHide: true },
      (err, stdout) => {
        if (err)
          return reject(
            Error(
              "Scrapling no disponible o selector inválido. Configura SIAM_PYTHON con Python y scrapling[rag]==0.5.1.",
            ),
          );
        try {
          const result = JSON.parse(stdout);
          if (result.error) throw Error();
          resolve(result);
        } catch {
          reject(Error("Salida de Scrapling no válida"));
        }
      },
    );
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify({ ...input, html: clean.html }));
  });
}
module.exports = { cleanSnapshot, extract };
