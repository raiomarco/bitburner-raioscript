// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { listServers } from "lib/listServers";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["filter", false],
  ]) as { help: boolean; filter: boolean };
  if (args.help) {
    ns.tprint("This script lists all servers on which you can run scripts.");
    ns.tprint(`Usage: run ${ns.getScriptName()}`);
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()}`);
    return;
  }
  const servers = listServers(ns)
    .filter((s) => ns.hasRootAccess(s))
    .concat(["home"]);
  let recommend = "";
  let recommendValue = 0;
  for (const server of servers) {
    const used = ns.getServerUsedRam(server);
    const max = ns.getServerMaxRam(server);
    const maxMoney = ns.getServerMaxMoney(server);
    const reqHackLvl = ns.getServerRequiredHackingLevel(server);
    const shouldHack = reqHackLvl < ns.getHackingLevel() / 2 && maxMoney > 0;
    if (args.filter && !shouldHack) continue;
    ns.tprint(
      `${server} is opened. ${used} GB / ${max} GB (${((100 * used) / max).toFixed(2)}%) | MaxMoney: ${maxMoney} | HackLevel: ${reqHackLvl} | hack?: ${shouldHack}`,
    );
    if (maxMoney > recommendValue) {
      recommend = server;
      recommendValue = maxMoney;
    }
  }
  ns.tprint(`\n\n    Recommended: ${recommend}\n\n`);
}
