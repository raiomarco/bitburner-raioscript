import type { NS } from "@ns";

import type { HgwCounts } from "lib/hgwPlan";

export type HostThreads = { host: string; threads: number };

export type HgwPlacement = {
  hack: HostThreads[];
  grow: HostThreads[];
  weakenHack: HostThreads[];
  weakenGrow: HostThreads[];
};

export type HgwAllocateOpts = {
  homeReserveGb?: number;
};

export function freeRamGb(ns: NS, host: string): number {
  return Math.max(0, ns.getServerMaxRam(host) - ns.getServerUsedRam(host));
}

export function freeRamGbForHgw(ns: NS, host: string, homeReserveGb: number): number {
  const b = freeRamGb(ns, host);
  if (host !== "home" || homeReserveGb <= 0) return b;
  return Math.max(0, b - homeReserveGb);
}

export function threadsFromParts(parts: readonly { threads: number }[]): number {
  let s = 0;
  for (const p of parts) s += p.threads;
  return s;
}

function placeThreadsOnMap(state: Map<string, number>, scriptRam: number, threadNeed: number): HostThreads[] | null {
  if (threadNeed < 1) return [];
  if (scriptRam <= 0) return null;
  let need = threadNeed;
  const out: HostThreads[] = [];
  const order = [...state.entries()].sort((a, b) => b[1] - a[1]);
  for (const [h, free] of order) {
    if (need <= 0) break;
    const cap = Math.floor(free / scriptRam);
    const take = Math.min(cap, need);
    if (take > 0) {
      out.push({ host: h, threads: take });
      state.set(h, free - take * scriptRam);
      need -= take;
    }
  }
  return need > 0 ? null : out;
}

export function fleetRamSumForHgw(ns: NS, hosts: readonly string[], homeReserveGb: number): number {
  let s = 0;
  for (const h of hosts) s += freeRamGbForHgw(ns, h, homeReserveGb);
  return s;
}

type PhaseKey = "hack" | "grow" | "weakenHack" | "weakenGrow";

export function allocateHgwBatch(
  ns: NS,
  fleet: readonly string[],
  counts: HgwCounts,
  paths: { hack: string; grow: string; weaken: string },
  opts?: HgwAllocateOpts,
): HgwPlacement | null {
  const homeReserveGb = opts?.homeReserveGb ?? 0;
  const state = new Map<string, number>();
  for (const h of fleet) state.set(h, freeRamGbForHgw(ns, h, homeReserveGb));
  const rh = ns.getScriptRam(paths.hack);
  const rg = ns.getScriptRam(paths.grow);
  const rw = ns.getScriptRam(paths.weaken);
  const phases: { key: PhaseKey; scriptRam: number; need: number; ramEst: number }[] = [
    { key: "hack" as const, scriptRam: rh, need: counts.hack, ramEst: counts.hack * rh },
    { key: "grow" as const, scriptRam: rg, need: counts.grow, ramEst: counts.grow * rg },
    { key: "weakenHack" as const, scriptRam: rw, need: counts.weakenHack, ramEst: counts.weakenHack * rw },
    { key: "weakenGrow" as const, scriptRam: rw, need: counts.weakenGrow, ramEst: counts.weakenGrow * rw },
  ].toSorted((a, b) => b.ramEst - a.ramEst);

  const out: HgwPlacement = { hack: [], grow: [], weakenHack: [], weakenGrow: [] };

  for (const ph of phases) {
    const placed = placeThreadsOnMap(state, ph.scriptRam, ph.need);
    if (!placed) return null;
    if (ph.key === "hack") out.hack = placed;
    else if (ph.key === "grow") out.grow = placed;
    else if (ph.key === "weakenHack") out.weakenHack = placed;
    else out.weakenGrow = placed;
  }
  return out;
}
