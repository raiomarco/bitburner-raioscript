import type { NS } from "@ns";

import type { GameCapabilities } from "lib/gameCapabilities";

export type HacknetSnapshot = {
  ok: boolean;
  note: string;
  numNodes: number;
  maxNodes: number;
  nextNodeCost: number;
  totalProduction: number;
};

export function formatHacknetMaxNodesUi(maxNodes: number): string {
  if (maxNodes === Number.POSITIVE_INFINITY) return "∞";
  if (!Number.isFinite(maxNodes)) return "?";
  return String(maxNodes);
}

function moneyLineHack(raw: number): string {
  if (!Number.isFinite(raw)) return String(raw);
  if (raw >= 1e9) return `${(raw / 1e9).toFixed(2)}b`;
  if (raw >= 1e6) return `${(raw / 1e6).toFixed(2)}m`;
  if (raw >= 1e3) return `${(raw / 1e3).toFixed(2)}k`;
  return raw.toFixed(0);
}

export function formatHacknetGlanceLine(hn: HacknetSnapshot): string {
  if (!hn.ok) return `Hacknet: ${hn.note}`;
  return `Hacknet: nós ${String(hn.numNodes)}/${formatHacknetMaxNodesUi(hn.maxNodes)} · $/s ~${moneyLineHack(hn.totalProduction)} · próx. nó ~$${moneyLineHack(hn.nextNodeCost)}`;
}

const HACKNET_NODE_INDEX_CAP = 1024;

function clampHacknetNodeCount(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(Math.floor(raw), HACKNET_NODE_INDEX_CAP);
}

export function buildHacknetSnapshot(ns: NS, caps: GameCapabilities): HacknetSnapshot {
  if (!caps.hacknetApi) {
    return {
      ok: false,
      note: "API hacknet indisponível neste save/stage.",
      numNodes: 0,
      maxNodes: 0,
      nextNodeCost: 0,
      totalProduction: 0,
    };
  }
  try {
    const H = ns.hacknet;
    const numNodes = clampHacknetNodeCount(H.numNodes());
    const maxNodes = H.maxNumNodes();
    let nextNodeCost = 0;
    try {
      nextNodeCost = H.getPurchaseNodeCost();
    } catch {
      nextNodeCost = 0;
    }
    let totalProduction = 0;
    for (let i = 0; i < numNodes; i++) {
      try {
        const st = H.getNodeStats(i);
        if (typeof st.production === "number" && Number.isFinite(st.production)) totalProduction += st.production;
      } catch {}
    }
    return { ok: true, note: "", numNodes, maxNodes, nextNodeCost, totalProduction };
  } catch {
    return {
      ok: false,
      note: "Erro ao ler hacknet.",
      numNodes: 0,
      maxNodes: 0,
      nextNodeCost: 0,
      totalProduction: 0,
    };
  }
}

type HKind = "node" | "level" | "ram" | "core";

const HACKNET_NODE_MONEY_PER_LEVEL = 1.5;
const HACKNET_SERVER_HASH_PER_LEVEL = 0.001;
const FORMULAS_EXE = "Formulas.exe";

function hacknetIsServerMode(ns: NS): boolean {
  const H = ns.hacknet;
  if (H.numNodes() > 0) {
    const s = H.getNodeStats(0);
    return "cache" in s;
  }
  return H.maxNumNodes() < Number.POSITIVE_INFINITY;
}

function formulasExeOwned(ns: NS): boolean {
  try {
    return ns.fileExists(FORMULAS_EXE, "home");
  } catch {
    return false;
  }
}

function classicNodeProductionBase(level: number, ram: number, cores: number): number {
  const levelMult = level * HACKNET_NODE_MONEY_PER_LEVEL;
  const ramMult = 1.035 ** (ram - 1);
  const coresMult = (cores + 5) / 6;
  return levelMult * ramMult * coresMult;
}

function serverHashBase(level: number, ramUsed: number, maxRam: number, cores: number): number {
  if (maxRam <= 0) return 0;
  const baseGain = HACKNET_SERVER_HASH_PER_LEVEL * level;
  const ramMultiplier = 1.07 ** Math.log2(maxRam);
  const coreMultiplier = 1 + (cores - 1) / 5;
  const ramRatio = 1 - ramUsed / maxRam;
  return baseGain * ramMultiplier * coreMultiplier * ramRatio;
}

function nodeBaseAt(ns: NS, formulas: boolean, level: number, ram: number, cores: number): number {
  if (formulas) return ns.formulas.hacknetNodes.moneyGainRate(level, ram, cores, 1);
  return classicNodeProductionBase(level, ram, cores);
}

function serverHashAt(
  ns: NS,
  formulas: boolean,
  level: number,
  ramUsed: number,
  maxRam: number,
  cores: number,
): number {
  if (formulas) return ns.formulas.hacknetServers.hashGainRate(level, ramUsed, maxRam, cores, 1);
  return serverHashBase(level, ramUsed, maxRam, cores);
}

type GreedyCand = { kind: HKind; i?: number; cost: number; delta: number };

