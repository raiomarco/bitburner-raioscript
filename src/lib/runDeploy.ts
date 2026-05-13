import type { NS } from "@ns";

export type RunDeployOptions = {
  host: string;
  script: string;
  scriptArgs?: readonly string[];
  eco?: boolean;
  percent?: number;
};

export function runDeploy(ns: NS, opts: RunDeployOptions): boolean {
  const { host, script, eco = false, percent = 100 } = opts;
  const scriptArgs = opts.scriptArgs ?? [];
  if (percent < 0 || percent > 100) {
    ns.tprint("Percent must be between 0 and 100");
    return false;
  }
  if (!host || !script) {
    return false;
  }
  if (!ns.serverExists(host)) {
    ns.tprint(`Server '${host}' does not exist. Aborting.`);
    return false;
  }
  const sourceHost = ns.getHostname();
  if (!ns.ls(sourceHost).includes(script)) {
    ns.tprint(`Script '${script}' does not exist. Aborting.`);
    return false;
  }
  const scriptRam = ns.getScriptRam(script);
  ns.scriptKill(script, host);
  let threads = Math.floor((ns.getServerMaxRam(host) - ns.getServerUsedRam(host)) / scriptRam);
  if (eco) {
    threads = Math.floor(threads * 0.8);
  }
  if (percent < 100) {
    threads = Math.floor((threads * percent) / 100);
  }
  if (threads < 1) {
    ns.tprint(`Server '${host}' does not have enough RAM to run '${script}'. Aborting.`);
    return false;
  }
  ns.tprint(
    `Launching script '${script}' on server '${host}' with ${threads} threads and the following arguments: ${[...scriptArgs]}`,
  );
  ns.scp(script, host, sourceHost);
  const pid = ns.exec(script, host, threads, ...scriptArgs);
  return pid > 0;
}
