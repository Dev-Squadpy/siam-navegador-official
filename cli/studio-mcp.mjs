// Local stdio only. Board proposals have no access to browser sessions or disk.
import { createInterface } from "node:readline";
import { catalog, board } from "../core/board-sdk.mjs";
import { WIDGETS } from "../core/appearance.mjs";
const methods = {
  "siam.tools.list": { description: "List supported widget identifiers", run: () => WIDGETS },
  "siam.store.search": {
    description: "Search bundled boards",
    fields: { query: { type: "string" } },
    run: ({ query = "" }) =>
      catalog.filter((b) =>
        [b.name, ...b.widgets].join(" ").toLowerCase().includes(String(query).toLowerCase()),
      ),
  },
  "siam.widgets.create": {
    description: "Create a local board proposal for review in Creator",
    fields: {
      name: { type: "string" },
      widgets: { type: "array", items: { type: "string", enum: Object.keys(WIDGETS) } },
    },
    required: ["name", "widgets"],
    run: ({ name, widgets }) =>
      board({ name, widgets, version: "1.0.0", schema: 1, permissions: [], author: "MCP" }),
  },
  "siam.widgets.preview": {
    description: "Validate a v1 board and preview titles",
    fields: { design: { type: "object" } },
    required: ["design"],
    run: ({ design }) => board(design).widgets.map((k) => WIDGETS[k]),
  },
  "siam.widgets.configure": {
    description: "Return a proposed style change without installation",
    fields: { design: { type: "object" }, style: { type: "object" } },
    required: ["design", "style"],
    run: ({ design, style }) => board({ ...board(design), style: { ...design.style, ...style } }),
  },
};
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
let initialized = false;
for await (const line of lines) {
  let id = null;
  try {
    if (line.length > 64000) throw Error();
    const msg = JSON.parse(line);
    if (msg.jsonrpc !== "2.0") throw Error();
    if (msg.id === undefined) continue;
    if (!["number", "string"].includes(typeof msg.id)) throw Error();
    id = msg.id;
    let result;
    if (msg.method === "initialize") {
      initialized = true;
      result = {
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "siam-studio", version: "0.30.0" },
      };
    } else if (msg.method === "ping") result = {};
    else if (initialized && msg.method === "tools/list")
      result = {
        tools: Object.entries(methods).map(([name, m]) => ({
          name,
          description: m.description,
          inputSchema: {
            type: "object",
            properties: m.fields || {},
            required: m.required || [],
            additionalProperties: false,
          },
        })),
      };
    else if (
      initialized &&
      msg.method === "tools/call" &&
      Object.hasOwn(methods, msg.params?.name)
    ) {
      const tool = methods[msg.params.name],
        args = msg.params.arguments ?? {};
      try {
        if (
          !args ||
          typeof args !== "object" ||
          Array.isArray(args) ||
          Object.keys(args).some((k) => !Object.hasOwn(tool.fields || {}, k)) ||
          tool.required?.some((k) => !Object.hasOwn(args, k))
        )
          throw Error();
        result = { content: [{ type: "text", text: JSON.stringify(tool.run(args)) }] };
      } catch {
        result = {
          isError: true,
          content: [{ type: "text", text: "Invalid design or parameters" }],
        };
      }
    } else {
      console.log(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: "Unknown method or tool" },
        }),
      );
      continue;
    }
    console.log(JSON.stringify({ jsonrpc: "2.0", id, result }));
  } catch {
    console.log(
      JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid request" } }),
    );
  }
}
