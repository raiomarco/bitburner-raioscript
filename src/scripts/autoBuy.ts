import type { NS, ProgramName } from "@ns";

import { muteCloudPurchaseLogsOnce, syncCloudToTargetRam } from "lib/cloudRamSync";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["reserve", 0],
    ["no-tor", false],
    ["no-programs", false],
    ["no-home-ram", false],
    ["home-ram-max", 64],
    ["cloud-ram", 0],
    ["no-stock", false],
    ["no-workload-exec", false],
  ]) as {
    help: boolean;
    reserve: number;
    "no-tor": boolean;
    "no-programs": boolean;
    "no-home-ram": boolean;
    "home-ram-max": number;
    "cloud-ram": number;
    "no-stock": boolean;
    "no-workload-exec": boolean;
  };

  if (args.help) {
    ns.tprint(
      "Uma execução (single-run): TOR, programas Darkweb (preço), RAM home, bolsa (WSE→TIX→4S→4S TIX), cloud opcional.",
    );
    ns.tprint(`Uso: run ${ns.getScriptName()}`);
    ns.tprint("Flags: --reserve N (mínimo a manter no player), --no-tor, --no-programs, --no-home-ram");
    ns.tprint("--home-ram-max N (máx. de upgrades de RAM home nesta execução, padrão 64)");
    ns.tprint("--cloud-ram N (GB potência de 2; 0 = ignorar cloud). Compra slots vazios e upgrade até N.");
    ns.tprint("--no-stock: não tenta WSE / TIX / 4S via ns.stock.");
    ns.tprint("--no-workload-exec: não dispara autoHack após cloud (controlCenter orquestra hack/share/mix).");
    return;
  }

  const reserve = Math.max(0, Number(args.reserve) || 0);
  const homeRamCap = Math.max(0, Math.floor(Number(args["home-ram-max"]) || 0));
  const cloudRam = Math.max(0, Number(args["cloud-ram"]) || 0);

  const lines: string[] = [];

  if (!("singularity" in ns) || !ns.singularity) {
    lines.push("Singularity indisponível: pulando TOR, programas e RAM home.");
  } else {
    const sig = ns.singularity;

    if (!args["no-tor"] && !ns.hasTorRouter()) {
      const ok = sig.purchaseTor();
      lines.push(ok ? "TOR comprado ou já ativo." : "TOR: sem fundos ou falhou.");
    } else if (ns.hasTorRouter()) {
      lines.push("TOR já ativo.");
    }

    if (!args["no-programs"] && ns.hasTorRouter()) {
      let round = 0;
      let purchases = 0;
      do {
        round++;
        const names = sig.getDarkwebPrograms();
        type Row = { name: ProgramName; cost: number };
        const rows: Row[] = [];
        for (const name of names) {
          const p = name as ProgramName;
          let cost = 0;
          try {
            cost = sig.getDarkwebProgramCost(p);
          } catch {
            continue;
          }
          if (cost <= 0) continue;
          if (cost <= ns.getPlayer().money - reserve) rows.push({ name: p, cost });
        }
        rows.sort((a, b) => a.cost - b.cost);
        const pick = rows[0];
        if (!pick) break;
        if (sig.purchaseProgram(pick.name)) purchases++;
        else break;
      } while (round < 200);
      lines.push(`Programas: ${purchases} compra(s) nesta rodada.`);
    } else if (!args["no-programs"]) {
      lines.push("Programas: precisa de TOR primeiro.");
    }

    if (!args["no-home-ram"]) {
      let up = 0;
      while (up < homeRamCap) {
        const cost = sig.getUpgradeHomeRamCost();
        if (!Number.isFinite(cost) || cost <= 0) break;
        if (ns.getPlayer().money < cost + reserve) break;
        if (!sig.upgradeHomeRam()) break;
        up++;
      }
      lines.push(up > 0 ? `Home RAM: +${up} upgrade(s).` : "Home RAM: nenhum upgrade nesta execução.");
    }
  }

  if (!args["no-stock"]) {
    try {
      if ("stock" in ns && ns.stock) {
        const st = ns.stock;
        let n = 0;
        if (!st.hasWseAccount() && st.purchaseWseAccount()) n++;
        if (!st.hasTixApiAccess() && st.purchaseTixApi()) n++;
        if (!st.has4SData() && st.purchase4SMarketData()) n++;
        if (!st.has4SDataTixApi() && st.purchase4SMarketDataTixApi()) n++;
        lines.push(n > 0 ? `Bolsa: ${n} compra(s).` : "Bolsa: sem compra nesta rodada.");
      }
    } catch {
      lines.push("Bolsa: indisponível.");
    }
  }

  if (cloudRam > 0) {
    muteCloudPurchaseLogsOnce(ns);
    try {
      const r = await syncCloudToTargetRam(ns, cloudRam, reserve, 64);
      lines.push(
        r.purchased + r.upgraded > 0
          ? `Cloud: +${r.purchased} compra(s), +${r.upgraded} upgrade(s).`
          : "Cloud: nada a fazer ou sem fundos (ver reserve).",
      );
      if (r.purchased + r.upgraded > 0 && !args["no-workload-exec"]) ns.exec("autoHack.js", "home", 1);
    } catch {
      lines.push("Cloud API indisponível.");
    }
  }

  ns.tprint(lines.join("\n"));
}
