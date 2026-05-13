import type { NS } from "@ns";
import { readDaemonState } from "lib/controlCenter/daemonState";
import { allocateHgwBatch, fleetRamSumForHgw, freeRamGb } from "lib/hgwAllocate";
import {
  BATCH_SEP_TICKS,
  DEFAULT_STEAL_FRACTION,
  HOME_PANEL_RESERVE_GB,
  HUB_GROW,
  HUB_HACK,
  HUB_PREP,
  HUB_RUNNER,
  HUB_SCRIPTS_READONLY,
  HUB_WEAKEN,
  TICK_MS,
} from "lib/hgwConstants";
import { batchRamUsageGb, type HgwCounts, launchSpacingMs, planThreadsForSteal } from "lib/hgwPlan";
import {
  minCpuCoresAmongFleet,
  pickHackTarget,
  pickSecondaryHackTarget,
  rootedRamHosts,
  splitFleetBalanced,
} from "lib/hgwTarget";

function scpBundle(ns: NS, srcHost: string, hosts: readonly string[]): void {
  for (const h of hosts) {
    for (const s of HUB_SCRIPTS_READONLY) {
      ns.scp(s, h, srcHost);
    }
  }
}

function killCompeting(ns: NS, hosts: readonly string[]): void {
  const names = ["basicHack.js", "share.js", HUB_HACK, HUB_GROW, HUB_WEAKEN, HUB_PREP, HUB_RUNNER];
  for (const h of hosts) {
    for (const n of names) {
      ns.scriptKill(n, h);
    }
  }
}

