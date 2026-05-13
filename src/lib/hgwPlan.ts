import type { NS, Server } from "@ns";

import { BATCH_RAM_HEADROOM, TICK_MS } from "lib/hgwConstants";

export type HgwDelays = {
  hack: number;
  grow: number;
  weakenHack: number;
  weakenGrow: number;
};

export type HgwCounts = {
  hack: number;
  grow: number;
  weakenHack: number;
  weakenGrow: number;
};

export function ms(n: number): number {
  return Math.max(0, Math.round(n));
}

export function weakenThreadsForDelta(ns: NS, securityIncrease: number): number {
  if (securityIncrease <= 0) return 1;
  let lo = 1;
  let hi = 200000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (ns.weakenAnalyze(mid) >= securityIncrease) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

export function computeDelays(ns: NS, target: string): HgwDelays {
  const h = ns.getHackTime(target);
  const g = ns.getGrowTime(target);
  const w = ns.getWeakenTime(target);
  return {
    hack: ms(w - TICK_MS - h),
    grow: ms(w + TICK_MS - g),
    weakenHack: 0,
    weakenGrow: ms(5 * TICK_MS),
  };
}

function planThreadsFormulas(
  ns: NS,
  target: string,
  stealFraction: number,
  maxM: number,
  cores: number,
): HgwCounts | null {
  if (!("formulas" in ns) || !ns.formulas) return null;
  try {
    const p = ns.getPlayer();
    const srv = ns.getServer(target) as Server;
    if (!srv || (srv.moneyMax ?? 0) <= 0) return null;
    const want = maxM * stealFraction;
    const ht = ns.hackAnalyzeThreads(target, want);
    if (ht < 1 || !Number.isFinite(ht)) return null;
    const hackThreads = Math.max(1, Math.floor(ht));
    const hp = ns.formulas.hacking.hackPercent(srv, p);
    const portion = Math.min(0.999, hackThreads * hp);
    if (portion <= 0) return null;
    const after = Math.max(1, maxM * (1 - portion));
    const sim = { ...srv, moneyAvailable: after } as Server;
    const growRaw = ns.formulas.hacking.growThreads(sim, p, maxM, cores);
    if (!Number.isFinite(growRaw) || growRaw < 1) return null;
    const growThreads = Math.max(1, Math.ceil(growRaw));
    const hs = ns.hackAnalyzeSecurity(hackThreads, target);
    const gs = ns.growthAnalyzeSecurity(growThreads, target);
    return {
      hack: hackThreads,
      grow: growThreads,
      weakenHack: weakenThreadsForDelta(ns, hs),
      weakenGrow: weakenThreadsForDelta(ns, gs),
    };
  } catch {
    return null;
  }
}

export function planThreadsForSteal(
  ns: NS,
  target: string,
  stealFraction: number,
  growPlanCores = 1,
): HgwCounts | null {
  const maxM = ns.getServerMaxMoney(target);
  if (maxM <= 0) return null;
  const cores = Math.max(1, Math.floor(growPlanCores));
  const viaFormulas = planThreadsFormulas(ns, target, stealFraction, maxM, cores);
  if (viaFormulas) return viaFormulas;

  const want = maxM * stealFraction;
  const ht = ns.hackAnalyzeThreads(target, want);
  if (ht < 1 || !Number.isFinite(ht)) return null;
  const hackThreads = Math.max(1, Math.floor(ht));
  const per = ns.hackAnalyze(target);
  const portion = Math.min(0.999, hackThreads * per);
  if (portion <= 0) return null;
  const mult = 1 / (1 - portion);
  const growRaw = ns.growthAnalyze(target, mult);
  const growThreads = Math.max(1, Math.ceil(growRaw));
  const hs = ns.hackAnalyzeSecurity(hackThreads, target);
  const gs = ns.growthAnalyzeSecurity(growThreads, target);
  return {
    hack: hackThreads,
    grow: growThreads,
    weakenHack: weakenThreadsForDelta(ns, hs),
    weakenGrow: weakenThreadsForDelta(ns, gs),
  };
}

export function batchRamUsageGb(
  ns: NS,
  paths: { hack: string; grow: string; weaken: string },
  counts: HgwCounts,
): number {
  const rh = ns.getScriptRam(paths.hack);
  const rg = ns.getScriptRam(paths.grow);
  const rw = ns.getScriptRam(paths.weaken);
  return counts.hack * rh + counts.grow * rg + (counts.weakenHack + counts.weakenGrow) * rw;
}

export function launchSpacingMs(
  weakenTime: number,
  fleetRamGb: number,
  ramPerBatchGb: number,
  batchSepBase: number,
): number {
  if (ramPerBatchGb <= 0) return Math.max(batchSepBase, weakenTime + TICK_MS * 2);
  const maxFlight = Math.max(1, Math.floor((fleetRamGb * BATCH_RAM_HEADROOM) / ramPerBatchGb));
  const spacing = Math.max(batchSepBase, weakenTime / maxFlight);
  return Math.max(20, Math.ceil(spacing));
}
