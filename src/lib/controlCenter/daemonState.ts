import type { FactionName, NS } from "@ns";

import { acceptFactionInvitesByPolicy } from "lib/controlCenter/factionInvites";
import { CONTROL_CENTER_FILESYNC_TOUCH } from "lib/controlCenter/syncStamp";
import { travelCityAt, travelCityCount } from "lib/controlCenter/worldConstants";

export { CONTROL_CENTER_FILESYNC_TOUCH };

export const CONTROL_CENTER_STATE_FILE = "control_center_state.json";

const STATE_HOME = "home";

function pullStateFromHome(ns: NS): void {
  if (ns.getHostname() === STATE_HOME) return;
  if (!ns.fileExists(CONTROL_CENTER_STATE_FILE, STATE_HOME)) return;
  ns.scp(CONTROL_CENTER_STATE_FILE, ns.getHostname(), STATE_HOME);
}

export type DaemonBoolKey =
  | "autoHack"
  | "autoUnlock"
  | "autoBackdoor"
  | "autoBuy"
  | "autoShare"
  | "autoHacknet"
  | "autoAugBuy"
  | "autoFactionRoutine"
  | "autoDnetScan"
  | "autoCloudPserv"
  | "autoDnetBrute"
  | "autoGoIpv"
  | "autoBladeburner"
  | "autoGang"
  | "autoCorp"
  | "autoSleeve";

export function tryDaemonBoolKey(s: string): DaemonBoolKey | undefined {
  if (
    s === "autoHack" ||
    s === "autoUnlock" ||
    s === "autoBackdoor" ||
    s === "autoBuy" ||
    s === "autoShare" ||
    s === "autoHacknet" ||
    s === "autoAugBuy" ||
    s === "autoFactionRoutine" ||
    s === "autoDnetScan" ||
    s === "autoCloudPserv" ||
    s === "autoDnetBrute" ||
    s === "autoGoIpv" ||
    s === "autoBladeburner" ||
    s === "autoGang" ||
    s === "autoCorp" ||
    s === "autoSleeve"
  ) {
    return s;
  }
  return undefined;
}

export const DAEMON_BOOL_KEYS: readonly DaemonBoolKey[] = [
  "autoUnlock",
  "autoBuy",
  "autoCloudPserv",
  "autoHack",
  "autoShare",
  "autoBackdoor",
  "autoHacknet",
  "autoAugBuy",
  "autoFactionRoutine",
  "autoDnetScan",
  "autoDnetBrute",
  "autoGoIpv",
  "autoBladeburner",
  "autoGang",
  "autoCorp",
  "autoSleeve",
];

export type DaemonLastRunKey =
  | "autoUnlock"
  | "autoBuy"
  | "autoBackdoor"
  | "workload"
  | "playerFactionRoutine"
  | "autoHacknet"
  | "autoAugBuy"
  | "autoDnetScan"
  | "autoCloudPserv"
  | "autoDnetBrute"
  | "hackHgw"
  | "autoGoIpv"
  | "autoBladeburner"
  | "autoGang"
  | "autoCorp"
  | "autoSleeve"
  | "autoInstallAugments"
  | "autoDestroyWd";

export type HgwFleetMode = "single" | "multi";

export type InstallAutoMinStrength = "weak" | "ok" | "strong";

export type DaemonState = {
  v: number;
  autoHack: boolean;
  autoUnlock: boolean;
  autoBackdoor: boolean;
  autoBuy: boolean;
  autoShare: boolean;
  autoHacknet: boolean;
  autoAugBuy: boolean;
  autoDnetScan: boolean;
  autoCloudPserv: boolean;
  autoDnetBrute: boolean;
  hackUsesHgw: boolean;
  hgwFleetMode: HgwFleetMode;
  autoGoIpv: boolean;
  autoBladeburner: boolean;
  autoGang: boolean;
  autoCorp: boolean;
  autoSleeve: boolean;
  autoInstallAugments: boolean;
  autoInstallMinQueued: number;
  autoInstallMinStrength: InstallAutoMinStrength;
  autoDestroyWd: boolean;
  wdNextBitNode: number;
  cloudTargetGb: number;
  cloudTargetAuto: boolean;
  ccLastAugResetSeen: number;
  ccLastNodeResetSeen: number;
  cloudReserve: number;
  workFactionIdx: number;
  workTypeIdx: number;
  workFocusPref: boolean;
  autoFactionRoutine: boolean;
  travelCityIdx: number;
  installCbScript: string;
  lastRun: Record<DaemonLastRunKey, number>;
};

