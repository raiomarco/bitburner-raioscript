import type { NS } from "@ns";

import type { DaemonState } from "lib/controlCenter/daemonState";
import type { BnEndProgress } from "lib/controlCenter/progressMetrics";

export function tryDestroyWorldDaemon(ns: NS, s: DaemonState, bn: BnEndProgress): boolean {
  if (!s.autoDestroyWd) return false;
  if (!("singularity" in ns) || !ns.singularity) return false;
  if (!bn.available || !bn.serverExists) return false;
  if (!bn.hasRoot || !bn.backdoor) return false;
  if (bn.hackLevel < bn.needHack) return false;
  const cb = (s.installCbScript || "startup.js").trim();
  if (!cb || !ns.fileExists(cb, "home")) return false;
  const nextRaw = Math.floor(s.wdNextBitNode);
  const next = Number.isFinite(nextRaw) ? Math.max(1, Math.min(99, nextRaw)) : 1;
  const sig = ns.singularity as unknown as {
    destroyW0r1dD43m0n?: (n: number, script?: string, opts?: object) => void;
  };
  if (typeof sig.destroyW0r1dD43m0n !== "function") return false;
  try {
    sig.destroyW0r1dD43m0n(next, cb, undefined);
    return true;
  } catch {
    return false;
  }
}
