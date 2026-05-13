import type { NS } from "@ns";

const TREND_FILE = "control_center_trend.json";
const MAX_POINTS = 120;
const DEDUP_MS = 450;

export type TrendChartDto = {
  wallMs: number[];
  playtimeMs: number[];
  money: number[];
  hackLevel: number[];
  hackProgress: number[];
  rootedCount: number[];
  fleetRamUsed: number[];
  hacknetProduction: number[];
  factionRep: number[];
  hackingExp: number[];
  moneyPerSec: number | null;
  moneyPerSecWindow: number | null;
  points: number;
};

type TrendPoint = {
  wallMs: number;
  playtimeMs: number;
  money: number;
  hackLevel: number;
  hackProgress: number;
  rootedCount: number;
  fleetRamUsed: number;
  hacknetProduction: number;
  factionRep: number;
  hackingExp: number;
};

type TrendFile = { v: number; pts: unknown[] };

let sessionPts: TrendPoint[] | null = null;
let lastTrendPersistWallMs = 0;
const TREND_PERSIST_MIN_MS = 1000;

function emptyTrend(): TrendChartDto {
  return {
    wallMs: [],
    playtimeMs: [],
    money: [],
    hackLevel: [],
    hackProgress: [],
    rootedCount: [],
    fleetRamUsed: [],
    hacknetProduction: [],
    factionRep: [],
    hackingExp: [],
    moneyPerSec: null,
    moneyPerSecWindow: null,
    points: 0,
  };
}

function parsePoint(raw: unknown): TrendPoint | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const m = o.money ?? o.m;
  const hl = o.hackLevel ?? o.hl;
  if (typeof m !== "number" || typeof hl !== "number") return null;
  const hackProgress = typeof o.hackProgress === "number" ? o.hackProgress : typeof o.hp === "number" ? o.hp : 0;
  const playtimeMs = typeof o.playtimeMs === "number" ? o.playtimeMs : typeof o.p === "number" ? o.p : 0;
  const wallMs = typeof o.wallMs === "number" ? o.wallMs : typeof o.w === "number" ? o.w : playtimeMs;
  const num = (k: string, alt: string, d: number): number => {
    const a = o[k];
    const b = o[alt];
    if (typeof a === "number" && Number.isFinite(a)) return a;
    if (typeof b === "number" && Number.isFinite(b)) return b;
    return d;
  };
  return {
    wallMs,
    playtimeMs,
    money: m,
    hackLevel: hl,
    hackProgress,
    rootedCount: num("rootedCount", "rt", 0),
    fleetRamUsed: num("fleetRamUsed", "ram", 0),
    hacknetProduction: num("hacknetProduction", "hn", 0),
    factionRep: num("factionRep", "rep", 0),
    hackingExp: num("hackingExp", "xp", 0),
  };
}

function normalizePts(raw: unknown[]): TrendPoint[] {
  const out: TrendPoint[] = [];
  for (const item of raw) {
    const p = parsePoint(item);
    if (p) out.push(p);
  }
  return out;
}

function loadFromDisk(ns: NS): TrendPoint[] {
  try {
    if (!ns.fileExists(TREND_FILE)) return [];
    const o = JSON.parse(ns.read(TREND_FILE)) as TrendFile;
    if (!o || !Array.isArray(o.pts)) return [];
    return normalizePts(o.pts);
  } catch {
    return [];
  }
}

function getSessionPts(ns: NS): TrendPoint[] {
  if (sessionPts !== null) return sessionPts;
  sessionPts = loadFromDisk(ns);
  return sessionPts;
}

function pointEqualPayload(a: TrendPoint, b: TrendSample): boolean {
  return (
    a.money === b.money &&
    a.hackLevel === b.hackLevel &&
    Math.abs(a.hackProgress - b.hackProgress) < 1e-6 &&
    a.rootedCount === b.rootedCount &&
    Math.abs(a.fleetRamUsed - b.fleetRamUsed) < 1e-6 &&
    Math.abs(a.hacknetProduction - b.hacknetProduction) < 1e-6 &&
    Math.abs(a.factionRep - b.factionRep) < 1e-6 &&
    Math.abs(a.hackingExp - b.hackingExp) < 1e-6
  );
}