export const CLOUD_TARGET_OPTIONS: number[] = (() => {
  const o: number[] = [];
  for (let e = 2; e <= 20; e++) o.push(2 ** e);
  return o;
})();
export const CLOUD_TARGET_MIN_GB = CLOUD_TARGET_OPTIONS[0] ?? 4;

function normalizeCloudTargetGb(gb: number): number {
  const g = Math.floor(gb);
  if (g <= 0) return CLOUD_TARGET_MIN_GB;
  if (CLOUD_TARGET_OPTIONS.includes(g)) return g;
  let best = CLOUD_TARGET_MIN_GB;
  let bestDist = Math.abs(g - best);
  for (const x of CLOUD_TARGET_OPTIONS) {
    const d = Math.abs(g - x);
    if (d < bestDist) {
      bestDist = d;
      best = x;
    }
  }
  return best;
}

const CLOUD_TARGET_AUTO_SPEND_MULT = 1.5;

function ceilCloudTargetOption(gb: number): number {
  const g = Math.floor(gb);
  if (g <= 0) return CLOUD_TARGET_MIN_GB;
  for (const x of CLOUD_TARGET_OPTIONS) {
    if (x >= g) return x;
  }
  return CLOUD_TARGET_OPTIONS[CLOUD_TARGET_OPTIONS.length - 1] ?? CLOUD_TARGET_MIN_GB;
}

function maxOwnedPservRamGbScan(ns: NS): number {
  let m = 0;
  try {
    const limitRaw = ns.cloud.getServerLimit();
    const limit = Math.min(8192, Math.max(0, Math.floor(Number(limitRaw))));
    for (let i = 0; i < limit; i++) {
      const id = i < 10 ? `0${i}` : `${i}`;
      const host = `pserv-${id}`;
      if (ns.serverExists(host)) {
        m = Math.max(m, ns.getServerMaxRam(host));
      }
    }
  } catch {}
  return m;
}

let maxOwnedPservMemo: { at: number; val: number } | null = null;
const MAX_OWNED_PSERV_CACHE_MS = 2500;

function maxOwnedPservRamGb(ns: NS): number {
  const t = Date.now();
  if (maxOwnedPservMemo && t - maxOwnedPservMemo.at < MAX_OWNED_PSERV_CACHE_MS) {
    return maxOwnedPservMemo.val;
  }
  const val = maxOwnedPservRamGbScan(ns);
  maxOwnedPservMemo = { at: t, val };
  return val;
}

export function applyAutoCloudTarget(ns: NS, s: DaemonState): boolean {
  if (!s.cloudTargetAuto) return false;
  let probe = NaN;
  try {
    probe = ns.cloud.getServerCost(CLOUD_TARGET_MIN_GB);
  } catch {
    return false;
  }
  if (!Number.isFinite(probe) || probe <= 0) return false;
  const money = ns.getPlayer().money;
  const reserve = Math.max(0, s.cloudReserve);
  const spendable = money - reserve;
  const floorFromFleet = ceilCloudTargetOption(maxOwnedPservRamGb(ns));
  let bestAffordable = CLOUD_TARGET_MIN_GB;
  for (const g of CLOUD_TARGET_OPTIONS) {
    let cost = 0;
    try {
      cost = ns.cloud.getServerCost(g);
    } catch {
      break;
    }
    if (!Number.isFinite(cost) || cost <= 0) break;
    if (spendable >= cost * CLOUD_TARGET_AUTO_SPEND_MULT) bestAffordable = g;
    else break;
  }
  const next = normalizeCloudTargetGb(Math.max(s.cloudTargetGb, floorFromFleet, bestAffordable));
  if (next === s.cloudTargetGb) return false;
  s.cloudTargetGb = next;
  return true;
}

type PlayerPrestigeMarks = { aug: number; node: number };

function playerPrestigeMarkers(p: ReturnType<NS["getPlayer"]>): PlayerPrestigeMarks {
  const x = p as { lastAugReset?: number; lastNodeReset?: number };
  const aug = typeof x.lastAugReset === "number" ? x.lastAugReset : -1;
  const node = typeof x.lastNodeReset === "number" ? x.lastNodeReset : -1;
  return { aug, node };
}

