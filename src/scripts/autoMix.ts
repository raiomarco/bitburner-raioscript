// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { listServers } from "lib/listServers";
import { runDeploy } from "lib/runDeploy";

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
      runDeploy(ns, {
        host: server,
        script: "basicHack.js",
        scriptArgs: [recommend],
        percent: 50,
      });
      runDeploy(ns, { host: server, script: "share.js", percent: 50 });
    }
  }
  ns.scriptKill("basicHack.js", "home");
  ns.scriptKill("share.js", "home");
  runDeploy(ns, {
    host: "home",
    script: "basicHack.js",
    scriptArgs: [recommend],
    percent: 50,
    eco: true,
  });
  runDeploy(ns, { host: "home", script: "share.js", percent: 50, eco: true });
}
