import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["host", ""],
    ["peek", false],
    ["logs", 1],
    ["extraMs", 0],
  ]) as { help: boolean; host: string; peek: boolean; logs: number; extraMs: number };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} --host HOST [--peek] [--logs 1] [--extraMs 0]`);
    ns.tprint(`Puxa logs do alvo (precisa charisma suficiente). --peek não consome as linhas.`);
    return;
  }

  const host = String(args.host).trim();
  if (!host) {
    ns.tprint("faltou --host");
    return;
  }

  if (!("dnet" in ns) || ns.dnet === undefined) {
    ns.tprint("dnet indisponível.");
    return;
  }

  const logsToCapture = Math.max(1, Math.floor(Number(args.logs)) || 1);
  const extra = Number(args.extraMs);
  const r = await ns.dnet.heartbleed(host, {
    peek: args.peek === true,
    logsToCapture,
    additionalMsec: Number.isFinite(extra) ? extra : 0,
  });
  ns.tprint(JSON.stringify(r));
}