function syncCloudTargetAfterPrestige(ns: NS, s: DaemonState): boolean {
  const m = playerPrestigeMarkers(ns.getPlayer());
  if (s.ccLastAugResetSeen < 0 && s.ccLastNodeResetSeen < 0) {
    s.ccLastAugResetSeen = m.aug;
    s.ccLastNodeResetSeen = m.node;
    return true;
  }
  if (m.aug === s.ccLastAugResetSeen && m.node === s.ccLastNodeResetSeen) return false;
  s.cloudTargetGb = CLOUD_TARGET_MIN_GB;
  s.lastRun.autoCloudPserv = 0;
  s.lastRun.autoBuy = 0;
  s.ccLastAugResetSeen = m.aug;
  s.ccLastNodeResetSeen = m.node;
  return true;
}

function defaultLastRun(): Record<DaemonLastRunKey, number> {
  return {
    autoUnlock: 0,
    autoBuy: 0,
    autoBackdoor: 0,
    workload: 0,
    playerFactionRoutine: 0,
    autoHacknet: 0,
    autoAugBuy: 0,
    autoDnetScan: 0,
    autoCloudPserv: 0,
    autoDnetBrute: 0,
    hackHgw: 0,
    autoGoIpv: 0,
    autoBladeburner: 0,
    autoGang: 0,
    autoCorp: 0,
    autoSleeve: 0,
    autoInstallAugments: 0,
    autoDestroyWd: 0,
  };
}

function defaultDaemonState(): DaemonState {
  return {
    v: 10,
    autoHack: false,
    autoUnlock: false,
    autoBackdoor: false,
    autoBuy: false,
    autoShare: false,
    autoHacknet: false,
    autoAugBuy: false,
    autoDnetScan: false,
    autoCloudPserv: false,
    autoDnetBrute: false,
    hackUsesHgw: false,
    hgwFleetMode: "single",
    autoGoIpv: false,
    autoBladeburner: false,
    autoGang: false,
    autoCorp: false,
    autoSleeve: false,
    autoInstallAugments: false,
    autoInstallMinQueued: 1,
    autoInstallMinStrength: "strong",
    autoDestroyWd: false,
    wdNextBitNode: 1,
    cloudTargetGb: 32,
    cloudTargetAuto: false,
    ccLastAugResetSeen: -1,
    ccLastNodeResetSeen: -1,
    cloudReserve: 0,
    workFactionIdx: 0,
    workTypeIdx: 0,
    workFocusPref: true,
    autoFactionRoutine: false,
    travelCityIdx: 0,
    installCbScript: "startup.js",
    lastRun: defaultLastRun(),
  };
}

function num(o: Record<string, unknown>, k: string): number | undefined {
  const v = o[k];
  return typeof v === "number" && v >= 0 ? v : undefined;
}

function migrateLastRun(o: Record<string, unknown>): Record<DaemonLastRunKey, number> {
  const lr = o.lastRun;
  const base = defaultLastRun();
  if (!lr || typeof lr !== "object") return base;
  const r = lr as Record<string, unknown>;
  base.autoUnlock = num(r, "autoUnlock") ?? 0;
  base.autoBuy = num(r, "autoBuy") ?? 0;
  base.autoBackdoor = num(r, "autoBackdoor") ?? 0;
  const wCandidates = [num(r, "workload"), num(r, "autoHack"), num(r, "autoShare"), num(r, "autoMix")].filter(
    (x): x is number => x !== undefined,
  );
  base.workload = wCandidates.length > 0 ? Math.max(...wCandidates) : 0;
  base.playerFactionRoutine = num(r, "playerFactionRoutine") ?? 0;
  base.autoHacknet = num(r, "autoHacknet") ?? 0;
  base.autoAugBuy = num(r, "autoAugBuy") ?? 0;
  base.autoDnetScan = num(r, "autoDnetScan") ?? 0;
  base.autoCloudPserv = num(r, "autoCloudPserv") ?? 0;
  base.autoDnetBrute = num(r, "autoDnetBrute") ?? 0;
  base.hackHgw = num(r, "hackHgw") ?? num(r, "autoHgwBatch") ?? 0;
  base.autoGoIpv = num(r, "autoGoIpv") ?? 0;
  base.autoBladeburner = num(r, "autoBladeburner") ?? 0;
  base.autoGang = num(r, "autoGang") ?? 0;
  base.autoCorp = num(r, "autoCorp") ?? 0;
  base.autoSleeve = num(r, "autoSleeve") ?? 0;
  base.autoInstallAugments = num(r, "autoInstallAugments") ?? 0;
  base.autoDestroyWd = num(r, "autoDestroyWd") ?? 0;
  return base;
}

