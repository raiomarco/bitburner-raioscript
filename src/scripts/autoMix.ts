// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { listServers } from "lib/listServers";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint("This script auto hacks every unlocked server.");
    ns.tprint(`Usage: run ${ns.getScriptName()}`);
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()}`);
    return;
  }
  const servers = listServers(ns).filter((s) => ns.hasRootAccess(s));
  let recommend = "foodnstuff";
  let recommendValue = 0;
  for (const server of servers) {
    const maxMoney = ns.getServerMaxMoney(server);
    const shouldHack = ns.getServerRequiredHackingLevel(server) < ns.getHackingLevel() / 2 && maxMoney > 0;
    if (!shouldHack) continue;
    if (maxMoney > recommendValue) {
      recommend = server;
      recommendValue = maxMoney;
    }
  }
  ns.tprint(`Hacking: ${recommend}\n\n`);
  for (const server of servers) {
    if (ns.getServerMaxRam(server) > 0) {
      ns.scriptKill("basicHack.js", server);
      ns.scriptKill("share.js", server);
      ns.exec("deploy.js", "home", 1, "--percent", "50", server, "basicHack.js", recommend);
      ns.exec("deploy.js", "home", 1, "--percent", "50", server, "share.js");
    }
  }
  ns.scriptKill("basicHack.js", "home");
  ns.scriptKill("share.js", "home");
  ns.exec("deploy.js", "home", 1, "--percent", "50", "--eco", "home", "basicHack.js", recommend);
  ns.exec("deploy.js", "home", 1, "--percent", "50", "--eco", "home", "share.js");
}
