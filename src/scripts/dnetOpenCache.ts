import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["file", ""],
    ["quietToast", false],
  ]) as { help: boolean; file: string; quietToast: boolean };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} [--file x.cache] [--quietToast]`);
    ns.tprint(`Sem --file, só lista arquivos .cache no host atual. Rode no mesmo host onde está o .cache.`);
    return;
  }

  if (!("dnet" in ns) || ns.dnet === undefined) {
    ns.tprint("dnet indisponível.");
    return;
  }

  const here = ns.getHostname();
  const want = String(args.file).trim();
  if (!want) {
    const caches = ns.ls(here).filter((f) => f.endsWith(".cache"));
    ns.tprint(caches.length > 0 ? caches.join("\n") : "(nenhum .cache neste host)");
    return;
  }

  const r = ns.dnet.openCache(want, args.quietToast === true);
  ns.tprint(JSON.stringify(r));
}
