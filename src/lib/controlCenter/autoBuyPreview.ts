import type { NS, ProgramName } from "@ns";

import type { DaemonState } from "lib/controlCenter/daemonState";
import type { GameCapabilities } from "lib/gameCapabilities";

const TOR_ROUTER_COST = 200e3;

function moneyShort(raw: number): string {
  if (!Number.isFinite(raw)) return String(raw);
  if (raw >= 1e9) return `${(raw / 1e9).toFixed(2)}b`;
  if (raw >= 1e6) return `${(raw / 1e6).toFixed(2)}m`;
  if (raw >= 1e3) return `${(raw / 1e3).toFixed(2)}k`;
  return raw.toFixed(0);
}

export type AutoBuyPreviewStatus = "done" | "blocked" | "ready" | "short" | "info";

export type AutoBuyPreviewRow = {
  label: string;
  cost: number | null;
  status: AutoBuyPreviewStatus;
  text: string;
};

export type AutoBuyPreview = {
  ok: boolean;
  headline: string;
  reserve: number;
  effectiveMoney: number;
  rows: AutoBuyPreviewRow[];
};

function pushRow(
  out: AutoBuyPreviewRow[],
  label: string,
  cost: number | null,
  status: AutoBuyPreviewStatus,
  text: string,
): void {
  out.push({ label, cost, status, text });
}

function stockCosts(ns: NS): { wse: number; tix: number; s4: number; s4tix: number } | null {
  try {
    const c = ns.stock.getConstants();
    return {
      wse: c.WseAccountCost,
      tix: c.TixApiCost,
      s4: c.MarketData4SCost,
      s4tix: c.MarketDataTixApi4SCost,
    };
  } catch {
    return null;
  }
}

