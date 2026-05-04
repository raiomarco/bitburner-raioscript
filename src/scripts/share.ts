// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint("This script will share ram of the current server to boost faction reputation.");
    ns.tprint(`USAGE: run ${ns.getScriptName()}`);
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()}`);
    return;
  }
  while (true) {
    await ns.share();
  }
}