function parseStateRecord(o: Record<string, unknown>): DaemonState {
  const d = defaultDaemonState();
  if (typeof o.autoHack === "boolean") d.autoHack = o.autoHack;
  if (typeof o.autoUnlock === "boolean") d.autoUnlock = o.autoUnlock;
  if (typeof o.autoBackdoor === "boolean") d.autoBackdoor = o.autoBackdoor;
  if (typeof o.autoBuy === "boolean") d.autoBuy = o.autoBuy;
  if (typeof o.autoShare === "boolean") d.autoShare = o.autoShare;
  if (o.autoMix === true) {
    d.autoHack = true;
    d.autoShare = true;
  }
  if (typeof o.cloudTargetGb === "number" && o.cloudTargetGb > 0) d.cloudTargetGb = Math.floor(o.cloudTargetGb);
  if (typeof o.cloudTargetAuto === "boolean") d.cloudTargetAuto = o.cloudTargetAuto;
  if (typeof o.cloudReserve === "number" && o.cloudReserve >= 0) d.cloudReserve = Math.floor(o.cloudReserve);
  if (typeof o.workFactionIdx === "number" && o.workFactionIdx >= 0) d.workFactionIdx = Math.floor(o.workFactionIdx);
  if (typeof o.workTypeIdx === "number" && o.workTypeIdx >= 0) d.workTypeIdx = Math.floor(o.workTypeIdx);
  if (typeof o.workFocusPref === "boolean") d.workFocusPref = o.workFocusPref;
  if (typeof o.autoFactionRoutine === "boolean") d.autoFactionRoutine = o.autoFactionRoutine;
  if (typeof o.autoHacknet === "boolean") d.autoHacknet = o.autoHacknet;
  if (typeof o.autoAugBuy === "boolean") d.autoAugBuy = o.autoAugBuy;
  if (typeof o.autoDnetScan === "boolean") d.autoDnetScan = o.autoDnetScan;
  if (typeof o.autoCloudPserv === "boolean") d.autoCloudPserv = o.autoCloudPserv;
  if (typeof o.autoDnetBrute === "boolean") d.autoDnetBrute = o.autoDnetBrute;
  if (typeof o.autoGoIpv === "boolean") d.autoGoIpv = o.autoGoIpv;
  if (typeof o.autoBladeburner === "boolean") d.autoBladeburner = o.autoBladeburner;
  if (typeof o.autoGang === "boolean") d.autoGang = o.autoGang;
  if (typeof o.autoCorp === "boolean") d.autoCorp = o.autoCorp;
  if (typeof o.autoSleeve === "boolean") d.autoSleeve = o.autoSleeve;
  if (typeof o.autoInstallAugments === "boolean") d.autoInstallAugments = o.autoInstallAugments;
  if (typeof o.autoDestroyWd === "boolean") d.autoDestroyWd = o.autoDestroyWd;
  if (typeof o.autoInstallMinQueued === "number" && o.autoInstallMinQueued >= 1) {
    d.autoInstallMinQueued = Math.min(20, Math.floor(o.autoInstallMinQueued));
  }
  if (
    o.autoInstallMinStrength === "weak" ||
    o.autoInstallMinStrength === "ok" ||
    o.autoInstallMinStrength === "strong"
  ) {
    d.autoInstallMinStrength = o.autoInstallMinStrength;
  }
  if (typeof o.wdNextBitNode === "number" && o.wdNextBitNode >= 1) {
    d.wdNextBitNode = Math.min(99, Math.floor(o.wdNextBitNode));
  }
  if (typeof o.travelCityIdx === "number" && o.travelCityIdx >= 0) d.travelCityIdx = Math.floor(o.travelCityIdx);
  if (typeof o.installCbScript === "string" && o.installCbScript.length > 0) d.installCbScript = o.installCbScript;
  d.lastRun = migrateLastRun(o);
  if (typeof o.hackUsesHgw === "boolean") {
    d.hackUsesHgw = o.hackUsesHgw;
  } else if (o.autoHgwBatch === true) {
    d.hackUsesHgw = true;
    d.autoHack = true;
    d.autoShare = false;
  }
  if (o.hgwFleetMode === "multi" || o.hgwFleetMode === "single") {
    d.hgwFleetMode = o.hgwFleetMode;
  }
  if (typeof o.ccLastAugResetSeen === "number") d.ccLastAugResetSeen = Math.floor(o.ccLastAugResetSeen);
  if (typeof o.ccLastNodeResetSeen === "number") d.ccLastNodeResetSeen = Math.floor(o.ccLastNodeResetSeen);
  d.cloudTargetGb = normalizeCloudTargetGb(d.cloudTargetGb);
  d.v = 10;
  return d;
}

