import type { NS, SourceFileLvl } from "@ns";

export type GameCapabilities = {
  formulasExe: boolean;
  tor: boolean;
  singularity: boolean;
  stockApi: boolean;
  cloudApi: boolean;
  hacknetApi: boolean;
  dnetApi: boolean;
  darkscapeNavigator: boolean;
  goApi: boolean;
  bladeburnerApi: boolean;
  gangApi: boolean;
  corpApi: boolean;
  sleeveApi: boolean;
  programs: {
    bruteSsh: boolean;
    ftp: boolean;
    relaySmtp: boolean;
    httpWorm: boolean;
    sqlInject: boolean;
    formulas: boolean;
  };
  portCrackersOwned: number;
  sourceFiles: ReadonlyArray<SourceFileLvl>;
};

function flag(ns: NS, name: string): boolean {
  try {
    return ns.fileExists(name, "home");
  } catch {
    return false;
  }
}

function safeBool(fn: () => boolean): boolean {
  try {
    return fn();
  } catch {
    return false;
  }
}

function readCloudApi(ns: NS): boolean {
  try {
    ns.cloud.getServerLimit();
    return true;
  } catch {
    return false;
  }
}

function readSourceFiles(ns: NS): SourceFileLvl[] {
  try {
    if (!("singularity" in ns) || !ns.singularity) return [];
    return [...ns.singularity.getOwnedSourceFiles()];
  } catch {
    return [];
  }
}

function readHacknetApi(ns: NS): boolean {
  try {
    ns.hacknet.numNodes();
    return true;
  } catch {
    return false;
  }
}

function readDnetApi(ns: NS): boolean {
  return safeBool(() => "dnet" in ns && (ns as { dnet?: unknown }).dnet != null);
}

function readNsObject(ns: NS, key: string): boolean {
  return safeBool(() => {
    const o = ns as unknown as Record<string, unknown>;
    return key in o && o[key] != null;
  });
}

function readStockApi(ns: NS): boolean {
  try {
    const s = (ns as unknown as { stock?: { getConstants: () => unknown } }).stock;
    if (s == null) return false;
    s.getConstants();
    return true;
  } catch {
    return false;
  }
}

export function readGameCapabilities(ns: NS): GameCapabilities {
  const bruteSsh = flag(ns, "BruteSSH.exe");
  const ftp = flag(ns, "FTPCrack.exe");
  const relaySmtp = flag(ns, "relaySMTP.exe");
  const httpWorm = flag(ns, "HTTPWorm.exe");
  const sqlInject = flag(ns, "SQLInject.exe");
  const formulas = flag(ns, "Formulas.exe");
  let portCrackersOwned = 0;
  if (bruteSsh) portCrackersOwned++;
  if (ftp) portCrackersOwned++;
  if (relaySmtp) portCrackersOwned++;
  if (httpWorm) portCrackersOwned++;
  if (sqlInject) portCrackersOwned++;
  return {
    formulasExe: formulas,
    tor: safeBool(() => ns.hasTorRouter()),
    singularity: safeBool(() => "singularity" in ns && !!ns.singularity),
    stockApi: readStockApi(ns),
    cloudApi: readCloudApi(ns),
    hacknetApi: readHacknetApi(ns),
    dnetApi: readDnetApi(ns),
    darkscapeNavigator: flag(ns, "DarkscapeNavigator.exe"),
    goApi: readNsObject(ns, "go"),
    bladeburnerApi: readNsObject(ns, "bladeburner"),
    gangApi: readNsObject(ns, "gang"),
    corpApi: readNsObject(ns, "corporation"),
    sleeveApi: readNsObject(ns, "sleeve"),
    programs: {
      bruteSsh,
      ftp,
      relaySmtp,
      httpWorm,
      sqlInject,
      formulas,
    },
    portCrackersOwned,
    sourceFiles: readSourceFiles(ns),
  };
}

let gameCapabilitiesMemo: { t: number; v: GameCapabilities } | null = null;
const GAME_CAPABILITIES_CACHE_MS = 2200;

export function readGameCapabilitiesCached(ns: NS): GameCapabilities {
  const t = Date.now();
  if (gameCapabilitiesMemo && t - gameCapabilitiesMemo.t < GAME_CAPABILITIES_CACHE_MS) {
    return gameCapabilitiesMemo.v;
  }
  const v = readGameCapabilities(ns);
  gameCapabilitiesMemo = { t, v };
  return v;
}

export function sourceFileMaxLevel(caps: GameCapabilities, fileNumber: number): number {
  let m = 0;
  for (const e of caps.sourceFiles) {
    if (e.n === fileNumber) m = Math.max(m, e.lvl);
  }
  return m;
}

export function canUseFormulasApi(caps: GameCapabilities): boolean {
  return caps.formulasExe;
}

export function formatCapabilitiesHint(caps: GameCapabilities): string {
  const bits = [
    `Formulas ${caps.formulasExe ? "ok" : "—"}`,
    `TOR ${caps.tor ? "ok" : "—"}`,
    `Sing ${caps.singularity ? "ok" : "—"}`,
    `stk ${caps.stockApi ? "ok" : "—"}`,
    `cloud ${caps.cloudApi ? "ok" : "—"}`,
    `hacknet ${caps.hacknetApi ? "ok" : "—"}`,
    `DNet ${caps.dnetApi ? "api" : "—"}/${caps.darkscapeNavigator ? "nav" : "—"}`,
    `IPvGO ${caps.goApi ? "ok" : "—"}`,
    `BB ${caps.bladeburnerApi ? "ok" : "—"} · gang ${caps.gangApi ? "ok" : "—"} · corp ${caps.corpApi ? "ok" : "—"} · slv ${caps.sleeveApi ? "ok" : "—"}`,
    `crack ${String(caps.portCrackersOwned)}/5`,
    `SF ${String(caps.sourceFiles.length)}`,
  ];
  return `Unlock · ${bits.join(" · ")}`;
}

export function capabilityLimitationsLine(caps: GameCapabilities): string | null {
  const parts: string[] = [];
  if (!caps.formulasExe) {
    parts.push("sem Formulas.exe: barras de EXP no nível e ETAs rep/hack ficam vazios");
  }
  if (!caps.singularity) {
    parts.push("sem Singularity: facção/aug no painel reduzidos");
  }
  if (!caps.cloudApi) {
    parts.push("sem API cloud: métricas de pserv cloud off");
  }
  if (!caps.hacknetApi) {
    parts.push("sem API hacknet: passos hacknet no painel off");
  }
  if (caps.dnetApi && !caps.darkscapeNavigator) {
    parts.push("sem DarkscapeNavigator.exe: rede Dark Net (vizinhos/auth) off no painel");
  }
  if (!caps.dnetApi) {
    parts.push("sem ns.dnet: mecânica Dark Net 3.x ausente neste contexto");
  }
  if (parts.length === 0) return null;
  return parts.join(" · ");
}
