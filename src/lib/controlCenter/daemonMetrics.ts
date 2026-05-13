import type { NS, ProgramName } from "@ns";

import { IMPORTANT_BACKDOOR_HOSTS } from "lib/constants/backdoorImportantHosts";
import { type DaemonState, effectiveWorkloadScript } from "lib/controlCenter/daemonState";
import type { GameCapabilities } from "lib/gameCapabilities";
import { pickHackTarget } from "lib/hgwTarget";

const HOME = "home";

export type CloudMetrics =
  | { ok: false; note: string }
  | {
      ok: true;
      targetGb: number;
      limit: number;
      empty: number;
      below: number;
      okCount: number;
      reserveUsed: number;
      nextStepCost: number | null;
      nextStepDesc: string | null;
      totalSyncCost: number | null;
      shortfallNext: number | null;
      shortfallTotal: number | null;
      moneyAvail: number;
    };

export type BackdoorMetrics = {
  importantListed: number;
  importantDiscovered: number;
  importantReachable: number;
  importantWithBd: number;
  impNoPath: number;
  impNoRoot: number;
  impLowSkill: number;
  impPurchased: number;
  impNeedBd: number;
  queueImportant: number;
  queueAll: number;
};

export type DaemonMetrics = {
  lines: string[];
  cloud: CloudMetrics;
  backdoor: BackdoorMetrics;
};

function moneyShort(raw: number): string {
  if (!Number.isFinite(raw)) return String(raw);
  if (raw >= 1e9) return `${(raw / 1e9).toFixed(2)}b`;
  if (raw >= 1e6) return `${(raw / 1e6).toFixed(2)}m`;
  if (raw >= 1e3) return `${(raw / 1e3).toFixed(2)}k`;
  return raw.toFixed(0);
}

function unlockSnapshot(
  ns: NS,
  openPorts: number,
  netHosts: readonly string[],
): { openPorts: number; nukable: number; blocked: number } {
  let nukable = 0;
  let blocked = 0;
  for (const server of netHosts) {
    if (!ns.serverExists(server) || ns.hasRootAccess(server)) continue;
    const req = ns.getServerNumPortsRequired(server);
    if (req <= openPorts) nukable++;
    else blocked++;
  }
  return { openPorts, nukable, blocked };
}

function rootedBackdoorCandidates(ns: NS, onlyImportant: boolean, netHosts: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const host of netHosts) {
    if (seen.has(host)) {
      continue;
    }
    seen.add(host);
    if (host === HOME) {
      continue;
    }
    if (!ns.serverExists(host)) {
      continue;
    }
    if (!ns.hasRootAccess(host)) {
      continue;
    }
    const needHack = ns.getServerRequiredHackingLevel(host);
    if (!Number.isFinite(needHack) || needHack > ns.getHackingLevel()) {
      continue;
    }
    const srv = ns.getServer(host);
    if (srv.purchasedByPlayer) {
      continue;
    }
    if (srv.backdoorInstalled === true) {
      continue;
    }
    if (onlyImportant && !IMPORTANT_BACKDOOR_HOSTS.has(host)) {
      continue;
    }
    out.push(host);
  }
  out.sort((a, b) => a.localeCompare(b));
  return out;
}

function orchestratorQueueSize(ns: NS, onlyImportant: boolean, netHosts: readonly string[]): number {
  return rootedBackdoorCandidates(ns, onlyImportant, netHosts).length;
}

