import type { NS } from "@ns";

export type CloudRamSyncResult = { purchased: number; upgraded: number };

export type CloudRamSyncOptions = { isCancelled?: () => boolean };

let cloudPurchaseLogsMuted = false;

export function muteCloudPurchaseLogsOnce(ns: NS): void {
  if (cloudPurchaseLogsMuted) return;
  cloudPurchaseLogsMuted = true;
  ns.disableLog("cloud.purchaseServer");
  ns.disableLog("cloud.upgradeServer");
}

export async function syncCloudToTargetRam(
  ns: NS,
  targetRamGb: number,
  reserve: number,
  maxPasses: number,
  options?: CloudRamSyncOptions,
): Promise<CloudRamSyncResult> {
  const dead = (): boolean => options?.isCancelled?.() === true;
  let purchased = 0;
  let upgraded = 0;
  if (targetRamGb <= 0 || !Number.isFinite(targetRamGb)) return { purchased, upgraded };

  const probe = ns.cloud.getServerCost(targetRamGb);
  if (!Number.isFinite(probe) || probe <= 0) return { purchased, upgraded };

  try {
    const limitRaw = ns.cloud.getServerLimit();
    const limit = Math.min(8192, Math.max(0, Number.isFinite(limitRaw) ? Math.floor(limitRaw) : 0));
    for (let pass = 0; pass < maxPasses; pass++) {
      if (dead()) return { purchased, upgraded };
      await ns.asleep(1);
      let changed = false;
      for (let i = 0; i < limit; i++) {
        if (dead()) return { purchased, upgraded };
        if (i > 0 && (i & 3) === 0) await ns.asleep(1);
        const id = i < 10 ? `0${i}` : `${i}`;
        const host = `pserv-${id}`;
        const money = ns.getPlayer().money;
        if (!ns.serverExists(host)) {
          const cost = ns.cloud.getServerCost(targetRamGb);
          if (!Number.isFinite(cost) || cost <= 0) continue;
          if (money < cost + reserve) continue;
          ns.cloud.purchaseServer(host, targetRamGb);
          purchased++;
          changed = true;
          continue;
        }
        const cur = ns.getServerMaxRam(host);
        if (cur >= targetRamGb) continue;
        const upCost = ns.cloud.getServerUpgradeCost(host, targetRamGb);
        if (!Number.isFinite(upCost) || upCost <= 0) continue;
        if (money < upCost + reserve) continue;
        ns.cloud.upgradeServer(host, targetRamGb);
        upgraded++;
        changed = true;
      }
      if (!changed) break;
    }
  } catch {
    return { purchased, upgraded };
  }
  return { purchased, upgraded };
}

export async function runCloudPurchaseUpgradeCli(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["loop", true],
    ["once", false],
    ["no-loop", false],
    ["reserve", 0],
    ["interval", 1000],
  ]) as {
    help: boolean;
    loop: boolean;
    once: boolean;
    "no-loop": boolean;
    reserve: number;
    interval: number;
    _: (string | number | boolean)[];
  };

  if (args.help || args._.length < 1) {
    ns.tprint("Sincroniza servidores cloud (pserv-*): preenche slots vazios e faz upgrade até o RAM alvo.");
    ns.tprint(`Uso: run ${ns.getScriptName()} RAM_GB`);
    ns.tprint("--once: uma onda só. --no-loop: idem a --once.");
    ns.tprint("--loop: repetir a cada --interval ms (padrão se não usar --once).");
    ns.tprint("--reserve N: dinheiro mínimo a manter no player. --interval MS (padrão 1000).");
    return;
  }

  const ram = Number(args._[0]);
  if (!Number.isFinite(ram) || ram <= 0) {
    ns.tprint(`RAM inválida: '${String(args._[0])}'.`);
    return;
  }
  if (!Number.isFinite(ns.cloud.getServerCost(ram))) {
    ns.tprint(`RAM (${ram} GB) inválida para cloud: use potência de 2 (1, 2, 4, 8, …).`);
    return;
  }

  muteCloudPurchaseLogsOnce(ns);

  const reserve = Math.max(0, Number(args.reserve) || 0);
  const interval = Math.max(100, Number(args.interval) || 1000);
  const loop = !args.once && args.loop && !args["no-loop"];

  if (!loop) {
    const r = await syncCloudToTargetRam(ns, ram, reserve, 64);
    ns.tprint(`Cloud: +${r.purchased} compra(s), +${r.upgraded} upgrade(s).`);
    if (r.purchased + r.upgraded > 0) ns.exec("autoHack.js", "home", 1);
    return;
  }

  while (true) {
    const r = await syncCloudToTargetRam(ns, ram, reserve, 64);
    if (r.purchased + r.upgraded > 0) ns.exec("autoHack.js", "home", 1);
    await ns.sleep(interval);
  }
}
