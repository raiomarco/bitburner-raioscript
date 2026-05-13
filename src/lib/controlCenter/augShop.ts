import type { NS } from "@ns";

import type { DaemonState } from "lib/controlCenter/daemonState";
import { sortedFactionNames } from "lib/controlCenter/daemonState";
import type { GameCapabilities } from "lib/gameCapabilities";

export type AugShopRow = {
  name: string;
  price: number;
  repReq: number;
  repHave: number;
  state: "owned" | "prereq" | "need_rep" | "need_money" | "buyable";
};

export type AugShopSnapshot = {
  ok: boolean;
  note: string;
  faction: string | null;
  rows: AugShopRow[];
  purchasedQueued: number;
  installedCount: number;
};

function buildAugShopSnapshotUncached(ns: NS, s: DaemonState, caps: GameCapabilities): AugShopSnapshot {
  const empty = (note: string): AugShopSnapshot => ({
    ok: false,
    note,
    faction: null,
    rows: [],
    purchasedQueued: 0,
    installedCount: 0,
  });
  if (!caps.singularity) return empty("Singularity off.");
  const sig = ns.singularity;
  if (!sig) return empty("—");
  let installed: string[] = [];
  let withPurchased: string[] = [];
  try {
    installed = sig.getOwnedAugmentations(false);
    withPurchased = sig.getOwnedAugmentations(true);
  } catch {
    return empty("Erro listando augs.");
  }
  const instSet = new Set(installed);
  let queued = 0;
  for (const x of withPurchased) {
    if (!instSet.has(x)) queued++;
  }
  const facs = sortedFactionNames(ns);
  if (facs.length === 0) {
    return {
      ok: true,
      note: "Sem facções.",
      faction: null,
      rows: [],
      purchasedQueued: queued,
      installedCount: installed.length,
    };
  }
  const f = facs[s.workFactionIdx % facs.length];
  if (!f) {
    return {
      ok: true,
      note: "",
      faction: null,
      rows: [],
      purchasedQueued: queued,
      installedCount: installed.length,
    };
  }
  let augs: string[] = [];
  try {
    augs = sig.getAugmentationsFromFaction(f);
  } catch {
    return {
      ok: false,
      note: "Erro augs da facção.",
      faction: f,
      rows: [],
      purchasedQueued: queued,
      installedCount: installed.length,
    };
  }
  const have = new Set(withPurchased);
  const p = ns.getPlayer();
  const rows: AugShopRow[] = [];
  for (const name of augs) {
    if (rows.length >= 14) break;
    let prereqs: string[] = [];
    let price = 0;
    let needRep = 0;
    try {
      prereqs = sig.getAugmentationPrereq(name);
      price = sig.getAugmentationPrice(name);
      needRep = sig.getAugmentationRepReq(name);
    } catch {
      continue;
    }
    let rep = 0;
    try {
      rep = sig.getFactionRep(f);
    } catch {
      continue;
    }
    if (have.has(name)) {
      rows.push({ name, price, repReq: needRep, repHave: rep, state: "owned" });
      continue;
    }
    let prOk = true;
    for (const pr of prereqs) {
      if (!have.has(pr)) {
        prOk = false;
        break;
      }
    }
    if (!prOk) {
      rows.push({ name, price, repReq: needRep, repHave: rep, state: "prereq" });
      continue;
    }
    if (rep < needRep) {
      rows.push({ name, price, repReq: needRep, repHave: rep, state: "need_rep" });
      continue;
    }
    if (p.money < price) {
      rows.push({ name, price, repReq: needRep, repHave: rep, state: "need_money" });
      continue;
    }
    rows.push({ name, price, repReq: needRep, repHave: rep, state: "buyable" });
  }
  return {
    ok: true,
    note: `Facção alvo = mesma do contrato no bloco Trabalho (índice painel). Fila pós-compra: ${String(queued)} · instalados: ${String(installed.length)}`,
    faction: f,
    rows,
    purchasedQueued: queued,
    installedCount: installed.length,
  };
}

let augShopMemo: { at: number; key: string; val: AugShopSnapshot } | null = null;
const AUG_SHOP_CACHE_MS = 1400;

export function buildAugShopSnapshot(ns: NS, s: DaemonState, caps: GameCapabilities): AugShopSnapshot {
  if (!caps.singularity) return buildAugShopSnapshotUncached(ns, s, caps);
  const sig = ns.singularity;
  if (!sig) return buildAugShopSnapshotUncached(ns, s, caps);
  const facs = sortedFactionNames(ns);
  const fPick = facs[s.workFactionIdx % facs.length] ?? "";
  let repN = 0;
  if (fPick) {
    try {
      repN = Math.floor(sig.getFactionRep(fPick));
    } catch {}
  }
  const moneyN = Math.floor(ns.getPlayer().money / 1e6);
  const key = `${s.workFactionIdx}|${facs.length}|${fPick}|${moneyN}|${repN}`;
  const t = Date.now();
  if (augShopMemo && augShopMemo.key === key && t - augShopMemo.at < AUG_SHOP_CACHE_MS) {
    return augShopMemo.val;
  }
  const val = buildAugShopSnapshotUncached(ns, s, caps);
  augShopMemo = { at: t, key, val };
  return val;
}
