import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  ns.disableLog("weaken");
  ns.disableLog("grow");
  ns.disableLog("sleep");
  const target = String(ns.args[0] ?? "");
  const mode = String(ns.args[1] ?? "sec");
  if (!target) return;
  if (mode === "money") {
    while (ns.getServerMoneyAvailable(target) < ns.getServerMaxMoney(target)) {
      await ns.grow(target);
    }
    return;
  }
  while (ns.getServerSecurityLevel(target) > ns.getServerMinSecurityLevel(target)) {
    await ns.weaken(target);
  }
}
