#!/usr/bin/env node
import { readPage } from "./reader.mjs";
const args = process.argv.slice(2);
if (!args.length || args.includes("--help")) {
  console.log(
    "Bruma · lector de terminal\n\nUso: npm run terminal -- https://example.com [--json | --interactive]\n\nExtrae texto y enlaces sin ejecutar JavaScript. No usa las sesiones del escritorio.",
  );
} else if (args.includes("--interactive")) {
  const { interactive } = await import("./interactive.mjs");
  await interactive(args.find((arg) => !arg.startsWith("--")));
} else {
  try {
    const result = await readPage(args.find((arg) => !arg.startsWith("--")));
    console.log(
      args.includes("--json")
        ? JSON.stringify(result, null, 2)
        : `${result.title}\n${result.url}\n\n${result.text}\n\nEnlaces\n${result.links.map((link) => `  ${link.title} — ${link.url}`).join("\n")}`,
    );
  } catch (error) {
    console.error(`Bruma: ${error.message}`);
    process.exitCode = 1;
  }
}
