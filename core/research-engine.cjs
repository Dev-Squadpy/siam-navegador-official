const dns = require("node:dns/promises");
const net = require("node:net");
const https = require("node:https");
const http = require("node:http");
const tls = require("node:tls");
const crypto = require("node:crypto");
const { HttpsProxyAgent } = require("https-proxy-agent");
const blocked = new net.BlockList();
for (const [ip, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
])
  blocked.addSubnet(ip, prefix, "ipv4");
function publicIP(ip) {
  if (net.isIP(ip) === 4) return !blocked.check(ip, "ipv4");
  if (net.isIP(ip) === 6) return /^[23][0-9a-f]{3}:/i.test(ip) && !/^2001:db8:/i.test(ip);
  return false;
}
async function validateTarget(value) {
  const { normalizeTarget } = await import("./research.mjs");
  const target = normalizeTarget(value);
  if (net.isIP(target.value)) target.type = "ip";
  if (target.type === "ip") {
    if (!publicIP(target.value)) throw Error("Solo se admiten IP públicas.");
  } else if (/\.(localhost|local|internal|test|invalid|onion|arpa|home)$/i.test(target.value))
    throw Error("No se consultan redes locales ni nombres especiales.");
  return target;
}
async function addresses(host, signal) {
  let list;
  if (net.isIP(host)) list = [{ address: host, family: net.isIP(host) }];
  else
    try {
      list = await bounded(dns.lookup(host, { all: true, verbatim: true }), signal, 3000);
    } catch {
      const result = await doh({ type: "domain", value: host }, signal, ["A", "AAAA"]);
      list = result.records.map((r) => ({ address: r.value, family: net.isIP(r.value) }));
    }
  if (!list.length || list.some((a) => !publicIP(a.address)))
    throw Error("El destino no tiene únicamente direcciones públicas.");
  return list;
}
function bounded(promise, signal, ms = 7000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(Error("La consulta agotó su tiempo de espera.")), ms);
    const abort = () => finish(Error("Consulta cancelada."));
    function finish(error, value) {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      error ? reject(error) : resolve(value);
    }
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) return abort();
    promise.then((value) => finish(null, value), finish);
  });
}
async function queryDNS(target, signal) {
  const resolver = new dns.Resolver({ timeout: 2000, tries: 1 }),
    records = [],
    errors = [];
  const cancel = () => resolver.cancel();
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    if (target.type === "ip") {
      try {
        for (const value of await resolver.reverse(target.value))
          records.push({ type: "PTR", value });
      } catch (e) {
        errors.push({ type: "PTR", code: e.code || "ERROR" });
      }
    } else
      await Promise.all(
        ["A", "AAAA", "CNAME", "MX", "NS", "TXT"].map(async (type) => {
          try {
            const result = await resolver.resolve(target.value, type);
            for (const value of result.slice(0, 50))
              records.push({
                type,
                value:
                  type === "MX" ? value.exchange : Array.isArray(value) ? value.join("") : value,
                ...(type === "MX" ? { priority: value.priority } : {}),
              });
          } catch (e) {
            errors.push({ type, code: e.code || "ERROR" });
          }
        }),
      );
    signal?.throwIfAborted();
    if (!records.length) return await doh(target, signal);
    return {
      records: records.slice(0, 150),
      unavailable: errors,
      source: "DNS del sistema",
      method: target.type === "ip" ? "Consulta PTR" : "Consultas A, AAAA, CNAME, MX, NS y TXT",
    };
  } finally {
    signal?.removeEventListener("abort", cancel);
    resolver.cancel();
  }
}
async function jsonRequest(input, signal, redirects = 0) {
  const url = new URL(input);
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443"))
    throw Error("RDAP requiere HTTPS sin credenciales.");
  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  const ips =
    proxy && trustedProviders.has(url.hostname) ? [] : await addresses(url.hostname, signal);
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        signal,
        timeout: 7000,
        headers: {
          Accept:
            url.hostname === "cloudflare-dns.com"
              ? "application/dns-json"
              : "application/rdap+json, application/json",
          "User-Agent": "Siam-Research/1.0",
        },
        agent: proxy ? new HttpsProxyAgent(proxy) : undefined,
        ...(!proxy
          ? {
              lookup: (_host, _options, callback) =>
                _options.all ? callback(null, ips) : callback(null, ips[0].address, ips[0].family),
            }
          : {}),
      },
      (response) => {
        if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
          response.resume();
          if (redirects >= 3) return reject(Error("Demasiadas redirecciones RDAP."));
          try {
            resolve(jsonRequest(new URL(response.headers.location, url), signal, redirects + 1));
          } catch (e) {
            reject(e);
          }
          return;
        }
        if (response.statusCode !== 200) {
          response.resume();
          reject(
            Error(
              response.statusCode === 403
                ? "La red o el proveedor bloqueó la consulta (403)."
                : `El proveedor respondió HTTP ${response.statusCode}.`,
            ),
          );
          return;
        }
        const chunks = [];
        let size = 0;
        response.on("data", (chunk) => {
          size += chunk.length;
          if (size > 1000000) {
            response.destroy();
            reject(Error("Respuesta RDAP demasiado grande."));
          } else chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("end", () => {
          try {
            resolve({ data: JSON.parse(Buffer.concat(chunks).toString("utf8")), source: url.href });
          } catch {
            reject(Error("El proveedor no devolvió JSON RDAP válido."));
          }
        });
      },
    );
    req.on("timeout", () => req.destroy(Error("RDAP agotó el tiempo de espera.")));
    req.on("error", reject);
  });
}
const trustedProviders = new Set([
  "cloudflare-dns.com",
  "rdap.verisign.com",
  "rdap.org",
  "data.iana.org",
]);
async function doh(target, signal, types) {
  let name = target.value;
  if (target.type === "ip") {
    if (net.isIP(name) === 4) name = name.split(".").reverse().join(".") + ".in-addr.arpa";
    else {
      const halves = name.split("::"),
        left = halves[0] ? halves[0].split(":") : [],
        right = halves[1] ? halves[1].split(":") : [];
      name =
        [...left, ...Array(8 - left.length - right.length).fill("0"), ...right]
          .map((v) => v.padStart(4, "0"))
          .join("")
          .split("")
          .reverse()
          .join(".") + ".ip6.arpa";
    }
  }
  const records = [],
    failures = [];
  const codes = { 1: "A", 28: "AAAA", 5: "CNAME", 15: "MX", 2: "NS", 16: "TXT", 12: "PTR" };
  await Promise.all(
    (types || (target.type === "ip" ? ["PTR"] : ["A", "AAAA", "CNAME", "MX", "NS", "TXT"])).map(
      async (type) => {
        try {
          const result = await jsonRequest(
            `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
            signal,
          );
          for (const r of (Array.isArray(result.data.Answer) ? result.data.Answer : []).slice(
            0,
            30,
          )) {
            const recordType = codes[r.type];
            if (!recordType) continue;
            const value = String(r.data || "").slice(0, 2000);
            records.push({
              type: recordType,
              value: recordType === "MX" ? value.replace(/^\d+\s+/, "") : value.replace(/\.$/, ""),
              ttl: r.TTL,
            });
          }
        } catch (e) {
          failures.push(e.message);
        }
      },
    ),
  );
  if (!records.length) {
    const error = Error(failures[0] || "No se obtuvieron registros DNS públicos.");
    error.source = "https://cloudflare-dns.com/dns-query";
    error.method = "DNS sobre HTTPS de Cloudflare";
    throw error;
  }
  const unique = [...new Map(records.map((r) => [`${r.type}:${r.value}`, r])).values()];
  return {
    records: unique.slice(0, 100),
    unavailable: failures,
    source: "https://cloudflare-dns.com/dns-query",
    method: "DNS sobre HTTPS de Cloudflare; respaldo al resolver local",
  };
}
let bootstrap;
async function queryRDAP(target, signal) {
  let base;
  const suffix = target.value.split(".").at(-1);
  if (target.type === "domain" && ["com", "net"].includes(suffix))
    base = `https://rdap.verisign.com/${suffix}/v1/`;
  else if (target.type === "domain") {
    try {
      if (!bootstrap || bootstrap.expires < Date.now())
        bootstrap = {
          data: (await jsonRequest("https://data.iana.org/rdap/dns.json", signal)).data,
          expires: Date.now() + 86400000,
        };
      base = bootstrap.data.services
        .find(([tlds]) => tlds.includes(suffix))?.[1]
        ?.find((url) => url.startsWith("https://"));
    } catch {
      /* The generic bootstrap service is a fallback, not fabricated registry data. */
    }
  }
  if (base) {
    const host = new URL(base).hostname;
    if (
      !net.isIP(host) &&
      host.includes(".") &&
      !/\.(local|internal|test|localhost|onion|arpa)$/.test(host)
    )
      trustedProviders.add(host);
  }
  const endpoint =
    (base || "https://rdap.org/") +
    (target.type === "ip" ? "ip/" : "domain/") +
    encodeURIComponent(target.value);
  const response = await jsonRequest(endpoint, signal),
    data = response.data;
  const registrar = (Array.isArray(data.entities) ? data.entities : []).find((e) =>
    e.roles?.includes("registrar"),
  );
  const name = registrar?.vcardArray?.[1]?.find((v) => v[0] === "fn")?.[3];
  return {
    handle: String(data.handle || ""),
    name: String(data.ldhName || data.name || target.value),
    registrar: typeof name === "string" ? name.slice(0, 200) : String(registrar?.handle || ""),
    status: (Array.isArray(data.status) ? data.status : []).slice(0, 20).map(String),
    events: (Array.isArray(data.events) ? data.events : [])
      .slice(0, 30)
      .map((e) => ({ action: String(e.eventAction || ""), date: String(e.eventDate || "") })),
    nameservers: (Array.isArray(data.nameservers) ? data.nameservers : [])
      .slice(0, 30)
      .map((n) => String(n.ldhName || n.unicodeName || ""))
      .filter(Boolean),
    source: response.source,
    method: "RDAP sobre HTTPS; datos de contacto personales excluidos",
  };
}
async function queryCertificate(target, signal) {
  const ips = await addresses(target.value, signal),
    proxyValue = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  let tunnel;
  if (proxyValue) {
    const proxy = new URL(proxyValue);
    if (!["http:", "https:"].includes(proxy.protocol)) throw Error("Proxy TLS no compatible.");
    tunnel = await new Promise((resolve, reject) => {
      const transport = proxy.protocol === "https:" ? https : http;
      const req = transport.request({
        hostname: proxy.hostname,
        port: proxy.port || (proxy.protocol === "https:" ? 443 : 80),
        method: "CONNECT",
        path: `${target.value}:443`,
        signal,
        timeout: 7000,
        ...(proxy.username
          ? {
              headers: {
                "Proxy-Authorization":
                  "Basic " +
                  Buffer.from(
                    decodeURIComponent(proxy.username) + ":" + decodeURIComponent(proxy.password),
                  ).toString("base64"),
              },
            }
          : {}),
      });
      req.on("connect", (res, socket, head) => {
        if (res.statusCode !== 200) {
          socket.destroy();
          reject(Error(`El proxy no permite esta conexión TLS (${res.statusCode}).`));
          return;
        }
        if (head.length) socket.unshift(head);
        resolve(socket);
      });
      req.on("timeout", () => req.destroy(Error("El proxy TLS agotó su tiempo de espera.")));
      req.on("error", reject);
      req.end();
    });
  }
  return new Promise((resolve, reject) => {
    const socket = tls.connect({
      ...(tunnel ? { socket: tunnel } : { host: ips[0].address, port: 443 }),
      servername: target.value,
      rejectUnauthorized: true,
    });
    const abort = () => socket.destroy(Error("Consulta cancelada."));
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    socket.setTimeout(7000, () => socket.destroy(Error("TLS agotó el tiempo de espera.")));
    socket.once("error", reject);
    socket.once("close", () => signal?.removeEventListener("abort", abort));
    socket.once("secureConnect", () => {
      try {
        const cert = socket.getPeerCertificate();
        const names = String(cert.subjectaltname || "")
          .split(/,\s*/)
          .filter((v) => v.startsWith("DNS:"))
          .map((v) => v.slice(4))
          .slice(0, 100);
        resolve({
          subject: cert.subject?.CN || "",
          issuer: cert.issuer?.CN || cert.issuer?.O || "",
          validFrom: cert.valid_from,
          validTo: cert.valid_to,
          fingerprint: cert.fingerprint256,
          names,
          protocol: socket.getProtocol(),
          authorized: socket.authorized,
          viaProxy: !!tunnel,
          note: tunnel
            ? "Certificado observado a través del proxy; puede pertenecer a la inspección TLS y no al servidor de origen."
            : "Certificado validado mediante TLS y nombre de servidor.",
          source: `https://${target.value}:443`,
          method: "Handshake TLS con validación de certificado y SNI",
        });
      } catch (e) {
        reject(e);
      } finally {
        socket.end();
      }
    });
  });
}
function createResearchEngine(providers = {}) {
  const jobs = new Map(),
    recent = [];
  return {
    async run({ tool, target, id = crypto.randomUUID() } = {}, signal) {
      if (!["dns", "rdap", "tls"].includes(tool) || typeof id !== "string" || id.length > 100)
        throw Error("Herramienta o consulta no válida.");
      const scope = await validateTarget(target);
      if (tool === "tls" && scope.type !== "domain") throw Error("TLS requiere un dominio.");
      const now = Date.now();
      while (recent.length && recent[0] < now - 60000) recent.shift();
      if (jobs.has(id) || jobs.size >= 4 || recent.length >= 24)
        throw Error("Límite de consultas alcanzado; espera un momento.");
      const controller = new AbortController(),
        abort = () => controller.abort();
      signal?.addEventListener("abort", abort, { once: true });
      if (signal?.aborted) abort();
      jobs.set(id, controller);
      recent.push(now);
      const at = new Date().toISOString();
      try {
        const result = await bounded(
          (providers[tool] || { dns: queryDNS, rdap: queryRDAP, tls: queryCertificate }[tool])(
            scope,
            controller.signal,
          ),
          controller.signal,
          20000,
        );
        controller.signal.throwIfAborted();
        const { source, method, ...data } = result;
        return {
          id,
          tool,
          target: scope.value,
          status: "ok",
          at,
          source,
          method,
          data,
          evidence: JSON.stringify(data, null, 2).slice(0, 30000),
          error: "",
        };
      } catch (e) {
        return {
          id,
          tool,
          target: scope.value,
          status: "error",
          at,
          source:
            e.source ||
            (tool === "dns"
              ? "DNS del sistema"
              : tool === "rdap"
                ? "Servicio RDAP público"
                : `https://${scope.value}:443`),
          method: e.method || tool.toUpperCase(),
          data: null,
          evidence: "",
          error: String(e.message || "La consulta falló.").slice(0, 1000),
        };
      } finally {
        controller.abort();
        jobs.delete(id);
        signal?.removeEventListener("abort", abort);
      }
    },
    cancel(id) {
      jobs.get(id)?.abort();
    },
    close() {
      for (const job of jobs.values()) job.abort();
    },
  };
}
module.exports = {
  createResearchEngine,
  publicIP,
  validateTarget,
  queryDNS,
  queryRDAP,
  queryCertificate,
};
