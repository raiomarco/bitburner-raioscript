import type { NS } from "@ns";

import type { DaemonState } from "lib/controlCenter/daemonState";
import { travelCityAt, travelCityCount } from "lib/controlCenter/worldConstants";

export type CityTravelSnapshot = {
  city: string;
  location: string;
  targetCity: string;
  targetIdx: number;
  targetTotal: number;
};

export function buildCityTravelSnapshot(ns: NS, s: DaemonState): CityTravelSnapshot {
  const p = ns.getPlayer();
  const total = travelCityCount();
  const idx = ((s.travelCityIdx % total) + total) % total;
  const target = travelCityAt(idx) ?? "?";
  return {
    city: p.city,
    location: p.location,
    targetCity: target,
    targetIdx: idx,
    targetTotal: total,
  };
}
