export type PresetEntry = {
  id: string;
  label: string;
  script: string;
  host: string;
  threads: number;
  args: string[];
};

export function listPresets(): PresetEntry[] {
  return [
    {
      id: "startup",
      label: "startup",
      script: "startup.js",
      host: "home",
      threads: 1,
      args: [],
    },
    {
      id: "bootstrap",
      label: "bootstrapOnce",
      script: "bootstrapOnce.js",
      host: "home",
      threads: 1,
      args: ["--cloud-ram", "4"],
    },
    {
      id: "autoBatch",
      label: "autoBatch",
      script: "autoBatch.js",
      host: "home",
      threads: 1,
      args: [],
    },
    {
      id: "autoUnlock-once",
      label: "autoUnlock (1x)",
      script: "autoUnlock.js",
      host: "home",
      threads: 1,
      args: [],
    },
    {
      id: "autoBuy-once",
      label: "autoBuy (1x)",
      script: "autoBuy.js",
      host: "home",
      threads: 1,
      args: ["--no-workload-exec"],
    },
    {
      id: "autoHack-once",
      label: "autoHack (1x)",
      script: "autoHack.js",
      host: "home",
      threads: 1,
      args: [],
    },
    {
      id: "autoShare-once",
      label: "autoShare (1x)",
      script: "autoShare.js",
      host: "home",
      threads: 1,
      args: [],
    },
    {
      id: "autoMix-once",
      label: "autoMix (1x)",
      script: "autoMix.js",
      host: "home",
      threads: 1,
      args: [],
    },
    {
      id: "autoBackdoor",
      label: "autoBackdoor (1x)",
      script: "autoBackdoor.js",
      host: "home",
      threads: 1,
      args: ["--only-important"],
    },
    {
      id: "purchaseServers",
      label: "purchaseServers --once",
      script: "purchaseServers.js",
      host: "home",
      threads: 1,
      args: ["--once"],
    },
    {
      id: "upgradeServers",
      label: "upgradeServers --once",
      script: "upgradeServers.js",
      host: "home",
      threads: 1,
      args: ["--once"],
    },
    {
      id: "gameSnapshot",
      label: "gameSnapshot",
      script: "gameSnapshot.js",
      host: "home",
      threads: 1,
      args: [],
    },
  ];
}

export function presetCliLine(entry: PresetEntry, controlCliFile: string): string {
  const tail = entry.args.length > 0 ? ` ${entry.args.join(" ")}` : "";
  return `run ${controlCliFile} exec ${entry.host} ${entry.script}${tail}`;
}