export function runHacknetGreedyStep(ns: NS): boolean {
  try {
    const H = ns.hacknet;
    const money = ns.getPlayer().money;
    const pMult = ns.getPlayer().mults.hacknet_node_money;
    const formulas = formulasExeOwned(ns);
    const serverMode = hacknetIsServerMode(ns);
    const numRaw = H.numNodes();
    const num = clampHacknetNodeCount(numRaw);
    const max = H.maxNumNodes();
    const cands: GreedyCand[] = [];
    let canBuyNode = false;
    if (Number.isFinite(numRaw) && numRaw >= 0) {
      if (max === Number.POSITIVE_INFINITY) canBuyNode = true;
      else if (Number.isFinite(max) && max >= 0) canBuyNode = Math.floor(numRaw) < max;
    }
    if (canBuyNode) {
      const c = H.getPurchaseNodeCost();
      if (Number.isFinite(c) && c > 0 && c !== Number.POSITIVE_INFINITY) {
        let delta = 0;
        if (serverMode) {
          if (formulas) delta = ns.formulas.hacknetServers.hashGainRate(1, 0, 1, 1, pMult);
          else if (numRaw > 0) {
            const st0 = H.getNodeStats(0);
            const ru0 = typeof st0.ramUsed === "number" ? st0.ramUsed : 0;
            const b0 = serverHashBase(st0.level, ru0, st0.ram, st0.cores);
            const p0 = typeof st0.production === "number" ? st0.production : 0;
            if (b0 > 0) delta = p0 * (serverHashBase(1, 0, 1, 1) / b0);
          } else delta = serverHashBase(1, 0, 1, 1) * pMult;
        } else {
          if (formulas) delta = ns.formulas.hacknetNodes.moneyGainRate(1, 1, 1, pMult);
          else if (numRaw > 0) {
            const st0 = H.getNodeStats(0);
            const b0 = classicNodeProductionBase(st0.level, st0.ram, st0.cores);
            const p0 = typeof st0.production === "number" ? st0.production : 0;
            if (b0 > 0) delta = p0 * (classicNodeProductionBase(1, 1, 1) / b0);
          } else delta = classicNodeProductionBase(1, 1, 1) * pMult;
        }
        cands.push({ kind: "node", cost: c, delta });
      }
    }
    for (let i = 0; i < num; i++) {
      const st = H.getNodeStats(i);
      const prod = typeof st.production === "number" && Number.isFinite(st.production) ? st.production : 0;
      const cl = H.getLevelUpgradeCost(i, 1);
      if (Number.isFinite(cl) && cl > 0 && cl !== Number.POSITIVE_INFINITY) {
        let delta = 0;
        if (serverMode) {
          const ru = typeof st.ramUsed === "number" ? st.ramUsed : 0;
          const b0 = serverHashAt(ns, formulas, st.level, ru, st.ram, st.cores);
          const b1 = serverHashAt(ns, formulas, st.level + 1, ru, st.ram, st.cores);
          delta = b0 > 0 ? prod * (b1 / b0 - 1) : 0;
        } else {
          const b0 = nodeBaseAt(ns, formulas, st.level, st.ram, st.cores);
          const b1 = nodeBaseAt(ns, formulas, st.level + 1, st.ram, st.cores);
          delta = b0 > 0 ? prod * (b1 / b0 - 1) : 0;
        }
        cands.push({ kind: "level", i, cost: cl, delta });
      }
      const cr = H.getRamUpgradeCost(i, 1);
      if (Number.isFinite(cr) && cr > 0 && cr !== Number.POSITIVE_INFINITY) {
        let delta = 0;
        if (serverMode) {
          const ru = typeof st.ramUsed === "number" ? st.ramUsed : 0;
          const maxRam = st.ram;
          const b0 = serverHashAt(ns, formulas, st.level, ru, maxRam, st.cores);
          const maxRam2 = maxRam * 2;
          const b1 = serverHashAt(ns, formulas, st.level, ru, maxRam2, st.cores);
          delta = b0 > 0 ? prod * (b1 / b0 - 1) : 0;
        } else {
          const b0 = nodeBaseAt(ns, formulas, st.level, st.ram, st.cores);
          const b1 = nodeBaseAt(ns, formulas, st.level, st.ram * 2, st.cores);
          delta = b0 > 0 ? prod * (b1 / b0 - 1) : 0;
        }
        cands.push({ kind: "ram", i, cost: cr, delta });
      }
      const cc = H.getCoreUpgradeCost(i, 1);
      if (Number.isFinite(cc) && cc > 0 && cc !== Number.POSITIVE_INFINITY) {
        let delta = 0;
        if (serverMode) {
          const ru = typeof st.ramUsed === "number" ? st.ramUsed : 0;
          const b0 = serverHashAt(ns, formulas, st.level, ru, st.ram, st.cores);
          const b1 = serverHashAt(ns, formulas, st.level, ru, st.ram, st.cores + 1);
          delta = b0 > 0 ? prod * (b1 / b0 - 1) : 0;
        } else {
          const b0 = nodeBaseAt(ns, formulas, st.level, st.ram, st.cores);
          const b1 = nodeBaseAt(ns, formulas, st.level, st.ram, st.cores + 1);
          delta = b0 > 0 ? prod * (b1 / b0 - 1) : 0;
        }
        cands.push({ kind: "core", i, cost: cc, delta });
      }
    }
    let best: GreedyCand | undefined;
    let bestEff = 0;
    for (const x of cands) {
      if (x.cost > money || x.delta <= 0) continue;
      const eff = x.delta / x.cost;
      if (eff > bestEff || (Math.abs(eff - bestEff) < 1e-15 && best && x.delta > best.delta)) {
        bestEff = eff;
        best = x;
      }
    }
    if (!best) return false;
    if (best.kind === "node") return H.purchaseNode() >= 0;
    const idx = best.i ?? 0;
    if (best.kind === "level") return H.upgradeLevel(idx, 1);
    if (best.kind === "ram") return H.upgradeRam(idx, 1);
    return H.upgradeCore(idx, 1);
  } catch {
    return false;
  }
}
