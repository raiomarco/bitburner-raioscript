import type { NS } from "@ns";
import { syncCloudToTargetRam } from "lib/cloudRamSync";
import { installQueuedAugmentations, runAutoAugBuyStep } from "lib/controlCenter/augRoutine";
import { buildWorkUi } from "lib/controlCenter/collect";
import {
  applyAutoCloudTarget,
  type DaemonLastRunKey,
  type DaemonState,
  effectiveWorkloadScript,
  readDaemonState,
  startPickedFactionWork,
  writeDaemonState,
} from "lib/controlCenter/daemonState";
import { acceptFactionInvitesByPolicy } from "lib/controlCenter/factionInvites";
import { runHacknetGreedyStep } from "lib/controlCenter/hacknetRoutine";
import { buildInstallReadiness, countAugInstallQueue, strengthRank } from "lib/controlCenter/installReadiness";
import { isPanelOrchestratorStopRequested } from "lib/controlCenter/orchestratorGate";
import { buildBnEndProgress, pickNextAugCandidate } from "lib/controlCenter/progressMetrics";
import { tryDestroyWorldDaemon } from "lib/controlCenter/wdRoutine";
import { readGameCapabilitiesCached } from "lib/gameCapabilities";
import { HUB_RUNNER } from "lib/hgwConstants";
import { listServers } from "lib/listServers";

export const DAEMON_TICK_MS = {
  autoUnlock: 18_000,
  autoBuy: 90_000,
  autoBackdoor: 150_000,
  workload: 16_000,
  playerFactionRoutine: 55_000,
  autoHacknet: 45_000,
  autoAugBuy: 120_000,
  autoDnetScan: 180_000,
  autoCloudPserv: 72_000,
  autoDnetBrute: 240_000,
  hackHgw: 300_000,
  autoGoIpv: 300_000,
  autoBladeburner: 120_000,
  autoGang: 120_000,
  autoCorp: 180_000,
  autoSleeve: 120_000,
  autoInstallAugments: 120_000,
  autoDestroyWd: 180_000,
} as const;

const P = DAEMON_TICK_MS;

let orchestratorNetHostsMemo: { at: number; hosts: string[] } | null = null;
const ORCHESTRATOR_NET_HOSTS_MS = 1200;

function listServersForOrchestrator(ns: NS): string[] {
  const t = Date.now();
  if (orchestratorNetHostsMemo && t - orchestratorNetHostsMemo.at < ORCHESTRATOR_NET_HOSTS_MS) {
    return orchestratorNetHostsMemo.hosts;
  }
  const hosts = listServers(ns);
  orchestratorNetHostsMemo = { at: t, hosts };
  return hosts;
}

function execHome(ns: NS, script: string, ...scriptArgs: string[]): boolean {
  if (!ns.fileExists(script, "home")) return false;
  if (ns.isRunning(script, "home")) return false;
  const pid = ns.exec(script, "home", 1, ...scriptArgs);
  return pid > 0;
}

function bump(s: { lastRun: Record<DaemonLastRunKey, number> }, k: DaemonLastRunKey, now: number): void {
  s.lastRun[k] = now;
}

function countHgwRunnersHome(ns: NS): number {
  let n = 0;
  try {
    for (const p of ns.ps("home")) {
      if (p.filename === HUB_RUNNER) n += 1;
    }
  } catch {}
  return n;
}

function workloadFleetStale(ns: NS, s: DaemonState): boolean {
  const w = effectiveWorkloadScript(s);
  if (!w) return false;
  let anyHack = false;
  let anyShare = false;
  for (const h of listServersForOrchestrator(ns)) {
    if (!ns.hasRootAccess(h) || ns.getServerMaxRam(h) <= 0) continue;
    if (ns.isRunning("basicHack.js", h)) anyHack = true;
    if (ns.isRunning("share.js", h)) anyShare = true;
  }
  if (s.autoHack && s.hackUsesHgw && s.autoShare) {
    return !anyShare;
  }
  if (s.autoHack && !anyHack) return true;
  if (s.autoShare && !anyShare) return true;
  return false;
}

