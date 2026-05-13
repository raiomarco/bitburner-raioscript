import type { NS } from "@ns";

import { allocateHgwBatch } from "lib/hgwAllocate";
import { HOME_PANEL_RESERVE_GB, HUB_GROW, HUB_HACK, HUB_WEAKEN } from "lib/hgwConstants";
import { launchHgwPlacement } from "lib/hgwLaunch";
import { computeDelays, type HgwCounts } from "lib/hgwPlan";
import { rootedRamHosts } from "lib/hgwTarget";

export async function main(ns: NS): Promise<void> {
  ns.disableLog("sleep");
  ns.disableLog("exec");

  const target = String(ns.args[0] ?? "");
  const sleepMs = Number(ns.args[1]);
  const counts: HgwCounts = {
    hack: Math.floor(Number(ns.args[2])),
    grow: Math.floor(Number(ns.args[3])),
    weakenHack: Math.floor(Number(ns.args[4])),
    weakenGrow: Math.floor(Number(ns.args[5])),
  };
  const reserveArg = Number(ns.args[6]);
  const homeReserveGb = Number.isFinite(reserveArg) && reserveArg >= 0 ? reserveArg : HOME_PANEL_RESERVE_GB;
  const slotRaw = String(ns.args[7] ?? "");
  const slot = slotRaw === "0" || slotRaw === "1" ? slotRaw : null;
  if (!target || counts.hack < 1 || counts.grow < 1 || !Number.isFinite(sleepMs)) {
    return;
  }

  const pathsConst = { hack: HUB_HACK, grow: HUB_GROW, weaken: HUB_WEAKEN };
  const weakenBaseMs = ns.getWeakenTime(target);

  function resolveFleet(): string[] {
    const f = rootedRamHosts(ns);
    if (slot === null) return f;
    const fname = `hgw_slot${slot}_fleet.txt`;
    if (!ns.fileExists(fname)) return f;
    try {
      const raw = ns.read(fname);
      const allow = new Set(
        raw
          .split(/\r?\n/)
          .map((x) => x.trim())
          .filter(Boolean),
      );
      const g = f.filter((h) => allow.has(h));
      return g.length > 0 ? g : f;
    } catch {
      return f;
    }
  }

  for (;;) {
    const fleet = resolveFleet();
    const delays = computeDelays(ns, target);
    const place = allocateHgwBatch(ns, fleet, counts, pathsConst, { homeReserveGb });
    if (!place) {
      await ns.sleep(Math.max(200, sleepMs));
      continue;
    }
    const ok = launchHgwPlacement(ns, pathsConst, place, delays, target);
    if (!ok) {
      await ns.sleep(Math.max(400, weakenBaseMs / 4));
      continue;
    }
    await ns.sleep(sleepMs);
  }
}
