// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { listServers } from "lib/listServers";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint("This script auto shares every unlocked server.");
    ns.tprint(`Usage: run ${ns.getScriptName()}`);
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()}`);
    return;
  }
  const servers = listServers(ns).filter((s) => ns.hasRootAccess(s));
  for (const server of servers) {
    if (ns.getServerMaxRam(server) > 0) {
      ns.scriptKill("basicHack.js", server);
      ns.scriptKill("share.js", server);
      ns.exec("deploy.js", "home", 1, server, "share.js");
    }
  }
  ns.scriptKill("basicHack.js", "home");
  ns.scriptKill("share.js", "home");
  ns.exec("deploy.js", "home", 1, "--eco", "home", "share.js");
}
