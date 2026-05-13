import type { FactionName, NS, Player, Server } from "@ns";

import { sortedFactionNames } from "lib/controlCenter/daemonState";
import type { GameCapabilities } from "lib/gameCapabilities";
import { canUseFormulasApi } from "lib/gameCapabilities";
import { pickHackTarget } from "lib/hgwTarget";

export type WorkUiForAugEta = {
  singularityOk: boolean;
  currentWorkFaction: string | null;
  repPerSec: number | null;
};

export type AugResetProgress = {
  available: boolean;
  summary: string;
  augName: string | null;
  faction: string | null;
  repHave: number;
  repNeed: number;
  repPct: number;
  moneyPct: number;
  bottleneckPct: number;
  repEtaSec: number | null;
  moneyEtaSec: number | null;
};

export type BnEndProgress = {
  available: boolean;
  summary: string;
  needHack: number;
  hackLevel: number;
  hackPct: number;
  hackEtaSec: number | null;
  hasRoot: boolean;
  backdoor: boolean;
  serverExists: boolean;
};

const WD = "w0r1d_d43m0n";

function hackExpPerSec(ns: NS, p: Player, caps: GameCapabilities, netHosts?: readonly string[]): number | null {
  if (!canUseFormulasApi(caps)) return null;
  try {
    const host = pickHackTarget(ns, netHosts && netHosts.length > 0 ? { netHosts } : undefined) ?? "foodnstuff";
    if (!ns.serverExists(host)) return null;
    const srv = ns.getServer(host) as Server;
    const expPerHack = ns.formulas.hacking.hackExp(srv, p);
    const timeMs = ns.getHackTime(host);
    if (!Number.isFinite(expPerHack) || !Number.isFinite(timeMs) || timeMs <= 0) return null;
    return expPerHack / (timeMs / 1000);
  } catch {
    return null;
  }
}

function hackTrainingEtaSec(
  ns: NS,
  p: Player,
  targetLevel: number,
  caps: GameCapabilities,
  netHosts?: readonly string[],
): number | null {
  if (!canUseFormulasApi(caps)) return null;
  if (p.skills.hacking >= targetLevel) return 0;
  const mult = p.mults.hacking_exp;
  try {
    const expTarget = ns.formulas.skills.calculateExp(targetLevel, mult);
    const gap = expTarget - p.exp.hacking;
    if (gap <= 0) return 0;
    const rate = hackExpPerSec(ns, p, caps, netHosts);
    if (rate == null || rate <= 0) return null;
    return gap / rate;
  } catch {
    return null;
  }
}

export type AugPurchaseCandidate = {
  aug: string;
  faction: FactionName;
  repPct: number;
  moneyPct: number;
  minPct: number;
  price: number;
  needRep: number;
  rep: number;
};

