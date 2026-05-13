import type { NS, ProgramName } from "@ns";

import type { GameCapabilities } from "lib/gameCapabilities";
import { readGameCapabilities } from "lib/gameCapabilities";

export type DarkwebSnapshot = {
  ok: boolean;
  note: string;
  nextName: string | null;
  nextCost: number;
};

function moneyShort(raw: number): string {
  if (!Number.isFinite(raw)) return String(raw);
  if (raw >= 1e9) return `${(raw / 1e9).toFixed(2)}b`;
  if (raw >= 1e6) return `${(raw / 1e6).toFixed(2)}m`;
  if (raw >= 1e3) return `${(raw / 1e3).toFixed(2)}k`;
  return raw.toFixed(0);
}

function buildDarkwebSnapshotUncached(ns: NS, caps: GameCapabilities, reserve: number): DarkwebSnapshot {
  if (!caps.tor) {
    return {
      ok: false,
      note: "TOR off — compre via autoBuy ou painel quando Singularity ok.",
      nextName: null,
      nextCost: 0,
    };
  }
  if (!caps.singularity) {
    return { ok: false, note: "Singularity off.", nextName: null, nextCost: 0 };
  }
  const sig = ns.singularity;
  if (!sig) {
    return { ok: false, note: "Singularity indisponível.", nextName: null, nextCost: 0 };
  }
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
    return { ok: false, note: "Não foi possível listar a Darkweb.", nextName: null, nextCost: 0 };
  }
  rows.sort((a, b) => a.cost - b.cost);
  const pick = rows[0];
  if (!pick) {
    return {
      ok: true,
      note: `Nada comprável agora (saldo após reserva).`,
      nextName: null,
      nextCost: 0,
    };
  }
  return {
    ok: true,
    note: `Próximo: ${pick.name} · $${moneyShort(pick.cost)}`,
    nextName: pick.name,
    nextCost: pick.cost,
  };
}

let darkwebSnapMemo: { at: number; key: string; val: DarkwebSnapshot } | null = null;
const DARKWEB_SNAP_MS = 1800;

export function buildDarkwebSnapshot(ns: NS, caps: GameCapabilities, reserve: number): DarkwebSnapshot {
  const money = ns.getPlayer().money;
  const r = Math.floor(Math.max(0, reserve));
  const mk = money < 1e11 ? Math.floor(money / 1e6) : money < 1e15 ? Math.floor(money / 1e9) : Math.floor(money / 1e12);
  const key = `${r}|${caps.tor ? 1 : 0}|${caps.singularity ? 1 : 0}|${mk}`;
  const t = Date.now();
  if (darkwebSnapMemo && darkwebSnapMemo.key === key && t - darkwebSnapMemo.at < DARKWEB_SNAP_MS) {
    return darkwebSnapMemo.val;
  }
  const val = buildDarkwebSnapshotUncached(ns, caps, reserve);
  darkwebSnapMemo = { at: t, key, val };
  return val;
}

export function purchaseNextDarkwebIfAffordable(ns: NS, reserve: number): boolean {
  if (!("singularity" in ns) || !ns.singularity) return false;
  if (!ns.hasTorRouter()) return false;
  const caps = readGameCapabilities(ns);
  const snap = buildDarkwebSnapshotUncached(ns, caps, reserve);
  if (!snap.ok || snap.nextName == null) return false;
  const sig = ns.singularity;
  const money = ns.getPlayer().money - reserve;
  if (money < snap.nextCost) return false;
  return sig.purchaseProgram(snap.nextName as ProgramName);
}
