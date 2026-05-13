// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { pickHackTarget } from "lib/hgwTarget";
import { listServers } from "lib/listServers";
import { runDeploy } from "lib/runDeploy";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["min-req-frac", 0],
  ]) as { help: boolean; "min-req-frac": number };
  if (args.help) {
    ns.tprint("This script auto hacks every unlocked server.");
    ns.tprint(`Usage: run ${ns.getScriptName()}`);
    ns.tprint("Optional: --min-req-frac 0.5 = só candidatos com requiredHacking >= metade do teu nível (mais duros).");
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()}`);
    return;
  }
  const servers = listServers(ns).filter((s) => ns.hasRootAccess(s));
  const frac = Number(args["min-req-frac"]);
  const pickOpts = Number.isFinite(frac) && frac > 0 && frac <= 1 ? { minReqFraction: frac } : undefined;
  const recommend = pickHackTarget(ns, pickOpts) ?? "foodnstuff";
  ns.tprint(`Hacking: ${recommend}\n\n`);
  for (const server of servers) {
    if (ns.getServerMaxRam(server) > 0) {
      ns.scriptKill("basicHack.js", server);
      ns.scriptKill("share.js", server);
      runDeploy(ns, { host: server, script: "basicHack.js", scriptArgs: [recommend] });
    }
  }
  ns.scriptKill("basicHack.js", "home");
  ns.scriptKill("share.js", "home");
  runDeploy(ns, {
    host: "home",
    script: "basicHack.js",
    scriptArgs: [recommend],
    eco: true,
  });
}