function parseStateRaw(raw: string): { state: DaemonState; repaired: boolean } {
  const t = raw.trim();
  if (!t) return { state: defaultDaemonState(), repaired: false };
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    return { state: parseStateRecord(o), repaired: false };
  } catch {
    let i = t.lastIndexOf("{");
    while (i >= 0) {
      try {
        const o = JSON.parse(t.slice(i)) as Record<string, unknown>;
        return { state: parseStateRecord(o), repaired: true };
      } catch {
        i = t.lastIndexOf("{", i - 1);
      }
    }
  }
  return { state: defaultDaemonState(), repaired: false };
}

const PRESET_WORK_FACTION = "Netburners" as FactionName;

export function applyRaiostackStartupDaemonState(ns: NS): void {
  let keepFleet: HgwFleetMode = "single";
  let keepCloudTargetGb = 512;
  let keepCloudReserve = 0;
  let keepCloudTargetAuto = true;
  if (ns.fileExists(CONTROL_CENTER_STATE_FILE, STATE_HOME)) {
    try {
      const prev = parseStateRaw(ns.read(CONTROL_CENTER_STATE_FILE));
      keepFleet = prev.state.hgwFleetMode;
      keepCloudTargetGb = normalizeCloudTargetGb(prev.state.cloudTargetGb);
      keepCloudReserve = Math.max(0, Math.floor(prev.state.cloudReserve));
      keepCloudTargetAuto = typeof prev.state.cloudTargetAuto === "boolean" ? prev.state.cloudTargetAuto : true;
    } catch {}
  }
  const d = defaultDaemonState();
  d.autoUnlock = true;
  d.autoBuy = true;
  d.autoCloudPserv = true;
  d.autoBackdoor = true;
  d.autoHacknet = true;
  d.autoAugBuy = true;
  d.autoDnetScan = true;
  d.autoDnetBrute = true;
  d.autoHack = true;
  d.hackUsesHgw = true;
  d.autoShare = false;
  d.autoGoIpv = false;
  d.autoBladeburner = false;
  d.autoGang = false;
  d.autoCorp = false;
  d.autoSleeve = false;
  d.cloudTargetGb = keepCloudTargetGb;
  d.cloudTargetAuto = keepCloudTargetAuto;
  d.cloudReserve = keepCloudReserve;
  d.workFocusPref = false;
  d.autoFactionRoutine = true;
  d.installCbScript = "startup.js";
  d.hgwFleetMode = keepFleet;
  const facs = sortedFactionNames(ns);
  if (facs.length > 0) {
    const j = facs.indexOf(PRESET_WORK_FACTION);
    d.workFactionIdx = j >= 0 ? j : 0;
    const f = facs[d.workFactionIdx % facs.length];
    if (f && "singularity" in ns && ns.singularity) {
      const types = ns.singularity.getFactionWorkTypes(f);
      const hi = types.findIndex((t) => /hacking/i.test(String(t)));
      d.workTypeIdx = hi >= 0 ? hi : 0;
    }
  }
  if ("singularity" in ns && ns.singularity) {
    try {
      ns.singularity.setFocus(false);
    } catch {}
  }
  const marks = playerPrestigeMarkers(ns.getPlayer());
  d.ccLastAugResetSeen = marks.aug;
  d.ccLastNodeResetSeen = marks.node;
  writeDaemonState(ns, d);
  if ("singularity" in ns && ns.singularity && d.autoFactionRoutine) {
    try {
      if (!ns.singularity.isBusy()) startPickedFactionWork(ns);
    } catch {}
  }
}

export function effectiveWorkloadScript(s: DaemonState): string | null {
  if (s.autoHack && s.hackUsesHgw && s.autoShare) return "autoShareHwg.js";
  if (s.autoHack && s.hackUsesHgw) return null;
  if (s.autoHack && s.autoShare) return "autoMix.js";
  if (s.autoHack) return "autoHack.js";
  if (s.autoShare) return "autoShare.js";
  return null;
}

