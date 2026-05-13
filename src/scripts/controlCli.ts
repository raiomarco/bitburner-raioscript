import type { FactionName, NS } from "@ns";
import { muteCloudPurchaseLogsOnce, syncCloudToTargetRam } from "lib/cloudRamSync";
import {
  installQueuedAugmentations,
  tryPurchaseAugFromFaction,
  tryPurchaseRecommendedAug,
} from "lib/controlCenter/augRoutine";
import {
  applyAutoCloudTarget,
  cycleTravelCityIdx,
  cycleWorkFaction,
  cycleWorkType,
  readDaemonState,
  setInstallCbScript,
  sortedFactionNames,
  startPickedFactionWork,
  stopPlayerWork,
  toggleAutoFactionRoutine,
  toggleWorkFocusNow,
  toggleWorkFocusPrefOnly,
  travelToPickedCity,
  writeDaemonState,
} from "lib/controlCenter/daemonState";
import { purchaseNextDarkwebIfAffordable } from "lib/controlCenter/darkwebRoutine";
import { runHacknetGreedyStep } from "lib/controlCenter/hacknetRoutine";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["pid", 0],
  ]) as { help: boolean; pid: number; _: string[] };

  if (args.help || ns.args.includes("-h") || ns.args.includes("--help") || args._.length === 0) {
    ns.tprint("CLI auxiliar do controlCenter (sem loop, RAM baixa).");
    ns.tprint("run controlCli.js kill --pid 12");
    ns.tprint("run controlCli.js scriptkill home autoBatch.js");
    ns.tprint("run controlCli.js killall home");
    ns.tprint("run controlCli.js exec home startup.js [args...]");
    ns.tprint(
      "run controlCli.js work stop | work focus | work pref | work cycle-fac | work cycle-type | work start | work auto",
    );
    ns.tprint(
      "run controlCli.js cloud sync | travel cycle | travel go | hacknet step | darkweb buy | dnet scan | dnet cache-list | dnet auto | hwg once | go once | blade | gang | corp | sleeve | aug buy-rec | aug buy <nome> | aug install | install-cb <script.js>",
    );
    return;
  }

  const sub = args._[0];

  if (sub === "kill") {
    const pid = Math.floor(Number(args.pid));
    if (!Number.isFinite(pid) || pid <= 0) {
      ns.tprint("kill: use --pid");
      return;
    }
    ns.tprint(ns.kill(pid) ? "kill ok" : "kill fail");
    return;
  }

  if (sub === "scriptkill") {
    const host = args._[1];
    const script = args._[2];
    if (!host || !script) {
      ns.tprint("scriptkill <host> <script>");
      return;
    }
    ns.scriptKill(script, host);
    ns.tprint("scriptkill ok");
    return;
  }

  if (sub === "killall") {
    const host = args._[1];
    if (!host) {
      ns.tprint("killall <host>");
      return;
    }
    ns.killall(host);
    ns.tprint("killall ok");
    return;
  }

  if (sub === "cloud") {
    const cmd = args._[1];
    if (cmd === "sync") {
      const s = readDaemonState(ns);
      if (applyAutoCloudTarget(ns, s)) writeDaemonState(ns, s);
      muteCloudPurchaseLogsOnce(ns);
      try {
        const r = await syncCloudToTargetRam(ns, s.cloudTargetGb, s.cloudReserve, 64);
        ns.tprint(`cloud sync +${String(r.purchased)} compra · +${String(r.upgraded)} upgrade`);
      } catch (err) {
        ns.tprint(`cloud sync: ${err instanceof Error ? err.message : String(err)}`);
      }
      return;
    }
    ns.tprint("cloud: sync");
    return;
  }

  if (sub === "exec") {
    const host = args._[1];
    const script = args._[2];
    const scriptArgs = args._.slice(3);
    if (!host || !script) {
      ns.tprint("exec <host> <script> [args...]");
      return;
    }
    const me = ns.getHostname();
    if (!ns.ls(me).includes(script)) {
      ns.tprint(`sem ${script} em ${me}`);
      return;
    }
    if (host !== me) {
      ns.scp(script, host, me);
    }
    const threads = 1;
    const pid = ns.exec(script, host, threads, ...scriptArgs);
    ns.tprint(pid > 0 ? `exec pid ${String(pid)}` : "exec falhou");
    return;
  }

  if (sub === "work") {
    const cmd = args._[1];
    if (cmd === "stop") {
      stopPlayerWork(ns);
      ns.tprint("work stop ok");
      return;
    }
    if (cmd === "focus") {
      toggleWorkFocusNow(ns);
      ns.tprint("work focus toggle ok");
      return;
    }
    if (cmd === "pref") {
      toggleWorkFocusPrefOnly(ns);
      ns.tprint("work focus pref toggle ok");
      return;
    }
    if (cmd === "cycle-fac") {
      cycleWorkFaction(ns);
      ns.tprint("work cycle-fac ok");
      return;
    }
    if (cmd === "cycle-type") {
      cycleWorkType(ns);
      ns.tprint("work cycle-type ok");
      return;
    }
    if (cmd === "start") {
      startPickedFactionWork(ns);
      ns.tprint("work start ok");
      return;
    }
    if (cmd === "auto") {
      toggleAutoFactionRoutine(ns);
      ns.tprint("work auto toggle ok");
      return;
    }
    ns.tprint("work: stop | focus | pref | cycle-fac | cycle-type | start | auto");
    return;
  }

  if (sub === "travel") {
    const cmd = args._[1];
    if (cmd === "cycle") {
      cycleTravelCityIdx(ns);
      ns.tprint("travel cycle ok");
      return;
    }
    if (cmd === "go") {
      ns.tprint(travelToPickedCity(ns) ? "travel ok" : "travel fail");
      return;
    }
    ns.tprint("travel: cycle | go");
    return;
  }

  if (sub === "hacknet") {
    const cmd = args._[1];
    if (cmd === "step") {
      ns.tprint(runHacknetGreedyStep(ns) ? "hacknet step ok" : "hacknet step skip");
      return;
    }
    ns.tprint("hacknet: step");
    return;
  }

  if (sub === "darkweb") {
    const cmd = args._[1];
    if (cmd === "buy") {
      const res = purchaseNextDarkwebIfAffordable(ns, readDaemonState(ns).cloudReserve);
      ns.tprint(res ? "darkweb buy ok" : "darkweb buy skip");
      return;
    }
    ns.tprint("darkweb: buy");
    return;
  }

  if (sub === "dnet") {
    const cmd = args._[1];
    if (cmd === "scan") {
      if (!ns.fileExists("dnetScan.js", "home")) {
        ns.tprint("falta dnetScan.js na home");
        return;
      }
      const pid = ns.exec("dnetScan.js", "home", 1);
      ns.tprint(pid > 0 ? `dnet scan pid ${String(pid)}` : "dnet scan falhou");
      return;
    }
    if (cmd === "cache-list") {
      if (!ns.fileExists("dnetOpenCache.js", "home")) {
        ns.tprint("falta dnetOpenCache.js na home");
        return;
      }
      const pid = ns.exec("dnetOpenCache.js", "home", 1);
      ns.tprint(pid > 0 ? `dnet cache-list pid ${String(pid)}` : "dnet cache-list falhou");
      return;
    }
    if (cmd === "auto") {
      if (!ns.fileExists("dnetAuto.js", "home")) {
        ns.tprint("falta dnetAuto.js na home");
        return;
      }
      const pid = ns.exec(
        "dnetAuto.js",
        "home",
        1,
        "--max-hosts",
        "6",
        "--max-auth-per-host",
        "12",
        "--heartbleed-between",
      );
      ns.tprint(pid > 0 ? `dnet auto pid ${String(pid)}` : "dnet auto falhou");
      return;
    }
    ns.tprint("dnet: scan | cache-list | auto");
    return;
  }

  if (sub === "go") {
    const cmd = args._[1];
    if (cmd === "once") {
      if (!ns.fileExists("goIpvAuto.js", "home")) {
        ns.tprint("falta goIpvAuto.js na home");
        return;
      }
      const pid = ns.exec("goIpvAuto.js", "home", 1, "--max-moves", "8");
      ns.tprint(pid > 0 ? `go once pid ${String(pid)}` : "go once falhou");
      return;
    }
    ns.tprint("go: once");
    return;
  }

  if (sub === "blade") {
    if (!ns.fileExists("bladeAuto.js", "home")) {
      ns.tprint("falta bladeAuto.js na home");
      return;
    }
    const pid = ns.exec("bladeAuto.js", "home", 1);
    ns.tprint(pid > 0 ? `blade pid ${String(pid)}` : "blade falhou");
    return;
  }

  if (sub === "gang") {
    if (!ns.fileExists("gangAuto.js", "home")) {
      ns.tprint("falta gangAuto.js na home");
      return;
    }
    const pid = ns.exec("gangAuto.js", "home", 1);
    ns.tprint(pid > 0 ? `gang pid ${String(pid)}` : "gang falhou");
    return;
  }

  if (sub === "corp") {
    if (!ns.fileExists("corpAuto.js", "home")) {
      ns.tprint("falta corpAuto.js na home");
      return;
    }
    const pid = ns.exec("corpAuto.js", "home", 1);
    ns.tprint(pid > 0 ? `corp pid ${String(pid)}` : "corp falhou");
    return;
  }

  if (sub === "sleeve") {
    if (!ns.fileExists("sleeveAuto.js", "home")) {
      ns.tprint("falta sleeveAuto.js na home");
      return;
    }
    const pid = ns.exec("sleeveAuto.js", "home", 1);
    ns.tprint(pid > 0 ? `sleeve pid ${String(pid)}` : "sleeve falhou");
    return;
  }

  if (sub === "hwg") {
    const cmd = args._[1];
    if (cmd === "once") {
      if (!ns.fileExists("autoBatch.js", "home")) {
        ns.tprint("falta autoBatch.js na home");
        return;
      }
      const pid = ns.exec("autoBatch.js", "home", 1);
      ns.tprint(pid > 0 ? `hwg once pid ${String(pid)}` : "hwg once falhou");
      return;
    }
    ns.tprint("hwg: once");
    return;
  }

  if (sub === "aug") {
    const cmd = args._[1];
    if (cmd === "buy-rec") {
      ns.tprint(tryPurchaseRecommendedAug(ns) ? "aug buy-rec ok" : "aug buy-rec skip");
      return;
    }
    if (cmd === "buy") {
      const name = args._[2];
      if (!name) {
        ns.tprint("aug buy <nome>");
        return;
      }
      const s = readDaemonState(ns);
      const facs = sortedFactionNames(ns);
      const f = facs[s.workFactionIdx % facs.length];
      if (!f) {
        ns.tprint("sem facção");
        return;
      }
      ns.tprint(tryPurchaseAugFromFaction(ns, f as FactionName, name) ? "aug buy ok" : "aug buy fail");
      return;
    }
    if (cmd === "install") {
      ns.tprint(installQueuedAugmentations(ns) ? "aug install iniciado" : "aug install falhou");
      return;
    }
    ns.tprint("aug: buy-rec | buy <nome> | install");
    return;
  }

  if (sub === "install-cb") {
    const fn = args._[1];
    if (!fn) {
      ns.tprint("install-cb <script.js>");
      return;
    }
    setInstallCbScript(ns, fn);
    ns.tprint("install-cb ok");
    return;
  }

  ns.tprint(`comando desconhecido: ${String(sub)}`);
}
