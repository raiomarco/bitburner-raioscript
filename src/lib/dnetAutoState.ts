import type { NS } from "@ns";

export const DNET_AUTO_STATE_FILE = "dnet_auto_state.json";

const STATE_HOME = "home";

export type DnetAutoPersistV2 = {
  v: 2;
  hostFail: Record<string, number>;
  lastWaveAt: number;
  lastWaveSummary: string;
};

function readRawFromHome(ns: NS, fname: string): string | null {
  try {
    if (!ns.fileExists(fname, STATE_HOME)) return null;
    const me = ns.getHostname();
    if (me === STATE_HOME) return ns.read(fname);
    ns.scp(fname, STATE_HOME, me);
    return ns.read(fname);
  } catch {
    return null;
  }
}

function normalizePersist(o: Record<string, unknown>): DnetAutoPersistV2 {
  const hostFailRaw = o.hostFail;
  const hostFail: Record<string, number> = {};
  if (hostFailRaw && typeof hostFailRaw === "object") {
    for (const [k, v] of Object.entries(hostFailRaw as Record<string, unknown>)) {
      if (typeof v === "number" && v > 0) hostFail[k] = v;
    }
  }
  const lastWaveAt = typeof o.lastWaveAt === "number" && o.lastWaveAt > 0 ? o.lastWaveAt : 0;
  const lastWaveSummary = typeof o.lastWaveSummary === "string" ? o.lastWaveSummary : "";
  return { v: 2, hostFail, lastWaveAt, lastWaveSummary };
}

export function readDnetAutoPersist(ns: NS): DnetAutoPersistV2 {
  const raw = readRawFromHome(ns, DNET_AUTO_STATE_FILE);
  if (!raw || raw.trim() === "") {
    return { v: 2, hostFail: {}, lastWaveAt: 0, lastWaveSummary: "" };
  }
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    const ver = o.v;
    if (ver === 2) return normalizePersist(o);
    if (ver === 1 && o.hostFail && typeof o.hostFail === "object") {
      return {
        v: 2,
        hostFail: normalizePersist({ hostFail: o.hostFail }).hostFail,
        lastWaveAt: 0,
        lastWaveSummary: "",
      };
    }
  } catch {
    return { v: 2, hostFail: {}, lastWaveAt: 0, lastWaveSummary: "" };
  }
  return { v: 2, hostFail: {}, lastWaveAt: 0, lastWaveSummary: "" };
}

export function writeDnetAutoPersist(ns: NS, p: DnetAutoPersistV2): void {
  const me = ns.getHostname();
  const payload = JSON.stringify(p);
  if (me === STATE_HOME) {
    ns.write(DNET_AUTO_STATE_FILE, payload);
    return;
  }
  ns.write(DNET_AUTO_STATE_FILE, payload);
  ns.scp(DNET_AUTO_STATE_FILE, me, STATE_HOME);
}