function pickNextAug(ns: NS, p: Player, caps: GameCapabilities): AugPurchaseCandidate | null {
  if (!caps.singularity) return null;
  const sig = ns.singularity;
  if (!sig) return null;
  let have: Set<string>;
  try {
    have = new Set(sig.getOwnedAugmentations(true));
  } catch {
    return null;
  }
  const factions = sortedFactionNames(ns);
  if (factions.length === 0) return null;
  let best: AugPurchaseCandidate | null = null;
  for (const f of factions) {
    let augs: string[] = [];
    try {
      augs = sig.getAugmentationsFromFaction(f);
    } catch {
      continue;
    }
    for (const aug of augs) {
      if (have.has(aug)) continue;
      let prereqs: string[] = [];
      try {
        prereqs = sig.getAugmentationPrereq(aug);
      } catch {
        continue;
      }
      let ok = true;
      for (const pr of prereqs) {
        if (!have.has(pr)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      let needRep = 0;
      let price = 0;
      try {
        needRep = sig.getAugmentationRepReq(aug);
        price = sig.getAugmentationPrice(aug);
      } catch {
        continue;
      }
      if (!Number.isFinite(needRep) || needRep < 0 || !Number.isFinite(price) || price <= 0) continue;
      let rep = 0;
      try {
        rep = sig.getFactionRep(f);
      } catch {
        continue;
      }
      const repPct = needRep <= 0 ? 1 : Math.min(1, rep / needRep);
      const moneyPct = Math.min(1, p.money / price);
      const minPct = Math.min(repPct, moneyPct);
      if (!best || minPct > best.minPct || (minPct === best.minPct && price < best.price)) {
        best = { aug, faction: f, repPct, moneyPct, minPct, price, needRep, rep };
      }
    }
  }
  return best;
}

export function pickNextAugCandidate(ns: NS, p: Player, caps: GameCapabilities): AugPurchaseCandidate | null {
  return pickNextAug(ns, p, caps);
}

export function buildAugResetProgress(
  ns: NS,
  p: Player,
  workUi: WorkUiForAugEta,
  caps: GameCapabilities,
  precomputedNextAug?: AugPurchaseCandidate | null,
): AugResetProgress {
  const none = (summary: string): AugResetProgress => ({
    available: false,
    summary,
    augName: null,
    faction: null,
    repHave: 0,
    repNeed: 0,
    repPct: 0,
    moneyPct: 0,
    bottleneckPct: 0,
    repEtaSec: null,
    moneyEtaSec: null,
  });
  if (!workUi.singularityOk) return none("Singularity off.");
  const cand = precomputedNextAug !== undefined ? precomputedNextAug : pickNextAug(ns, p, caps);
  if (!cand) return none("Nenhum aug elegível (rep/preço/prereqs).");
  let repEta: number | null = null;
  const curFac = workUi.currentWorkFaction;
  const rps = workUi.repPerSec;
  if (curFac === cand.faction && rps != null && rps > 0 && cand.rep < cand.needRep && cand.needRep > 0) {
    repEta = (cand.needRep - cand.rep) / rps;
  }
  const readyRep = cand.repPct >= 1;
  const readyMoney = cand.moneyPct >= 1;
  const sumParts = [
    `${cand.aug} @ ${cand.faction}`,
    `rep ${(100 * cand.repPct).toFixed(0)}% · $ ${(100 * cand.moneyPct).toFixed(0)}%`,
  ];
  if (readyRep && readyMoney) sumParts.push("pode comprar");
  return {
    available: true,
    summary: sumParts.join(" · "),
    augName: cand.aug,
    faction: cand.faction,
    repHave: cand.rep,
    repNeed: cand.needRep,
    repPct: cand.repPct,
    moneyPct: cand.moneyPct,
    bottleneckPct: cand.minPct,
    repEtaSec: repEta,
    moneyEtaSec: null,
  };
}

export function buildBnEndProgress(
  ns: NS,
  p: Player,
  caps: GameCapabilities,
  netHosts?: readonly string[],
): BnEndProgress {
  if (!ns.serverExists(WD)) {
    return {
      available: false,
      summary: "w0r1d_d43m0n ainda não existe no save.",
      needHack: 0,
      hackLevel: p.skills.hacking,
      hackPct: 0,
      hackEtaSec: null,
      hasRoot: false,
      backdoor: false,
      serverExists: false,
    };
  }
  let need = 0;
  let hasRoot = false;
  let bd = false;
  try {
    need = ns.getServerRequiredHackingLevel(WD);
    hasRoot = ns.hasRootAccess(WD);
    const srv = ns.getServer(WD);
    bd = srv.backdoorInstalled === true;
  } catch {
    return {
      available: false,
      summary: "Erro ao ler w0r1d_d43m0n.",
      needHack: 0,
      hackLevel: p.skills.hacking,
      hackPct: 0,
      hackEtaSec: null,
      hasRoot: false,
      backdoor: false,
      serverExists: true,
    };
  }
  const hack = p.skills.hacking;
  const hackPct = need > 0 ? Math.min(1, hack / need) : 1;
  const eta = hack < need ? hackTrainingEtaSec(ns, p, need, caps, netHosts) : 0;
  const tgt = pickHackTarget(ns, netHosts && netHosts.length > 0 ? { netHosts } : undefined) ?? "?";
  const etaLabel = eta == null ? "tempo hack (est.): —" : `tempo hack (est.): ${fmtDurEta(eta)} · alvo ${tgt}`;
  return {
    available: true,
    summary: `w0r1d_d43m0n hack ${String(hack)}/${String(need)} · root ${hasRoot ? "ok" : "não"} · BD ${bd ? "ok" : "não"} · ${etaLabel} · BN final pode exigir aug/black op`,
    needHack: need,
    hackLevel: hack,
    hackPct,
    hackEtaSec: eta,
    hasRoot,
    backdoor: bd,
    serverExists: true,
  };
}

function fmtDurEta(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "—";
  if (sec < 60) return `${sec.toFixed(0)}s`;
  if (sec < 3600) return `${(sec / 60).toFixed(1)}min`;
  if (sec < 86400) return `${(sec / 3600).toFixed(1)}h`;
  return `${(sec / 86400).toFixed(1)}d`;
}

export function fmtEtaHuman(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec)) return "—";
  return fmtDurEta(sec);
}