function serializePoint(p: TrendPoint): Record<string, number> {
  return {
    wallMs: p.wallMs,
    playtimeMs: p.playtimeMs,
    money: p.money,
    hackLevel: p.hackLevel,
    hackProgress: p.hackProgress,
    rootedCount: p.rootedCount,
    fleetRamUsed: p.fleetRamUsed,
    hacknetProduction: p.hacknetProduction,
    factionRep: p.factionRep,
    hackingExp: p.hackingExp,
  };
}

function toDto(pts: TrendPoint[]): TrendChartDto {
  if (pts.length < 2) {
    return { ...emptyTrend(), points: pts.length };
  }
  const wallMs = pts.map((x) => x.wallMs);
  const playtimeMs = pts.map((x) => x.playtimeMs);
  const money = pts.map((x) => x.money);
  const hackLevel = pts.map((x) => x.hackLevel);
  const hackProgress = pts.map((x) => x.hackProgress);
  const rootedCount = pts.map((x) => x.rootedCount);
  const fleetRamUsed = pts.map((x) => x.fleetRamUsed);
  const hacknetProduction = pts.map((x) => x.hacknetProduction);
  const factionRep = pts.map((x) => x.factionRep);
  const hackingExp = pts.map((x) => x.hackingExp);
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const first = pts[0];
  if (!last || !prev || !first) {
    return { ...emptyTrend(), points: pts.length };
  }
  const dt = (last.wallMs - prev.wallMs) / 1000;
  let moneyPerSec: number | null = null;
  if (dt > 0.25 && Number.isFinite(last.money) && Number.isFinite(prev.money)) {
    moneyPerSec = (last.money - prev.money) / dt;
  }
  const dtWin = (last.wallMs - first.wallMs) / 1000;
  let moneyPerSecWindow: number | null = null;
  if (dtWin > 1 && Number.isFinite(last.money) && Number.isFinite(first.money)) {
    moneyPerSecWindow = (last.money - first.money) / dtWin;
  }
  return {
    wallMs,
    playtimeMs,
    money,
    hackLevel,
    hackProgress,
    rootedCount,
    fleetRamUsed,
    hacknetProduction,
    factionRep,
    hackingExp,
    moneyPerSec,
    moneyPerSecWindow,
    points: pts.length,
  };
}

export type TrendSample = {
  wallMs: number;
  playtimeMs: number;
  money: number;
  hackLevel: number;
  hackProgress: number;
  rootedCount: number;
  fleetRamUsed: number;
  hacknetProduction: number;
  factionRep: number;
  hackingExp: number;
};

export function recordTrendSample(ns: NS, sample: TrendSample): TrendChartDto {
  let cur = getSessionPts(ns);
  const last = cur[cur.length - 1];
  if (last && last.wallMs < 1e12 && sample.wallMs > 1e12) {
    cur = [];
    sessionPts = [];
  }
  let wallMs = sample.wallMs;
  if (!Number.isFinite(wallMs) || wallMs <= 0) {
    const tail = cur[cur.length - 1];
    wallMs = (tail?.wallMs ?? 0) + Math.max(800, DEDUP_MS + 50);
  }
  const payload: TrendSample = { ...sample, wallMs };
  const last2 = cur[cur.length - 1];
  if (last2 && wallMs <= last2.wallMs + DEDUP_MS && pointEqualPayload(last2, payload)) {
    return toDto(cur);
  }
  const next: TrendPoint = {
    wallMs,
    playtimeMs: payload.playtimeMs,
    money: payload.money,
    hackLevel: payload.hackLevel,
    hackProgress: payload.hackProgress,
    rootedCount: payload.rootedCount,
    fleetRamUsed: payload.fleetRamUsed,
    hacknetProduction: payload.hacknetProduction,
    factionRep: payload.factionRep,
    hackingExp: payload.hackingExp,
  };
  const pts = [...cur, next];
  while (pts.length > MAX_POINTS) pts.shift();
  sessionPts = pts;
  try {
    const w = wallMs;
    if (w - lastTrendPersistWallMs >= TREND_PERSIST_MIN_MS) {
      const serial = pts.map(serializePoint);
      ns.write(TREND_FILE, JSON.stringify({ v: 2, pts: serial }));
      lastTrendPersistWallMs = w;
    }
  } catch {}
  return toDto(pts);
}
