import type { NS } from "@ns";

import { buildTerminalWelcome } from "lib/experiments/reactUi/terminalWelcome";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help || ns.args.includes("--help") || ns.args.includes("-h")) {
    ns.tprint("Experimento: ns.tprintRaw + React (global do jogo).");
    ns.tprint(`Uso: run ${ns.getScriptName()}`);
    return;
  }

  ns.tprintRaw(
    buildTerminalWelcome({
      script: ns.getScriptName(),
      hostname: ns.getHostname(),
    }),
  );
}
