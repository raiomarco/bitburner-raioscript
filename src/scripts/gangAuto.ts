import type { NS } from "@ns";

type GangApi = {
  inGang: () => boolean;
  getMemberNames: () => string[];
  canRecruitMember: () => boolean;
  recruitMember: (name: string) => boolean;
  getRecruitsAvailable: () => number;
  getTaskNames?: () => string[];
  getTaskStats?: (name: string) => { baseMoney: number; baseRespect: number };
  setMemberTask?: (memberName: string, taskName: string) => boolean;
};

function gangNs(ns: NS): GangApi | null {
  if (!("gang" in ns)) return null;
  return (ns as { gang?: GangApi }).gang ?? null;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} — recruta ou atribui tarefa com melhor baseMoney+respect.`);
    return;
  }

  const g = gangNs(ns);
  if (!g) {
    ns.tprint("gangAuto: sem ns.gang");
    return;
  }
  if (!g.inGang()) {
    ns.tprint("gangAuto: sem gangue");
    return;
  }

  try {
    if (g.canRecruitMember()) {
      const n = Math.max(0, Math.floor(g.getRecruitsAvailable()));
      if (n > 0) {
        const name = `m${String(Date.now()).slice(-6)}`;
        if (g.recruitMember(name)) {
          ns.tprint(`gangAuto: recrutado ${name}`);
          return;
        }
      }
    }
  } catch (err) {
    ns.tprint(`gangAuto: ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  if (typeof g.getTaskNames !== "function" || typeof g.setMemberTask !== "function") {
    ns.tprint("gangAuto: nada");
    return;
  }

  let taskNames: string[] = [];
  try {
    taskNames = [...g.getTaskNames()];
  } catch (err) {
    ns.tprint(`gangAuto: tasks ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  let bestTask: string | null = null;
  let bestScore = -1;
  for (const t of taskNames) {
    if (t === "Unassigned") continue;
    if (typeof g.getTaskStats !== "function") {
      bestTask = taskNames.find((x) => x !== "Unassigned") ?? null;
      break;
    }
    try {
      const st = g.getTaskStats(t);
      const sc = st.baseMoney * 2 + st.baseRespect;
      if (sc > bestScore) {
        bestScore = sc;
        bestTask = t;
      }
    } catch {}
  }
  if (!bestTask) {
    ns.tprint("gangAuto: nada");
    return;
  }

  let members: string[] = [];
  try {
    members = [...g.getMemberNames()].toSorted((a, b) => a.localeCompare(b));
  } catch (err) {
    ns.tprint(`gangAuto: members ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  for (const m of members) {
    try {
      if (g.setMemberTask(m, bestTask)) {
        ns.tprint(`gangAuto: ${m} → ${bestTask}`);
        return;
      }
    } catch {
      break;
    }
  }
  ns.tprint("gangAuto: nada");
}
