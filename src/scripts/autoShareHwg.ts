import type { NS } from "@ns";

import { SHARE_DEPLOY_PERCENT_HWGW } from "lib/hgwConstants";
import { listServers } from "lib/listServers";
import { runDeploy } from "lib/runDeploy";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint(`Usage: run ${ns.getScriptName()}`);
    return;
  }
  const servers = listServers(ns).filter((x) => ns.hasRootAccess(x));
  const pct = SHARE_DEPLOY_PERCENT_HWGW;
  for (const server of servers) {
    if (ns.getServerMaxRam(server) <= 0) continue;
    ns.scriptKill("basicHack.js", server);
    ns.scriptKill("share.js", server);
    runDeploy(ns, { host: server, script: "share.js", percent: pct });
  }
  ns.scriptKill("basicHack.js", "home");
  ns.scriptKill("share.js", "home");
  runDeploy(ns, { host: "home", script: "share.js", percent: pct, eco: true });
}
