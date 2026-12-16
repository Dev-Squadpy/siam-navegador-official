const crypto = require("node:crypto");
const { webURL } = require("./profile.cjs");
function validateAction(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Acción inválida.");
  switch (input.type) {
    case "navigate": {
      const url = webURL(input.url);
      if (!url) throw Error("La acción requiere una URL HTTP/HTTPS sin credenciales.");
      return { type: "navigate", url, scope: "navigation", approvalRequired: true };
    }
    case "read-page": {
      const url = webURL(input.url);
      if (
        !url ||
        typeof input.tabId !== "string" ||
        !/^[a-z0-9-]{1,64}$/i.test(input.tabId) ||
        !Number.isInteger(input.epoch) ||
        input.epoch < 0
      )
        throw Error("La lectura necesita una pestaña, URL y documento válidos.");
      return {
        type: "read-page",
        url,
        tabId: input.tabId,
        epoch: input.epoch,
        scope: "content",
        approvalRequired: true,
      };
    }
    case "appearance": {
      if (!["paper", "dusk", "forest", "sand"].includes(input.theme)) throw Error("Tema inválido.");
      return {
        type: "appearance",
        theme: input.theme,
        scope: "appearance",
        approvalRequired: false,
      };
    }
    default:
      throw Error("Tipo de acción no permitido.");
  }
}
function createActions({ execute, now = Date.now }) {
  let paused = false;
  const pending = new Map(),
    audit = [];
  function record(action, outcome) {
    audit.unshift({ type: action.type, scope: action.scope, outcome, at: now() });
    audit.splice(100);
  }
  return {
    paused: () => paused,
    pause(value = true) {
      paused = value === true;
      if (paused) {
        for (const p of pending.values()) record(p.action, "revoked");
        pending.clear();
      }
    },
    list() {
      for (const [id, p] of pending) if (p.expiresAt <= now()) pending.delete(id);
      return [...pending.values()];
    },
    audit: () => audit.map((e) => ({ ...e })),
    async propose(input) {
      if (paused) throw Error("Los agentes están pausados.");
      const action = validateAction(input);
      if (!action.approvalRequired) {
        await execute(action);
        record(action, "executed");
        return;
      }
      this.list();
      if (pending.size >= 20) throw Error("Demasiadas propuestas pendientes.");
      const proposal = { id: crypto.randomUUID(), action, expiresAt: now() + 60000 };
      pending.set(proposal.id, proposal);
      record(action, "proposed");
      return proposal;
    },
    async decide(id, approve) {
      if (paused) throw Error("Los agentes están pausados.");
      const proposal = pending.get(id);
      pending.delete(id); // consume before executing: replay is rejected, including failed actions.
      if (!proposal || proposal.expiresAt <= now())
        throw Error("La propuesta expiró o ya fue utilizada.");
      if (!approve) {
        record(proposal.action, "rejected");
        return;
      }
      try {
        await execute(proposal.action);
        record(proposal.action, "executed");
      } catch (error) {
        record(proposal.action, "failed");
        throw error;
      }
    },
  };
}
module.exports = { validateAction, createActions };
