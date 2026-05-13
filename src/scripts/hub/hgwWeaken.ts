import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const extra = Number(ns.args[0] ?? 0);
  const target = String(ns.args[1] ?? "");
  if (!target) return;
  await ns.weaken(target, { additionalMsec: Math.max(0, Math.round(extra)) });
}
