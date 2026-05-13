import type { NS } from "@ns";

type CorpOffice = { size?: number; employees?: unknown[]; numEmployees?: number };

type CorpExt = {
  hasCorporation: () => boolean;
  getCorporation: () => { divisions: string[] };
  getOffice: (divisionName: string, city: string) => CorpOffice | null | undefined;
  hireEmployee: (divisionName: string, city: string, position?: string) => boolean;
};

const CITIES = ["Sector-12", "Aevum", "Volhaven", "Chongqing", "New Tokyo", "Ishima"] as const;

function officeSize(o: CorpOffice): number {
  const sz = o.size;
  if (typeof sz === "number" && sz > 0) return Math.floor(sz);
  return 0;
}

function officeEmp(o: CorpOffice): number {
  if (typeof o.numEmployees === "number" && o.numEmployees >= 0) return Math.floor(o.numEmployees);
  if (Array.isArray(o.employees)) return o.employees.length;
  return 0;
}

function corpApi(ns: NS): CorpExt | null {
  const c = (ns as unknown as { corporation?: CorpExt }).corporation;
  if (!c) return null;
  if (
    typeof c.getCorporation !== "function" ||
    typeof c.getOffice !== "function" ||
    typeof c.hireEmployee !== "function"
  ) {
    return null;
  }
  return c;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} — tenta contratar 1 funcionário se houver vaga no escritório.`);
    return;
  }

  const c = corpApi(ns);
  if (!c) {
    ns.tprint("corpAuto: sem ns.corporation (Office API)");
    return;
  }

  try {
    if (typeof c.hasCorporation === "function" && !c.hasCorporation()) {
      ns.tprint("corpAuto: crie uma corporação no UI primeiro.");
      return;
    }
  } catch (err) {
    ns.tprint(`corpAuto: ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  let divisions: string[] = [];
  try {
    divisions = [...c.getCorporation().divisions].toSorted((a, b) => a.localeCompare(b));
  } catch (err) {
    ns.tprint(`corpAuto: divisions ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  for (const div of divisions) {
    for (const city of CITIES) {
      try {
        const off = c.getOffice(div, city);
        if (!off || typeof off !== "object") continue;
        const cap = officeSize(off);
        const emp = officeEmp(off);
        const room = cap > 0 ? emp < cap : emp === 0;
        if (!room) continue;
        if (c.hireEmployee(div, city)) {
          ns.tprint(`corpAuto: hire ok · ${div} · ${city}`);
          return;
        }
      } catch {}
    }
  }

  try {
    void c.getCorporation();
  } catch {}
  ns.tprint("corpAuto: sem vaga contratável ou fundos insuficientes");
}
