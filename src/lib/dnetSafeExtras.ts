import type { NS } from "@ns";

export type DnetExtrasOptions = {
  openCache: boolean;
  memoryReallocation: boolean;
  phishing: boolean;
};

type DnetLoose = {
  probe?: () => Iterable<string> | string[];
  openCache?: (file: string, quietToast?: boolean) => unknown;
  phishingAttack?: (host: string) => Promise<unknown>;
  influence?: { memoryReallocation?: () => unknown };
};

function dnetLoose(ns: NS): DnetLoose | null {
  if (!("dnet" in ns)) return null;
  const raw = (ns as { dnet?: DnetLoose }).dnet;
  return raw && typeof raw === "object" ? raw : null;
}

export async function runDnetSafeExtras(ns: NS, o: DnetExtrasOptions): Promise<void> {
  const D = dnetLoose(ns);
  if (!D) return;
  const here = ns.getHostname();
  if (o.openCache && typeof D.openCache === "function") {
    const caches = ns
      .ls(here)
      .filter((f) => f.endsWith(".cache"))
      .toSorted((a, b) => a.localeCompare(b));
    const one = caches[0];
    if (one) {
      try {
        D.openCache(one, true);
      } catch {}
    }
  }
  if (o.memoryReallocation && D.influence && typeof D.influence.memoryReallocation === "function") {
    try {
      D.influence.memoryReallocation();
    } catch {}
  }
  if (o.phishing && typeof D.phishingAttack === "function" && typeof D.probe === "function") {
    try {
      for (const h of D.probe()) {
        await D.phishingAttack(h);
        break;
      }
    } catch {}
  }
}