function maxStealBatchUnderCeiling(
  ns: NS,
  target: string,
  fleet: string[],
  paths: { hack: string; grow: string; weaken: string },
  stealCeiling: number,
  homeReserveGb: number,
  growPlanCores: number,
): { counts: HgwCounts; frac: number } | null {
  const cap = Math.min(0.98, Math.max(0.02, stealCeiling));
  let lo = 0.008;
  let hi = cap;
  let best: { counts: HgwCounts; frac: number } | null = null;
  for (let i = 0; i < 34; i++) {
    const mid = (lo + hi) / 2;
    const p = planThreadsForSteal(ns, target, mid, growPlanCores);
    if (!p) {
      hi = mid;
      continue;
    }
    if (allocateHgwBatch(ns, fleet, p, paths, { homeReserveGb })) {
      best = { counts: p, frac: mid };
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return best;
}

const PREP_POLL_MS = 500;
const PREP_HEARTBEAT_MS = 60000;

function silencePrepPollLogs(ns: NS): void {
  ns.disableLog("getServerSecurityLevel");
  ns.disableLog("getServerMinSecurityLevel");
  ns.disableLog("getServerMoneyAvailable");
  ns.disableLog("getServerMaxMoney");
}

async function runPrep(ns: NS, srcHost: string, fleet: string[], target: string): Promise<void> {
  silencePrepPollLogs(ns);
  for (const h of fleet) {
    ns.scp(HUB_PREP, h, srcHost);
  }
  for (const h of fleet) {
    ns.scriptKill(HUB_PREP, h);
  }
  const pr = ns.getScriptRam(HUB_PREP);
  for (const h of fleet) {
    const t = Math.floor(freeRamGb(ns, h) / pr);
    if (t >= 1) ns.exec(HUB_PREP, h, t, target, "sec");
  }
  ns.tprint(
    `autoBatch prep seguranca: ${target} (min ${ns.getServerMinSecurityLevel(target)} → agora ${ns.getServerSecurityLevel(target)})`,
  );
  let lastBeat = Date.now();
  while (ns.getServerSecurityLevel(target) > ns.getServerMinSecurityLevel(target) + 0.0009) {
    if (Date.now() - lastBeat >= PREP_HEARTBEAT_MS) {
      ns.tprint(`autoBatch prep seguranca: ${target} agora=${ns.getServerSecurityLevel(target)}`);
      lastBeat = Date.now();
    }
    await ns.sleep(PREP_POLL_MS);
  }
  for (const h of fleet) {
    ns.scriptKill(HUB_PREP, h);
  }
  for (const h of fleet) {
    const t = Math.floor(freeRamGb(ns, h) / pr);
    if (t >= 1) ns.exec(HUB_PREP, h, t, target, "money");
  }
  ns.tprint(`autoBatch prep dinheiro: ${target}`);
  lastBeat = Date.now();
  while (ns.getServerMoneyAvailable(target) < ns.getServerMaxMoney(target)) {
    if (Date.now() - lastBeat >= PREP_HEARTBEAT_MS) {
      ns.tprint(
        `autoBatch prep dinheiro: ${target} $=${Math.floor(ns.getServerMoneyAvailable(target))}/${Math.floor(ns.getServerMaxMoney(target))}`,
      );
      lastBeat = Date.now();
    }
    await ns.sleep(PREP_POLL_MS);
  }
  for (const h of fleet) {
    ns.scriptKill(HUB_PREP, h);
  }
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["target", ""],
    ["steal", DEFAULT_STEAL_FRACTION],
    ["reserve-home-gb", HOME_PANEL_RESERVE_GB],
  ]) as { help: boolean; target: string; steal: number; "reserve-home-gb": number };

  if (args.help) {
    ns.tprint(
      `Uso: run ${ns.getScriptName()} [--target HOST] [--steal ${String(DEFAULT_STEAL_FRACTION)}] [--reserve-home-gb ${String(HOME_PANEL_RESERVE_GB)}]`,
    );
    ns.tprint(
      "--steal teto da fração; --reserve-home-gb RAM mínima deixada livre na home para painel/daemon. Formulas.exe melhora o plano de grow. Modo 2 alvos: chip frota ×2 no painel (estado + hack ON + HWGW ON).",
    );
    return;
  }

  ns.disableLog("sleep");
  ns.disableLog("exec");
  silencePrepPollLogs(ns);

  const stealBase = Number(args.steal);
  const stealStart = Number.isFinite(stealBase) ? stealBase : DEFAULT_STEAL_FRACTION;
  const reserveRaw = Number(args["reserve-home-gb"]);
  const homeReserveGb = Math.max(0, Number.isFinite(reserveRaw) ? reserveRaw : HOME_PANEL_RESERVE_GB);

  const srcHost = ns.getHostname();
  const fleet = rootedRamHosts(ns);
  killCompeting(ns, fleet);

  const ds = readDaemonState(ns);
  const wantFleetMulti = ds.hgwFleetMode === "multi" && ds.hackUsesHgw;

  const explicit = String(args.target || "").trim();
  const t0 = explicit || pickHackTarget(ns);
  if (!t0) {
    ns.tprint("ERROR autoBatch: nenhum alvo (target explicito ou rede invalida)");
    return;
  }

  const secondary = wantFleetMulti && !explicit ? pickSecondaryHackTarget(ns, t0) : null;
  const useFleetMulti = Boolean(wantFleetMulti && secondary && secondary !== t0 && fleet.length >= 2);

  const rmSlotFiles = (): void => {
    for (const fn of ["hgw_slot0_fleet.txt", "hgw_slot1_fleet.txt"] as const) {
      try {
        if (ns.fileExists(fn)) ns.rm(fn);
      } catch {}
    }
  };

  scpBundle(ns, srcHost, fleet);

  const pathsConst = { hack: HUB_HACK, grow: HUB_GROW, weaken: HUB_WEAKEN };
  const batchSepBase = BATCH_SEP_TICKS * TICK_MS;

  function resolveBatch(
    target: string,
    subFleet: string[],
    growCores: number,
  ): { counts: HgwCounts; usedFrac: number; sleepMs: number; ramBatch: number } | null {
    const tuned = maxStealBatchUnderCeiling(ns, target, subFleet, pathsConst, stealStart, homeReserveGb, growCores);
    let counts = tuned?.counts ?? null;
    let usedFrac = tuned?.frac ?? 0;
    if (!counts) {
      const fracs = [stealStart, stealStart * 0.7, stealStart * 0.45, stealStart * 0.25, 0.1, 0.06, 0.04];
      for (const f of fracs) {
        const p = planThreadsForSteal(ns, target, f, growCores);
        if (!p) continue;
        if (allocateHgwBatch(ns, subFleet, p, pathsConst, { homeReserveGb })) {
          counts = p;
          usedFrac = f;
          break;
        }
      }
    }
    if (!counts) return null;
    const ramBatch = batchRamUsageGb(ns, pathsConst, counts);
    const fleetRam = fleetRamSumForHgw(ns, subFleet, homeReserveGb);
    const weakenT = ns.getWeakenTime(target);
    const sleepMs = launchSpacingMs(weakenT, fleetRam, ramBatch, batchSepBase);
    return { counts, usedFrac, sleepMs, ramBatch };
  }

  if (!useFleetMulti) {
    rmSlotFiles();
    await runPrep(ns, srcHost, fleet, t0);
    const growAll = minCpuCoresAmongFleet(ns, fleet);
    const one = resolveBatch(t0, [...fleet], growAll);
    if (!one) {
      ns.tprint("ERROR autoBatch: RAM ou alvo insuficiente para HWGW");
      return;
    }
    const pid = ns.exec(
      HUB_RUNNER,
      srcHost,
      1,
      t0,
      one.sleepMs,
      one.counts.hack,
      one.counts.grow,
      one.counts.weakenHack,
      one.counts.weakenGrow,
      homeReserveGb,
    );
    if (pid <= 0) {
      ns.tprint("ERROR autoBatch: nao iniciou hub/hgwRunner.js (RAM na home?)");
      return;
    }
    ns.tprint(
      `autoBatch ok alvo=${t0} steal~=${one.usedFrac.toFixed(3)} reserveHomeGB=${homeReserveGb.toFixed(1)} espacoMs=${one.sleepMs} ramLoteGB~=${one.ramBatch.toFixed(2)} H=${one.counts.hack} G=${one.counts.grow} WH=${one.counts.weakenHack} WG=${one.counts.weakenGrow} runnerPid=${pid}`,
    );
    return;
  }

  rmSlotFiles();
  if (!secondary) {
    ns.tprint("ERROR autoBatch: segundo alvo indisponivel");
    return;
  }
  const t1 = secondary;
  await runPrep(ns, srcHost, fleet, t0);
  await runPrep(ns, srcHost, fleet, t1);
  const [fa, fb] = splitFleetBalanced(ns, fleet);
  if (fa.length === 0 || fb.length === 0) {
    ns.tprint("ERROR autoBatch: frota insuficiente para partição 2 alvos");
    rmSlotFiles();
    return;
  }
  ns.write("hgw_slot0_fleet.txt", fa.join("\n"));
  ns.write("hgw_slot1_fleet.txt", fb.join("\n"));
  const ca = minCpuCoresAmongFleet(ns, fa);
  const cb = minCpuCoresAmongFleet(ns, fb);
  const ba = resolveBatch(t0, fa, ca);
  const bb = resolveBatch(t1, fb, cb);
  if (!ba || !bb) {
    ns.tprint("ERROR autoBatch: RAM insuficiente para 2 alvos");
    rmSlotFiles();
    return;
  }
  const pid0 = ns.exec(
    HUB_RUNNER,
    srcHost,
    1,
    t0,
    ba.sleepMs,
    ba.counts.hack,
    ba.counts.grow,
    ba.counts.weakenHack,
    ba.counts.weakenGrow,
    homeReserveGb,
    "0",
  );
  const pid1 = ns.exec(
    HUB_RUNNER,
    srcHost,
    1,
    t1,
    bb.sleepMs,
    bb.counts.hack,
    bb.counts.grow,
    bb.counts.weakenHack,
    bb.counts.weakenGrow,
    homeReserveGb,
    "1",
  );
  if (pid0 <= 0 || pid1 <= 0) {
    ns.tprint("ERROR autoBatch: falha ao iniciar dois runners");
    return;
  }
  ns.tprint(
    `autoBatch ok MULTI ${t0}+${t1} steal~=${ba.usedFrac.toFixed(3)}/${bb.usedFrac.toFixed(3)} pid=${String(pid0)},${String(pid1)}`,
  );
}
