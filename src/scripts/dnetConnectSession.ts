import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["host", ""],
    ["password", ""],
  ]) as { help: boolean; host: string; password: string };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} --host HOST --password SENHA`);
    ns.tprint(
      `Abre sessão sem precisar de vizinho direto se você já autenticou nesse host antes (ver doc connectToSession + backdoor/stasis).`,
    );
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

  const r = ns.dnet.connectToSession(host, password);
  ns.tprint(JSON.stringify(r));
}
