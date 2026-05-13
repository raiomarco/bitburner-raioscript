import type { NS } from "@ns";

async function sleepWhileRunning(ns: NS, file: string, host: string, capMs: number): Promise<void> {
  const t0 = Date.now();
  while (ns.isRunning(file, host)) {
    if (Date.now() - t0 > capMs) break;
    await ns.sleep(400);
  }
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["step-ms", 12000],
    ["no-unlock", false],
    ["no-buy", false],
    ["no-hack", false],
    ["reserve", 0],
    ["home-ram-max", 64],
    ["cloud-ram", 0],
    ["unlock-first", false],
  ]) as {
    help: boolean;
    "step-ms": number;
    "no-unlock": boolean;
    "no-buy": boolean;
    "no-hack": boolean;
    reserve: number;
    "home-ram-max": number;
    "cloud-ram": number;
    "unlock-first": boolean;
  };

  if (args.help) {
    ns.tprint("Cadeia single-run (padrão): autoBuy → autoUnlock → autoHack no home.");
    ns.tprint("autoBuy primeiro para TOR/exes na Darkweb; autoUnlock usa o que já está no home.");
    ns.tprint(`Uso: run ${ns.getScriptName()}`);
    ns.tprint(
      "Flags: --step-ms, --no-unlock, --no-buy, --no-hack, --reserve, --home-ram-max, --cloud-ram; --unlock-first (ordem antiga: unlock → buy)",
    );
    return;
  }

  const stepMs = Math.max(2000, Number(args["step-ms"]) || 12000);
  const reserve = Math.max(0, Number(args.reserve) || 0);
  const homeRamMax = Math.max(0, Math.floor(Number(args["home-ram-max"]) || 0));
  const cloudRam = Math.max(0, Number(args["cloud-ram"]) || 0);
  const unlockFirst = args["unlock-first"];

  const home = "home";

  const runBuy = async (): Promise<void> => {
    if (args["no-buy"]) return;
    const buyArgs: (string | number | boolean)[] = ["--reserve", reserve, "--home-ram-max", homeRamMax];
    if (cloudRam > 0) buyArgs.push("--cloud-ram", cloudRam);
    const pid = ns.exec("autoBuy.js", home, 1, ...buyArgs);
    if (pid <= 0) ns.tprint("autoBuy: falha ao iniciar (RAM?).");
    await sleepWhileRunning(ns, "autoBuy.js", home, stepMs);
  };

  const runUnlock = async (): Promise<void> => {
    if (args["no-unlock"]) return;
    const pid = ns.exec("autoUnlock.js", home);
    if (pid <= 0) ns.tprint("autoUnlock: falha ao iniciar (RAM?).");
    await sleepWhileRunning(ns, "autoUnlock.js", home, stepMs);
  };

  if (unlockFirst) {
    await runUnlock();
    await runBuy();
  } else {
    await runBuy();
    await runUnlock();
  }

  if (!args["no-hack"]) {
    const pid = ns.exec("autoHack.js", home, 1);
    if (pid <= 0) ns.tprint("autoHack: falha ao iniciar (RAM?).");
  }

  ns.tprint("bootstrapOnce: concluído (ver logs dos scripts filhos).");
}
