import type { NS, Player } from "@ns";

import type { AugPurchaseCandidate, WorkUiForAugEta } from "lib/controlCenter/progressMetrics";
import { pickNextAugCandidate } from "lib/controlCenter/progressMetrics";
import type { GameCapabilities } from "lib/gameCapabilities";

export type InstallStrength = "none" | "weak" | "ok" | "strong";

export type InstallReadinessDto = {
  available: boolean;
  summary: string;
  recommended: boolean;
  strength: InstallStrength;
  strengthLabel: string;
  queuedCount: number;
  installedCount: number;
  nextAugSummary: string | null;
  nextBottleneckPct: number | null;
  reasons: string[];
};

export function strengthRank(strength: InstallStrength): number {
  if (strength === "strong") return 3;
  if (strength === "ok") return 2;
  if (strength === "weak") return 1;
  return 0;
}

const BN_OK = 0.12;
const BN_WEAK = 0.35;

export function countAugInstallQueue(ns: NS): { queued: number; installed: number } {
  if (!("singularity" in ns) || !ns.singularity) return { queued: 0, installed: 0 };
  const sig = ns.singularity;
  try {
    const installed = sig.getOwnedAugmentations(false);
    const withPurchased = sig.getOwnedAugmentations(true);
    const instSet = new Set(installed);
    let queued = 0;
    for (const x of withPurchased) {
      if (!instSet.has(x)) queued++;
    }
    return { queued, installed: installed.length };
  } catch {
    return { queued: 0, installed: 0 };
  }
}

export function buildInstallReadiness(
  ns: NS,
  p: Player,
  workUi: WorkUiForAugEta,
  caps: GameCapabilities,
  queuedCount: number,
  installedCount: number,
  precomputedNextAug?: AugPurchaseCandidate | null,
): InstallReadinessDto {
  if (!workUi.singularityOk || !caps.singularity) {
    return {
      available: false,
      summary: "Singularity off.",
      recommended: false,
      strength: "none",
      strengthLabel: "—",
      queuedCount,
      installedCount,
      nextAugSummary: null,
      nextBottleneckPct: null,
      reasons: ["Singularity off."],
    };
  }
  if (queuedCount <= 0) {
    return {
      available: true,
      summary: "Sem augs na fila (comprados aguardando install).",
      recommended: false,
      strength: "none",
      strengthLabel: "sem fila",
      queuedCount: 0,
      installedCount,
      nextAugSummary: null,
      nextBottleneckPct: null,
      reasons: ["Nada na fila de instalação."],
    };
  }
  let cand: AugPurchaseCandidate | null = null;
  if (queuedCount > 0) {
    cand = precomputedNextAug !== undefined ? precomputedNextAug : pickNextAugCandidate(ns, p, caps);
  }
  const reasons: string[] = [];
  let strength: InstallStrength;
  let strengthLabel: string;
  if (cand === null) {
    strength = "strong";
    strengthLabel = "forte";
    reasons.push("Nenhum próximo aug pela heurística global (rep/$/prereqs/facções).");
  } else if (cand.minPct < BN_OK) {
    strength = "ok";
    strengthLabel = "ok";
    reasons.push(`Próximo: ${cand.aug} · gargalo ~${(100 * cand.minPct).toFixed(0)}% (grind longo).`);
  } else if (cand.minPct < BN_WEAK) {
    strength = "weak";
    strengthLabel = "fraco";
    reasons.push(`Próximo: ${cand.aug} · gargalo ~${(100 * cand.minPct).toFixed(0)}%.`);
  } else {
    strength = "weak";
    strengthLabel = "fraco";
    reasons.push(`Próximo: ${cand.aug} ainda ~${(100 * cand.minPct).toFixed(0)}% — install pode ser cedo.`);
  }
  reasons.push(`Fila pós-compra: ${String(queuedCount)} · instalados: ${String(installedCount)}.`);
  const recommended = strength === "strong" || strength === "ok";
  const nextAugSummary = cand ? `${cand.aug} @ ${cand.faction} · ~${(100 * cand.minPct).toFixed(0)}%` : null;
  const summary = `sinal ${strengthLabel} · fila ${String(queuedCount)} · ${recommended ? "install recomendado" : "avaliar manual"}`;
  return {
    available: true,
    summary,
    recommended,
    strength,
    strengthLabel,
    queuedCount,
    installedCount,
    nextAugSummary,
    nextBottleneckPct: cand ? cand.minPct : null,
    reasons,
  };
}
