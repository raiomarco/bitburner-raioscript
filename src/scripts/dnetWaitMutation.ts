import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["times", 1],
  ]) as { help: boolean; times: number };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} [--times 1]`);
    ns.tprint(`Dorme até a próxima mutação da rede darknet (reconfiguração/movimento).`);
    return;
  }

  if (!("dnet" in ns) || ns.dnet === undefined) {
    ns.tprint("dnet indisponível.");
    return;
  }

  const n = Math.max(1, Math.floor(Number(args.times)) || 1);
  for (let i = 0; i < n; i++) {
    await ns.dnet.nextMutation();
    ns.tprint(`mutação ${i + 1}/${n}`);
  }
}
