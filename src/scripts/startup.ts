// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { applyRaiostackStartupDaemonState } from "lib/controlCenter/daemonState";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["cloud-ram", 4],
    ["keep-state", false],
    ["no-panel", false],
  ]) as { help: boolean; "cloud-ram": number; "keep-state": boolean; "no-panel": boolean };
  if (args.help) {
    ns.tprint("Grava o preset Raiostack no painel, bootstrap sem basicHack (HWGW), abre controlCenter.");
    ns.tprint(`Uso: run ${ns.getScriptName()} [--cloud-ram GB] [--keep-state] [--no-panel]`);
    ns.tprint("--keep-state: não sobrescreve control_center_state.json");
    ns.tprint(
      "Sem --keep-state: reaplica o preset de daemons, mas mantém alvo cloud e reserva se já existirem no JSON.",
    );
    ns.tprint("--no-panel: só bootstrap (e preset salvo se aplicado)");
    return;
  }
  if (!args["keep-state"]) {
    applyRaiostackStartupDaemonState(ns);
  }
  const cr = Math.max(0, Number(args["cloud-ram"]) || 0);
  const bootExtra = cr > 0 ? ["--cloud-ram", String(cr), "--no-hack"] : ["--no-hack"];
  ns.exec("bootstrapOnce.js", "home", 1, ...bootExtra);
  if (!args["no-panel"] && !ns.isRunning("controlCenter.js", "home")) {
    ns.exec("controlCenter.js", "home", 1);
  }
}