export function readDaemonState(ns: NS, skipPullFromHome = false): DaemonState {
  const onHome = ns.getHostname() === STATE_HOME;
  const homeHas = ns.fileExists(CONTROL_CENTER_STATE_FILE, STATE_HOME);
  const localHas = ns.fileExists(CONTROL_CENTER_STATE_FILE);
  if (!homeHas && !localHas) {
    return defaultDaemonState();
  }
  try {
    if (!skipPullFromHome && !onHome && homeHas) {
      pullStateFromHome(ns);
    }
    const raw = ns.read(CONTROL_CENTER_STATE_FILE);
    const { state, repaired } = parseStateRaw(raw);
    const prestigeSync = syncCloudTargetAfterPrestige(ns, state);
    if (repaired || prestigeSync) writeDaemonState(ns, state);
    return state;
  } catch {
    return defaultDaemonState();
  }
}

export function writeDaemonState(ns: NS, s: DaemonState): void {
  s.v = 10;
  ns.write(CONTROL_CENTER_STATE_FILE, JSON.stringify(s), "w");
  if (ns.getHostname() !== STATE_HOME && !ns.scp(CONTROL_CENTER_STATE_FILE, STATE_HOME)) {
    try {
      ns.tprint(
        "controlCenter: scp control_center_state.json para home falhou; o painel pode regressar no próximo refresh.",
      );
    } catch {}
  }
}

export function toggleDaemon(ns: NS, key: DaemonBoolKey): void {
  const s = readDaemonState(ns);
  s[key] = !s[key];
  if (key === "autoHack" && !s.autoHack) {
    s.hackUsesHgw = false;
    s.hgwFleetMode = "single";
  }
  if (s[key]) {
    if (key === "autoUnlock") s.lastRun.autoUnlock = 0;
    if (key === "autoBuy") s.lastRun.autoBuy = 0;
    if (key === "autoBackdoor") s.lastRun.autoBackdoor = 0;
    if (key === "autoHacknet") s.lastRun.autoHacknet = 0;
    if (key === "autoAugBuy") s.lastRun.autoAugBuy = 0;
    if (key === "autoFactionRoutine") s.lastRun.playerFactionRoutine = 0;
    if (key === "autoDnetScan") s.lastRun.autoDnetScan = 0;
    if (key === "autoCloudPserv") s.lastRun.autoCloudPserv = 0;
    if (key === "autoDnetBrute") s.lastRun.autoDnetBrute = 0;
    if (key === "autoGoIpv") s.lastRun.autoGoIpv = 0;
    if (key === "autoBladeburner") s.lastRun.autoBladeburner = 0;
    if (key === "autoGang") s.lastRun.autoGang = 0;
    if (key === "autoCorp") s.lastRun.autoCorp = 0;
    if (key === "autoSleeve") s.lastRun.autoSleeve = 0;
  }
  if (key === "autoHack" || key === "autoShare") {
    s.lastRun.workload = 0;
  }
  if (key === "autoFactionRoutine" && s.autoFactionRoutine) {
    try {
      if ("singularity" in ns && ns.singularity) {
        try {
          acceptFactionInvitesByPolicy(ns);
        } catch {}
        if (!ns.singularity.isBusy()) {
          startPickedFactionWork(ns);
        }
      }
    } catch {}
  }
  writeDaemonState(ns, s);
}

export function toggleHackUsesHgw(ns: NS): void {
  const s = readDaemonState(ns);
  s.hackUsesHgw = !s.hackUsesHgw;
  if (s.hackUsesHgw && !s.autoHack) {
    s.autoHack = true;
  }
  if (!s.hackUsesHgw) {
    s.hgwFleetMode = "single";
  }
  s.lastRun.workload = 0;
  s.lastRun.hackHgw = 0;
  writeDaemonState(ns, s);
}

export function cycleHgwFleetMode(ns: NS): void {
  const s = readDaemonState(ns);
  s.hgwFleetMode = s.hgwFleetMode === "multi" ? "single" : "multi";
  s.lastRun.workload = 0;
  s.lastRun.hackHgw = 0;
  writeDaemonState(ns, s);
}

export function setHgwFleetMode(ns: NS, mode: HgwFleetMode): void {
  if (mode !== "single" && mode !== "multi") return;
  const s = readDaemonState(ns);
  if (s.hgwFleetMode === mode) return;
  s.hgwFleetMode = mode;
  s.lastRun.workload = 0;
  s.lastRun.hackHgw = 0;
  writeDaemonState(ns, s);
}

