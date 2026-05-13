import type { NS, Player } from "@ns";
import { type AugShopSnapshot, buildAugShopSnapshot } from "lib/controlCenter/augShop";
import { type AutoBuyPreview, buildAutoBuyPreview } from "lib/controlCenter/autoBuyPreview";
import { buildDaemonMetrics, type DaemonMetrics } from "lib/controlCenter/daemonMetrics";
import { type DaemonState, readDaemonState, sortedFactionNames } from "lib/controlCenter/daemonState";
import { buildDarkwebSnapshot, type DarkwebSnapshot } from "lib/controlCenter/darkwebRoutine";
import { buildDnetPanelSnapshot, type DnetPanelSnapshot } from "lib/controlCenter/dnetSnapshot";
import { buildHacknetSnapshot, type HacknetSnapshot } from "lib/controlCenter/hacknetRoutine";
import { buildInstallReadiness, type InstallReadinessDto } from "lib/controlCenter/installReadiness";
import {
  type AugResetProgress,
  type BnEndProgress,
  buildAugResetProgress,
  buildBnEndProgress,
  pickNextAugCandidate,
} from "lib/controlCenter/progressMetrics";
import { recordTrendSample, type TrendChartDto } from "lib/controlCenter/trendLog";
import { buildCityTravelSnapshot, type CityTravelSnapshot } from "lib/controlCenter/worldSnapshot";
import type { GameCapabilities } from "lib/gameCapabilities";
import { readGameCapabilitiesCached } from "lib/gameCapabilities";
import { listServers } from "lib/listServers";

export type HostRamRow = { host: string; used: number; max: number };

export type ProcessRow = {
  host: string;
  pid: number;
  script: string;
  threads: number;
  ramGb: number;
  scriptArgs: string[];
};

export type WorkUiSnapshot = {
  singularityOk: boolean;
  currentWorkFaction: string | null;
  pickedFaction: string | null;
  pickedWorkType: string | null;
  factionPickIdx: number;
  factionPickTotal: number;
  workTypePickIdx: number;
  workTypePickTotal: number;
  factionOptions: string[];
  workTypeOptions: string[];
  workFocusPref: boolean;
  isFocused: boolean;
  autoFactionRoutine: boolean;
  detailLine: string;
  factionRep: number | null;
  repPerSec: number | null;
};

export type ControlCenterDto = {
  now: number;
  lite: boolean;
  showProcPanel: boolean;
  playerMoney: number;
  hackingLevel: number;
  playerHpCurrent: number;
  playerHpMax: number;
  playtimeMs: number;
  scriptRamGb: number;
  scriptName: string;
  home: HostRamRow;
  rootedCount: number;
  processes: ProcessRow[];
  singularityLine: string | undefined;
  workLine: string | undefined;
  workUi: WorkUiSnapshot;
  skillBars: Array<{ key: keyof Player["skills"]; label: string; level: number; progress: number }>;
  viewportWidth: number;
  fleetRamUsed: number;
  fleetRamMax: number;
  fleetHostCount: number;
  daemonState: DaemonState;
  daemonMetrics: DaemonMetrics;
  augResetProgress: AugResetProgress;
  bnEndProgress: BnEndProgress;
  installReadiness: InstallReadinessDto;
  capabilities: GameCapabilities;
  hacknet: HacknetSnapshot;
  darkweb: DarkwebSnapshot;
  autoBuyPreview: AutoBuyPreview;
  dnet: DnetPanelSnapshot;
  augShop: AugShopSnapshot;
  cityTravel: CityTravelSnapshot;
  trend: TrendChartDto;
};

function readDomCcRootWidth(): number {
  try {
    const doc = (globalThis as unknown as { document?: { querySelector?: (sel: string) => Element | null } }).document;
    const raw = doc?.querySelector?.('[data-cc-root="1"]');
    const el = raw as HTMLElement | undefined;
    if (!el) return 0;
    const cw = Math.floor(el.clientWidth);
    if (Number.isFinite(cw) && cw > 0) return cw;
    const rw = Math.floor(el.getBoundingClientRect().width);
    return Number.isFinite(rw) && rw > 0 ? rw : 0;
  } catch {
    return 0;
  }
}

