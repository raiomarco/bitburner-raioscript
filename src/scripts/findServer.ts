// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

function recursiveScan(ns: NS, parent: string, server: string, target: string, route: string[]): boolean {
  const children = ns.scan(server);
  for (const child of children) {
    if (parent === child) {
      continue;
    }
    if (child === target) {
      route.unshift(child);
      route.unshift(server);
      return true;
    }

    if (recursiveScan(ns, server, child, target, route)) {
      route.unshift(server);
      return true;
    }
  }
  return false;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean; _: string[] };
  const route: string[] = [];
  const server = args._[0];
  if (!server || args.help) {
    ns.tprint("This script helps you find a server on the network and shows you the path to get to it.");
    ns.tprint(`Usage: run ${ns.getScriptName()} SERVER`);
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()} n00dles`);
    return;
  }

  recursiveScan(ns, "", "home", server, route);
  for (let i = 0; i < route.length; i++) {
    await ns.sleep(500);
    const extra = i > 0 ? "└ " : "";
    const hop = route[i];
    if (hop !== undefined) {
      ns.tprint(`${" ".repeat(i)}${extra}${hop}`);
    }
  }
}

export function autocomplete(data: { servers: string[] }, _args: string[]): string[] {
  return data.servers;
}
