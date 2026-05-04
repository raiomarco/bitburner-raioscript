// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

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
  if (args.percent < 0 || args.percent > 100) {
    ns.tprint("Percent must be between 0 and 100");
    return;
  }
  const host = args._[0];
  const script = args._[1];
  const script_args = args._.slice(2);
  if (!host || !script) {
    return;
  }
  if (!ns.serverExists(host)) {
    ns.tprint(`Server '${host}' does not exist. Aborting.`);
    return;
  }
  if (!ns.ls(ns.getHostname()).find((f) => f === script)) {
    ns.tprint(`Script '${script}' does not exist. Aborting.`);
    return;
  }
  let threads = Math.floor((ns.getServerMaxRam(host) - ns.getServerUsedRam(host)) / ns.getScriptRam(script));
  if (args.eco) {
    threads = Math.floor(threads * 0.8);
  }
  if (args.percent < 100) {
    threads = Math.floor((threads * args.percent) / 100);
  }
  if (threads < 1) {
    ns.tprint(`Server '${host}' does not have enough RAM to run '${script}'. Aborting.`);
    return;
  }
  ns.tprint(
    `Launching script '${script}' on server '${host}' with ${threads} threads and the following arguments: ${script_args}`,
  );
  ns.scp(script, host, ns.getHostname());
  ns.exec(script, host, threads, ...script_args);
}
