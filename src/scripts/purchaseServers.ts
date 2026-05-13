import type { NS } from "@ns";

import { runCloudPurchaseUpgradeCli } from "lib/cloudRamSync";

export async function main(ns: NS): Promise<void> {
  await runCloudPurchaseUpgradeCli(ns);
}
