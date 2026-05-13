import type { NS } from "@ns";

type SleeveApi = {
  getNumSleeves: () => number;
  getSleeveStats?: (n: number) => { shock: number };
  getSleeve?: (n: number) => { shock: number };
  setToShockRecovery: (n: number) => boolean;
  setToCommitCrime?: (n: number, crimeType: string) => boolean;
  setToIdle?: (n: number) => void;
};

function sleeveApi(ns: NS): SleeveApi | null {
  if (!("sleeve" in ns)) return null;
  return (ns as { sleeve?: SleeveApi }).sleeve ?? null;
}

function sleeveShock(sl: SleeveApi, i: number): number {
  try {
    if (typeof sl.getSleeveStats === "function") return sl.getSleeveStats(i).shock;
  } catch {}
  try {
    if (typeof sl.getSleeve === "function") return sl.getSleeve(i).shock;
  } catch {}
  return 0;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} — shock recovery quando shock > 0; crime leve quando shock = 0.`);
    return;
  }

  const sl = sleeveApi(ns);
  if (!sl) {
    ns.tprint("sleeveAuto: sem ns.sleeve");
    return;
  }

  let n = 0;
  try {
    n = sl.getNumSleeves();
  } catch (err) {
    ns.tprint(`sleeveAuto: ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  let recovery = 0;
  let active = 0;
  const crimes = ["Mug", "Shoplift", "Rob Store"];
  for (let i = 0; i < n; i++) {
    try {
      const shock = sleeveShock(sl, i);
      if (shock > 0) {
        if (sl.setToShockRecovery(i)) recovery++;
        continue;
      }
      if (typeof sl.setToCommitCrime === "function") {
        let ok = false;
        for (const c of crimes) {
          try {
            if (sl.setToCommitCrime(i, c)) {
              ok = true;
              active++;
              break;
            }
          } catch {
            break;
          }
        }
        if (ok) continue;
      }
      if (typeof sl.setToIdle === "function") {
        try {
          sl.setToIdle(i);
          active++;
        } catch {}
      }
    } catch {
      break;
    }
  }
  ns.tprint(`sleeveAuto: sleeves=${String(n)} recovery=${String(recovery)} act=${String(active)}`);
}