function buildAutoBuyPreviewUncached(ns: NS, caps: GameCapabilities, s: DaemonState): AutoBuyPreview {
  const reserve = Math.max(0, Math.floor(s.cloudReserve));
  const money = ns.getPlayer().money;
  const eff = money - reserve;
  const rows: AutoBuyPreviewRow[] = [];

  pushRow(rows, "Reserva painel", null, "info", `manter $${moneyShort(reserve)} · útil $${moneyShort(eff)}`);

  if (!caps.singularity) {
    pushRow(rows, "TOR", TOR_ROUTER_COST, "blocked", "Singularity off");
  } else if (caps.tor) {
    pushRow(rows, "TOR", null, "done", "ativo");
  } else if (eff >= TOR_ROUTER_COST) {
    pushRow(rows, "TOR", TOR_ROUTER_COST, "ready", `$${moneyShort(TOR_ROUTER_COST)}`);
  } else {
    pushRow(
      rows,
      "TOR",
      TOR_ROUTER_COST,
      "short",
      `falta $${moneyShort(TOR_ROUTER_COST - eff)} · total $${moneyShort(TOR_ROUTER_COST)}`,
    );
  }

  if (!caps.singularity) {
    pushRow(rows, "Darkweb (próximo .exe)", null, "blocked", "Singularity off");
  } else if (!caps.tor) {
    pushRow(rows, "Darkweb (próximo .exe)", null, "blocked", "precisa TOR");
  } else {
    const sig = ns.singularity;
    if (!sig) {
      pushRow(rows, "Darkweb (próximo .exe)", null, "blocked", "API off");
    } else {
      type R = { name: ProgramName; cost: number };
      const acc: R[] = [];
      let fail = false;
      try {
        for (const name of sig.getDarkwebPrograms()) {
          const p = name as ProgramName;
          let cost = 0;
          try {
            cost = sig.getDarkwebProgramCost(p);
          } catch {
            continue;
          }
          if (cost > 0) acc.push({ name: p, cost });
        }
      } catch {
        fail = true;
      }
      if (fail) {
        pushRow(rows, "Darkweb (próximo .exe)", null, "blocked", "listagem falhou");
      } else if (acc.length === 0) {
        pushRow(rows, "Darkweb (próximo .exe)", null, "done", "nada pendente na loja");
      } else {
        acc.sort((a, b) => a.cost - b.cost);
        const pick = acc[0];
        if (!pick) {
          pushRow(rows, "Darkweb (próximo .exe)", null, "done", "nada pendente na loja");
        } else if (eff >= pick.cost) {
          pushRow(rows, "Darkweb (próximo .exe)", pick.cost, "ready", `${pick.name} $${moneyShort(pick.cost)}`);
        } else {
          pushRow(
            rows,
            "Darkweb (próximo .exe)",
            pick.cost,
            "short",
            `${pick.name} $${moneyShort(pick.cost)} · falta $${moneyShort(pick.cost - eff)}`,
          );
        }
      }
    }
  }

  if (!caps.singularity) {
    pushRow(rows, "RAM home (próximo)", null, "blocked", "Singularity off");
  } else {
    const sig = ns.singularity;
    if (!sig) {
      pushRow(rows, "RAM home (próximo)", null, "blocked", "API off");
    } else {
      let cost = 0;
      try {
        cost = sig.getUpgradeHomeRamCost();
      } catch {
        cost = 0;
      }
      if (!Number.isFinite(cost) || cost <= 0) {
        pushRow(rows, "RAM home (próximo)", null, "done", "no teto ou indisponível");
      } else if (eff >= cost) {
        pushRow(rows, "RAM home (próximo)", cost, "ready", `$${moneyShort(cost)}`);
      } else {
        pushRow(rows, "RAM home (próximo)", cost, "short", `$${moneyShort(cost)} · falta $${moneyShort(cost - eff)}`);
      }
    }
  }

  if (!caps.stockApi) {
    pushRow(rows, "Bolsa WSE", null, "blocked", "ns.stock off");
    pushRow(rows, "Bolsa TIX API", null, "blocked", "ns.stock off");
    pushRow(rows, "Bolsa 4S (UI)", null, "blocked", "ns.stock off");
    pushRow(rows, "Bolsa 4S TIX", null, "blocked", "ns.stock off");
  } else {
    const st = ns.stock;
    const sc = stockCosts(ns);
    const cWse = sc?.wse ?? 0;
    const cTix = sc?.tix ?? 0;
    const cS4 = sc?.s4 ?? 0;
    const cS4t = sc?.s4tix ?? 0;

    if (st.hasWseAccount()) {
      pushRow(rows, "Bolsa WSE", null, "done", "ok");
    } else if (cWse > 0 && eff >= cWse) {
      pushRow(rows, "Bolsa WSE", cWse, "ready", `$${moneyShort(cWse)}`);
    } else if (cWse > 0) {
      pushRow(rows, "Bolsa WSE", cWse, "short", `falta $${moneyShort(cWse - eff)} · $${moneyShort(cWse)}`);
    } else {
      pushRow(rows, "Bolsa WSE", null, "blocked", "custo indisponível");
    }

    if (st.hasTixApiAccess()) {
      pushRow(rows, "Bolsa TIX API", null, "done", "ok");
    } else if (cTix > 0 && eff >= cTix) {
      pushRow(rows, "Bolsa TIX API", cTix, "ready", `$${moneyShort(cTix)}`);
    } else if (cTix > 0) {
      pushRow(rows, "Bolsa TIX API", cTix, "short", `falta $${moneyShort(cTix - eff)} · $${moneyShort(cTix)}`);
    } else {
      pushRow(rows, "Bolsa TIX API", null, "blocked", "custo indisponível");
    }

    if (st.has4SData()) {
      pushRow(rows, "Bolsa 4S (UI)", null, "done", "ok");
    } else if (!st.hasWseAccount()) {
      pushRow(rows, "Bolsa 4S (UI)", cS4 > 0 ? cS4 : null, "blocked", "precisa WSE");
    } else if (cS4 > 0 && eff >= cS4) {
      pushRow(rows, "Bolsa 4S (UI)", cS4, "ready", `$${moneyShort(cS4)}`);
    } else if (cS4 > 0) {
      pushRow(rows, "Bolsa 4S (UI)", cS4, "short", `falta $${moneyShort(cS4 - eff)} · $${moneyShort(cS4)}`);
    } else {
      pushRow(rows, "Bolsa 4S (UI)", null, "blocked", "custo indisponível");
    }

    if (st.has4SDataTixApi()) {
      pushRow(rows, "Bolsa 4S TIX", null, "done", "ok");
    } else if (!st.hasTixApiAccess()) {
      pushRow(rows, "Bolsa 4S TIX", cS4t > 0 ? cS4t : null, "blocked", "precisa TIX API");
    } else if (cS4t > 0 && eff >= cS4t) {
      pushRow(rows, "Bolsa 4S TIX", cS4t, "ready", `$${moneyShort(cS4t)}`);
    } else if (cS4t > 0) {
      pushRow(rows, "Bolsa 4S TIX", cS4t, "short", `falta $${moneyShort(cS4t - eff)} · $${moneyShort(cS4t)}`);
    } else {
      pushRow(rows, "Bolsa 4S TIX", null, "blocked", "custo indisponível");
    }
  }

  if (s.autoCloudPserv) {
    const autoHint = s.cloudTargetAuto ? " · alvo GB automático no painel" : "";
    pushRow(rows, "Cloud (autoBuy)", null, "info", `pserv ON — só sync; autoBuy não usa --cloud-ram${autoHint}`);
  } else if (s.cloudTargetGb > 0) {
    const autoHint = s.cloudTargetAuto ? " · alvo auto" : "";
    pushRow(
      rows,
      "Cloud (autoBuy)",
      null,
      "info",
      `daemon ~90s: --cloud-ram ${s.cloudTargetGb}${autoHint} (com --no-workload-exec)`,
    );
  } else {
    pushRow(rows, "Cloud (autoBuy)", null, "info", "alvo 0 — sem compra cloud no daemon");
  }

  const interesting = rows.filter((r) => r.status !== "done" && r.status !== "info");
  const first = interesting[0];
  const headline =
    interesting.length === 0 || !first
      ? "autoBuy: fila principal ok (ver reserva/cloud)."
      : `${first.label} — ${first.text}`;

  return { ok: true, headline, reserve, effectiveMoney: eff, rows };
}

let autoBuyPreviewMemo: { at: number; key: string; val: AutoBuyPreview } | null = null;
const AUTO_BUY_PREVIEW_MS = 2000;

export function buildAutoBuyPreview(ns: NS, caps: GameCapabilities, s: DaemonState): AutoBuyPreview {
  const reserve = Math.max(0, Math.floor(s.cloudReserve));
  const money = ns.getPlayer().money;
  const mk = money < 1e11 ? Math.floor(money / 1e6) : money < 1e15 ? Math.floor(money / 1e9) : Math.floor(money / 1e12);
  const key = `${reserve}|${mk}|${caps.tor ? 1 : 0}|${caps.singularity ? 1 : 0}|${caps.stockApi ? 1 : 0}|${s.cloudTargetGb}|${s.autoCloudPserv ? 1 : 0}|${s.cloudTargetAuto ? 1 : 0}|${caps.portCrackersOwned}`;
  const t = Date.now();
  if (autoBuyPreviewMemo && autoBuyPreviewMemo.key === key && t - autoBuyPreviewMemo.at < AUTO_BUY_PREVIEW_MS) {
    return autoBuyPreviewMemo.val;
  }
  const val = buildAutoBuyPreviewUncached(ns, caps, s);
  autoBuyPreviewMemo = { at: t, key, val };
  return val;
}
