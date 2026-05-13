import type { NS } from "@ns";

import type { HgwPlacement } from "lib/hgwAllocate";
import type { HgwDelays } from "lib/hgwPlan";

export function launchHgwPlacement(
  ns: NS,
  paths: { hack: string; grow: string; weaken: string },
  placement: HgwPlacement,
  delays: HgwDelays,
  target: string,
): boolean {
  for (const x of placement.hack) {
    if (ns.exec(paths.hack, x.host, x.threads, delays.hack, target) <= 0) return false;
  }
  for (const x of placement.weakenHack) {
    if (ns.exec(paths.weaken, x.host, x.threads, delays.weakenHack, target) <= 0) return false;
  }
  for (const x of placement.grow) {
    if (ns.exec(paths.grow, x.host, x.threads, delays.grow, target) <= 0) return false;
  }
  for (const x of placement.weakenGrow) {
    if (ns.exec(paths.weaken, x.host, x.threads, delays.weakenGrow, target) <= 0) return false;
  }
  return true;
}
