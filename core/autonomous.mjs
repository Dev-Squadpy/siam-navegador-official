import { repoPath } from "./widget-extras.mjs";
import { fromPrompt } from "./board-sdk.mjs";
import { WIDGETS } from "./appearance.mjs";
import { solve } from "../src/island/tools.mjs";

export async function investigate(input, read, step) {
  const repos = [
    ...new Set(
      input
        .trim()
        .split(/[\s,]+/)
        .map(repoPath),
    ),
  ];
  if (repos.length > 3) throw Error("Hasta tres repositorios");
  const rows = [];
  for (const repo of repos) {
    const url = "https://api.github.com/repos/" + repo;
    step("Consultando " + repo);
    const d = await read(url);
    const lines = [
      repo +
        " · ★ " +
        d.stargazers_count +
        " · " +
        d.open_issues_count +
        " incidencias y PR abiertos",
      d.description,
      "https://github.com/" + repo,
    ];
    if (d.archived) lines.push("Archivado");
    else
      for (const [path, title] of [
        ["commits?per_page=3", "Últimos cambios"],
        ["releases?per_page=1", "Última versión"],
      ]) {
        step(repo + " · " + title);
        try {
          const list = await read(url + "/" + path);
          lines.push(
            title +
              ": " +
              (list
                .map((x) => x.tag_name || x.commit.message.split("\n")[0].slice(0, 140))
                .join(" · ") || "Sin registros"),
          );
        } catch {
          lines.push(title + " sin datos disponibles");
        }
      }
    rows.push(lines.filter(Boolean).join("\n"));
  }
  return rows.join("\n\n");
}
export async function plan(goal, ask, step) {
  const trail = [];
  let proposal;
  const rules =
    'Resuelve el objetivo paso a paso. Responde exclusivamente JSON {"action":"...","value":...}. Acciones: calcular (operación aritmética en texto), tablero (array de claves del catálogo, solo prepara vista previa), terminar (informe final en texto). Catálogo ' +
    JSON.stringify(WIDGETS);
  for (let i = 1; i <= 5; i++) {
    step("Paso " + i + " de 5 · " + (trail.at(-1)?.action || "Planificando"));
    const answer = await ask(
      rules +
        "\n" +
        JSON.stringify({ objetivo: goal.slice(0, 3500), pasos: trail, final: i === 5 }),
    );
    step("Validando paso " + i);
    let data;
    try {
      data = JSON.parse(answer.trim().replace(/^\x60{3}(?:json)?|\x60{3}$/g, ""));
    } catch {
      throw Error("El modelo no devolvió una acción JSON");
    }
    const { action, value } = data;
    if (action === "terminar" && typeof value === "string" && value.trim())
      return { output: value.slice(0, 6000), proposal };
    if (action === "calcular" && typeof value === "string")
      trail.push({ action, value, result: solve(value) });
    else if (action === "tablero" && Array.isArray(value)) {
      proposal = fromPrompt(goal, JSON.stringify(value));
      trail.push({ action, result: proposal.widgets });
    } else throw Error("Acción no permitida");
  }
  throw Error("Límite de cinco pasos alcanzado");
}
