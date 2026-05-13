// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { runDeploy } from "lib/runDeploy";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["eco", false],
    ["percent", 100],
  ]) as { help: boolean; eco: boolean; percent: number; _: string[] };
  if (args.help || args._.length < 2) {
    ns.tprint("This script deploys another script on a server with maximum threads possible.");
    ns.tprint(`Usage: run ${ns.getScriptName()} HOST SCRIPT ARGUMENTS`);
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()} n00dles basic_hack.js foodnstuff`);
    return;
  }
  const host = args._[0];
  const script = args._[1];
  const scriptArgs = args._.slice(2);
  runDeploy(ns, {
    host: host ?? "",
    script: script ?? "",
    scriptArgs,
    eco: args.eco,
    percent: args.percent,
  });
}
