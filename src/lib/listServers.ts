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

function scan(ns: NS, server: string, parent: string, list: string[], visited: Set<string>): void {
  const children = ns.scan(server);
  for (const child of children) {
    if (parent === child) {
      continue;
    }
    if (visited.has(child)) {
      continue;
    }
    visited.add(child);
    if (shouldIncludeListedHost(child)) {
      list.push(child);
    }
    scan(ns, child, server, list, visited);
  }
}

export function listServers(ns: NS): string[] {
  const list: string[] = [];
  const visited = new Set<string>(["home"]);
  scan(ns, "home", "", list, visited);
  return list;
}