function importantBackdoorBreakdown(
  ns: NS,
  knownFromHome: ReadonlySet<string>,
): {
  importantListed: number;
  importantDiscovered: number;
  importantReachable: number;
  importantWithBd: number;
  impNoPath: number;
  impNoRoot: number;
  impLowSkill: number;
  impPurchased: number;
  impNeedBd: number;
} {
  let importantListed = 0;
  let importantDiscovered = 0;
  let importantReachable = 0;
  let importantWithBd = 0;
  let impNoPath = 0;
  let impNoRoot = 0;
  let impLowSkill = 0;
  let impPurchased = 0;
  let impNeedBd = 0;

  for (const host of IMPORTANT_BACKDOOR_HOSTS) {
    if (host === "." || host === HOME) continue;
    importantListed++;
    if (!ns.serverExists(host)) continue;
    importantDiscovered++;
    if (!knownFromHome.has(host)) {
      impNoPath++;
      continue;
    }
    importantReachable++;
    if (!ns.hasRootAccess(host)) {
      impNoRoot++;
      continue;
    }
    const needHack = ns.getServerRequiredHackingLevel(host);
    if (!Number.isFinite(needHack) || needHack > ns.getHackingLevel()) {
      impLowSkill++;
      continue;
    }
    const srv = ns.getServer(host);
    if (srv.purchasedByPlayer) {
      impPurchased++;
      continue;
    }
    if (srv.backdoorInstalled === true) {
      importantWithBd++;
    } else {
      impNeedBd++;
    }
  }

  return {
    importantListed,
    importantDiscovered,
    importantReachable,
    importantWithBd,
    impNoPath,
    impNoRoot,
    impLowSkill,
    impPurchased,
    impNeedBd,
  };
}

function cloudStructured(ns: NS, targetGb: number, reserve: number): CloudMetrics {
  if (targetGb <= 0) {
    return { ok: false, note: "Cloud: alvo 0 GB (ignorado pelo buy deste painel)" };
  }
  try {
    const limit = ns.cloud.getServerLimit();
    let empty = 0;
    let below = 0;
    let okCount = 0;
    let totalSyncCost = 0;
    let nextStepCost: number | null = null;
    let nextStepDesc: string | null = null;
    for (let i = 0; i < limit; i++) {
      const id = i < 10 ? `0${i}` : `${i}`;
      const h = `pserv-${id}`;
      if (!ns.serverExists(h)) {
        empty++;
        const cost = ns.cloud.getServerCost(targetGb);
        if (Number.isFinite(cost) && cost > 0 && cost !== Number.POSITIVE_INFINITY) {
          totalSyncCost += cost;
          if (nextStepCost === null) {
            nextStepCost = cost;
            nextStepDesc = `comprar ${h} @ ${String(targetGb)} GB`;
          }
        }
        continue;
      }
      const cur = ns.getServerMaxRam(h);
      if (cur >= targetGb) {
        okCount++;
        continue;
      }
      below++;
      const upCost = ns.cloud.getServerUpgradeCost(h, targetGb);
      if (Number.isFinite(upCost) && upCost > 0 && upCost !== Number.POSITIVE_INFINITY) {
        totalSyncCost += upCost;
        if (nextStepCost === null) {
          nextStepCost = upCost;
          nextStepDesc = `upgrade ${h} ${String(Math.floor(cur))}→${String(targetGb)} GB`;
        }
      }
    }
    const money = ns.getPlayer().money;
    const reserveUsed = Math.max(0, reserve);
    const moneyAvail = Math.max(0, money - reserveUsed);
    const fullyDone = empty === 0 && below === 0;
    const shortfallNext = nextStepCost === null ? null : Math.max(0, nextStepCost - moneyAvail);
    const shortfallTotal = fullyDone || totalSyncCost <= 0 ? null : Math.max(0, totalSyncCost - moneyAvail);
    return {
      ok: true,
      targetGb,
      limit,
      empty,
      below,
      okCount,
      reserveUsed,
      nextStepCost,
      nextStepDesc,
      totalSyncCost: fullyDone ? null : totalSyncCost > 0 ? totalSyncCost : null,
      shortfallNext,
      shortfallTotal,
      moneyAvail,
    };
  } catch {
    return { ok: false, note: "Cloud: API indisponível" };
  }
}

let cloudMetricsMemo: { at: number; key: string; val: CloudMetrics } | null = null;
const CLOUD_METRICS_CACHE_MS = 2500;

function cloudStructuredCached(ns: NS, targetGb: number, reserve: number): CloudMetrics {
  const key = `${String(targetGb)}:${String(reserve)}`;
  const t = Date.now();
  if (cloudMetricsMemo && cloudMetricsMemo.key === key && t - cloudMetricsMemo.at < CLOUD_METRICS_CACHE_MS) {
    return cloudMetricsMemo.val;
  }
  const val = cloudStructured(ns, targetGb, reserve);
  cloudMetricsMemo = { at: t, key, val };
  return val;
}

