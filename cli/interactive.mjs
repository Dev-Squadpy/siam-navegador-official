import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { readPage, plainText } from "./reader.mjs";
export async function interactive(
  initial,
  { input = stdin, output = stdout, read = readPage } = {},
) {
  const rl = createInterface({ input, output });
  let current,
    back = [],
    next = initial,
    returning = false;
  try {
    while (true) {
      if (next) {
        try {
          const page = await read(next);
          if (current && !returning) back.push(current.url);
          current = page;
          output.write(
            `\n${plainText(page.title)}\n${plainText(page.url)}\n\n${plainText(page.text)}\n`,
          );
          page.links.forEach((link, i) =>
            output.write(`${i + 1}. ${plainText(link.title)} — ${plainText(link.url)}\n`),
          );
        } catch (error) {
          output.write(`Error: ${plainText(error.message)}\n`);
          if (returning) back.push(next);
        }
        returning = false;
        next = undefined;
      }
      const answer = (await rl.question("Número de enlace, URL, b (atrás), q (salir): ")).trim();
      if (answer === "q") break;
      if (answer === "b") {
        next = back.pop();
        if (next) returning = true;
      } else if (/^\d+$/.test(answer)) next = current?.links[Number(answer) - 1]?.url;
      else if (/^https?:\/\//i.test(answer)) next = answer;
    }
  } catch (error) {
    if (error.code !== "ERR_USE_AFTER_CLOSE") throw error;
  } finally {
    rl.close();
  }
}
