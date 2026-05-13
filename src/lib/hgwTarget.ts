import type { NS } from "@ns";

import { freeRamGb } from "lib/hgwAllocate";
import { listServers } from "lib/listServers";

export function rootedRamHosts(ns: NS): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const h of ["home", ...listServers(ns)]) {
    if (seen.has(h)) continue;
    seen.add(h);
    if (!ns.serverExists(h) || !ns.hasRootAccess(h)) continue;
    if (ns.getServerMaxRam(h) <= 0) continue;
    if (h.startsWith("hacknet-server-") || h.startsWith("hacknet-node-")) continue;
    out.push(h);
  }
  return out;
}

export type PickHackTargetOpts = {
  minReqFraction?: number;
  excludeHost?: string;
  netHosts?: readonly string[];
};

export function pickHackTarget(ns: NS, opts?: PickHackTargetOpts): string | null {
  const level = ns.getHackingLevel();
  let minReq = 0;
  const frac = opts?.minReqFraction;
  if (typeof frac === "number" && Number.isFinite(frac) && frac > 0 && frac <= 1) {
    minReq = Math.max(1, Math.floor(level * frac));
  }
  const relEps = 1e-9;
  let bestHost = "";
  let bestScore = 0;
  let bestBackdoor = false;
  const nh = opts?.netHosts;
  const candidates =
    nh && nh.length > 0 ? new Set<string>(["home", ...nh]) : new Set<string>(["home", ...listServers(ns)]);
  const ex = opts?.excludeHost;
  for (const h of candidates) {
    if (ex && h === ex) continue;
    if (!ns.serverExists(h) || !ns.hasRootAccess(h)) continue;
    if (h.startsWith("hacknet-server-") || h.startsWith("hacknet-node-")) continue;
    let s: ReturnType<NS["getServer"]>;
    let req: number;
    let maxM: number;
    let hackT: number;
    let chance: number;
    let pct: number;
    try {
      s = ns.getServer(h);
      if (s.purchasedByPlayer && h !== "home") continue;
      req = ns.getServerRequiredHackingLevel(h);
      maxM = ns.getServerMaxMoney(h);
      if (req > level || maxM <= 0) continue;
      if (minReq > 0 && req < minReq) continue;
      hackT = ns.getHackTime(h);
      chance = ns.hackAnalyzeChance(h);
      pct = ns.hackAnalyze(h);
    } catch {
      continue;
    }
    if (!Number.isFinite(hackT) || hackT <= 0) continue;
    if (!Number.isFinite(chance) || chance <= 0) continue;
    if (!Number.isFinite(pct) || pct <= 0) continue;
    const score = ((maxM * chance * pct) / hackT) * Math.sqrt(chance);
    const bd = s.backdoorInstalled === true;
    const close = bestScore > 0 && Math.abs(score - bestScore) <= relEps * Math.max(score, bestScore);
    const preferBd = close && bd && !bestBackdoor && score + 1e-15 * Math.max(bestScore, 1) >= bestScore;
    if (score > bestScore || preferBd) {
      bestScore = score;
      bestHost = h;
      bestBackdoor = bd;
    }
  }
  return bestHost || null;
}

export function pickSecondaryHackTarget(ns: NS, primary: string, opts?: PickHackTargetOpts): string | null {
  return pickHackTarget(ns, { ...opts, excludeHost: primary });
}

export function splitFleetBalanced(ns: NS, fleet: readonly string[]): [string[], string[]] {
  if (fleet.length < 2) return [[...fleet], []];
  const sorted = [...fleet].toSorted((a, b) => freeRamGb(ns, b) - freeRamGb(ns, a));
  const a: string[] = [];
  const b: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const host = sorted[i];
    if (!host) continue;
    (i % 2 === 0 ? a : b).push(host);
  }
  return [a, b];
}

export function minCpuCoresAmongFleet(ns: NS, fleet: readonly string[]): number {
  let m = 256;
  for (const h of fleet) {
    try {
      const s = ns.getServer(h);
      const c = s.cpuCores;
      m = Math.min(m, Math.max(1, c));
    } catch {
      m = Math.min(m, 1);
    }
  }
  return m < 256 ? m : 1;
}