function nextProgramLine(ns: NS, reserve: number): string {
  if (!ns.hasTorRouter()) return "Programas: precisa de TOR";
  if (!("singularity" in ns) || !ns.singularity) return "Programas: Singularity off";
  const sig = ns.singularity;
  const money = ns.getPlayer().money - reserve;
  type Row = { name: ProgramName; cost: number };
  const rows: Row[] = [];
  try {
    for (const name of sig.getDarkwebPrograms()) {
      const p = name as ProgramName;
      let cost = 0;
      try {
        cost = sig.getDarkwebProgramCost(p);
      } catch {
        continue;
      }
      if (cost <= 0) continue;
      if (cost <= money) rows.push({ name: p, cost });
    }
  } catch {
    return "Programas: não foi possível listar";
  }
  rows.sort((a, b) => a.cost - b.cost);
  const pick = rows[0];
  if (!pick) return "Programas: nada comprável com o saldo (após reserve)";
  return `Próximo programa: ${pick.name} · $${moneyShort(pick.cost)}`;
}

function homeRamLine(ns: NS, reserve: number): string {
  if (!("singularity" in ns) || !ns.singularity) return "RAM home: Singularity off";
  const sig = ns.singularity;
  const cost = sig.getUpgradeHomeRamCost();
  if (!Number.isFinite(cost) || cost <= 0) return "RAM home: sem upgrade ou custo inválido";
  const m = ns.getPlayer().money;
  if (m < cost + reserve) return `RAM home próximo: $${moneyShort(cost)} (saldo apertado vs reserve)`;
  return `RAM home próximo: $${moneyShort(cost)}`;
}

export function buildDaemonMetrics(
  ns: NS,
  s: DaemonState,
  basicHackArg0: string | null,
  caps: GameCapabilities,
  netHosts: readonly string[],
): DaemonMetrics {
  const reserve = 0;
  const lines: string[] = [];
  const recommend = pickHackTarget(ns, { netHosts });
  const recStr = recommend ?? "(nenhum elegível)";
  lines.push(`Alvo hack sugerido: ${recStr}`);
  const floorHalf = Math.max(1, Math.floor(ns.getHackingLevel() * 0.5));
  const mid = pickHackTarget(ns, { minReqFraction: 0.5, netHosts });
  if (mid && mid !== recommend) {
    lines.push(`Alvo hack (só req ≥ ${String(floorHalf)} ~50% nível): ${mid}`);
  }
  if (basicHackArg0) lines.push(`basicHack em rede (arg): ${basicHackArg0}`);
  else {
    const w = effectiveWorkloadScript(s);
    if (w) lines.push("basicHack em rede: não aparece no topo de processos do painel");
    else if (s.autoHack && s.hackUsesHgw) lines.push("Hack em rede: HWGW (hub/hgwRunner); basicHack não usado");
  }

  const u = unlockSnapshot(ns, caps.portCrackersOwned, netHosts);
  lines.push(
    `Unlock: crackers efetivos ${u.openPorts}/5 · prontos para nuke ${u.nukable} · bloqueados por portas ${u.blocked}`,
  );

  if (!caps.singularity) {
    lines.push("autoBuy: Singularity off (só cloud se API existir)");
  } else {
    if (!caps.tor) lines.push("TOR: falta — autoBuy tenta comprar primeiro");
    else lines.push("TOR: ok");
    lines.push(nextProgramLine(ns, reserve));
    lines.push(homeRamLine(ns, reserve));
  }

  const cloud = cloudStructuredCached(ns, s.cloudTargetGb, s.cloudReserve);
  if (!cloud.ok) {
    lines.push(cloud.note);
  }

  const knownFromHome = new Set(netHosts);
  const bd = importantBackdoorBreakdown(ns, knownFromHome);
  const queueImportant = orchestratorQueueSize(ns, true, netHosts);
  const queueAll = orchestratorQueueSize(ns, false, netHosts);
  const backdoor: BackdoorMetrics = {
    ...bd,
    queueImportant,
    queueAll,
  };

  return { lines, cloud, backdoor };
}
