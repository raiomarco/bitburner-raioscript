import type { NS } from "@ns";

import { readDnetAutoPersist } from "lib/dnetAutoState";
import type { GameCapabilities } from "lib/gameCapabilities";

type NsDnet = {
  isDarknetServer: (host?: string) => boolean;
  probe: () => Iterable<string> | string[];
  getDepth: (host: string) => number;
  getServerRequiredCharismaLevel: (host: string) => number;
  getServerAuthDetails: (host?: string) => {
    hasSession: boolean;
    passwordHint: string;
    passwordLength: number;
    passwordFormat: string;
    modelId: string;
    isConnectedToCurrentServer?: boolean;
  };
  getDarknetInstability: () => unknown;
  getStasisLinkLimit: () => number;
  getStasisLinkedServers: () => string[];
};

function dnet(ns: NS): NsDnet | null {
  if (!("dnet" in ns)) return null;
  const raw = (ns as { dnet?: NsDnet | undefined }).dnet;
  return raw ?? null;
}

export type DnetNeighborRow = {
  host: string;
  depth: number;
  reqCha: number;
  isDn: boolean;
  hasSession: boolean;
  connected: boolean;
  hint: string;
  pwdLen: number;
  fmt: string;
};

export type DnetPanelSnapshot = {
  ok: boolean;
  note: string;
  scriptHost: string;
  playerCha: number;
  autoBruteLastAt: number;
  autoBruteLastSummary: string;
  localIsDn: boolean;
  depthHere: number | null;
  localHint: string;
  localPwdLen: number;
  localFmt: string;
  localHasSession: boolean;
  instabilityJson: string;
  stasisLimit: number;
  stasisLinked: string[];
  neighbors: DnetNeighborRow[];
  cacheFiles: string[];
};

function emptySnapshot(
  ok: boolean,
  note: string,
  here: string,
  cha: number,
  brute?: { lastWaveAt: number; lastWaveSummary: string },
): DnetPanelSnapshot {
  return {
    ok,
    note,
    scriptHost: here,
    playerCha: cha,
    autoBruteLastAt: brute?.lastWaveAt ?? 0,
    autoBruteLastSummary: brute?.lastWaveSummary ?? "",
    localIsDn: false,
    depthHere: null,
    localHint: "",
    localPwdLen: 0,
    localFmt: "",
    localHasSession: false,
    instabilityJson: "",
    stasisLimit: 0,
    stasisLinked: [],
    neighbors: [],
    cacheFiles: [],
  };
}

function buildDnetPanelSnapshotUncached(ns: NS, caps: GameCapabilities): DnetPanelSnapshot {
  const here = ns.getHostname();
  const cha = ns.getPlayer().skills.charisma;
  const brute = readDnetAutoPersist(ns);
  if (!caps.dnetApi) {
    return emptySnapshot(false, "ns.dnet indisponível neste save/bitnode.", here, cha, brute);
  }
  if (!caps.darkscapeNavigator) {
    return emptySnapshot(
      false,
      "Compre DarkscapeNavigator.exe (terminal com TOR) para usar a rede Dark Net.",
      here,
      cha,
      brute,
    );
  }
  const D = dnet(ns);
  if (!D) {
    return emptySnapshot(false, "ns.dnet null.", here, cha, brute);
  }
  let localIsDn = false;
  try {
    localIsDn = D.isDarknetServer(here) === true;
  } catch {
    localIsDn = false;
  }

  let depthHere: number | null = null;
  let localHint = "";
  let localPwdLen = 0;
  let localFmt = "";
  let localHasSession = false;
  if (localIsDn) {
    try {
      const self = D.getServerAuthDetails(here);
      depthHere = D.getDepth(here);
      localHint = self.passwordHint;
      localPwdLen = self.passwordLength;
      localFmt = self.passwordFormat;
      localHasSession = self.hasSession;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return emptySnapshot(false, `Dark Net (local): ${msg}`, here, cha, brute);
    }
  }
  let instabilityJson = "";
  try {
    instabilityJson = JSON.stringify(D.getDarknetInstability());
  } catch {
    instabilityJson = "";
  }
  let stasisLimit = 0;
  let stasisLinked: string[] = [];
  try {
    stasisLimit = D.getStasisLinkLimit();
    stasisLinked = [...D.getStasisLinkedServers()];
  } catch {
    stasisLinked = [];
  }
  const neighbors: DnetNeighborRow[] = [];
  try {
    const probe = [...D.probe()].toSorted((a, b) => a.localeCompare(b));
    for (const h of probe) {
      const isDn = D.isDarknetServer(h);
      try {
        const depth = D.getDepth(h);
        const reqC = D.getServerRequiredCharismaLevel(h);
        const det = D.getServerAuthDetails(h);
        neighbors.push({
          host: h,
          depth,
          reqCha: reqC,
          isDn,
          hasSession: det.hasSession,
          connected: det.isConnectedToCurrentServer === true,
          hint: det.passwordHint,
          pwdLen: det.passwordLength,
          fmt: det.passwordFormat,
        });
      } catch {
        neighbors.push({
          host: h,
          depth: 0,
          reqCha: 0,
          isDn,
          hasSession: false,
          connected: false,
          hint: "",
          pwdLen: 0,
          fmt: "",
        });
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return emptySnapshot(false, `Dark Net (probe): ${msg}`, here, cha, brute);
  }
  let cacheFiles: string[] = [];
  try {
    cacheFiles = ns
      .ls(here)
      .filter((f) => f.endsWith(".cache"))
      .toSorted((a, b) => a.localeCompare(b));
  } catch {
    cacheFiles = [];
  }
  return {
    ok: true,
    note: `base ·${here}· (RAM/logs do script) | charisma ${String(cha)} | host DN: ${localIsDn ? "sim" : "não (normal na home)"} — vizinhos via probe`,
    scriptHost: here,
    playerCha: cha,
    autoBruteLastAt: brute.lastWaveAt,
    autoBruteLastSummary: brute.lastWaveSummary,
    localIsDn,
    depthHere,
    localHint,
    localPwdLen,
    localFmt,
    localHasSession,
    instabilityJson,
    stasisLimit,
    stasisLinked,
    neighbors,
    cacheFiles,
  };
}

let dnetPanelMemo: { at: number; key: string; val: DnetPanelSnapshot } | null = null;
const DNET_PANEL_CACHE_MS = 2000;

export function buildDnetPanelSnapshot(ns: NS, caps: GameCapabilities): DnetPanelSnapshot {
  const here = ns.getHostname();
  const cha = Math.floor(ns.getPlayer().skills.charisma);
  const key = `${here}|${caps.dnetApi ? 1 : 0}|${caps.darkscapeNavigator ? 1 : 0}|${String(cha)}`;
  const t = Date.now();
  if (dnetPanelMemo && dnetPanelMemo.key === key && t - dnetPanelMemo.at < DNET_PANEL_CACHE_MS) {
    return dnetPanelMemo.val;
  }
  const val = buildDnetPanelSnapshotUncached(ns, caps);
  dnetPanelMemo = { at: t, key, val };
  return val;
}
