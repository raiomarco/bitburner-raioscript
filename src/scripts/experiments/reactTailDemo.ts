import type { NS } from "@ns";

import { buildTailDashboard, collectTailDashboardDto } from "lib/experiments/reactUi/tailDashboard";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["interval", 1500],
    ["ticks", 24],
  ]) as {
    help: boolean;
    interval: number;
    ticks: number;
  };

  if (args.help || ns.args.includes("--help") || ns.args.includes("-h")) {
    ns.tprint("Experimento: painel vivo no tail com ns.printRaw + React.");
    ns.tprint(`Uso: run ${ns.getScriptName()} [--interval ms] [--ticks n]`);
    ns.tprint("Default: interval 1500ms, ticks 24 (termina só). Ctrl+C ou kill no caso de loop.");
    return;
  }

  const interval = Math.max(200, Number(args.interval) || 1500);
  const ticksRaw = Number(args.ticks);
  const ticks = Number.isFinite(ticksRaw) && ticksRaw > 0 ? Math.floor(ticksRaw) : 24;

  ns.ui.setTailTitle("experiments / reactTailDemo");
  ns.ui.openTail();

  let n = 0;
  while (n < ticks) {
    ns.clearLog();
    ns.printRaw(buildTailDashboard(collectTailDashboardDto(ns)));
    n += 1;
    await ns.asleep(interval);
  }
}
