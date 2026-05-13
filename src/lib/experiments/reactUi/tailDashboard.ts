import type { NS } from "@ns";

import { frag, h, hk } from "lib/experiments/reactUi/h";
import type { UiNode } from "lib/experiments/reactUi/uiNode";
import { listServers } from "lib/listServers";

export type TailDashboardDto = {
  now: number;
  playerMoney: number;
  hackingLevel: number;
  home: { used: number; max: number };
  rootedTop: Array<{ host: string; maxRam: number; usedRam: number }>;
};

export function collectTailDashboardDto(ns: NS): TailDashboardDto {
  const p = ns.getPlayer();
  const homeMax = ns.getServerMaxRam("home");
  const homeUsed = ns.getServerUsedRam("home");
  const hosts = listServers(ns).filter((x) => ns.hasRootAccess(x));
  const rootedTop = hosts
    .map((hostname) => ({
      host: hostname,
      maxRam: ns.getServerMaxRam(hostname),
      usedRam: ns.getServerUsedRam(hostname),
    }))
    .toSorted((a, b) => b.maxRam - a.maxRam)
    .slice(0, 12);
  return {
    now: Date.now(),
    playerMoney: p.money,
    hackingLevel: p.skills.hacking,
    home: { used: homeUsed, max: homeMax },
    rootedTop,
  };
}

function moneyLine(raw: number): string {
  if (!Number.isFinite(raw)) return String(raw);
  return raw >= 1e9
    ? `${(raw / 1e9).toFixed(2)}b`
    : raw >= 1e6
      ? `${(raw / 1e6).toFixed(2)}m`
      : raw >= 1e3
        ? `${(raw / 1e3).toFixed(2)}k`
        : raw.toFixed(0);
}

function pct(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  return `${Math.min(100, Math.round((100 * part) / whole))}%`;
}

export function buildTailDashboard(dto: TailDashboardDto): UiNode {
  const mono: Record<string, string | number> = { fontFamily: "monospace", fontSize: "12px" };
  const head = {
    padding: "8px 0 6px 0",
    fontWeight: 700,
    fontSize: "14px",
    borderBottom: "1px solid rgba(120,140,160,0.35)",
    marginBottom: "8px",
  };
  const sub = {
    opacity: 0.85,
    marginBottom: "4px",
  };
  const row = {
    padding: "2px 0",
    display: "flex",
    gap: "8px",
    alignItems: "baseline",
    ...mono,
  };
  const hostCol = { flex: "1 1 55%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const };
  const ramCol = { flex: "0 0 auto", opacity: 0.9 };

  const homeBar = pct(dto.home.used, dto.home.max);

  const tableHeader = h(
    "div",
    { ...row, fontWeight: 600, opacity: 0.75, marginTop: "8px", borderBottom: "1px solid rgba(120,140,160,0.25)" },
    h("div", hostCol, "host (root)"),
    h("div", ramCol, "RAM usada / máx"),
  );

  const tableRows = dto.rootedTop.map((s) =>
    hk(
      "div",
      s.host,
      row,
      h("div", hostCol, s.host),
      h("div", ramCol, `${s.usedRam.toFixed(1)} / ${s.maxRam.toFixed(1)} GB (${pct(s.usedRam, s.maxRam)})`),
    ),
  );

  return h(
    "div",
    mono,
    h("div", head, frag("Painel vivo (experimentos / React)")),
    h("div", sub, frag("Δ ms (browser): ", h("span", { fontWeight: 600 }, String(dto.now)))),
    h("div", sub, frag("Dinheiro: ", h("span", { fontWeight: 600 }, moneyLine(dto.playerMoney)))),
    h("div", sub, frag("Hack nível: ", h("span", { fontWeight: 600 }, String(dto.hackingLevel)))),
    h(
      "div",
      { ...sub, marginTop: "8px", fontWeight: 600 },
      frag("Home RAM ", h("span", { opacity: 0.9 }, `(${homeBar})`)),
    ),
    h("div", { ...mono, opacity: 0.92 }, `${dto.home.used.toFixed(2)} / ${dto.home.max.toFixed(2)} GB`),
    tableHeader,
    frag(...tableRows),
  );
}