export function setCloudTargetGb(ns: NS, gb: number): void {
  const g = Math.floor(gb);
  if (!CLOUD_TARGET_OPTIONS.includes(g)) return;
  const s = readDaemonState(ns);
  s.cloudTargetAuto = false;
  s.cloudTargetGb = g;
  s.lastRun.autoBuy = 0;
  s.lastRun.autoCloudPserv = 0;
  s.lastRun.workload = 0;
  s.lastRun.hackHgw = 0;
  writeDaemonState(ns, s);
}

export function cycleCloudTargetGb(ns: NS): void {
  const s = readDaemonState(ns);
  const cur = s.cloudTargetGb;
  const idx = CLOUD_TARGET_OPTIONS.indexOf(cur);
  const nextIdx = idx >= 0 ? (idx + 1) % CLOUD_TARGET_OPTIONS.length : 0;
  const next = CLOUD_TARGET_OPTIONS[nextIdx] ?? CLOUD_TARGET_MIN_GB;
  setCloudTargetGb(ns, next);
}

export function sortedFactionNames(ns: NS): FactionName[] {
  return [...ns.getPlayer().factions].toSorted((a, b) => a.localeCompare(b));
}

export function stopPlayerWork(ns: NS): void {
  if (!("singularity" in ns) || !ns.singularity) return;
  ns.singularity.stopAction();
}

export function toggleWorkFocusNow(ns: NS): void {
  if (!("singularity" in ns) || !ns.singularity) return;
  const s = readDaemonState(ns);
  const sig = ns.singularity;
  sig.setFocus(!sig.isFocused());
  s.workFocusPref = sig.isFocused();
  writeDaemonState(ns, s);
}

export function cycleWorkFaction(ns: NS): void {
  const s = readDaemonState(ns);
  const facs = sortedFactionNames(ns);
  if (facs.length === 0) return;
  s.workFactionIdx = (s.workFactionIdx + 1) % facs.length;
  s.workTypeIdx = 0;
  writeDaemonState(ns, s);
}

export function cycleWorkType(ns: NS): void {
  if (!("singularity" in ns) || !ns.singularity) return;
  const s = readDaemonState(ns);
  const facs = sortedFactionNames(ns);
  if (facs.length === 0) return;
  const f = facs[s.workFactionIdx % facs.length];
  if (!f) return;
  const types = ns.singularity.getFactionWorkTypes(f);
  if (types.length === 0) return;
  s.workTypeIdx = (s.workTypeIdx + 1) % types.length;
  writeDaemonState(ns, s);
}

export function setWorkFactionIdx(ns: NS, idx: number): void {
  const facs = sortedFactionNames(ns);
  if (facs.length === 0) return;
  const i = Math.floor(idx);
  if (i < 0 || i >= facs.length) return;
  const s = readDaemonState(ns);
  s.workFactionIdx = i;
  s.workTypeIdx = 0;
  writeDaemonState(ns, s);
}

export function setWorkTypeIdx(ns: NS, idx: number): void {
  if (!("singularity" in ns) || !ns.singularity) return;
  const s = readDaemonState(ns);
  const facs = sortedFactionNames(ns);
  if (facs.length === 0) return;
  const f = facs[s.workFactionIdx % facs.length];
  if (!f) return;
  const types = ns.singularity.getFactionWorkTypes(f);
  if (types.length === 0) return;
  const i = Math.floor(idx);
  if (i < 0 || i >= types.length) return;
  s.workTypeIdx = i;
  writeDaemonState(ns, s);
}

export function startPickedFactionWork(ns: NS): void {
  if (!("singularity" in ns) || !ns.singularity) return;
  const s = readDaemonState(ns);
  const facs = sortedFactionNames(ns);
  if (facs.length === 0) return;
  const f = facs[s.workFactionIdx % facs.length];
  if (!f) return;
  const types = ns.singularity.getFactionWorkTypes(f);
  if (types.length === 0) return;
  const wt = types[s.workTypeIdx % types.length];
  if (!wt) return;
  ns.singularity.workForFaction(f, wt, s.workFocusPref);
}

export function toggleAutoFactionRoutine(ns: NS): void {
  toggleDaemon(ns, "autoFactionRoutine");
}

export function toggleWorkFocusPrefOnly(ns: NS): void {
  const s = readDaemonState(ns);
  s.workFocusPref = !s.workFocusPref;
  writeDaemonState(ns, s);
}

export function setInstallCbScript(ns: NS, filename: string): void {
  const s = readDaemonState(ns);
  const t = filename.trim();
  if (t.length > 0) s.installCbScript = t;
  writeDaemonState(ns, s);
}

