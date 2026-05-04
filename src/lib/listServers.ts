// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

function shouldIncludeListedHost(hostname: string): boolean {
  if (hostname === "home") {
    return false;
  }
  if (hostname.startsWith("hacknet-server-") || hostname.startsWith("hacknet-node-")) {
    return false;
  }
  return true;
}

function scan(ns: NS, parent: string, server: string, list: string[]): void {
  const children = ns.scan(server);
  for (const child of children) {
    if (parent === child) {
      continue;
    }
    if (shouldIncludeListedHost(child)) {
      list.push(child);
    }
    scan(ns, server, child, list);
  }
}

export function listServers(ns: NS): string[] {
  const list: string[] = [];
  scan(ns, "", "home", list);
  return list;
}
