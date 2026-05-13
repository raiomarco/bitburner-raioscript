import type { CityName } from "@ns";

export const TRAVEL_CITY_ORDER = [
  "Sector-12",
  "Aevum",
  "Chongqing",
  "New Tokyo",
  "Ishima",
  "Volhaven",
] as const satisfies readonly CityName[];

export function travelCityCount(): number {
  return TRAVEL_CITY_ORDER.length;
}

export function travelCityAt(idx: number): CityName | undefined {
  return TRAVEL_CITY_ORDER[idx % TRAVEL_CITY_ORDER.length];
}
