const DNS = {
  cloudflare: "https://cloudflare-dns.com/dns-query",
  quad9: "https://dns.quad9.net/dns-query",
};
function resolverOptions(mode, tor = false) {
  if (tor) return { enableBuiltInResolver: false, secureDnsMode: "off" };
  if (mode === "system") return { enableBuiltInResolver: true, secureDnsMode: "off" };
  if (!Object.hasOwn(DNS, mode)) throw Error("Proveedor DNS no válido");
  return { enableBuiltInResolver: true, secureDnsMode: "secure", secureDnsServers: [DNS[mode]] };
}
module.exports = { resolverOptions };
