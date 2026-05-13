import type { NS } from "@ns";
import { readDnetAutoPersist, writeDnetAutoPersist } from "lib/dnetAutoState";
import { expandDnetCandidates, normalizeWordlistLines } from "lib/dnetCandidates";
import { runDnetSafeExtras } from "lib/dnetSafeExtras";

type NsDnet = {
  probe: () => Iterable<string> | string[];
  getServerAuthDetails: (host?: string) => {
    hasSession: boolean;
    passwordHint: string;
    passwordLength: number;
    passwordFormat: string;
  };
  authenticate: (host: string, password: string, extraMs: number) => Promise<unknown>;
  heartbleed: (
    host: string,
    opts: { peek: boolean; logsToCapture: number; additionalMsec: number },
  ) => Promise<unknown>;
};

function dnet(ns: NS): NsDnet | null {
  if (!("dnet" in ns)) return null;
  const raw = (ns as { dnet?: NsDnet | undefined }).dnet;
  return raw ?? null;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["max-hosts", 6],
    ["max-auth-per-host", 12],
    ["dry-run", false],
    ["heartbleed-between", false],
    ["wordlist", "dnet_wordlist.txt"],
    ["min-fail-gap-ms", 600_000],
    ["max-candidates", 200],
    ["extras", false],
    ["extras-open-cache", true],
    ["extras-mem", true],
    ["extras-phishing", false],
  ]) as {
    help: boolean;
    "max-hosts": number;
    "max-auth-per-host": number;
    "dry-run": boolean;
    "heartbleed-between": boolean;
    wordlist: string;
    "min-fail-gap-ms": number;
    "max-candidates": number;
    extras: boolean;
    "extras-open-cache": boolean;
    "extras-mem": boolean;
    "extras-phishing": boolean;
  };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} [--max-hosts 6] [--max-auth-per-host 12] [--dry-run]`);
    ns.tprint(
      `[--heartbleed-between] [--wordlist dnet_wordlist.txt] [--min-fail-gap-ms 600000] [--max-candidates 200]`,
    );
    ns.tprint(
      `[--extras] [--extras-open-cache] [--extras-mem] [--extras-phishing] — candidatos = formato + dica + wordlist + números curtos.`,
    );
    return;
  }

  const D = dnet(ns);
  if (!D) {
    ns.tprint("dauto: sem ns.dnet");
    return;
  }

  const here = ns.getHostname();
  const dry = args["dry-run"] === true;
  const maxHosts = Math.max(1, Math.min(32, Math.floor(Number(args["max-hosts"]) || 6)));
  const maxAuth = Math.max(1, Math.min(64, Math.floor(Number(args["max-auth-per-host"]) || 12)));
  const hb = args["heartbleed-between"] === true;
  const gap = Math.max(60_000, Number(args["min-fail-gap-ms"]) || 600_000);
  const maxCand = Math.max(20, Math.min(2000, Math.floor(Number(args["max-candidates"]) || 200)));

  let wordlistLines: string[] = [];
  const wlName = String(args.wordlist).trim() || "dnet_wordlist.txt";
  if (ns.fileExists(wlName, here)) {
    try {
      wordlistLines = normalizeWordlistLines(ns.read(wlName));
    } catch {
      wordlistLines = [];
    }
  }

  const now = Date.now();
  const persist = readDnetAutoPersist(ns);

  let hosts: string[] = [];
  try {
    hosts = [...D.probe()].toSorted((a, b) => a.localeCompare(b));
  } catch (err) {
    ns.tprint(`dauto: probe ${err instanceof Error ? err.message : String(err)}`);
    return;
  }

  let worked = 0;
  let authedN = 0;
  let tryN = 0;
  let gapSkip = 0;
  let emptyCand = 0;
  for (const host of hosts) {
    if (worked >= maxHosts) break;
    const prevFail = persist.hostFail[host] ?? 0;
    if (now - prevFail < gap) {
      gapSkip++;
      continue;
    }

    let hasSession = false;
    let hint = "";
    let pwdLen = 0;
    let pwdFmt = "";
    try {
      const det = D.getServerAuthDetails(host);
      hasSession = det.hasSession;
      hint = det.passwordHint;
      pwdLen = det.passwordLength;
      pwdFmt = det.passwordFormat;
    } catch {
      persist.hostFail[host] = now;
      worked++;
      continue;
    }

    if (hasSession) continue;

    const candidates = expandDnetCandidates(
      { hint, passwordLength: pwdLen, passwordFormat: pwdFmt, wordlistLines },
      maxCand,
    );
    if (candidates.length === 0) {
      emptyCand++;
      if (hb) {
        try {
          await D.heartbleed(host, { peek: false, logsToCapture: 1, additionalMsec: 0 });
        } catch {}
      }
      persist.hostFail[host] = now;
      worked++;
      continue;
    }

    let authed = false;
    let tries = 0;
    for (const pwd of candidates) {
      if (tries >= maxAuth) break;
      tries++;
      tryN++;
      if (dry) {
        ns.tprint(`dauto: dry-run ${host} try=${String(tries)} len=${String(pwd.length)}`);
        continue;
      }
      try {
        await D.authenticate(host, pwd, 0);
        const after = D.getServerAuthDetails(host);
        if (after.hasSession) {
          authed = true;
          authedN++;
          ns.tprint(`dauto: ok ${host}`);
          delete persist.hostFail[host];
          break;
        }
      } catch {
        if (hb && tries < maxAuth) {
          try {
            await D.heartbleed(host, { peek: false, logsToCapture: 1, additionalMsec: 0 });
          } catch {}
        }
      }
    }

    if (!authed && !dry) persist.hostFail[host] = now;
    worked++;
    if (dry) break;
  }

  const summary = dry
    ? `dry hosts≤${String(worked)} probe=${String(hosts.length)}`
    : `auth ${String(authedN)} · try ${String(tryN)} · wave ${String(worked)} · probe ${String(hosts.length)} · gap↓${String(gapSkip)} · ∅cand ${String(emptyCand)}`;
  persist.lastWaveAt = Date.now();
  persist.lastWaveSummary = summary;
  writeDnetAutoPersist(ns, persist);

  if (args.extras === true && !dry) {
    await runDnetSafeExtras(ns, {
      openCache: args["extras-open-cache"] === true,
      memoryReallocation: args["extras-mem"] === true,
      phishing: args["extras-phishing"] === true,
    });
  }

  ns.tprint(`dauto: fim · ${summary}`);
}
