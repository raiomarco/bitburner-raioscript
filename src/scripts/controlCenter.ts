import type { FactionName, NS } from "@ns";
import {
  installQueuedAugmentations,
  tryPurchaseAugFromFaction,
  tryPurchaseRecommendedAug,
} from "lib/controlCenter/augRoutine";
import { ControlCenterApp } from "lib/controlCenter/controlCenterApp";
import {
  CONTROL_CENTER_FILESYNC_TOUCH,
  readDaemonState,
  setAutoInstallMinQueued,
  setAutoInstallMinStrength,
  setCloudTargetGb,
  setHgwFleetMode,
  setTravelCityIdx,
  setWdNextBitNode,
  setWorkFactionIdx,
  setWorkTypeIdx,
  sortedFactionNames,
  startPickedFactionWork,
  stopPlayerWork,
  toggleAutoDestroyWd,
  toggleAutoInstallAugments,
  toggleCloudTargetAuto,
  toggleDaemon,
  toggleHackUsesHgw,
  toggleWorkFocusNow,
  toggleWorkFocusPrefOnly,
  travelToPickedCity,
} from "lib/controlCenter/daemonState";
import { purchaseNextDarkwebIfAffordable } from "lib/controlCenter/darkwebRoutine";
import type { DashboardActions } from "lib/controlCenter/dashboard";
import { runHacknetGreedyStep } from "lib/controlCenter/hacknetRoutine";
import { clearPanelOrchestratorStopRequest } from "lib/controlCenter/orchestratorGate";
import type { PresetEntry } from "lib/controlCenter/registry";
import type { UiNode } from "lib/experiments/reactUi/uiNode";

function ensureAndExec(ns: NS, entry: PresetEntry): void {
  const me = ns.getHostname();
  if (!ns.ls(me).includes(entry.script)) {
    ns.tprint(`controlCenter: falta ${entry.script} em ${me}`);
    return;
  }
  if (entry.host !== me) {
    ns.scp(entry.script, entry.host, me);
  }
  const pid = ns.exec(entry.script, entry.host, entry.threads, ...entry.args);
  ns.tprint(`controlCenter: exec ${entry.script} @ ${entry.host} pid=${String(pid)}`);
}

