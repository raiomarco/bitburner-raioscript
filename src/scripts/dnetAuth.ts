import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["host", ""],
    ["password", ""],
    ["extraMs", 0],
  ]) as { help: boolean; host: string; password: string; extraMs: number };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} --host HOST --password SENHA [--extraMs 0]`);
    ns.tprint(`O alvo precisa ser vizinho direto do host onde o script roda. Use -t N no run para auth mais rápido.`);
    return;
  }

  const host = String(args.host).trim();
  const password = String(args.password);
  if (!host || !password) {
    ns.tprint("faltou --host ou --password");
    return;
  }

  if (!("dnet" in ns) || ns.dnet === undefined) {
    ns.tprint("dnet indisponível.");
    return;
  }

  const extra = Number(args.extraMs);
  const r = await ns.dnet.authenticate(host, password, Number.isFinite(extra) ? extra : 0);
  ns.tprint(JSON.stringify(r));
}
