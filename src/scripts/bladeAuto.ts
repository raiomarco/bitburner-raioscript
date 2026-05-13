import type { NS } from "@ns";

type BladeApi = {
  inBladeburner: () => boolean;
  getCurrentAction: () => { type: string; name: string } | null;
  getContractNames: () => string[];
  getOperationNames?: () => string[];
  getGeneralActionNames?: () => string[];
  startAction: (type: string, name: string) => boolean;
};

function blade(ns: NS): BladeApi | null {
  if (!("bladeburner" in ns)) return null;
  return (ns as { bladeburner?: BladeApi }).bladeburner ?? null;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} — contrato, operação ou ação geral Bladeburner se estiver idle.`);
    return;
  }

  const bb = blade(ns);
  if (!bb) {
    ns.tprint("bladeAuto: sem ns.bladeburner");
    return;
  }
  if (!bb.inBladeburner()) {
    ns.tprint("bladeAuto: não está na Bladeburner");
    return;
  }

  try {
    const cur = bb.getCurrentAction();
    if (cur !== null) {
      ns.tprint(`bladeAuto: busy ${cur.type}:${cur.name}`);
      return;
    }
  } catch (err) {
    ns.tprint(`bladeAuto: action ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  let cnames: string[] = [];
  try {
    cnames = [...bb.getContractNames()];
  } catch {
    cnames = [];
  }
  cnames.sort((a, b) => a.localeCompare(b));

  for (const name of cnames) {
    try {
      if (bb.startAction("Contracts", name)) {
        ns.tprint(`bladeAuto: Contracts ${name}`);
        return;
      }
    } catch {
      break;
    }
  }

  let onames: string[] = [];
  try {
    onames = typeof bb.getOperationNames === "function" ? [...bb.getOperationNames()] : [];
  } catch {
    onames = [];
  }
  onames.sort((a, b) => a.localeCompare(b));
  for (const name of onames) {
    try {
      if (bb.startAction("Operations", name)) {
        ns.tprint(`bladeAuto: Operations ${name}`);
        return;
      }
    } catch {
      break;
    }
  }

  let gnames: string[] = [];
  try {
    gnames = typeof bb.getGeneralActionNames === "function" ? [...bb.getGeneralActionNames()] : [];
  } catch {
    gnames = [];
  }
  gnames.sort((a, b) => a.localeCompare(b));
  const preferred = ["Field Analysis", "Training", "Hyperbolic Regeneration Chamber", "Incite Violence", "Recruitment"];
  for (const p of preferred) {
    if (!gnames.includes(p)) continue;
    try {
      if (bb.startAction("General", p)) {
        ns.tprint(`bladeAuto: General ${p}`);
        return;
      }
    } catch {
      break;
    }
  }
  for (const name of gnames) {
    try {
      if (bb.startAction("General", name)) {
        ns.tprint(`bladeAuto: General ${name}`);
        return;
      }
    } catch {
      break;
    }
  }
  ns.tprint("bladeAuto: nada iniciado");
}