function execHomeScript(ns: NS, script: string, ...scriptArgs: string[]): void {
  if (!ns.fileExists(script, "home")) {
    ns.tprint(`controlCenter: falta ${script} na home`);
    return;
  }
  if (ns.isRunning(script, "home")) {
    ns.tprint(`controlCenter: ${script} já na home`);
    return;
  }
  const pid = ns.exec(script, "home", 1, ...scriptArgs);
  ns.tprint(pid > 0 ? `controlCenter: ${script} pid ${String(pid)}` : `controlCenter: exec ${script} falhou`);
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["interval", 3000],
    ["ticks", 0],
    ["lite", false],
    ["full", false],
    ["no-interactive", false],
    ["proc-panel", false],
    ["no-proc-panel", false],
  ]) as {
    help: boolean;
    interval: number;
    ticks: number;
    lite: boolean;
    full: boolean;
    "no-interactive": boolean;
    "proc-panel": boolean;
    "no-proc-panel": boolean;
  };

  if (args.help || ns.args.includes("-h") || ns.args.includes("--help")) {
    ns.tprint("Painel vivo (métricas + presets; processos são opt-in).");
    ns.tprint(`Uso: run ${ns.getScriptName()}`);
    ns.tprint(
      "Flags: --interval ms (min 800, default 3000), --ticks n (0=loop sem fim; n>0 termina após n ciclos e mostra main() terminated), --full, --no-interactive (só linhas controlCli, sem botões), --proc-panel (mostra top processos), --no-proc-panel (força ocultar mesmo com --proc-panel)",
    );
    ns.tprint(
      "Daemons: chips no painel gravam control_center_state.json na home; o loop dispara scripts por intervalos.",
    );
    ns.tprint(
      "Encerrar: o main cede a cada ~2s para o motor encerrar o script; ao fechar o tail o painel pede yield ao orquestrador (incl. sync cloud).",
    );
    ns.tprint("Ex.: run controlCenter.js");
    ns.tprint(`RAM deste script ~${ns.getScriptRam(ns.getScriptName()).toFixed(2)} GB`);
    ns.tprint(
      "Layout: largura efetiva mistura medida do tail com innerWidth quando o painel fica preso a coluna estreita.",
    );
    return;
  }

  for (const x of [
    "getServerUsedRam",
    "getServerMaxRam",
    "asleep",
    "sleep",
    "exec",
    "scp",
    "scan",
    "getHackingLevel",
    "getServerRequiredHackingLevel",
    "hasRootAccess",
    "getServerNumPortsRequired",
    "serverExists",
    "getServer",
    "getServerMaxMoney",
    "getHackTime",
    "hackAnalyze",
    "hackAnalyzeChance",
    "fileExists",
    "ls",
    "ps",
    "getScriptRam",
    "getPlayer",
    "singularity.getDarkwebPrograms",
    "singularity.getDarkwebProgramCost",
    "singularity.getUpgradeHomeRamCost",
    "hasTorRouter",
    "cloud.getServerLimit",
    "cloud.getServerCost",
    "cloud.getServerUpgradeCost",
    "cloud.purchaseServer",
    "cloud.upgradeServer",
    "singularity.getCurrentWork",
    "formulas.skills.calculateExp",
    "singularity.stopAction",
    "singularity.setFocus",
    "singularity.isFocused",
    "singularity.workForFaction",
    "singularity.joinFaction",
    "singularity.getFactionWorkTypes",
    "singularity.getFactionRep",
    "singularity.getFactionFavor",
    "formulas.hacking.hackExp",
    "singularity.getAugmentationsFromFaction",
    "singularity.getOwnedAugmentations",
    "singularity.getAugmentationPrereq",
    "singularity.getAugmentationRepReq",
    "singularity.getAugmentationPrice",
    "singularity.purchaseAugmentation",
    "singularity.installAugmentations",
    "singularity.destroyW0r1dD43m0n",
    "singularity.travelToCity",
    "singularity.purchaseProgram",
    "hacknet.numNodes",
    "hacknet.maxNumNodes",
    "hacknet.getPurchaseNodeCost",
    "hacknet.purchaseNode",
    "hacknet.getLevelUpgradeCost",
    "hacknet.getRamUpgradeCost",
    "hacknet.getCoreUpgradeCost",
    "hacknet.getCacheUpgradeCost",
    "hacknet.upgradeLevel",
    "hacknet.upgradeRam",
    "hacknet.upgradeCore",
    "hacknet.upgradeCache",
    "hacknet.getNodeStats",
    "dnet.isDarknetServer",
    "dnet.probe",
    "dnet.getDepth",
    "dnet.getServerRequiredCharismaLevel",
    "dnet.getServerAuthDetails",
    "dnet.getDarknetInstability",
    "dnet.getStasisLinkLimit",
    "dnet.getStasisLinkedServers",
  ]) {
    ns.disableLog(x);
  }

  const lite = !args.full;
  const showProcPanel = Boolean(args["proc-panel"]) && !args["no-proc-panel"];
  const interval = Math.max(800, Number(args.interval) || 3000);
  const ticksRaw = Number(args.ticks);
  const maxTicks = Math.floor(ticksRaw);
  const infinite = !Number.isFinite(ticksRaw) || maxTicks <= 0;

  ns.ui.setTailTitle(`controlCenter · ${CONTROL_CENTER_FILESYNC_TOUCH}`);
  ns.ui.openTail();

  const controlCliFile = "controlCli.js";
  const interactive = !args["no-interactive"];
  const noop = (): void => {};
  const actions: DashboardActions = {
    interactive,
    onExecPreset: (e) => {
      ensureAndExec(ns, e);
    },
    onKillPid: (pid) => {
      const ok = ns.kill(pid);
      ns.tprint(`controlCenter: kill ${String(pid)} -> ${ok ? "ok" : "fail"}`);
    },
    onToggleDaemon: interactive ? (k) => toggleDaemon(ns, k) : noop,
    onToggleHackUsesHgw: interactive ? () => toggleHackUsesHgw(ns) : noop,
    onSetHgwFleetMode: interactive
      ? (mode) => {
          setHgwFleetMode(ns, mode);
        }
      : (mode) => void mode,
    onSetCloudTargetGb: interactive ? (gb) => setCloudTargetGb(ns, gb) : (gb) => void gb,
    onToggleCloudTargetAuto: interactive ? () => toggleCloudTargetAuto(ns) : noop,
    onWorkStop: interactive ? () => stopPlayerWork(ns) : noop,
    onWorkFocusLive: interactive ? () => toggleWorkFocusNow(ns) : noop,
    onWorkFocusPref: interactive ? () => toggleWorkFocusPrefOnly(ns) : noop,
    onSetWorkFactionIdx: interactive
      ? (idx) => {
          setWorkFactionIdx(ns, idx);
        }
      : (idx) => void idx,
    onSetWorkTypeIdx: interactive
      ? (idx) => {
          setWorkTypeIdx(ns, idx);
        }
      : (idx) => void idx,
    onStartFactionWork: interactive ? () => startPickedFactionWork(ns) : noop,
    onSetTravelCityIdx: interactive
      ? (idx) => {
          setTravelCityIdx(ns, idx);
        }
      : (idx) => void idx,
    onTravelToTarget: interactive
      ? () => {
          ns.tprint(`travel: ${travelToPickedCity(ns) ? "ok" : "fail"}`);
        }
      : noop,
    onHacknetStep: interactive
      ? () => {
          ns.tprint(`hacknet: ${runHacknetGreedyStep(ns) ? "comprou upgrade" : "nada agora"}`);
        }
      : noop,
    onDarkwebBuyNext: interactive
      ? () => {
          const res = purchaseNextDarkwebIfAffordable(ns, readDaemonState(ns).cloudReserve);
          ns.tprint(`darkweb: ${res ? "compra ok" : "sem compra"}`);
        }
      : noop,
    onDnetExecScan: interactive ? () => execHomeScript(ns, "dnetScan.js") : noop,
    onDnetExecCacheList: interactive ? () => execHomeScript(ns, "dnetOpenCache.js") : noop,
    onDnetExecAuto: interactive
      ? () => execHomeScript(ns, "dnetAuto.js", "--max-hosts", "6", "--max-auth-per-host", "12", "--heartbleed-between")
      : noop,
    onAugBuyRecommended: interactive
      ? () => {
          ns.tprint(`aug rec: ${tryPurchaseRecommendedAug(ns) ? "ok" : "fail"}`);
        }
      : noop,
    onAugBuyRow: interactive
      ? (augName) => {
          const s = readDaemonState(ns);
          const facs = sortedFactionNames(ns);
          const f = facs[s.workFactionIdx % facs.length];
          if (!f) return;
          ns.tprint(`aug ${augName}: ${tryPurchaseAugFromFaction(ns, f as FactionName, augName) ? "ok" : "fail"}`);
        }
      : noop,
    onInstallAugmentations: interactive
      ? () => {
          ns.tprint(`install: ${installQueuedAugmentations(ns) ? "disparado" : "falhou (cb?)"}`);
        }
      : noop,
    onToggleAutoInstallAugments: interactive ? () => toggleAutoInstallAugments(ns) : noop,
    onSetAutoInstallMinStrength: interactive
      ? (st) => {
          setAutoInstallMinStrength(ns, st);
        }
      : (st) => void st,
    onSetAutoInstallMinQueued: interactive
      ? (q) => {
          setAutoInstallMinQueued(ns, q);
        }
      : (q) => void q,
    onToggleAutoDestroyWd: interactive ? () => toggleAutoDestroyWd(ns) : noop,
    onSetWdNextBitNode: interactive
      ? (n) => {
          setWdNextBitNode(ns, n);
        }
      : (n) => void n,
  };

  ns.clearLog();
  clearPanelOrchestratorStopRequest();
  if (infinite) {
    ns.printRaw(
      React.createElement(ControlCenterApp as never, {
        ns,
        lite,
        showProcPanel,
        interval,
        maxTicks,
        infinite: true,
        actions,
        controlCliFile,
      }) as unknown as UiNode,
    );
    while (true) {
      await ns.asleep(2000);
    }
  }

  await new Promise<void>((resolve) => {
    ns.printRaw(
      React.createElement(ControlCenterApp as never, {
        ns,
        lite,
        showProcPanel,
        interval,
        maxTicks,
        infinite: false,
        actions,
        controlCliFile,
        onDone: resolve,
      }) as unknown as UiNode,
    );
  });
}