export function toggleCloudTargetAuto(ns: NS): void {
  const s = readDaemonState(ns);
  s.cloudTargetAuto = !s.cloudTargetAuto;
  if (s.cloudTargetAuto) {
    applyAutoCloudTarget(ns, s);
    s.lastRun.autoCloudPserv = 0;
    s.lastRun.autoBuy = 0;
  }
  writeDaemonState(ns, s);
}

export const INSTALL_MIN_STRENGTH_OPTIONS: InstallAutoMinStrength[] = ["strong", "ok", "weak"];

export const INSTALL_MIN_QUEUED_OPTIONS = [1, 2, 3, 5, 8, 13] as const;

export const WD_NEXT_BITNODE_MAX = 12;

export function toggleAutoInstallAugments(ns: NS): void {
  const s = readDaemonState(ns);
  s.autoInstallAugments = !s.autoInstallAugments;
  if (s.autoInstallAugments) {
    s.lastRun.autoInstallAugments = 0;
  }
  writeDaemonState(ns, s);
}

export function toggleAutoDestroyWd(ns: NS): void {
  const s = readDaemonState(ns);
  s.autoDestroyWd = !s.autoDestroyWd;
  if (s.autoDestroyWd) {
    s.lastRun.autoDestroyWd = 0;
  }
  writeDaemonState(ns, s);
}

export function setAutoInstallMinStrength(ns: NS, st: InstallAutoMinStrength): void {
  if (st !== "strong" && st !== "ok" && st !== "weak") return;
  const s = readDaemonState(ns);
  s.autoInstallMinStrength = st;
  writeDaemonState(ns, s);
}

export function setAutoInstallMinQueued(ns: NS, q: number): void {
  const opts = INSTALL_MIN_QUEUED_OPTIONS as readonly number[];
  const qq = Math.floor(q);
  if (!opts.includes(qq as (typeof INSTALL_MIN_QUEUED_OPTIONS)[number])) return;
  const s = readDaemonState(ns);
  s.autoInstallMinQueued = qq;
  writeDaemonState(ns, s);
}

export function setWdNextBitNode(ns: NS, n: number): void {
  const nn = Math.floor(n);
  if (!Number.isFinite(nn) || nn < 1 || nn > WD_NEXT_BITNODE_MAX) return;
  const s = readDaemonState(ns);
  s.wdNextBitNode = nn;
  writeDaemonState(ns, s);
}

export function setTravelCityIdx(ns: NS, idx: number): void {
  const n = travelCityCount();
  if (n <= 0) return;
  const i = Math.floor(idx);
  if (i < 0 || i >= n) return;
  const s = readDaemonState(ns);
  s.travelCityIdx = i;
  writeDaemonState(ns, s);
}

export function cycleAutoInstallMinStrength(ns: NS): void {
  const s = readDaemonState(ns);
  const i = INSTALL_MIN_STRENGTH_OPTIONS.indexOf(s.autoInstallMinStrength);
  s.autoInstallMinStrength =
    INSTALL_MIN_STRENGTH_OPTIONS[(i >= 0 ? i + 1 : 0) % INSTALL_MIN_STRENGTH_OPTIONS.length] ?? "strong";
  writeDaemonState(ns, s);
}

export function cycleAutoInstallMinQueued(ns: NS): void {
  const s = readDaemonState(ns);
  const opts = INSTALL_MIN_QUEUED_OPTIONS as readonly number[];
  let i = opts.indexOf(s.autoInstallMinQueued);
  if (i < 0) i = 0;
  s.autoInstallMinQueued = opts[(i + 1) % opts.length] ?? 1;
  writeDaemonState(ns, s);
}

export function cycleWdNextBitNode(ns: NS): void {
  const s = readDaemonState(ns);
  let n = Math.floor(s.wdNextBitNode);
  if (!Number.isFinite(n) || n < 1) n = 1;
  s.wdNextBitNode = n >= WD_NEXT_BITNODE_MAX ? 1 : n + 1;
  writeDaemonState(ns, s);
}

export function cycleTravelCityIdx(ns: NS): void {
  const s = readDaemonState(ns);
  const n = travelCityCount();
  s.travelCityIdx = (s.travelCityIdx + 1) % n;
  writeDaemonState(ns, s);
}

export function travelToPickedCity(ns: NS): boolean {
  if (!("singularity" in ns) || !ns.singularity) return false;
  const s = readDaemonState(ns);
  const city = travelCityAt(s.travelCityIdx);
  if (!city) return false;
  return ns.singularity.travelToCity(city);
}