function readWindowInnerWidthFallback(): number {
  try {
    const g = globalThis as unknown as { innerWidth?: unknown; window?: { innerWidth?: unknown } };
    const a = g.innerWidth ?? g.window?.innerWidth;
    const n = typeof a === "number" ? a : Number(a);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function blendViewport(dom: number, inner: number): number {
  const d = Math.floor(dom);
  const iw = Math.floor(inner);
  if (d <= 0 && iw <= 0) return 0;
  if (d <= 0) return Math.min(4096, iw);
  if (d >= 480) return Math.min(4096, d);
  if (iw > d + 160) return Math.min(4096, Math.max(d, iw - 72));
  return Math.min(4096, d);
}

function resolveViewportWidth(opts?: CollectControlCenterOpts): number {
  const inner = readWindowInnerWidthFallback();
  const explicit = opts?.viewportWidthPx;
  if (typeof explicit === "number" && Number.isFinite(explicit) && explicit > 0) {
    return blendViewport(explicit, inner);
  }
  const dom = readDomCcRootWidth();
  const b = blendViewport(dom, inner);
  if (b > 0) return b;
  return Math.min(4096, inner);
}

function fleetRamTotalsFromHosts(
  ns: NS,
  netHosts: readonly string[],
): { used: number; max: number; hostCount: number } {
  const uniq = [...new Set([...netHosts, "home"])];
  let used = 0;
  let max = 0;
  let hostCount = 0;
  for (const h of uniq) {
    if (!ns.serverExists(h) || !ns.hasRootAccess(h)) continue;
    const m = ns.getServerMaxRam(h);
    if (m <= 0) continue;
    hostCount++;
    max += m;
    used += ns.getServerUsedRam(h);
  }
  return { used, max, hostCount };
}

function cloudPservHostsScan(ns: NS): string[] {
  const out: string[] = [];
  try {
    const limRaw = ns.cloud.getServerLimit();
    const limit = Math.min(8192, Math.max(0, Number.isFinite(limRaw) ? Math.floor(limRaw) : 0));
    for (let i = 0; i < limit; i++) {
      const id = i < 10 ? `0${i}` : `${i}`;
      const host = `pserv-${id}`;
      if (ns.serverExists(host)) out.push(host);
    }
  } catch {
    return out;
  }
  return out;
}

let cloudPservHostsMemo: { at: number; hosts: string[] } | null = null;
const CLOUD_PSERV_HOSTS_CACHE_MS = 2500;

function cloudPservHosts(ns: NS): string[] {
  const t = Date.now();
  if (cloudPservHostsMemo && t - cloudPservHostsMemo.at < CLOUD_PSERV_HOSTS_CACHE_MS) {
    return cloudPservHostsMemo.hosts;
  }
  const hosts = cloudPservHostsScan(ns);
  cloudPservHostsMemo = { at: t, hosts };
  return hosts;
}

function processRamGb(ns: NS, filename: string, threads: number): number {
  try {
    const r = ns.getScriptRam(filename);
    if (!Number.isFinite(r) || r < 0) return 0;
    return r * Math.max(1, threads);
  } catch {
    return 0;
  }
}

function collectHostsForScan(ns: NS, lite: boolean, netHosts: readonly string[]): string[] {
  const set = new Set<string>(["home"]);
  for (const h of cloudPservHosts(ns)) set.add(h);

  const rooted = netHosts.filter((h) => ns.serverExists(h) && ns.hasRootAccess(h));
  const ranked = rooted.map((h) => ({ h, max: ns.getServerMaxRam(h) })).toSorted((a, b) => b.max - a.max);

  const cap = lite ? 10 : ranked.length;
  for (let i = 0; i < cap; i++) {
    const row = ranked[i];
    if (row) set.add(row.h);
  }

  return [...set];
}

export type CollectControlCenterOpts = {
  skipDaemonPull?: boolean;
  showProcPanel?: boolean;
  viewportWidthPx?: number;
};

export function skillLevelProgress(ns: NS, skill: keyof Player["skills"], caps: GameCapabilities): number {
  const p = ns.getPlayer();
  const level = p.skills[skill];
  const exp = p.exp[skill];
  const multKey = `${String(skill)}_exp` as keyof Player["mults"];
  const multRaw = p.mults[multKey];
  const mult = typeof multRaw === "number" && Number.isFinite(multRaw) && multRaw > 0 ? multRaw : 1;
  if (!caps.formulasExe) return 0;
  try {
    const calc = ns.formulas.skills.calculateExp;
    const e0 = calc(level, mult);
    const e1 = calc(level + 1, mult);
    if (e1 <= e0) return 1;
    return Math.min(1, Math.max(0, (exp - e0) / (e1 - e0)));
  } catch {
    return 0;
  }
}

function formatCurrentWorkLine(ns: NS): string | undefined {
  if (!("singularity" in ns) || !ns.singularity) return undefined;
  try {
    const w = ns.singularity.getCurrentWork();
    if (w === null) return "Trabalho atual: livre";
    if (typeof w !== "object" || w === null) return undefined;
    const o = w as unknown as Record<string, unknown>;
    const typ = String(o.type ?? "");
    if (typ === "FACTION") {
      const fac = String(o.factionName ?? "?");
      const fwt = String(o.factionWorkType ?? "?");
      return `Trabalho: facção ${fac} (${fwt})`;
    }
    if (typ === "COMPANY") {
      const co = String(o.companyName ?? "?");
      return `Trabalho: empresa ${co}`;
    }
    if (typ === "CLASS") {
      const loc = String(o.location ?? "?");
      return `Trabalho: curso (${loc})`;
    }
    if (typ === "CRIME") {
      const crime = String(o.crimeType ?? "?");
      return `Trabalho: crime ${crime}`;
    }
    if (typ === "GYM") {
      const stat = String(o.stat ?? "?");
      const loc = String(o.location ?? "?");
      return `Trabalho: academia ${stat} @ ${loc}`;
    }
    if (typ === "CREATE_PROGRAM") {
      const pn = String(o.programName ?? "?");
      return `Trabalho: criando ${pn}`;
    }
    return `Trabalho: ${typ || "?"}`;
  } catch {
    return undefined;
  }
}

const OVERVIEW_SKILL_KEYS: Array<{ key: keyof Player["skills"]; label: string }> = [
  { key: "hacking", label: "hack" },
  { key: "strength", label: "str" },
  { key: "defense", label: "def" },
  { key: "dexterity", label: "dex" },
  { key: "agility", label: "agi" },
  { key: "charisma", label: "cha" },
];

export function buildWorkUi(ns: NS, s: DaemonState, p: Player, caps: GameCapabilities): WorkUiSnapshot {
  const base: WorkUiSnapshot = {
    singularityOk: false,
    currentWorkFaction: null,
    pickedFaction: null,
    pickedWorkType: null,
    factionPickIdx: 0,
    factionPickTotal: 0,
    workTypePickIdx: 0,
    workTypePickTotal: 0,
    factionOptions: [],
    workTypeOptions: [],
    workFocusPref: s.workFocusPref,
    isFocused: false,
    autoFactionRoutine: s.autoFactionRoutine,
    detailLine: "Singularity indisponível",
    factionRep: null,
    repPerSec: null,
  };
  if (!caps.singularity) {
    base.detailLine = formatCurrentWorkLine(ns) ?? base.detailLine;
    return base;
  }
  const sig = ns.singularity;
  if (!sig) {
    base.detailLine = formatCurrentWorkLine(ns) ?? base.detailLine;
    return base;
  }
  base.singularityOk = true;
  const facs = sortedFactionNames(ns);
  base.factionOptions = [...facs];
  base.factionPickTotal = facs.length;
  base.factionPickIdx = facs.length > 0 ? s.workFactionIdx % facs.length : 0;
  const fac = facs.length > 0 ? facs[base.factionPickIdx] : null;
  base.pickedFaction = fac ?? null;
  if (fac) {
    const types = sig.getFactionWorkTypes(fac);
    base.workTypeOptions = [...types];
    base.workTypePickTotal = types.length;
    base.workTypePickIdx = types.length > 0 ? s.workTypeIdx % types.length : 0;
    base.pickedWorkType = types.length > 0 ? (types[base.workTypePickIdx] ?? null) : null;
  }
  base.isFocused = sig.isFocused();
  const cur = sig.getCurrentWork();
  base.currentWorkFaction = cur?.type === "FACTION" ? cur.factionName : null;
  if (cur?.type === "FACTION") {
    base.factionRep = sig.getFactionRep(cur.factionName);
    const fav = sig.getFactionFavor(cur.factionName);
    if (caps.formulasExe) {
      try {
        const g = ns.formulas.work.factionGains(p, cur.factionWorkType, fav);
        base.repPerSec = Number.isFinite(g.reputation) ? g.reputation * 5 : null;
      } catch {
        base.repPerSec = null;
      }
    }
  }
  base.detailLine = formatCurrentWorkLine(ns) ?? "Trabalho: —";
  return base;
}

export function collectControlCenterDto(ns: NS, lite: boolean, opts?: CollectControlCenterOpts): ControlCenterDto {
  const netHosts = listServers(ns);
  const p = ns.getPlayer();
  const caps = readGameCapabilitiesCached(ns);
  const hosts = collectHostsForScan(ns, lite, netHosts);

  const procFlat: ProcessRow[] = [];
  for (const host of hosts) {
    try {
      const procs = ns.ps(host);
      for (const pi of procs) {
        const threads = pi.threads;
        const ramGb = processRamGb(ns, pi.filename, threads);
        procFlat.push({
          host,
          pid: pi.pid,
          script: pi.filename,
          threads,
          ramGb,
          scriptArgs: pi.args.map((a) => String(a)),
        });
      }
    } catch {}
  }

  procFlat.sort((a, b) => b.ramGb - a.ramGb);
  const capProc = lite ? 15 : 35;
  const showProcPanel = opts?.showProcPanel === true;
  const processes = showProcPanel ? procFlat.slice(0, capProc) : [];

  const rootedAll = netHosts.filter((h) => ns.serverExists(h) && ns.hasRootAccess(h));

  let singularityLine: string | undefined;
  if (caps.singularity) {
    singularityLine = `SF ${String(caps.sourceFiles.length)}`;
  }

  const homeMax = ns.getServerMaxRam("home");
  const homeUsed = ns.getServerUsedRam("home");
  const scriptName = ns.getScriptName();
  const scriptRamGb = ns.getScriptRam(scriptName);

  const fleet = fleetRamTotalsFromHosts(ns, netHosts);

  const bh = procFlat.find((r) => r.script === "basicHack.js");
  const basicHackArg0 = bh?.scriptArgs[0] ?? null;

  const daemonState = readDaemonState(ns, !!opts?.skipDaemonPull);

  const hacknet = buildHacknetSnapshot(ns, caps);
  const darkweb = buildDarkwebSnapshot(ns, caps, daemonState.cloudReserve);
  const autoBuyPreview = buildAutoBuyPreview(ns, caps, daemonState);
  const dnet = buildDnetPanelSnapshot(ns, caps);
  const augShop = buildAugShopSnapshot(ns, daemonState, caps);
  const cityTravel = buildCityTravelSnapshot(ns, daemonState);

  const workUi = buildWorkUi(ns, daemonState, p, caps);
  const sharedNextAug = workUi.singularityOk && caps.singularity ? pickNextAugCandidate(ns, p, caps) : undefined;
  const installReadiness = buildInstallReadiness(
    ns,
    p,
    workUi,
    caps,
    augShop.purchasedQueued,
    augShop.installedCount,
    sharedNextAug,
  );

  const skillBars = OVERVIEW_SKILL_KEYS.map(({ key, label }) => ({
    key,
    label,
    level: p.skills[key],
    progress: skillLevelProgress(ns, key, caps),
  }));

  const hkProg = skillLevelProgress(ns, "hacking", caps);
  const hnProd = hacknet.ok ? hacknet.totalProduction : 0;
  const trend = recordTrendSample(ns, {
    wallMs: Date.now(),
    playtimeMs: p.totalPlaytime,
    money: p.money,
    hackLevel: p.skills.hacking,
    hackProgress: hkProg,
    rootedCount: rootedAll.length,
    fleetRamUsed: fleet.used,
    hacknetProduction: hnProd,
    factionRep: workUi.factionRep ?? 0,
    hackingExp: p.exp.hacking,
  });

  return {
    now: Date.now(),
    lite,
    showProcPanel,
    playerMoney: p.money,
    hackingLevel: p.skills.hacking,
    playerHpCurrent: p.hp.current,
    playerHpMax: p.hp.max,
    playtimeMs: p.totalPlaytime,
    scriptRamGb,
    scriptName,
    home: { host: "home", used: homeUsed, max: homeMax },
    rootedCount: rootedAll.length,
    processes,
    singularityLine,
    workLine: workUi.detailLine,
    workUi,
    skillBars,
    viewportWidth: resolveViewportWidth(opts),
    fleetRamUsed: fleet.used,
    fleetRamMax: fleet.max,
    fleetHostCount: fleet.hostCount,
    daemonState,
    daemonMetrics: buildDaemonMetrics(ns, daemonState, basicHackArg0, caps, netHosts),
    augResetProgress: buildAugResetProgress(
      ns,
      p,
      {
        singularityOk: workUi.singularityOk,
        currentWorkFaction: workUi.currentWorkFaction,
        repPerSec: workUi.repPerSec,
      },
      caps,
      sharedNextAug,
    ),
    bnEndProgress: buildBnEndProgress(ns, p, caps, netHosts),
    installReadiness,
    capabilities: caps,
    hacknet,
    darkweb,
    autoBuyPreview,
    dnet,
    augShop,
    cityTravel,
    trend,
  };
}