export async function runDaemonOrchestrator(ns: NS): Promise<void> {
  if (isPanelOrchestratorStopRequested()) return;
  const now = Date.now();
  const s = readDaemonState(ns);
  const caps = readGameCapabilitiesCached(ns);
  let dirty = false;
  let forceWorkload = false;

  if (caps.cloudApi && s.cloudTargetAuto) {
    if (applyAutoCloudTarget(ns, s)) dirty = true;
  }

  const mark = (k: DaemonLastRunKey): void => {
    bump(s, k, now);
    dirty = true;
  };

  if (s.autoUnlock && now - s.lastRun.autoUnlock >= P.autoUnlock) {
    if (execHome(ns, "autoUnlock.js")) {
      mark("autoUnlock");
      forceWorkload = true;
    }
  }

  if (s.autoBuy && now - s.lastRun.autoBuy >= P.autoBuy) {
    const cr = s.autoCloudPserv ? 0 : Math.max(0, Math.min(4096, s.cloudTargetGb));
    const args = cr > 0 ? ["--cloud-ram", String(cr), "--no-workload-exec"] : ["--no-workload-exec"];
    if (execHome(ns, "autoBuy.js", ...args)) {
      mark("autoBuy");
      forceWorkload = true;
    }
  }

  const workloadScript = effectiveWorkloadScript(s);
  if (workloadScript) {
    const fleetStale = workloadFleetStale(ns, s);
    if (forceWorkload || now - s.lastRun.workload >= P.workload || fleetStale) {
      if (execHome(ns, workloadScript)) {
        mark("workload");
      }
    }
  }

  if (s.autoBackdoor && now - s.lastRun.autoBackdoor >= P.autoBackdoor) {
    if (!("singularity" in ns) || !ns.singularity) {
      s.lastRun.autoBackdoor = now;
      dirty = true;
    } else if (execHome(ns, "autoBackdoor.js", "--only-important")) {
      mark("autoBackdoor");
    }
  }

  if (s.autoHacknet && now - s.lastRun.autoHacknet >= P.autoHacknet) {
    try {
      if (runHacknetGreedyStep(ns)) {
        mark("autoHacknet");
      } else {
        bump(s, "autoHacknet", now);
        dirty = true;
      }
    } catch {
      bump(s, "autoHacknet", now);
      dirty = true;
    }
  }

  if (s.autoAugBuy && "singularity" in ns && ns.singularity && now - s.lastRun.autoAugBuy >= P.autoAugBuy) {
    try {
      if (runAutoAugBuyStep(ns)) {
        mark("autoAugBuy");
      } else {
        bump(s, "autoAugBuy", now);
        dirty = true;
      }
    } catch {
      bump(s, "autoAugBuy", now);
      dirty = true;
    }
  }

  if (
    s.autoInstallAugments &&
    caps.singularity &&
    "singularity" in ns &&
    ns.singularity &&
    now - s.lastRun.autoInstallAugments >= P.autoInstallAugments
  ) {
    const p = ns.getPlayer();
    const workUi = buildWorkUi(ns, s, p, caps);
    const q = countAugInstallQueue(ns);
    const sharedAug =
      workUi.singularityOk && caps.singularity && q.queued > 0 ? pickNextAugCandidate(ns, p, caps) : undefined;
    const readiness = buildInstallReadiness(ns, p, workUi, caps, q.queued, q.installed, sharedAug);
    const rankOk =
      readiness.strength !== "none" && strengthRank(readiness.strength) >= strengthRank(s.autoInstallMinStrength);
    const queueOk = q.queued >= s.autoInstallMinQueued;
    if (q.queued > 0 && rankOk && queueOk) {
      try {
        if (installQueuedAugmentations(ns)) {
          mark("autoInstallAugments");
        } else {
          bump(s, "autoInstallAugments", now);
          dirty = true;
        }
      } catch {
        bump(s, "autoInstallAugments", now);
        dirty = true;
      }
    } else {
      bump(s, "autoInstallAugments", now);
      dirty = true;
    }
  }

  if (
    s.autoDestroyWd &&
    caps.singularity &&
    "singularity" in ns &&
    ns.singularity &&
    now - s.lastRun.autoDestroyWd >= P.autoDestroyWd
  ) {
    const p = ns.getPlayer();
    const bn = buildBnEndProgress(ns, p, caps, listServersForOrchestrator(ns));
    if (tryDestroyWorldDaemon(ns, s, bn)) {
      mark("autoDestroyWd");
    } else {
      bump(s, "autoDestroyWd", now);
      dirty = true;
    }
  }

  if (s.autoCloudPserv && caps.cloudApi && s.cloudTargetGb > 0 && now - s.lastRun.autoCloudPserv >= P.autoCloudPserv) {
    try {
      const r = await syncCloudToTargetRam(ns, s.cloudTargetGb, s.cloudReserve, 64, {
        isCancelled: isPanelOrchestratorStopRequested,
      });
      mark("autoCloudPserv");
      if (r.purchased + r.upgraded > 0) {
        if (s.autoHack && s.hackUsesHgw) execHome(ns, "autoBatch.js");
        else execHome(ns, "autoHack.js");
      }
    } catch {
      bump(s, "autoCloudPserv", now);
      dirty = true;
    }
  }

  if (s.autoDnetScan && now - s.lastRun.autoDnetScan >= P.autoDnetScan) {
    if (!caps.dnetApi || !caps.darkscapeNavigator) {
      bump(s, "autoDnetScan", now);
      dirty = true;
    } else if (execHome(ns, "dnetScan.js")) {
      mark("autoDnetScan");
    } else {
      bump(s, "autoDnetScan", now);
      dirty = true;
    }
  }

  if (s.autoDnetBrute && caps.dnetApi && caps.darkscapeNavigator && now - s.lastRun.autoDnetBrute >= P.autoDnetBrute) {
    if (execHome(ns, "dnetAuto.js", "--max-hosts", "6", "--max-auth-per-host", "12", "--heartbleed-between")) {
      mark("autoDnetBrute");
    } else {
      bump(s, "autoDnetBrute", now);
      dirty = true;
    }
  }

  if (s.autoHack && s.hackUsesHgw) {
    const need = s.hgwFleetMode === "multi" ? 2 : 1;
    const have = countHgwRunnersHome(ns);
    const batchRunning = ns.isRunning("autoBatch.js", "home");
    const needHgwHeal = have < need && !batchRunning;
    const hgwDue = now - s.lastRun.hackHgw >= P.hackHgw;
    if (needHgwHeal || hgwDue) {
      if (execHome(ns, "autoBatch.js")) {
        mark("hackHgw");
      } else if (hgwDue) {
        bump(s, "hackHgw", now);
        dirty = true;
      }
    }
  }

  if (s.autoGoIpv && caps.goApi && now - s.lastRun.autoGoIpv >= P.autoGoIpv) {
    if (execHome(ns, "goIpvAuto.js", "--max-moves", "8")) {
      mark("autoGoIpv");
    } else {
      bump(s, "autoGoIpv", now);
      dirty = true;
    }
  }

  if (s.autoBladeburner && caps.bladeburnerApi && now - s.lastRun.autoBladeburner >= P.autoBladeburner) {
    if (execHome(ns, "bladeAuto.js")) {
      mark("autoBladeburner");
    } else {
      bump(s, "autoBladeburner", now);
      dirty = true;
    }
  }

  if (s.autoGang && caps.gangApi && now - s.lastRun.autoGang >= P.autoGang) {
    if (execHome(ns, "gangAuto.js")) {
      mark("autoGang");
    } else {
      bump(s, "autoGang", now);
      dirty = true;
    }
  }

  if (s.autoCorp && caps.corpApi && now - s.lastRun.autoCorp >= P.autoCorp) {
    if (execHome(ns, "corpAuto.js")) {
      mark("autoCorp");
    } else {
      bump(s, "autoCorp", now);
      dirty = true;
    }
  }

  if (s.autoSleeve && caps.sleeveApi && now - s.lastRun.autoSleeve >= P.autoSleeve) {
    if (execHome(ns, "sleeveAuto.js")) {
      mark("autoSleeve");
    } else {
      bump(s, "autoSleeve", now);
      dirty = true;
    }
  }

  if (
    s.autoFactionRoutine &&
    "singularity" in ns &&
    ns.singularity &&
    now - s.lastRun.playerFactionRoutine >= P.playerFactionRoutine
  ) {
    try {
      acceptFactionInvitesByPolicy(ns);
    } catch {}
    if (!ns.singularity.isBusy()) {
      startPickedFactionWork(ns);
    }
    bump(s, "playerFactionRoutine", now);
    dirty = true;
  }

  if (dirty) writeDaemonState(ns, s);
}
