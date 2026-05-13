import type { NS } from "@ns";

import { type CollectControlCenterOpts, collectControlCenterDto } from "lib/controlCenter/collect";
import { runDaemonOrchestrator } from "lib/controlCenter/daemonOrchestrator";
import { buildDashboard, type DashboardActions } from "lib/controlCenter/dashboard";
import { isBrowserDocumentHidden } from "lib/controlCenter/documentVisibility";
import {
  clearPanelOrchestratorStopRequest,
  isPanelOrchestratorStopRequested,
  requestPanelOrchestratorStop,
} from "lib/controlCenter/orchestratorGate";
import { CONTROL_CENTER_FILESYNC_TOUCH } from "lib/controlCenter/syncStamp";
import type { UiNode } from "lib/experiments/reactUi/uiNode";

export type ControlCenterAppProps = {
  ns: NS;
  lite: boolean;
  showProcPanel: boolean;
  interval: number;
  maxTicks: number;
  infinite: boolean;
  actions: DashboardActions;
  controlCliFile: string;
  onDone?: () => void;
};

export function ControlCenterApp(props: ControlCenterAppProps): UiNode {
  const panelWidthRef = React.useRef(0);
  const rootRef = React.useRef<HTMLSpanElement | null>(null);
  const pullBusyRef = React.useRef(false);

  const [dto, setDto] = React.useState(() =>
    collectControlCenterDto(props.ns, props.lite, { showProcPanel: props.showProcPanel }),
  );

  const pull = React.useCallback(
    async (extra?: Partial<CollectControlCenterOpts>): Promise<void> => {
      if (pullBusyRef.current) return;
      pullBusyRef.current = true;
      try {
        const el = rootRef.current;
        if (el) {
          const w = Math.floor(el.clientWidth);
          if (Number.isFinite(w) && w > 0) {
            panelWidthRef.current = w;
          }
        }
        const opts: CollectControlCenterOpts = {
          showProcPanel: props.showProcPanel,
          ...(panelWidthRef.current > 0 ? { viewportWidthPx: panelWidthRef.current } : {}),
          ...extra,
        };
        void CONTROL_CENTER_FILESYNC_TOUCH;
        await props.ns.asleep(1);
        setDto(collectControlCenterDto(props.ns, props.lite, opts));
      } finally {
        pullBusyRef.current = false;
      }
    },
    [props.ns, props.lite, props.showProcPanel],
  );

  React.useEffect(() => {
    void pull();
  }, [pull]);

  const dashboardActions: DashboardActions = {
    interactive: props.actions.interactive,
    onExecPreset: props.actions.onExecPreset,
    onKillPid: props.actions.onKillPid,
    onToggleDaemon: props.actions.interactive
      ? (k) => {
          props.actions.onToggleDaemon(k);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onToggleDaemon,
    onToggleHackUsesHgw: props.actions.interactive
      ? () => {
          props.actions.onToggleHackUsesHgw();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onToggleHackUsesHgw,
    onSetHgwFleetMode: props.actions.interactive
      ? (mode) => {
          props.actions.onSetHgwFleetMode(mode);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetHgwFleetMode,
    onSetCloudTargetGb: props.actions.interactive
      ? (gb) => {
          props.actions.onSetCloudTargetGb(gb);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetCloudTargetGb,
    onToggleCloudTargetAuto: props.actions.interactive
      ? () => {
          props.actions.onToggleCloudTargetAuto();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onToggleCloudTargetAuto,
    onWorkStop: props.actions.interactive
      ? () => {
          props.actions.onWorkStop();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onWorkStop,
    onWorkFocusLive: props.actions.interactive
      ? () => {
          props.actions.onWorkFocusLive();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onWorkFocusLive,
    onWorkFocusPref: props.actions.interactive
      ? () => {
          props.actions.onWorkFocusPref();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onWorkFocusPref,
    onSetWorkFactionIdx: props.actions.interactive
      ? (idx) => {
          props.actions.onSetWorkFactionIdx(idx);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetWorkFactionIdx,
    onSetWorkTypeIdx: props.actions.interactive
      ? (idx) => {
          props.actions.onSetWorkTypeIdx(idx);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetWorkTypeIdx,
    onStartFactionWork: props.actions.interactive
      ? () => {
          props.actions.onStartFactionWork();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onStartFactionWork,
    onSetTravelCityIdx: props.actions.interactive
      ? (idx) => {
          props.actions.onSetTravelCityIdx(idx);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetTravelCityIdx,
    onTravelToTarget: props.actions.interactive
      ? () => {
          props.actions.onTravelToTarget();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onTravelToTarget,
    onHacknetStep: props.actions.interactive
      ? () => {
          props.actions.onHacknetStep();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onHacknetStep,
    onDarkwebBuyNext: props.actions.interactive
      ? () => {
          props.actions.onDarkwebBuyNext();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onDarkwebBuyNext,
    onDnetExecScan: props.actions.interactive
      ? () => {
          props.actions.onDnetExecScan();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onDnetExecScan,
    onDnetExecCacheList: props.actions.interactive
      ? () => {
          props.actions.onDnetExecCacheList();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onDnetExecCacheList,
    onDnetExecAuto: props.actions.interactive
      ? () => {
          props.actions.onDnetExecAuto();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onDnetExecAuto,
    onAugBuyRecommended: props.actions.interactive
      ? () => {
          props.actions.onAugBuyRecommended();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onAugBuyRecommended,
    onAugBuyRow: props.actions.interactive
      ? (augName) => {
          props.actions.onAugBuyRow(augName);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onAugBuyRow,
    onInstallAugmentations: props.actions.interactive
      ? () => {
          props.actions.onInstallAugmentations();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onInstallAugmentations,
    onToggleAutoInstallAugments: props.actions.interactive
      ? () => {
          props.actions.onToggleAutoInstallAugments();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onToggleAutoInstallAugments,
    onSetAutoInstallMinStrength: props.actions.interactive
      ? (st) => {
          props.actions.onSetAutoInstallMinStrength(st);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetAutoInstallMinStrength,
    onSetAutoInstallMinQueued: props.actions.interactive
      ? (q) => {
          props.actions.onSetAutoInstallMinQueued(q);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetAutoInstallMinQueued,
    onToggleAutoDestroyWd: props.actions.interactive
      ? () => {
          props.actions.onToggleAutoDestroyWd();
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onToggleAutoDestroyWd,
    onSetWdNextBitNode: props.actions.interactive
      ? (n) => {
          props.actions.onSetWdNextBitNode(n);
          void pull({ skipDaemonPull: true });
        }
      : props.actions.onSetWdNextBitNode,
  };

  const onDoneRef = React.useRef(props.onDone);
  onDoneRef.current = props.onDone;

  React.useEffect(() => {
    clearPanelOrchestratorStopRequest();
    let cancelled = false;
    let tick = 0;
    let wasHidden = false;

    const run = async (): Promise<void> => {
      while (!cancelled && !isPanelOrchestratorStopRequested()) {
        const hidden = isBrowserDocumentHidden();
        try {
          await props.ns.asleep(1);
          if (cancelled || isPanelOrchestratorStopRequested()) break;
          await runDaemonOrchestrator(props.ns);
          if (cancelled || isPanelOrchestratorStopRequested()) break;
          if (!hidden) {
            if (wasHidden) {
              await props.ns.asleep(120);
            }
            await props.ns.asleep(32);
            if (cancelled || isPanelOrchestratorStopRequested()) break;
            await pull();
          } else {
            await props.ns.asleep(80);
          }
        } catch {}
        wasHidden = hidden;
        if (cancelled || isPanelOrchestratorStopRequested()) break;
        tick += 1;
        if (!props.infinite && tick >= props.maxTicks) {
          onDoneRef.current?.();
          break;
        }
        const idleMs = hidden ? Math.max(props.interval * 4, 14_000) : props.interval;
        try {
          await props.ns.asleep(idleMs);
        } catch {
          try {
            await props.ns.sleep(Math.min(Math.max(800, idleMs), 30_000));
          } catch {}
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
      requestPanelOrchestratorStop();
    };
  }, [props.ns, props.lite, props.showProcPanel, props.interval, props.maxTicks, props.infinite, pull]);

  return buildDashboard(dto, dashboardActions, props.controlCliFile, rootRef);
}
