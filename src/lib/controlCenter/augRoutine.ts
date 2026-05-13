import type { FactionName, NS } from "@ns";

import { CLOUD_TARGET_MIN_GB, readDaemonState, writeDaemonState } from "lib/controlCenter/daemonState";
import { pickNextAugCandidate } from "lib/controlCenter/progressMetrics";
import { readGameCapabilities } from "lib/gameCapabilities";

export function tryPurchaseRecommendedAug(ns: NS): boolean {
  if (!("singularity" in ns) || !ns.singularity) return false;
  const sig = ns.singularity;
  const p = ns.getPlayer();
  const caps = readGameCapabilities(ns);
  const c = pickNextAugCandidate(ns, p, caps);
  if (!c) return false;
  if (c.rep < c.needRep || p.money < c.price) return false;
  return sig.purchaseAugmentation(c.faction, c.aug);
}

export function tryPurchaseAugFromFaction(ns: NS, faction: FactionName, aug: string): boolean {
  if (!("singularity" in ns) || !ns.singularity) return false;
  return ns.singularity.purchaseAugmentation(faction, aug);
}

export function installQueuedAugmentations(ns: NS, cbOverride?: string): boolean {
  if (!("singularity" in ns) || !ns.singularity) return false;
  const s = readDaemonState(ns);
  const cb = (cbOverride ?? s.installCbScript).trim() || "startup.js";
  if (!ns.fileExists(cb, "home")) {
    try {
      ns.tprint(`painel: falta ${cb} na home para pós-reset`);
    } catch {}
    return false;
  }
  s.cloudTargetGb = CLOUD_TARGET_MIN_GB;
  s.cloudTargetAuto = true;
  s.lastRun.autoCloudPserv = 0;
  s.lastRun.autoBuy = 0;
  writeDaemonState(ns, s);
  try {
    ns.singularity.installAugmentations(cb);
    return true;
  } catch {
    return false;
  }
}

export function runAutoAugBuyStep(ns: NS): boolean {
  return tryPurchaseRecommendedAug(ns);
}
