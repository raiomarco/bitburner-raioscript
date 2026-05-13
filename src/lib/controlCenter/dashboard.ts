import type { AugShopRow } from "lib/controlCenter/augShop";
import type { ControlCenterDto, ProcessRow } from "lib/controlCenter/collect";
import { DAEMON_TICK_MS } from "lib/controlCenter/daemonOrchestrator";
import {
  type DaemonBoolKey,
  type DaemonState,
  effectiveWorkloadScript,
  INSTALL_MIN_QUEUED_OPTIONS,
  INSTALL_MIN_STRENGTH_OPTIONS,
  WD_NEXT_BITNODE_MAX,
} from "lib/controlCenter/daemonState";
import { formatHacknetGlanceLine, formatHacknetMaxNodesUi } from "lib/controlCenter/hacknetRoutine";
import type { InstallReadinessDto } from "lib/controlCenter/installReadiness";
import { type PanelTipHandlers, panelTipProps, usePanelTooltip } from "lib/controlCenter/panelTooltip";
import { fmtEtaHuman } from "lib/controlCenter/progressMetrics";
import { buildRaioTechBrandBlock } from "lib/controlCenter/raioTechBrand";
import { listPresets, type PresetEntry, presetCliLine } from "lib/controlCenter/registry";
import { CONTROL_CENTER_FILESYNC_TOUCH } from "lib/controlCenter/syncStamp";
import { TRAVEL_CITY_ORDER } from "lib/controlCenter/worldConstants";
import { frag, h, hk, hx, type InlineStyle } from "lib/experiments/reactUi/h";
import type { UiNode } from "lib/experiments/reactUi/uiNode";
import { capabilityLimitationsLine, formatCapabilitiesHint } from "lib/gameCapabilities";
import type { FunctionComponent, ChangeEvent as ReactChangeEvent, MouseEvent as ReactMouseEvent, Ref } from "react";

const C = {
  bg: "#0b1220",
  card: "rgba(20,28,48,0.92)",
  border: "rgba(94,231,255,0.35)",
  hi: "#7af7a7",
  acc: "#5ee7ff",
  warn: "#ffb347",
  hot: "#ff6ad5",
  dim: "rgba(200,210,230,0.72)",
};

const CLOUD_TARGET_SELECT_GB: number[] = (() => {
  const o: number[] = [];
  for (let e = 2; e <= 20; e++) o.push(2 ** e);
  return o;
})();

function formatCloudRamUiLabel(gb: number): string {
  if (!Number.isFinite(gb) || gb <= 0) return "—";
  const g = Math.floor(gb);
  const eb = 1024 * 1024 * 1024;
  const pb = 1024 * 1024;
  const tb = 1024;
  if (g >= eb && g % eb === 0) return `${String(g / eb)} EB`;
  if (g >= pb && g % pb === 0) return `${String(g / pb)} PB`;
  if (g >= tb && g % tb === 0) return `${String(g / tb)} TB`;
  return `${String(g)} GB`;
}

type LayoutTier = "xs" | "sm" | "md" | "lg";

type LayoutProfile = {
  tier: LayoutTier;
  stack: boolean;
  presetMinPx: number;
  presetFlexBasisPx: number;
  presetGapPx: number;
  wrapMaxPx: number;
  mainGapPx: number;
  colFlexLeft: string;
  colFlexRight: string;
  colMinLeft: string;
  colMinRight: string;
  bodyFontPx: number;
  titleFontPx: number;
  procFontPx: number;
};

function sB(style: InlineStyle | undefined, ...children: UiNode[]): UiNode {
  return h("span", { display: "block", ...(style ?? {}) }, ...children);
}

function layoutProfile(vp: number): LayoutProfile {
  const lg: LayoutProfile = {
    tier: "lg",
    stack: false,
    presetMinPx: 118,
    presetFlexBasisPx: 118,
    presetGapPx: 6,
    wrapMaxPx: 1320,
    mainGapPx: 14,
    colFlexLeft: "1 1 300px",
    colFlexRight: "1 1 360px",
    colMinLeft: "260px",
    colMinRight: "280px",
    bodyFontPx: 12,
    titleFontPx: 18,
    procFontPx: 11,
  };
  if (vp <= 0) return lg;
  const wrapMaxPx = Math.min(1320, Math.max(280, vp - 48));
  if (vp < 480) {
    return {
      tier: "xs",
      stack: true,
      presetMinPx: 82,
      presetFlexBasisPx: 82,
      presetGapPx: 4,
      wrapMaxPx,
      mainGapPx: 10,
      colFlexLeft: "1 1 100%",
      colFlexRight: "1 1 100%",
      colMinLeft: "0px",
      colMinRight: "0px",
      bodyFontPx: 11,
      titleFontPx: 15,
      procFontPx: 10,
    };
  }
  if (vp < 640) {
    return {
      tier: "sm",
      stack: true,
      presetMinPx: 96,
      presetFlexBasisPx: 96,
      presetGapPx: 5,
      wrapMaxPx,
      mainGapPx: 12,
      colFlexLeft: "1 1 100%",
      colFlexRight: "1 1 100%",
      colMinLeft: "0px",
      colMinRight: "0px",
      bodyFontPx: 11,
      titleFontPx: 16,
      procFontPx: 10,
    };
  }
  if (vp < 900) {
    return {
      tier: "md",
      stack: false,
      presetMinPx: 104,
      presetFlexBasisPx: 108,
      presetGapPx: 6,
      wrapMaxPx,
      mainGapPx: 14,
      colFlexLeft: "1 1 260px",
      colFlexRight: "1 1 300px",
      colMinLeft: "220px",
      colMinRight: "240px",
      bodyFontPx: 12,
      titleFontPx: 17,
      procFontPx: 11,
    };
  }
  return { ...lg, wrapMaxPx };
}

export type DashboardActions = {
  interactive: boolean;
  onExecPreset: (entry: PresetEntry) => void;
  onKillPid: (pid: number) => void;
  onToggleDaemon: (key: DaemonBoolKey) => void;
  onToggleHackUsesHgw: () => void;
  onSetHgwFleetMode: (mode: "single" | "multi") => void;
  onSetCloudTargetGb: (gb: number) => void;
  onToggleCloudTargetAuto: () => void;
  onWorkStop: () => void;
  onWorkFocusLive: () => void;
  onWorkFocusPref: () => void;
  onSetWorkFactionIdx: (idx: number) => void;
  onSetWorkTypeIdx: (idx: number) => void;
  onStartFactionWork: () => void;
  onSetTravelCityIdx: (idx: number) => void;
  onTravelToTarget: () => void;
  onHacknetStep: () => void;
  onDarkwebBuyNext: () => void;
  onDnetExecScan: () => void;
  onDnetExecCacheList: () => void;
  onDnetExecAuto: () => void;
  onAugBuyRecommended: () => void;
  onAugBuyRow: (augName: string) => void;
  onInstallAugmentations: () => void;
  onToggleAutoInstallAugments: () => void;
  onSetAutoInstallMinStrength: (st: "weak" | "ok" | "strong") => void;
  onSetAutoInstallMinQueued: (q: number) => void;
  onToggleAutoDestroyWd: () => void;
  onSetWdNextBitNode: (n: number) => void;
};

function moneyLine(raw: number): string {
  if (!Number.isFinite(raw)) return String(raw);
  if (raw >= 1e9) return `${(raw / 1e9).toFixed(2)}b`;
  if (raw >= 1e6) return `${(raw / 1e6).toFixed(2)}m`;
  if (raw >= 1e3) return `${(raw / 1e3).toFixed(2)}k`;
  return raw.toFixed(0);
}

function pct(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  return `${Math.min(100, Math.round((100 * part) / whole))}%`;
}

function mkPanelSelect(
  key: string,
  title: string,
  value: string,
  options: Array<{ value: string; label: string }>,
  onPick: (v: string) => void,
  layout: LayoutProfile,
  fs: number,
  interactive: boolean,
  tip: PanelTipHandlers,
): UiNode {
  const tprops = panelTipProps(tip, title);
  const selStyle: InlineStyle = {
    marginTop: "2px",
    padding: layout.tier === "xs" ? "5px 8px" : "6px 10px",
    borderRadius: "8px",
    border: "1px solid rgba(90,110,140,0.55)",
    background: "#141b28",
    color: C.acc,
    fontSize: `${fs}px`,
    fontWeight: 700,
    fontFamily: "monospace",
    minWidth: "90px",
    maxWidth: "min(100%, 320px)",
    cursor: interactive ? "pointer" : "default",
  };
  const roLabel = options.find((o) => o.value === value)?.label ?? value;
  if (options.length === 0) {
    return hk("span", `${key}-empty`, { ...selStyle, color: C.dim }, "—");
  }
  if (!interactive) {
    return hx(
      "span",
      { key: `${key}-ro`, ...tprops },
      { display: "inline-flex", alignItems: "center" },
      hk("span", `${key}-sv`, selStyle, roLabel),
    );
  }
  return hx(
    "select",
    {
      key,
      className: `cc-sel-${key}`,
      ...tprops,
      value,
      onMouseDown: (e: ReactMouseEvent<HTMLSelectElement>) => {
        e.stopPropagation();
      },
      onChange: (e: ReactChangeEvent<HTMLSelectElement>) => {
        e.stopPropagation();
        onPick(e.target.value);
      },
    },
    {
      margin: 0,
      font: "inherit",
      lineHeight: 1.45,
      ...selStyle,
    },
    ...options.map((o) => hx("option", { key: `${key}-opt-${o.value}`, value: o.value }, undefined, o.label)),
  );
}

function ramBar(used: number, max: number): UiNode {
  const w = max > 0 ? Math.min(100, (100 * used) / max) : 0;
  return hx(
    "span",
    null,
    {
      display: "block",
      height: "9px",
      borderRadius: "5px",
      background: "#141c2e",
      overflow: "hidden",
      border: `1px solid ${C.border}`,
    },
    hx("span", null, {
      display: "block",
      height: "100%",
      width: `${w}%`,
      background: `linear-gradient(90deg,${C.acc},${C.hot})`,
    }),
  );
}

function thinSkillBar(progress01: number, variant: "hack" | "muted"): UiNode {
  const w = Math.min(100, Math.max(0, progress01 * 100));
  const fill =
    variant === "hack"
      ? `linear-gradient(90deg,${C.hi},${C.acc})`
      : "linear-gradient(90deg,rgba(120,200,255,0.45),rgba(180,190,220,0.35))";
  return hx(
    "span",
    null,
    {
      display: "block",
      height: "5px",
      borderRadius: "3px",
      background: "#141c2e",
      overflow: "hidden",
      border: "1px solid rgba(80,100,140,0.35)",
      marginTop: "2px",
    },
    hx("span", null, {
      display: "block",
      height: "100%",
      width: `${w}%`,
      background: fill,
    }),
  );
}

function cloudSlotsBar(dto: ControlCenterDto, tip: PanelTipHandlers): UiNode {
  const c = dto.daemonMetrics.cloud;
  if (!c.ok) {
    return sB({ fontSize: "10px", color: C.warn, marginTop: "6px", fontFamily: "monospace" }, c.note);
  }
  const { limit, empty, below, okCount, targetGb } = c;
  if (limit <= 0) {
    return sB({ fontSize: "10px", color: C.dim }, "Cloud: limite 0");
  }
  const pOk = (100 * okCount) / limit;
  const pBelow = (100 * below) / limit;
  const pEmpty = (100 * empty) / limit;
  const track = hx(
    "span",
    null,
    {
      display: "flex",
      flexDirection: "row",
      width: "100%",
      height: "10px",
      borderRadius: "5px",
      overflow: "hidden",
      border: `1px solid ${C.border}`,
      background: "#141c2e",
    },
    hx("span", null, {
      display: "block",
      width: `${pOk}%`,
      height: "100%",
      background: `linear-gradient(90deg,${C.hi},${C.acc})`,
    }),
    hx("span", null, {
      display: "block",
      width: `${pBelow}%`,
      height: "100%",
      background: C.warn,
      opacity: 0.88,
    }),
    hx("span", null, {
      display: "block",
      width: `${pEmpty}%`,
      height: "100%",
      background: "rgba(30,38,58,0.95)",
    }),
  );
  const cap = sB(
    {
      fontSize: "10px",
      marginTop: "4px",
      color: C.dim,
      fontFamily: "monospace",
    },
    `${targetGb} GB alvo · ok ${String(okCount)} · abaixo ${String(below)} · vazio ${String(empty)} / ${String(
      limit,
    )} slots`,
  );
  const costLines: UiNode[] = [];
  if (c.nextStepCost != null && c.nextStepDesc) {
    const gapN =
      c.shortfallNext != null && c.shortfallNext > 0
        ? `faltam $${moneyLine(c.shortfallNext)}`
        : "cobre o próximo passo";
    costLines.push(
      sB(
        { fontSize: "10px", marginTop: "4px", color: C.acc, fontFamily: "monospace", lineHeight: 1.45 },
        `Próximo: ${c.nextStepDesc} · $${moneyLine(c.nextStepCost)} · ${gapN} · útil $${moneyLine(c.moneyAvail)} após reserve $${moneyLine(c.reserveUsed)}`,
      ),
    );
  }
  if (c.totalSyncCost != null && c.totalSyncCost > 0) {
    const gapT =
      c.shortfallTotal != null && c.shortfallTotal > 0
        ? `faltam ~$${moneyLine(c.shortfallTotal)} para a soma`
        : "saldo cobre a soma";
    costLines.push(
      sB(
        { fontSize: "10px", marginTop: "2px", color: C.dim, fontFamily: "monospace", lineHeight: 1.45 },
        `Soma até alvo (todos pservs): ~$${moneyLine(c.totalSyncCost)} · ${gapT}`,
      ),
    );
  }
  if (empty === 0 && below === 0 && costLines.length === 0) {
    costLines.push(
      sB({ fontSize: "10px", marginTop: "4px", color: C.hi, fontFamily: "monospace" }, "Todos os slots no alvo."),
    );
  }
  if ((empty > 0 || below > 0) && c.nextStepCost === null && c.totalSyncCost === null) {
    costLines.push(
      sB(
        { fontSize: "10px", marginTop: "4px", color: C.warn, fontFamily: "monospace" },
        "Custos cloud não disponíveis (alvo GB inválido ou API).",
      ),
    );
  }
  return frag(
    headRowHint(
      tip,
      "Cloud (slots pserv)",
      "Barras: ok / abaixo / vazio. Custos usam ns.cloud (como purchaseServers) e reserve do estado do painel.",
      8,
    ),
    track,
    cap,
    ...costLines,
  );
}

function backdoorMetricsVisual(dto: ControlCenterDto, layout: LayoutProfile, tip: PanelTipHandlers): UiNode {
  const b = dto.daemonMetrics.backdoor;
  const fs = Math.max(9, layout.bodyFontPx - 2);
  const denom = Math.max(1, b.importantDiscovered - b.impPurchased);
  const bdPct = b.importantWithBd / denom;
  const q = `Fila autoBackdoor (caminho desde home): ${String(b.queueImportant)} importantes · ${String(b.queueAll)} todos`;
  const counts = `BD em importantes: ${String(b.importantWithBd)}/${String(b.importantDiscovered)} descobertos · lista ${String(b.importantListed)} · alcançáveis ${String(b.importantReachable)} · falta BD (elegível) ${String(b.impNeedBd)}`;
  const blk = `Bloqueios: sem caminho ${String(b.impNoPath)} · sem root ${String(b.impNoRoot)} · skill ${String(b.impLowSkill)} · slot comprado ${String(b.impPurchased)}`;
  return frag(
    headRowHint(
      tip,
      "Backdoor (importantes)",
      "Progresso de backdoor nos hosts importantes da fila autoBackdoor — filas, contagens e bloqueios (snapshot).",
      10,
    ),
    thinSkillBar(bdPct, "muted"),
    sB({ fontSize: `${fs}px`, color: C.dim, lineHeight: 1.45, marginTop: "6px", wordBreak: "break-word" as const }, q),
    sB({ fontSize: `${fs}px`, color: C.dim, lineHeight: 1.45, wordBreak: "break-word" as const }, counts),
    sB({ fontSize: `${fs}px`, color: C.dim, lineHeight: 1.45, wordBreak: "break-word" as const }, blk),
  );
}

function headRowHint(tip: PanelTipHandlers, text: string, hint: string, marginTopPx = 12): UiNode {
  return sB(
    {
      fontWeight: 800,
      fontSize: "14px",
      letterSpacing: "0.04em",
      color: C.acc,
      marginTop: `${marginTopPx}px`,
      marginBottom: "6px",
      borderBottom: `1px solid ${C.border}`,
      paddingBottom: "4px",
    },
    hx("span", panelTipProps(tip, hint), { display: "inline", cursor: "help" }, text),
  );
}

function daemonCategoryHeadingTip(tip: PanelTipHandlers, text: string, hint: string, first: boolean): UiNode {
  return sB(
    {
      fontSize: "11px",
      fontWeight: 800,
      color: C.acc,
      opacity: 0.92,
      marginTop: first ? "2px" : "10px",
      marginBottom: "4px",
      letterSpacing: "0.03em",
    },
    hx("span", panelTipProps(tip, hint), { display: "inline", cursor: "help" }, text),
  );
}

type DaemonRowDef = { key: DaemonBoolKey; label: string; title: string };

type DaemonCategory = { heading: string; headingHint: string; rows: DaemonRowDef[] };

const DAEMON_CATEGORIES: DaemonCategory[] = [
  {
    heading: "Progressão",
    headingHint: "Unlock, compras, utilitários, cloud pserv e backdoor — bloco típico de bootstrap.",
    rows: [
      {
        key: "autoUnlock",
        label: "unlock",
        title: "autoUnlock.js (~18s): portas, crackers e nuke para ganhar root na rede.",
      },
      {
        key: "autoBuy",
        label: "buy",
        title: "autoBuy.js (~90s): TOR, Darkweb, RAM home, bolsa (WSE/TIX/4S), cloud se pserv OFF e alvo>0.",
      },
      {
        key: "autoCloudPserv",
        label: "pserv",
        title: "Só cloud pserv-* (~72s): compra slots vazios e upgrades até o alvo GB. Se ON, o buy não duplica cloud.",
      },
      {
        key: "autoBackdoor",
        label: "backdoor",
        title: "autoBackdoor.js --only-important (~150s, Singularity): backdoor em hosts importantes.",
      },
    ],
  },
  {
    heading: "Hacknet e augs",
    headingHint: "Upgrades de nós Hacknet e compra automática de augmentações (Singularity).",
    rows: [
      {
        key: "autoHacknet",
        label: "hacknet",
        title: "Passos gananciosos de Hacknet (~45s) enquanto fizer sentido.",
      },
      {
        key: "autoAugBuy",
        label: "aug$",
        title: "Comprar augs (~120s, Singularity) conforme rotina aug.",
      },
    ],
  },
  {
    heading: "Trabalho (facção)",
    headingHint:
      "Mesmo interruptor que «auto facção» em Ações: aceita convites pendentes (heurística por augs + preferência), depois reatacha workForFaction quando ocioso (~55s).",
    rows: [
      {
        key: "autoFactionRoutine",
        label: "auto fac",
        title:
          "Ligado: aceita convites pendentes por política; orquestrador chama workForFaction com o par facção+contrato do painel quando !isBusy. Ao ligar o chip: aceita convites e tenta contrato se livre.",
      },
    ],
  },
  {
    heading: "Darknet",
    headingHint: "Varredura dnet (log) e brute assistido (dnet#) com estado em JSON na home.",
    rows: [
      {
        key: "autoDnetScan",
        label: "dnet log",
        title: "dnetScan.js (~180s): varredura / estado darknet.",
      },
      {
        key: "autoDnetBrute",
        label: "dnet#",
        title: "dnetAuto.js (~240s): brute limitado entre hosts (API + navigator).",
      },
    ],
  },
  {
    heading: "IPvGO e facções",
    headingHint: "IPvGO, Bladeburner, gangue, corporação e sleeves quando o save expõe as APIs.",
    rows: [
      {
        key: "autoGoIpv",
        label: "go",
        title: "goIpvAuto.js (~300s): mini-jogo IPvGO quando a API existir.",
      },
      {
        key: "autoBladeburner",
        label: "bb",
        title: "bladeAuto.js (~120s): Bladeburners.",
      },
      {
        key: "autoGang",
        label: "gang",
        title: "gangAuto.js (~120s): gangue.",
      },
      {
        key: "autoCorp",
        label: "corp",
        title: "corpAuto.js (~180s): corporação.",
      },
      {
        key: "autoSleeve",
        label: "slv",
        title: "sleeveAuto.js (~120s): sleeves.",
      },
    ],
  },
];

function workloadSummary(s: DaemonState): string {
  const w = effectiveWorkloadScript(s);
  const hgwExtra = s.autoHack && s.hackUsesHgw && s.hgwFleetMode === "multi" ? " · frota ×2" : "";
  if (s.autoHack && s.hackUsesHgw && s.autoShare) {
    return `Rede: HWGW + share${hgwExtra} (autoShareHwg + heal)`;
  }
  if (s.autoHack && s.hackUsesHgw) {
    return `Rede: HWGW${hgwExtra} (autoBatch + hub) — share off`;
  }
  if (!w) return "Rede: off";
  if (w === "autoMix.js") return "Rede: autoMix (hack + share)";
  if (w === "autoHack.js") return "Rede: autoHack";
  if (w === "autoShare.js") return "Rede: autoShare";
  return `Rede: ${w}`;
}

function rendimentoStrip(
  dto: ControlCenterDto,
  actions: DashboardActions,
  layout: LayoutProfile,
  tip: PanelTipHandlers,
): UiNode {
  const s = dto.daemonState;
  const fs = layout.tier === "xs" ? 9 : 10;
  const chipStyle = (on: boolean): InlineStyle => ({
    padding: layout.tier === "xs" ? "5px 8px" : "6px 10px",
    borderRadius: "8px",
    border: `1px solid ${on ? C.hi : "rgba(90,110,140,0.5)"}`,
    background: on ? "#0f1f14" : "#141b28",
    color: on ? C.hi : C.dim,
    fontSize: `${fs}px`,
    cursor: actions.interactive ? "pointer" : "default",
    fontWeight: 700,
    fontFamily: "monospace",
  });
  const rowWrap: InlineStyle = {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    alignItems: "center",
    marginTop: "6px",
  };
  const subRow = (label: string, accent: string): UiNode =>
    sB(
      {
        fontSize: "10px",
        fontWeight: 800,
        color: accent,
        marginTop: "10px",
        letterSpacing: "0.04em",
        borderLeft: `3px solid ${accent}`,
        paddingLeft: "8px",
      },
      label,
    );

  const mkBoolChip = (key: DaemonBoolKey, label: string, title: string): UiNode => {
    const on = s[key];
    const chipLabel = `${label} ${on ? "ON" : "off"}`;
    const tprops = panelTipProps(tip, title);
    if (!actions.interactive) {
      return hx(
        "span",
        { key: `rm-ro-${key}`, ...tprops },
        { display: "inline-flex", alignItems: "center" },
        hk("span", `rm-b-${key}`, chipStyle(on), chipLabel),
      );
    }
    return hx(
      "button",
      {
        key: `rm-${key}`,
        type: "button",
        className: `cc-rend-daemon-${key}`,
        "data-cc-daemon": key,
        ...tprops,
        onClick: (e: ReactMouseEvent) => {
          e.stopPropagation();
          actions.onToggleDaemon(key);
        },
      },
      {
        display: "inline-flex",
        alignItems: "center",
        margin: 0,
        font: "inherit",
        textAlign: "start",
        lineHeight: 1.45,
        appearance: "none",
        WebkitAppearance: "none",
        cursor: "pointer",
        ...chipStyle(on),
      },
      chipLabel,
    );
  };

  const hgwOn = s.hackUsesHgw && s.autoHack;
  const hgwLabel = `hwgw ${hgwOn ? "ON" : "off"}`;
  const hgwTitle =
    "Estratégia HWGW: com hack ON substitui basicHack/autoHack por autoBatch + hub/hgwRunner. Opcional: 2 alvos (frota partida).";
  const hgwTip = panelTipProps(tip, hgwTitle);
  const hgwChip = actions.interactive
    ? hx(
        "button",
        {
          key: "rm-hwgw",
          type: "button",
          className: "cc-rend-hwgw",
          ...hgwTip,
          onClick: (e: ReactMouseEvent) => {
            e.stopPropagation();
            actions.onToggleHackUsesHgw();
          },
        },
        {
          display: "inline-flex",
          alignItems: "center",
          margin: 0,
          font: "inherit",
          textAlign: "start",
          lineHeight: 1.45,
          appearance: "none",
          WebkitAppearance: "none",
          cursor: "pointer",
          ...chipStyle(hgwOn),
        },
        hgwLabel,
      )
    : hx(
        "span",
        { key: "rmw-hwgw", ...hgwTip },
        { display: "inline-flex" },
        hk("span", "rm-ro-hwgw", chipStyle(hgwOn), hgwLabel),
      );

  const fleetTitle =
    "frota ×1: um hub/hgwRunner usa toda a frota num único alvo. frota ×2: dois hub/hgwRunner na home (metade da frota cada) com dois alvos diferentes — a rede precisa de vários hosts com RAM e de um 2.º alvo válido; se não der, o autoBatch fica só com 1 alvo. Guardado em control_center_state.json na home (espelhado se o painel corre fora da home).";
  const fleetSelect = mkPanelSelect(
    "hgw-fleet",
    fleetTitle,
    s.hgwFleetMode,
    [
      { value: "single", label: "frota ×1" },
      { value: "multi", label: "frota ×2" },
    ],
    (v) => {
      if (v === "single" || v === "multi") actions.onSetHgwFleetMode(v);
    },
    layout,
    fs,
    actions.interactive,
    tip,
  );

  return h(
    "span",
    { display: "block", width: "100%", marginBottom: "8px" },
    headRowHint(
      tip,
      "Rendimento",
      "Coluna 1: daemons de farming. Coluna 2: estratégia HWGW (independente visualmente; hwgw só altera o núcleo com hack ON).",
      10,
    ),
    subRow("Farming na rede", C.acc),
    h(
      "span",
      { ...rowWrap, marginTop: "4px" },
      mkBoolChip("autoHack", "hack", "autoHack / autoMix ou núcleo HWGW quando hwgw ON."),
      mkBoolChip("autoShare", "share", "autoShare / autoMix ou autoShareHwg com HWGW; share não mata hub/*."),
    ),
    subRow("Estratégia HWGW", C.hot),
    h(
      "span",
      {
        ...rowWrap,
        marginTop: "4px",
        padding: "6px 8px",
        background: "rgba(255,106,213,0.07)",
        borderRadius: "8px",
        border: `1px solid rgba(255,106,213,0.35)`,
      },
      hgwChip,
      fleetSelect,
    ),
  );
}

function capabilitiesBlock(dto: ControlCenterDto, layout: LayoutProfile, tip: PanelTipHandlers): UiNode {
  const fs = Math.max(9, layout.bodyFontPx - 2);
  const lim = capabilityLimitationsLine(dto.capabilities);
  return frag(
    headRowHint(
      tip,
      "Dependências (unlock)",
      "Quais APIs e conteúdos o save expõe (Singularity, dnet, IPvGO, etc.). O painel e os botões respeitam isso.",
      10,
    ),
    sB(
      { fontSize: `${fs}px`, color: C.dim, fontFamily: "monospace", lineHeight: 1.45 },
      formatCapabilitiesHint(dto.capabilities),
    ),
    lim
      ? sB(
          {
            fontSize: `${Math.max(8, fs - 1)}px`,
            color: C.warn,
            marginTop: "4px",
            lineHeight: 1.45,
            wordBreak: "break-word" as const,
          },
          lim,
        )
      : sB(
          { fontSize: `${Math.max(8, fs - 1)}px`, color: C.hi, marginTop: "4px", opacity: 0.85 },
          "Leituras do painel alinhadas ao que está desbloqueado.",
        ),
  );
}

function autoBuyPreviewBlock(dto: ControlCenterDto, layout: LayoutProfile, tip: PanelTipHandlers): UiNode {
  const fs = Math.max(9, layout.bodyFontPx - 2);
  const p = dto.autoBuyPreview;
  const rows = p.rows.map((r, i) => {
    const col =
      r.status === "done"
        ? C.hi
        : r.status === "ready"
          ? C.acc
          : r.status === "short"
            ? C.warn
            : r.status === "blocked"
              ? C.dim
              : C.dim;
    return hk(
      "span",
      `abp-${String(i)}`,
      {
        display: "block",
        fontSize: `${fs}px`,
        color: col,
        lineHeight: 1.45,
        fontFamily: "monospace",
        wordBreak: "break-word" as const,
      },
      `${r.label}: ${r.text}`,
    );
  });
  return frag(
    headRowHint(
      tip,
      "Fila autoBuy (preview)",
      "TOR → Darkweb (mais barato, ex. Formulas quando for o da vez) → RAM home → bolsa (WSE, TIX, 4S UI, 4S TIX) → cloud se alvo>0 e pserv off no daemon. Usa a reserva do estado do painel.",
      12,
    ),
    sB(
      { fontSize: `${fs}px`, color: C.acc, marginBottom: "4px", fontFamily: "monospace", lineHeight: 1.45 },
      p.headline,
    ),
    ...rows,
  );
}

function daemonMetricsBlock(dto: ControlCenterDto, layout: LayoutProfile, tip: PanelTipHandlers): UiNode {
  const fs = Math.max(9, layout.bodyFontPx - 2);
  const rows = dto.daemonMetrics.lines.map((line, i) =>
    hk(
      "span",
      `dmx-${String(i)}`,
      {
        display: "block",
        fontSize: `${fs}px`,
        color: C.dim,
        lineHeight: 1.5,
        wordBreak: "break-word" as const,
      },
      line,
    ),
  );
  return frag(
    headRowHint(
      tip,
      "Métricas (snapshot)",
      "Números e barras só leitura (cloud, backdoor, progresso de aug/BN). Ações ficam nos blocos Daemons e Mundo.",
      14,
    ),
    capabilitiesBlock(dto, layout, tip),
    autoBuyPreviewBlock(dto, layout, tip),
    cloudSlotsBar(dto, tip),
    backdoorMetricsVisual(dto, layout, tip),
    progressMetricsBlock(dto, layout, tip),
    h("span", { display: "flex", flexDirection: "column", gap: "3px", marginTop: "8px" }, ...rows),
  );
}

function progressMetricsBlock(dto: ControlCenterDto, layout: LayoutProfile, tip: PanelTipHandlers): UiNode {
  const fs = Math.max(9, layout.bodyFontPx - 2);
  const a = dto.augResetProgress;
  const b = dto.bnEndProgress;
  const augBody = a.available
    ? frag(
        thinSkillBar(a.repPct, "hack"),
        sB(
          {
            fontSize: `${fs}px`,
            color: C.dim,
            marginTop: "4px",
            fontFamily: "monospace",
            lineHeight: 1.45,
          },
          `rep ${repUiShort(a.repHave)}/${repUiShort(a.repNeed)} (${(100 * a.repPct).toFixed(0)}%) · ETA ${fmtEtaHuman(a.repEtaSec)}`,
        ),
        thinSkillBar(a.moneyPct, "muted"),
        sB(
          {
            fontSize: `${fs}px`,
            color: C.dim,
            marginTop: "4px",
            fontFamily: "monospace",
          },
          `dinheiro ${(100 * a.moneyPct).toFixed(0)}% · gargalo ~${(100 * a.bottleneckPct).toFixed(0)}%`,
        ),
        sB(
          { fontSize: `${fs}px`, color: C.warn, marginTop: "4px", lineHeight: 1.45, wordBreak: "break-word" as const },
          a.summary,
        ),
      )
    : sB({ fontSize: `${fs}px`, color: C.dim, marginTop: "4px", lineHeight: 1.45 }, a.summary);
  const bnBody = b.available
    ? frag(
        thinSkillBar(b.hackPct, "hack"),
        sB(
          {
            fontSize: `${fs}px`,
            color: C.dim,
            marginTop: "4px",
            fontFamily: "monospace",
            lineHeight: 1.45,
          },
          `nível ${String(b.hackLevel)}/${String(b.needHack)} · ETA hack (exp) ${fmtEtaHuman(b.hackEtaSec)}`,
        ),
        sB(
          {
            fontSize: `${fs}px`,
            color: C.warn,
            marginTop: "4px",
            lineHeight: 1.45,
            wordBreak: "break-word" as const,
          },
          b.summary,
        ),
      )
    : sB({ fontSize: `${fs}px`, color: C.dim, marginTop: "4px", lineHeight: 1.45 }, b.summary);
  return frag(
    headRowHint(
      tip,
      "Progresso (est.)",
      "Barras estimadas para próximo aug recomendado e para fim de BN (w0r1d_d43m0n); baseadas em rep/dinheiro/hack exp.",
      12,
    ),
    hx(
      "span",
      panelTipProps(tip, "Próximo aug da heurística atual: rep, dinheiro e texto de gargalo."),
      { display: "block", fontWeight: 700, fontSize: "11px", color: C.hi, marginTop: "8px" },
      "Próximo aug (recomendado)",
    ),
    augBody,
    hx(
      "span",
      panelTipProps(tip, "Meta BN1: nível de hack necessário vs seu nível; ETA por experiência de hack."),
      { display: "block", fontWeight: 700, fontSize: "11px", color: C.hi, marginTop: "10px" },
      "Fim BN (w0r1d_d43m0n)",
    ),
    bnBody,
  );
}

function fleetBlock(dto: ControlCenterDto, tip: PanelTipHandlers): UiNode {
  const u = dto.fleetRamUsed;
  const m = dto.fleetRamMax;
  return frag(
    headRowHint(
      tip,
      "RAM total (rooted, RAM > 0)",
      "Soma da RAM de todos os servidores com root e com RAM > 0; barra e texto são só leitura.",
      8,
    ),
    ramBar(u, m),
    sB(
      {
        fontSize: "11px",
        marginTop: "4px",
        color: C.dim,
        fontFamily: "monospace",
      },
      `${u.toFixed(1)} / ${m.toFixed(1)} GB (${pct(u, m)}) · ${String(dto.fleetHostCount)} hosts`,
    ),
  );
}

function sparkPolylinePoints(vals: readonly number[], w: number, h: number): string {
  const n = vals.length;
  if (n < 2) return "";
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return "";
  if (hi <= lo) {
    lo -= 1;
    hi += 1;
  }
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * w;
    const vi = vals[i];
    if (vi === undefined) continue;
    const v = (vi - lo) / (hi - lo);
    const yh = h - Math.min(1, Math.max(0, v)) * h;
    pts.push(`${x.toFixed(2)},${yh.toFixed(2)}`);
  }
  return pts.join(" ");
}

const SPARK_BLOCKS = "▁▂▃▄▅▆▇█";

function sparkTextBar(vals: readonly number[], width: number): string {
  const n = vals.length;
  if (n < 2 || width < 2) return "";
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return "";
  if (hi <= lo) {
    lo -= 1;
    hi += 1;
  }
  let s = "";
  for (let c = 0; c < width; c++) {
    const i = Math.min(n - 1, Math.max(0, Math.round((c / (width - 1)) * (n - 1))));
    const vi = vals[i];
    if (vi === undefined) continue;
    const t = (vi - lo) / (hi - lo);
    const idx = Math.min(SPARK_BLOCKS.length - 1, Math.max(0, Math.floor(t * SPARK_BLOCKS.length)));
    s += SPARK_BLOCKS[idx] ?? " ";
  }
  return s;
}

function trendStrip(dto: ControlCenterDto, layout: LayoutProfile, tip: PanelTipHandlers): UiNode {
  const wrapTrend = (inner: UiNode): UiNode =>
    hx(
      "span",
      null,
      {
        display: "block",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        overflow: "hidden",
        marginBottom: "12px",
        padding: "10px 10px 8px",
        borderRadius: "10px",
        border: `1px solid ${C.border}`,
        background: "rgba(12,18,32,0.72)",
      },
      inner,
    );

  const tr = dto.trend;
  const twoCol = layout.tier === "lg" || layout.tier === "md";
  const innerW = Math.max(120, layout.wrapMaxPx - 88);
  const chartW = twoCol ? Math.min(360, Math.max(140, Math.floor(innerW / 2) - 20)) : Math.min(340, innerW);
  const chartH = layout.tier === "xs" ? 26 : 30;
  const mkLine = (label: string, vals: readonly number[], color: string, help: string): UiNode => {
    const pts = sparkPolylinePoints(vals, chartW, chartH);
    const barCols = Math.min(44, Math.max(12, Math.floor(chartW / 7)));
    const bar = sparkTextBar(vals, barCols);
    const trace = pts
      ? hx(
          "polyline",
          { fill: "none", stroke: color, strokeWidth: 1.25, points: pts, vectorEffect: "non-scaling-stroke" },
          undefined,
        )
      : null;
    const boxStyle: InlineStyle = twoCol
      ? {
          display: "flex",
          flexDirection: "column",
          boxSizing: "border-box",
          flex: "1 1 200px",
          minWidth: 0,
          width: "calc(50% - 6px)",
          maxWidth: "calc(50% - 6px)",
          marginTop: "0",
          paddingBottom: "6px",
        }
      : {
          display: "block",
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          boxSizing: "border-box",
          marginTop: "6px",
          paddingBottom: "4px",
        };
    return h(
      "span",
      boxStyle,
      hx(
        "span",
        panelTipProps(tip, help),
        {
          display: "block",
          fontSize: "9px",
          color: C.dim,
          fontWeight: 700,
          marginBottom: "4px",
          lineHeight: 1.35,
          wordBreak: "break-word",
        },
        label,
      ),
      hx(
        "span",
        null,
        {
          display: "block",
          width: "100%",
          maxWidth: "100%",
          overflow: "hidden",
          borderRadius: "4px",
          lineHeight: 0,
        },
        hx(
          "svg",
          {
            viewBox: `0 0 ${String(chartW)} ${String(chartH)}`,
            preserveAspectRatio: "none",
            width: "100%",
            height: chartH,
            role: "img",
            overflow: "hidden",
          },
          { display: "block", maxHeight: chartH },
          hx(
            "rect",
            {
              x: 0,
              y: 0,
              width: chartW,
              height: chartH,
              fill: "#141c2e",
              stroke: C.border,
              strokeWidth: 0.45,
            },
            undefined,
          ),
          trace ?? frag(),
        ),
      ),
      bar
        ? hx(
            "span",
            null,
            {
              display: "block",
              fontSize: "11px",
              lineHeight: 1.2,
              fontFamily: "monospace",
              color,
              marginTop: "4px",
              letterSpacing: "-0.04em",
              overflow: "hidden",
              maxWidth: "100%",
              wordBreak: "break-all",
            },
            bar,
          )
        : frag(),
    );
  };
  if (tr.points < 2) {
    return wrapTrend(
      frag(
        headRowHint(
          tip,
          "Tendência",
          "Amostras nos ticks do painel → control_center_trend.json no host do script. Métricas: $, hack, XP hack, hacknet, RAM rede, rep, roots.",
          8,
        ),
        sB(
          { fontSize: "10px", color: C.dim, marginTop: "4px", lineHeight: 1.45 },
          "Sem séries ainda: precisa de 2 amostras (~2× o intervalo do painel; padrão --interval 3000 → ~6s aberto). O histórico mantém-se em memória na sessão mesmo se gravar JSON falhar.",
        ),
      ),
    );
  }
  const hackPct = tr.hackProgress.map((x) => x * 100);
  const rateBits: string[] = [];
  if (tr.moneyPerSec != null && Number.isFinite(tr.moneyPerSec)) {
    rateBits.push(`último Δ ~$${moneyLine(tr.moneyPerSec)}/s`);
  }
  if (tr.moneyPerSecWindow != null && Number.isFinite(tr.moneyPerSecWindow)) {
    rateBits.push(`janela ~$${moneyLine(tr.moneyPerSecWindow)}/s`);
  }
  const mps =
    rateBits.length > 0 ? `${rateBits.join(" · ")} · ${String(tr.points)} pts` : `Amostras: ${String(tr.points)}`;
  const gridStyle: InlineStyle = twoCol
    ? {
        display: "flex",
        flexWrap: "wrap",
        gap: "10px 10px",
        marginTop: "8px",
        alignItems: "stretch",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        overflow: "hidden",
      }
    : {
        display: "block",
        marginTop: "6px",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        overflow: "hidden",
      };
  return wrapTrend(
    frag(
      headRowHint(
        tip,
        "Tendência",
        "Sparklines por tick do painel: dinheiro, skills, hacknet, RAM agregada com root, reputação na facção no trabalho atual, contagem de servidores com root.",
        8,
      ),
      sB({ fontSize: "10px", color: C.acc, marginTop: "4px", fontFamily: "monospace" }, mps),
      hx(
        "span",
        null,
        gridStyle,
        mkLine("$", tr.money, C.hi, "Dinheiro do jogador."),
        mkLine("hack nível", tr.hackLevel, C.acc, "Nível da skill hacking."),
        mkLine("hack % nível", hackPct, C.hot, "Progresso 0–100% dentro do nível atual."),
        mkLine("XP hack", tr.hackingExp, "#9bdcff", "Experiência acumulada de hacking (escala grande)."),
        mkLine("hacknet $/s", tr.hacknetProduction, C.warn, "Soma da produção em $/s dos nós hacknet."),
        mkLine(
          "RAM rede (root)",
          tr.fleetRamUsed,
          "#c4a7ff",
          "GB usados em soma dos hosts com root (mesma base da barra acima).",
        ),
        mkLine("roots", tr.rootedCount, "#7ee0c7", "Quantidade de servidores com acesso root."),
        mkLine("rep facção", tr.factionRep, "#ff9f7a", "Reputação na facção do trabalho atual (0 se vazio)."),
      ),
    ),
  );
}

type CcDaemonStripProps = {
  dto: ControlCenterDto;
  actions: DashboardActions;
  layout: LayoutProfile;
  tip: PanelTipHandlers;
};

function CcDaemonStrip(props: CcDaemonStripProps) {
  const { dto, actions, layout, tip } = props;
  const s = dto.daemonState;
  const fs = layout.tier === "xs" ? 9 : 10;
  const chipStyle = (on: boolean): InlineStyle => ({
    padding: layout.tier === "xs" ? "5px 8px" : "6px 10px",
    borderRadius: "8px",
    border: `1px solid ${on ? C.hi : "rgba(90,110,140,0.5)"}`,
    background: on ? "#0f1f14" : "#141b28",
    color: on ? C.hi : C.dim,
    fontSize: `${fs}px`,
    cursor: actions.interactive ? "pointer" : "default",
    fontWeight: 700,
    fontFamily: "monospace",
  });

  const rowWrap: InlineStyle = {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    alignItems: "center",
    marginTop: "6px",
  };

  const mkChip = (row: DaemonRowDef): UiNode => {
    const on = s[row.key];
    const label = `${row.label} ${on ? "ON" : "off"}`;
    const tprops = panelTipProps(tip, row.title);
    if (!actions.interactive) {
      return hx(
        "span",
        { key: `dmw-ro-${row.key}`, ...tprops },
        { display: "inline-flex", alignItems: "center" },
        hk("span", `dm-ro-${row.key}`, chipStyle(on), label),
      );
    }
    return hx(
      "button",
      {
        key: `dm-${row.key}`,
        type: "button",
        className: `cc-daemon-chip cc-daemon-${row.key}`,
        "data-cc-daemon": row.key,
        ...tprops,
        onClick: (e: ReactMouseEvent) => {
          e.stopPropagation();
          actions.onToggleDaemon(row.key);
        },
      },
      {
        display: "inline-flex",
        alignItems: "center",
        margin: 0,
        font: "inherit",
        textAlign: "start",
        lineHeight: 1.45,
        appearance: "none",
        WebkitAppearance: "none",
        ...chipStyle(on),
      },
      label,
    );
  };

  const categoryBlocks = DAEMON_CATEGORIES.map((cat, ci) =>
    h(
      "span",
      { display: "block", width: "100%" },
      daemonCategoryHeadingTip(tip, cat.heading, cat.headingHint, ci === 0),
      h("span", rowWrap, ...cat.rows.map((row) => mkChip(row))),
    ),
  );

  const cloudSelectTitle =
    "Alvo em RAM cloud (múltiplos de 1024: TB/PB no rótulo; valor interno em GB). pserv ON → sync; OFF → autoBuy pode usar --cloud-ram. Menu manual desliga alvo auto.";
  const cloudSelProps = panelTipProps(tip, cloudSelectTitle);
  const cloudSelectStyle: InlineStyle = {
    marginTop: "2px",
    padding: layout.tier === "xs" ? "5px 8px" : "6px 10px",
    borderRadius: "8px",
    border: "1px solid rgba(90,110,140,0.55)",
    background: "#141b28",
    color: C.acc,
    fontSize: `${fs}px`,
    fontWeight: 700,
    fontFamily: "monospace",
    minWidth: "132px",
    cursor: actions.interactive ? "pointer" : "default",
  };
  const cloudSelValue = String(
    CLOUD_TARGET_SELECT_GB.includes(s.cloudTargetGb) ? s.cloudTargetGb : CLOUD_TARGET_SELECT_GB[0],
  );
  const cloudOptions = CLOUD_TARGET_SELECT_GB.map((gb) =>
    hx("option", { key: `ct-${String(gb)}`, value: String(gb) }, undefined, formatCloudRamUiLabel(gb)),
  );
  const cloudControl = actions.interactive
    ? hx(
        "select",
        {
          key: `dm-cloudsel-${CONTROL_CENTER_FILESYNC_TOUCH}`,
          className: "cc-cloud-target",
          "data-cc-cloud": "1",
          ...cloudSelProps,
          value: cloudSelValue,
          onMouseDown: (e: ReactMouseEvent<HTMLSelectElement>) => {
            e.stopPropagation();
          },
          onChange: (e: ReactChangeEvent<HTMLSelectElement>) => {
            e.stopPropagation();
            const v = Number(e.target.value);
            if (Number.isFinite(v)) actions.onSetCloudTargetGb(v);
          },
        },
        {
          margin: 0,
          font: "inherit",
          lineHeight: 1.45,
          ...cloudSelectStyle,
        },
        ...cloudOptions,
      )
    : hx(
        "span",
        { key: "dmw-cloudsel-ro", ...cloudSelProps },
        { display: "inline-flex" },
        hk("span", "cloudsel-ro", cloudSelectStyle, `alvo cloud ${formatCloudRamUiLabel(Number(cloudSelValue))}`),
      );

  const cloudAutoOn = s.cloudTargetAuto;
  const cloudAutoTip =
    "Alvo automático: a cada tick do orquestrador aumenta o GB quando (dinheiro − reserva do painel) ≥ 1,5× o custo de um pserv novo nesse tier; não baixa o valor abaixo do maior RAM já existente na frota nem abaixo do alvo atual. Escolher manualmente no menu desliga este modo.";
  const cloudAutoControl = actions.interactive
    ? hx(
        "button",
        {
          key: "dm-cloud-auto",
          type: "button",
          className: "cc-cloud-target-auto",
          "data-cc-cloud-auto": "1",
          ...panelTipProps(tip, cloudAutoTip),
          onClick: (e: ReactMouseEvent) => {
            e.stopPropagation();
            actions.onToggleCloudTargetAuto();
          },
        },
        {
          display: "inline-flex",
          alignItems: "center",
          margin: 0,
          marginTop: "2px",
          font: "inherit",
          textAlign: "start",
          lineHeight: 1.45,
          appearance: "none",
          WebkitAppearance: "none",
          ...chipStyle(cloudAutoOn),
        },
        `alvo auto ${cloudAutoOn ? "ON" : "off"}`,
      )
    : hx(
        "span",
        { key: "dmw-cloud-auto-ro", ...panelTipProps(tip, cloudAutoTip) },
        { display: "inline-flex", alignItems: "center" },
        hk(
          "span",
          "cloud-auto-ro",
          { display: "inline-flex", alignItems: "center", marginTop: "2px", ...chipStyle(cloudAutoOn) },
          `alvo auto ${cloudAutoOn ? "ON" : "off"}`,
        ),
      );

  const cloudRow = h(
    "span",
    { display: "block", width: "100%", marginTop: "8px" },
    daemonCategoryHeadingTip(
      tip,
      "Alvo cloud (pserv / buy)",
      "GB alvo para sync / autoBuy. Reserva do painel protege liquidez. Botão «alvo auto» sobe o tier conforme o caixa (margem 1,5×); não desce sozinho.",
      false,
    ),
    h("span", rowWrap, cloudControl, cloudAutoControl),
  );

  const workloadRow = hx(
    "span",
    panelTipProps(tip, "Leitura: combinação hack / HWGW / share e script de workload correspondente."),
    {
      display: "block",
      fontSize: "10px",
      opacity: 0.9,
      marginTop: "6px",
      color: C.acc,
      fontWeight: 700,
      fontFamily: "monospace",
    },
    workloadSummary(s),
  );

  const hintMs = `hn ~${Math.round(DAEMON_TICK_MS.autoHacknet / 1000)}s · aug$ ~${Math.round(DAEMON_TICK_MS.autoAugBuy / 1000)}s · inst ~${Math.round(DAEMON_TICK_MS.autoInstallAugments / 1000)}s · WD ~${Math.round(DAEMON_TICK_MS.autoDestroyWd / 1000)}s · pserv ~${Math.round(DAEMON_TICK_MS.autoCloudPserv / 1000)}s · dnet log ~${Math.round(DAEMON_TICK_MS.autoDnetScan / 1000)}s · dnet# ~${Math.round(DAEMON_TICK_MS.autoDnetBrute / 1000)}s · HWGW heal ~${Math.round(DAEMON_TICK_MS.hackHgw / 1000)}s · go ~${Math.round(DAEMON_TICK_MS.autoGoIpv / 1000)}s · bb/gang/slv ~${Math.round(DAEMON_TICK_MS.autoBladeburner / 1000)}s · corp ~${Math.round(DAEMON_TICK_MS.autoCorp / 1000)}s`;
  const hint = hx(
    "span",
    panelTipProps(
      tip,
      "Intervalos aproximados entre disparos dos scripts de cada daemon (não edita por aqui). pserv ON → buy sem cloud.",
    ),
    {
      display: "block",
      fontSize: "10px",
      opacity: 0.68,
      marginTop: "8px",
      color: C.dim,
      fontFamily: "monospace",
    },
    `${hintMs} pserv ON → buy sem cloud (sem duplicar). HWGW: estratégia no bloco Rendimento (~${Math.round(DAEMON_TICK_MS.hackHgw / 1000)}s heal na home).`,
  );

  const glanceWrap: InlineStyle = {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    marginTop: "10px",
    fontSize: "10px",
    color: C.dim,
    fontFamily: "monospace",
    lineHeight: 1.5,
    wordBreak: "break-word" as const,
  };

  return h(
    "span",
    {
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      position: "relative" as const,
      zIndex: 2,
    },
    headRowHint(
      tip,
      "Daemons (unlock · hacknet · dnet · facções)",
      "Chips abaixo: rotinas gerais. Rendimento (hack/HWGW/share) fica no bloco acima.",
      10,
    ),
    frag(...categoryBlocks),
    cloudRow,
    workloadRow,
    hint,
    hx(
      "span",
      panelTipProps(tip, "Resumo só leitura: hacknet, darkweb, darknet, APIs de facções e fila de augs."),
      glanceWrap,
      hk("span", "gl-hn", {}, formatHacknetGlanceLine(dto.hacknet)),
      hk("span", "gl-dw", {}, `Darkweb: ${dto.darkweb.note}`),
      hk(
        "span",
        "gl-dn",
        {},
        dto.dnet.ok
          ? `DNet ·${dto.dnet.scriptHost}· viz ${String(dto.dnet.neighbors.length)} sess ${dto.dnet.localHasSession ? "sim" : "não"} cha ${String(dto.dnet.playerCha)} · .cache ${String(dto.dnet.cacheFiles.length)}${dto.dnet.autoBruteLastSummary ? ` · ⟲ ${dto.dnet.autoBruteLastSummary.slice(0, 72)}` : ""}`
          : `DNet: ${dto.dnet.note}`,
      ),
      hk(
        "span",
        "gl-go",
        {},
        `IPvGO: ${dto.capabilities.goApi ? "api" : "—"} · BB ${dto.capabilities.bladeburnerApi ? "ok" : "—"} · gang ${dto.capabilities.gangApi ? "ok" : "—"} · corp ${dto.capabilities.corpApi ? "ok" : "—"} · slv ${dto.capabilities.sleeveApi ? "ok" : "—"}`,
      ),
      hk(
        "span",
        "gl-aug",
        {},
        `Augs (loja ${dto.augShop.faction ?? "—"}): fila ${String(dto.augShop.purchasedQueued)} · inst ${String(dto.augShop.installedCount)}`,
      ),
      hk("span", "gl-augp", {}, dto.augResetProgress.summary),
    ),
  );
}

function daemonsStrip(
  dto: ControlCenterDto,
  actions: DashboardActions,
  layout: LayoutProfile,
  tip: PanelTipHandlers,
): UiNode {
  const Strip = CcDaemonStrip as unknown as FunctionComponent<CcDaemonStripProps>;
  return React.createElement(Strip, { dto, actions, layout, tip }) as UiNode;
}

function repUiShort(n: number): string {
  if (!Number.isFinite(n)) return "?";
  if (n >= 1e6) return `${(n / 1e6).toFixed(3)}m`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(3)}k`;
  return n.toFixed(2);
}

function workTypeIdxLabel(w: ControlCenterDto["workUi"]): string {
  if (w.workTypePickTotal <= 0) return "0 tipos";
  return `${String(w.workTypePickIdx + 1)}/${String(w.workTypePickTotal)} tipos`;
}

function workStrip(
  dto: ControlCenterDto,
  actions: DashboardActions,
  layout: LayoutProfile,
  tip: PanelTipHandlers,
): UiNode {
  const w = dto.workUi;
  const fs = layout.tier === "xs" ? 9 : 10;
  const rowWrap: InlineStyle = {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    alignItems: "center",
    marginTop: "8px",
  };
  const baseChip: InlineStyle = {
    padding: layout.tier === "xs" ? "5px 8px" : "6px 10px",
    borderRadius: "8px",
    border: "1px solid rgba(90,110,140,0.55)",
    background: "#141b28",
    color: C.dim,
    fontSize: `${fs}px`,
    fontWeight: 700,
    fontFamily: "monospace",
  };
  const focusChip: InlineStyle = {
    ...baseChip,
    border: `1px solid ${w.isFocused ? C.hi : "rgba(90,110,140,0.5)"}`,
    background: w.isFocused ? "#0f1f14" : "#141b28",
    color: w.isFocused ? C.hi : C.dim,
  };
  const prefChip: InlineStyle = {
    ...baseChip,
    border: `1px solid ${w.workFocusPref ? C.acc : "rgba(90,110,140,0.5)"}`,
    color: w.workFocusPref ? C.acc : C.dim,
  };
  const autoChip: InlineStyle = {
    ...baseChip,
    border: `1px solid ${w.autoFactionRoutine ? C.hi : "rgba(90,110,140,0.5)"}`,
    background: w.autoFactionRoutine ? "#0f1f14" : "#141b28",
    color: w.autoFactionRoutine ? C.hi : C.dim,
  };

  const mkBtn = (key: string, label: string, style: InlineStyle, fn: () => void, help: string): UiNode => {
    const t = panelTipProps(tip, help);
    return actions.interactive
      ? hx(
          "button",
          {
            key,
            type: "button",
            className: `cc-work-${key}`,
            ...t,
            onClick: (e: ReactMouseEvent) => {
              e.stopPropagation();
              fn();
            },
          },
          {
            display: "inline-flex",
            alignItems: "center",
            margin: 0,
            font: "inherit",
            textAlign: "start",
            lineHeight: 1.45,
            appearance: "none",
            WebkitAppearance: "none",
            cursor: "pointer",
            ...style,
          },
          label,
        )
      : hx("span", { key: `wro-w-${key}`, ...t }, { display: "inline-flex" }, hk("span", `wr-${key}`, style, label));
  };

  const detailParts: string[] = [w.detailLine];
  if (w.factionRep != null) detailParts.push(`rep ${repUiShort(w.factionRep)}`);
  if (w.repPerSec != null) detailParts.push(`${w.repPerSec.toFixed(3)} rep/s (est.)`);

  const pickLine = w.singularityOk
    ? `Alvo painel: ${w.pickedFaction ?? "—"} · contrato ${w.pickedWorkType ?? "—"} (${String(
        w.factionPickIdx + 1,
      )}/${String(w.factionPickTotal)} fac · ${workTypeIdxLabel(w)})`
    : "Singularity API não disponível neste save.";

  return h(
    "span",
    {
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      position: "relative" as const,
      zIndex: 2,
    },
    headRowHint(
      tip,
      "Trabalho do personagem (facção / contratos)",
      "Parar ação, foco ao vivo vs preferência, escolher facção/contrato, iniciar trabalho; auto facção aceita convites e religa contrato (~55s) quando ocioso.",
      14,
    ),
    hx(
      "span",
      panelTipProps(tip, "Estado atual da ação Singularity (facção, tipo, foco) e reputação."),
      {
        display: "block",
        fontSize: "10px",
        marginTop: "4px",
        color: C.warn,
        lineHeight: 1.45,
        wordBreak: "break-word" as const,
      },
      detailParts.join(" · "),
    ),
    hx(
      "span",
      panelTipProps(tip, "Facção e tipo de contrato escolhidos nos menus acima; índices mostrados na linha compacta."),
      { display: "block", fontSize: "10px", marginTop: "4px", color: C.dim, fontFamily: "monospace", lineHeight: 1.45 },
      pickLine,
    ),
    h(
      "span",
      rowWrap,
      mkBtn(
        "wstop",
        "parar",
        baseChip,
        actions.onWorkStop,
        "singularity.stopAction: encerra facção, emprego, curso, crime, etc.",
      ),
      mkBtn(
        "wflive",
        `foco ${w.isFocused ? "ON" : "off"}`,
        focusChip,
        actions.onWorkFocusLive,
        "Alterna foco agora (animação/tempo ×1): reflete imediatamente no jogo se a API permitir.",
      ),
      mkBtn(
        "wpref",
        `próx com foco ${w.workFocusPref ? "sim" : "não"}`,
        prefChip,
        actions.onWorkFocusPref,
        "Preferência para futuros trabalhos: com ou sem foco quando iniciar contrato de facção.",
      ),
      mkPanelSelect(
        "work-fac",
        "Facção para contratos e lista de augs: escolhe direto entre as facções em que você está.",
        String(w.factionPickIdx),
        w.factionOptions.map((name, i) => ({ value: String(i), label: name })),
        (v) => {
          const n = Number(v);
          if (Number.isFinite(n)) actions.onSetWorkFactionIdx(Math.floor(n));
        },
        layout,
        fs,
        actions.interactive && w.singularityOk,
        tip,
      ),
      mkPanelSelect(
        "work-typ",
        "Tipo de trabalho na facção selecionada (contratos disponíveis na API).",
        String(w.workTypePickIdx),
        w.workTypeOptions.map((name, i) => ({ value: String(i), label: name })),
        (v) => {
          const n = Number(v);
          if (Number.isFinite(n)) actions.onSetWorkTypeIdx(Math.floor(n));
        },
        layout,
        fs,
        actions.interactive && w.singularityOk,
        tip,
      ),
      mkBtn(
        "wgo",
        "iniciar contrato",
        baseChip,
        actions.onStartFactionWork,
        "Inicia workForFaction com a facção e o tipo de contrato atualmente selecionados.",
      ),
      mkBtn(
        "wauto",
        `auto facção ${w.autoFactionRoutine ? "ON" : "off"}`,
        autoChip,
        () => actions.onToggleDaemon("autoFactionRoutine"),
        "Igual ao chip «auto fac» nos daemons: aceita convites e rotina ~55s quando ocioso; ao ligar aceita convites e tenta contrato se livre.",
      ),
    ),
    hx(
      "span",
      panelTipProps(
        tip,
        "autoBackdoor pausa trabalho de facção durante BD; auto facção aceita convites e religa contrato ao ficar ocioso.",
      ),
      {
        display: "block",
        fontSize: "10px",
        opacity: 0.68,
        marginTop: "8px",
        color: C.dim,
        fontFamily: "monospace",
      },
      "autoBackdoor pausa facção/empresa/curso/programa/crime, instala BD e retoma; grafting não pausa. auto facção aceita convites pendentes e religa o contrato escolhido quando você fica ocioso (~55s).",
    ),
  );
}

function augRowStateTag(st: AugShopRow["state"]): string {
  switch (st) {
    case "owned":
      return "own";
    case "prereq":
      return "pre";
    case "need_rep":
      return "rep";
    case "need_money":
      return "$";
    case "buyable":
      return "GO";
    default:
      return "?";
  }
}

function installSignalColor(ir: InstallReadinessDto): string {
  if (!ir.available) return C.dim;
  if (ir.recommended) return C.hi;
  if (ir.strength === "weak") return C.warn;
  if (ir.strength === "ok") return C.acc;
  return C.dim;
}

function strengthMinPt(s: DaemonState["autoInstallMinStrength"]): string {
  if (s === "strong") return "forte";
  if (s === "ok") return "ok";
  return "fraco";
}

function worldExpandBlock(
  dto: ControlCenterDto,
  actions: DashboardActions,
  layout: LayoutProfile,
  tip: PanelTipHandlers,
): UiNode {
  const fs = Math.max(9, layout.bodyFontPx - 2);
  const tierXs = layout.tier === "xs";
  const btnFs = tierXs ? 9 : 10;
  const wrap: InlineStyle = {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "8px",
    alignItems: "center",
  };
  const baseChip: InlineStyle = {
    padding: tierXs ? "5px 8px" : "6px 10px",
    borderRadius: "8px",
    border: "1px solid rgba(90,110,140,0.55)",
    background: "#141b28",
    color: C.dim,
    fontSize: `${btnFs}px`,
    fontWeight: 700,
    fontFamily: "monospace",
  };
  const mkBtn = (key: string, label: string, style: InlineStyle, fn: () => void, help: string): UiNode => {
    const t = panelTipProps(tip, help);
    return actions.interactive
      ? hx(
          "button",
          {
            key,
            type: "button",
            ...t,
            onClick: (e: ReactMouseEvent) => {
              e.stopPropagation();
              fn();
            },
          },
          {
            display: "inline-flex",
            alignItems: "center",
            margin: 0,
            font: "inherit",
            textAlign: "start",
            lineHeight: 1.45,
            appearance: "none",
            WebkitAppearance: "none",
            cursor: "pointer",
            ...style,
          },
          label,
        )
      : hx("span", { key: `wx-ro-${key}`, ...t }, { display: "inline-flex" }, hk("span", key, style, label));
  };

  const ct = dto.cityTravel;
  const hn = dto.hacknet;
  const dw = dto.darkweb;
  const dnet = dto.dnet;
  const ash = dto.augShop;
  const rec = dto.augResetProgress;
  const ir = dto.installReadiness;
  const ds = dto.daemonState;
  const bnPick = Math.max(1, Math.min(WD_NEXT_BITNODE_MAX, Math.floor(ds.wdNextBitNode)));

  const augRowsUi: UiNode[] =
    ash.rows.length === 0
      ? [
          hx(
            "span",
            panelTipProps(tip, "Ciclar facção no bloco Trabalho para puxar outra loja de augs aqui."),
            {
              display: "block",
              fontSize: `${fs}px`,
              color: C.dim,
              fontFamily: "monospace",
              marginTop: "4px",
            },
            "Sem linhas (ciclar facção no bloco Trabalho).",
          ),
        ]
      : ash.rows.map((r) => {
          const line = `${augRowStateTag(r.state)} ${r.name} · rep ${r.repHave.toFixed(0)}/${r.repReq} · $${moneyLine(r.price)}`;
          const buyHelp = `Compra ${r.name} na facção da lista quando o estado for buyable (rep e $ ok).`;
          const buy =
            actions.interactive && r.state === "buyable"
              ? hx(
                  "button",
                  {
                    key: `ab-${r.name}`,
                    type: "button",
                    ...panelTipProps(tip, buyHelp),
                    onClick: (e: ReactMouseEvent) => {
                      e.stopPropagation();
                      actions.onAugBuyRow(r.name);
                    },
                  },
                  {
                    fontSize: "9px",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    border: `1px solid ${C.hi}`,
                    background: "#0f1f14",
                    color: C.hi,
                    cursor: "pointer",
                    marginLeft: "6px",
                    fontFamily: "monospace",
                  },
                  "comprar",
                )
              : null;
          return hk(
            "span",
            `ar-${r.name}`,
            {
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              marginTop: "3px",
              fontSize: `${fs}px`,
              color: C.dim,
              fontFamily: "monospace",
            },
            hk("span", `arl-${r.name}`, { flex: "1 1 auto", wordBreak: "break-word" as const }, line),
            buy ?? hx("span", { key: `asp-${r.name}` }, { display: "none", width: 0, height: 0 }, ""),
          );
        });

  const installStyle: InlineStyle = {
    ...baseChip,
    border: `1px solid ${C.hot}`,
    color: C.hot,
    background: "#1f0f18",
  };

  return frag(
    headRowHint(
      tip,
      "Mundo: cidade · hacknet · darkweb · dnet · augs",
      "Ações manuais e listas: viagem, hacknet, darkweb, utilitários dnet e compra de augs da facção atual.",
      14,
    ),
    headRowHint(tip, "Cidade & viagem", "Cidade onde você está, destino no menu e botão viajar (Singularity).", 4),
    hx(
      "span",
      panelTipProps(tip, "Snapshot de localização e índice do destino no menu acima."),
      { display: "block", fontSize: `${fs}px`, color: C.dim, lineHeight: 1.45 },
      `Agora: ${ct.city} · ${ct.location} · destino ${String(ct.targetIdx + 1)}/${String(ct.targetTotal)} = ${ct.targetCity}`,
    ),
    h(
      "span",
      wrap,
      mkPanelSelect(
        "travel-dest",
        "Destino para travelToCity (Singularity).",
        String(ct.targetIdx),
        TRAVEL_CITY_ORDER.map((city, i) => ({ value: String(i), label: city })),
        (v) => {
          const n = Number(v);
          if (Number.isFinite(n)) actions.onSetTravelCityIdx(Math.floor(n));
        },
        layout,
        btnFs,
        actions.interactive,
        tip,
      ),
      mkBtn(
        "goTr",
        "viajar",
        baseChip,
        actions.onTravelToTarget,
        "Travel para a cidade destino mostrada na linha acima.",
      ),
    ),
    headRowHint(tip, "Hacknet", "Estatísticas de nós e produção; o botão faz um passo manual da rotina gananciosa.", 6),
    hn.ok
      ? sB(
          { fontSize: `${fs}px`, color: C.dim, fontFamily: "monospace" },
          `nós ${String(hn.numNodes)}/${formatHacknetMaxNodesUi(hn.maxNodes)} · próximo nó ~$${moneyLine(hn.nextNodeCost)} · $/s ~${moneyLine(hn.totalProduction)}`,
        )
      : sB({ fontSize: `${fs}px`, color: C.warn }, hn.note),
    h(
      "span",
      { ...wrap, marginTop: "6px" },
      mkBtn(
        "hnStep",
        "1 passo upgrade (manual)",
        baseChip,
        actions.onHacknetStep,
        "Um passo de compra/upgrade de Hacknet se a heurística achar custo-benefício.",
      ),
    ),
    headRowHint(tip, "Darkweb (programas)", "Programas do market; compra a próxima peça mais barata que falta.", 6),
    sB({ fontSize: `${fs}px`, color: dw.ok ? C.dim : C.warn, lineHeight: 1.45 }, dw.note),
    h(
      "span",
      { ...wrap, marginTop: "6px" },
      mkBtn(
        "dwBuy",
        "comprar mais barato",
        baseChip,
        actions.onDarkwebBuyNext,
        "Compra o programa TOR/Darkweb mais barato ainda não possuído (ordem de preço).",
      ),
    ),
    headRowHint(
      tip,
      "Dark Net (dnet)",
      "Probe, vizinhos, caches e scripts dnet na home. Leituras são snapshot; botões disparam exec.",
      6,
    ),
    dnet.ok
      ? frag(
          sB({ fontSize: `${fs}px`, color: C.dim, lineHeight: 1.45, fontFamily: "monospace" }, dnet.note),
          ...(dnet.autoBruteLastSummary
            ? [
                sB(
                  {
                    fontSize: `${Math.max(8, fs - 2)}px`,
                    color: C.hi,
                    marginTop: "4px",
                    fontFamily: "monospace",
                    wordBreak: "break-word" as const,
                  },
                  `dnet# cache estado: ${dnet.autoBruteLastSummary}`,
                ),
              ]
            : []),
          sB(
            {
              fontSize: `${fs - 1}px`,
              color: C.dim,
              marginTop: "4px",
              fontFamily: "monospace",
              wordBreak: "break-word" as const,
            },
            `depth ${dnet.depthHere === null ? "—" : String(dnet.depthHere)} · sessão ${dnet.localHasSession ? "sim" : "não"} · dica ${dnet.localHint || "—"} · len ${String(dnet.localPwdLen)} · ${dnet.localFmt}`,
          ),
          sB(
            {
              fontSize: `${Math.max(8, fs - 2)}px`,
              color: C.dim,
              marginTop: "4px",
              fontFamily: "monospace",
              wordBreak: "break-word" as const,
            },
            `instável: ${dnet.instabilityJson || "—"}`,
          ),
          sB(
            { fontSize: `${fs - 1}px`, color: C.dim, marginTop: "2px", fontFamily: "monospace" },
            `stasis ${String(dnet.stasisLimit)} · ${dnet.stasisLinked.join(", ") || "(nenhum)"}`,
          ),
          sB({ fontSize: `${fs - 1}px`, color: C.acc, marginTop: "6px", fontWeight: 700 }, "vizinhos (probe)"),
          ...(dnet.neighbors.length === 0
            ? [sB({ fontSize: `${fs - 1}px`, color: C.dim }, "(nenhum)")]
            : dnet.neighbors.map((r) =>
                sB(
                  {
                    fontSize: `${fs - 1}px`,
                    color: C.dim,
                    marginTop: "2px",
                    fontFamily: "monospace",
                    wordBreak: "break-word" as const,
                  },
                  `${r.host} d${String(r.depth)} cha${String(r.reqCha)} ${r.isDn ? "dn" : "—"} sess${r.hasSession ? "+" : "-"} ${r.connected ? "lig" : "?"} · ${r.hint.length > 48 ? `${r.hint.slice(0, 48)}…` : r.hint || "—"}`,
                ),
              )),
          sB(
            {
              fontSize: `${fs - 1}px`,
              color: C.hi,
              marginTop: "6px",
              fontFamily: "monospace",
              wordBreak: "break-word" as const,
            },
            `.cache: ${dnet.cacheFiles.join(", ") || "(nenhum no host do script)"}`,
          ),
          h(
            "span",
            { ...wrap, marginTop: "6px" },
            mkBtn(
              "dnScan",
              "dnetScan (home)",
              baseChip,
              actions.onDnetExecScan,
              "Executa dnetScan.js na home para atualizar vizinhos e estado no log.",
            ),
            mkBtn(
              "dnCache",
              ".cache lista (home)",
              baseChip,
              actions.onDnetExecCacheList,
              "dnetOpenCache.js na home: lista blobs .cache do host do script.",
            ),
            mkBtn(
              "dnAuto",
              "dnetAuto 1 onda (home)",
              baseChip,
              actions.onDnetExecAuto,
              "Uma onda de brute/auth (args fixos do controlCenter); usa estado em dnet_auto_state.json.",
            ),
          ),
          hx(
            "span",
            panelTipProps(
              tip,
              "Fluxo típico: auth manual no vizinho; dnetAuto combina dica, formato e wordlist. Chip dnet# no painel ativa o daemon.",
            ),
            {
              display: "block",
              fontSize: "9px",
              color: C.dim,
              marginTop: "4px",
              fontFamily: "monospace",
              lineHeight: 1.45,
            },
            `dnetAuth manual no vizinho; dnetAuto usa dica + formato + dnet_wordlist.txt na home + chip dnet#. Estado: dnet_auto_state.json (v2).`,
          ),
        )
      : sB({ fontSize: `${fs}px`, color: C.warn, lineHeight: 1.45, fontFamily: "monospace" }, dnet.note),
    headRowHint(
      tip,
      "Augmentações (lista = facção do Trabalho)",
      "Lista vem da facção escolhida em Trabalho; fila e instalados são do save.",
      6,
    ),
    hx(
      "span",
      panelTipProps(tip, "Nota da coleta da loja (API / facção / erro)."),
      { display: "block", fontSize: `${fs - 1}px`, color: C.dim, lineHeight: 1.4 },
      ash.note,
    ),
    hx(
      "span",
      panelTipProps(tip, "Resumo de facção ativa na lista, augs na fila pós-compra e já instalados."),
      {
        display: "block",
        fontSize: `${fs}px`,
        color: C.acc,
        fontWeight: 700,
        marginTop: "4px",
      },
      `Facção: ${ash.faction ?? "—"} · fila pós-compra ${String(ash.purchasedQueued)} · instalados ${String(ash.installedCount)}`,
    ),
    hx(
      "span",
      panelTipProps(tip, "Heurística do próximo aug recomendado (texto da rotina aug)."),
      { display: "block", fontSize: `${fs}px`, color: C.dim, marginTop: "4px" },
      `Heurística próximo aug: ${rec.summary}`,
    ),
    headRowHint(
      tip,
      "Sinal de install (fila)",
      "Indica se o timing para installAugmentations parece favorável: forte = sem próximo aug comprável pela heurística global; ok = gargalo do próximo aug baixo; fraco = ainda há progressão útil antes do reset. auto inst só dispara com fila ≥ mínimo e sinal ≥ política (desligado por defeito).",
      6,
    ),
    hx(
      "span",
      panelTipProps(tip, ir.reasons.join(" ")),
      {
        display: "block",
        fontSize: `${fs}px`,
        color: installSignalColor(ir),
        fontWeight: 700,
        marginTop: "4px",
        fontFamily: "monospace",
        lineHeight: 1.45,
      },
      ir.summary,
    ),
    hx(
      "span",
      panelTipProps(tip, "Próximo aug pela heurística de compra (não confundir com fila de install)."),
      {
        display: "block",
        fontSize: `${Math.max(8, fs - 1)}px`,
        color: C.dim,
        marginTop: "2px",
        fontFamily: "monospace",
      },
      `Próximo aug (compra): ${ir.nextAugSummary ?? "—"}`,
    ),
    hx(
      "span",
      panelTipProps(
        tip,
        `Daemon ~${String(Math.round(DAEMON_TICK_MS.autoInstallAugments / 1000))}s · WD ~${String(Math.round(DAEMON_TICK_MS.autoDestroyWd / 1000))}s`,
      ),
      {
        display: "block",
        fontSize: "9px",
        color: C.dim,
        marginTop: "4px",
        fontFamily: "monospace",
      },
      `Política: mín ${strengthMinPt(ds.autoInstallMinStrength)} · fila ≥ ${String(ds.autoInstallMinQueued)} · próx BN ${String(ds.wdNextBitNode)}`,
    ),
    h(
      "span",
      { ...wrap, marginTop: "6px" },
      mkBtn(
        "autoInst",
        `auto inst ${ds.autoInstallAugments ? "ON" : "off"}`,
        {
          ...baseChip,
          ...(ds.autoInstallAugments ? { border: `1px solid ${C.hi}`, color: C.hi, background: "#0f1f14" } : {}),
        },
        actions.onToggleAutoInstallAugments,
        "Quando ON, o orquestrador chama installAugmentations se fila e sinal cumprirem a política (intervalo no rodapé do painel).",
      ),
      mkPanelSelect(
        "inst-min-st",
        "Limite mínimo do sinal de install: auto inst exige rank ≥ a este valor.",
        ds.autoInstallMinStrength,
        INSTALL_MIN_STRENGTH_OPTIONS.map((st) => ({ value: st, label: strengthMinPt(st) })),
        (v) => {
          if (v === "strong" || v === "ok" || v === "weak") actions.onSetAutoInstallMinStrength(v);
        },
        layout,
        btnFs,
        actions.interactive,
        tip,
      ),
      mkPanelSelect(
        "inst-min-q",
        "Quantos augs na fila de instalação são necessários antes do auto inst.",
        String(ds.autoInstallMinQueued),
        [...INSTALL_MIN_QUEUED_OPTIONS].map((q) => ({ value: String(q), label: `fila ≥ ${String(q)}` })),
        (v) => {
          const n = Number(v);
          if (Number.isFinite(n)) actions.onSetAutoInstallMinQueued(Math.floor(n));
        },
        layout,
        btnFs,
        actions.interactive,
        tip,
      ),
      mkBtn(
        "autoWd",
        `auto WD ${ds.autoDestroyWd ? "ON" : "off"}`,
        {
          ...baseChip,
          ...(ds.autoDestroyWd ? { border: `1px solid ${C.hot}`, color: C.hot, background: "#1f0f18" } : {}),
        },
        actions.onToggleAutoDestroyWd,
        "Quando ON, tenta destroyW0r1dD43m0n com o próximo BN escolhido e o callback da home. Exige root, BD e hack no servidor.",
      ),
      mkPanelSelect(
        "wd-next-bn",
        "Índice do próximo BitNode após destroy do w0r1d_d43m0n (1–12).",
        String(bnPick),
        Array.from({ length: WD_NEXT_BITNODE_MAX }, (_, i) => ({
          value: String(i + 1),
          label: `BN → ${String(i + 1)}`,
        })),
        (v) => {
          const n = Number(v);
          if (Number.isFinite(n)) actions.onSetWdNextBitNode(Math.floor(n));
        },
        layout,
        btnFs,
        actions.interactive,
        tip,
      ),
    ),
    h(
      "span",
      { ...wrap, marginTop: "8px" },
      mkBtn(
        "augRec",
        "comprar recomendado",
        baseChip,
        actions.onAugBuyRecommended,
        "Tenta comprar o aug marcado como recomendado pela rotina (facção atual).",
      ),
      mkBtn(
        "augInst",
        "INSTALAR (reset BN)",
        installStyle,
        actions.onInstallAugmentations,
        "Install queue gera soft reset do bitnode; confirme no fluxo do jogo.",
      ),
    ),
    hx(
      "span",
      panelTipProps(
        tip,
        "Script opcional após reset (install callback). controlCli install-cb define o arquivo na home.",
      ),
      {
        display: "block",
        fontSize: "9px",
        color: C.dim,
        marginTop: "6px",
        fontFamily: "monospace",
      },
      `Script pós-reset (home): ${dto.daemonState.installCbScript} · run controlCli.js install-cb <arquivo>`,
    ),
    frag(...augRowsUi),
  );
}

function processTable(
  dto: ControlCenterDto,
  actions: DashboardActions,
  controlCliFile: string,
  layout: LayoutProfile,
  tip: PanelTipHandlers,
): UiNode {
  const rowBase: InlineStyle = {
    display: "flex",
    gap: "6px",
    fontSize: `${layout.procFontPx}px`,
    padding: "4px 0",
    fontFamily: "monospace",
    borderBottom: "1px solid rgba(80,100,140,0.25)",
    alignItems: "center",
    color: C.dim,
  };
  const cHost = { flex: "0 0 22%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const };
  const cPid = { flex: "0 0 44px" };
  const cRam = { flex: "0 0 52px", textAlign: "right" as const, color: C.hi };
  const cScr = { flex: "1 1 auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const };

  const hdr = hk(
    "span",
    "hdr-proc",
    { ...rowBase, fontWeight: 700, opacity: 0.85, borderBottom: `1px solid ${C.border}` },
    h("span", { display: "block", ...cHost }, "host"),
    h("span", { display: "block", ...cPid }, "pid"),
    h("span", { display: "block", ...cRam }, "GB"),
    h("span", { display: "block", ...cScr }, "script"),
    h("span", { display: "block", flex: "0 0 52px" }, ""),
  );

  const killCli = (p: ProcessRow) => `run ${controlCliFile} kill --pid ${String(p.pid)}`;

  const rows = dto.processes.map((p) => {
    const killBtn = actions.interactive
      ? hx(
          "button",
          {
            key: `kb-${String(p.pid)}`,
            type: "button",
            ...panelTipProps(
              tip,
              `Encerra ${p.script} ×${String(p.threads)} em ${p.host} (pid ${String(p.pid)}). Equivale ao comando CLI abaixo.`,
            ),
            onClick: (e: ReactMouseEvent) => {
              e.stopPropagation();
              actions.onKillPid(p.pid);
            },
          },
          {
            flex: "0 0 52px",
            fontSize: "10px",
            padding: "2px 6px",
            cursor: "pointer",
            borderRadius: "4px",
            border: `1px solid ${C.warn}`,
            background: "#2a1f0c",
            color: C.warn,
          },
          "kill",
        )
      : sB({ flex: "0 0 52px", fontSize: "10px", opacity: 0.6 }, "");

    return hk(
      "span",
      `pr-${String(p.pid)}-${p.host}`,
      rowBase,
      h("span", { display: "block", ...cHost }, p.host),
      h("span", { display: "block", ...cPid }, String(p.pid)),
      h("span", { display: "block", ...cRam }, p.ramGb.toFixed(2)),
      h("span", { display: "block", ...cScr }, `${p.script} ×${String(p.threads)}`),
      killBtn,
    );
  });

  const first = dto.processes[0];
  return frag(
    headRowHint(
      tip,
      `Processos top ${String(dto.processes.length)}`,
      "Processos que mais usam RAM; coluna kill só no modo interativo. Veja comando CLI de exemplo no rodapé.",
      4,
    ),
    hdr,
    frag(...rows),
    hx(
      "span",
      panelTipProps(tip, "Copie para o terminal se não estiver usando botões kill."),
      {
        display: "block",
        fontSize: "10px",
        opacity: 0.65,
        marginTop: "6px",
        fontFamily: "monospace",
      },
      first ? `CLI exemplo: ${killCli(first)}` : `CLI exemplo: run ${controlCliFile} kill --pid <pid>`,
    ),
  );
}

function presetsBlock(
  dto: ControlCenterDto,
  actions: DashboardActions,
  controlCliFile: string,
  layout: LayoutProfile,
  tip: PanelTipHandlers,
): UiNode {
  const presets = listPresets();
  const rowS: InlineStyle = {
    display: "flex",
    flexWrap: "wrap",
    gap: `${layout.presetGapPx}px`,
    marginTop: "6px",
    alignItems: "stretch",
  };

  const cardFont = layout.tier === "xs" ? 9 : 10;

  const cards = presets.map((entry) => {
    const cli = presetCliLine(entry, controlCliFile);
    const cardTip = `Preset ${entry.label}: ${entry.script} @ ${entry.host}. Copie a linha CLI ou use ▶ no modo interativo.`;
    const btn = actions.interactive
      ? hx(
          "button",
          {
            key: `pe-${entry.id}`,
            type: "button",
            ...panelTipProps(
              tip,
              `Executa ${entry.script} no host ${entry.host} com os args do preset (mesmo que rodar o CLI manualmente).`,
            ),
            onClick: (ev: ReactMouseEvent) => {
              ev.stopPropagation();
              actions.onExecPreset(entry);
            },
          },
          {
            marginTop: "6px",
            padding: layout.tier === "xs" ? "3px 6px" : "4px 8px",
            cursor: "pointer",
            borderRadius: "6px",
            border: `1px solid ${C.hi}`,
            background: "#0f1f14",
            color: C.hi,
            fontWeight: 700,
            fontSize: layout.tier === "xs" ? "9px" : "10px",
          },
          "▶",
        )
      : null;

    return hx(
      "span",
      { key: `preset-${entry.id}`, ...panelTipProps(tip, cardTip) },
      {
        display: "flex",
        flexDirection: "column",
        border: `1px solid ${C.border}`,
        borderRadius: "8px",
        padding: layout.tier === "xs" ? "5px 6px" : "6px 8px",
        background: C.card,
        minWidth: `${layout.presetMinPx}px`,
        flex: `1 1 ${layout.presetFlexBasisPx}px`,
        fontFamily: "monospace",
        fontSize: `${cardFont}px`,
        color: C.dim,
      },
      sB({ fontWeight: 800, color: C.acc, marginBottom: "4px" }, entry.label),
      sB({ opacity: 0.85, wordBreak: "break-all" as const }, cli),
      btn ?? hx("span", { key: `sp-${entry.id}` }, { display: "none", width: 0, height: 0 }, ""),
    );
  });

  const note = hx(
    "span",
    panelTipProps(
      tip,
      actions.interactive
        ? "Cada tick do controlCenter redesenha o painel; cliques rápidos podem competir com o refresh."
        : "Sem botões: use as linhas CLI dos cartões para rodar os mesmos presets.",
    ),
    {
      display: "block",
      fontSize: "10px",
      opacity: 0.7,
      marginTop: "10px",
      color: C.dim,
      fontFamily: "monospace",
    },
    actions.interactive
      ? "Botões ativos; cada refresh recria o painel — suba --interval ou pare o script se precisar de mais tempo entre cliques."
      : "Modo --no-interactive: copie as linhas run controlCli…",
  );

  const vw = dto.viewportWidth;
  const footParts: string[] = [
    `daemon RAM ~${dto.scriptRamGb.toFixed(2)} GB (${dto.scriptName}) | modo ${dto.lite ? "lite" : "full"}`,
    `layout ${layout.tier}`,
  ];
  if (!dto.showProcPanel) {
    footParts.push("processos ocultos (padrão); --proc-panel");
  }
  if (vw > 0) {
    footParts.push(`vw ${String(vw)}px (aprox.)`);
  }
  const foot = footParts.join(" · ");

  return frag(
    headRowHint(
      tip,
      "Automação / presets",
      "Atalhos para subir daemons e rotinas via registro interno; cada cartão mostra o comando CLI equivalente.",
      layout.stack ? 8 : 10,
    ),
    h("span", rowS, frag(...cards)),
    note,
    hx(
      "span",
      panelTipProps(tip, "Rodapé técnico: RAM do script do painel, modo lite/full, tier de layout e largura estimada."),
      {
        display: "block",
        marginTop: "8px",
        fontSize: "10px",
        opacity: 0.6,
        fontFamily: "monospace",
      },
      foot,
    ),
  );
}

type DashboardShellProps = {
  dto: ControlCenterDto;
  actions: DashboardActions;
  controlCliFile: string;
  rootRef?: Ref<HTMLSpanElement>;
};

function ControlCenterDashboardView(props: DashboardShellProps): UiNode {
  const { tip, portal } = usePanelTooltip();
  const layout = layoutProfile(props.dto.viewportWidth);
  const inner = renderDashboardInner(props, layout, tip);
  return portal ? frag(inner, portal) : inner;
}

function renderDashboardInner(props: DashboardShellProps, layout: LayoutProfile, tip: PanelTipHandlers): UiNode {
  const { dto, actions, controlCliFile, rootRef } = props;

  const wrap: InlineStyle = {
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    fontFamily: "monospace",
    fontSize: `${layout.bodyFontPx}px`,
    padding: "8px 10px",
    background: C.bg,
    color: "#e8eefc",
    borderRadius: "10px",
    border: `1px solid ${C.border}`,
    width: "100%",
    maxWidth: `${layout.wrapMaxPx}px`,
    boxSizing: "border-box",
    lineHeight: 1.45,
  };

  const title = hx(
    "span",
    panelTipProps(
      tip,
      "Painel vivo do controlCenter: overview, daemons, trabalho, métricas e presets. Passe o rato para ajuda em cada trecho.",
    ),
    {
      display: "block",
      fontSize: `${layout.titleFontPx}px`,
      fontWeight: 900,
      color: C.acc,
      marginBottom: "6px",
      letterSpacing: "0.06em",
    },
    "CENTRAL · CONTROLE",
  );

  const overviewParts: UiNode[] = [
    headRowHint(
      tip,
      "Overview",
      "Resumo do personagem e da rede neste tick: HP, dinheiro, hack, hosts com root, skills e RAM da home.",
      2,
    ),
    hx(
      "span",
      panelTipProps(tip, "Valores numéricos principais do save neste momento (atualizam a cada refresh do painel)."),
      { display: "block", marginBottom: "6px", color: C.dim },
      frag(
        "HP ",
        h("span", { color: "#ff7a7a", fontWeight: 700 }, `${String(dto.playerHpCurrent)}/${String(dto.playerHpMax)}`),
        " · ",
        "$ ",
        h("span", { color: C.hi, fontWeight: 700 }, moneyLine(dto.playerMoney)),
        " · hack ",
        h("span", { color: C.acc, fontWeight: 700 }, String(dto.hackingLevel)),
        " · rooted ",
        h("span", { color: C.warn, fontWeight: 700 }, String(dto.rootedCount)),
        dto.singularityLine ? frag(" · ", h("span", { color: C.hot, fontWeight: 700 }, dto.singularityLine)) : "",
      ),
    ),
  ];
  if (dto.workLine) {
    overviewParts.push(
      hx(
        "span",
        panelTipProps(tip, "Linha de trabalho atual reportada pela API Singularity (facção, empresa, curso, etc.)."),
        {
          display: "block",
          marginBottom: "8px",
          color: C.warn,
          fontSize: `${Math.max(10, layout.bodyFontPx - 1)}px`,
          fontWeight: 600,
          wordBreak: "break-word" as const,
        },
        dto.workLine,
      ),
    );
  }
  overviewParts.push(
    h(
      "span",
      {
        display: "grid",
        gridTemplateColumns: layout.tier === "xs" ? "1fr" : "1fr 1fr",
        gap: "6px 14px",
        marginBottom: "8px",
        width: "100%",
      },
      ...dto.skillBars.map((sk) =>
        hx(
          "span",
          {
            key: `skrow-${sk.label}`,
            ...panelTipProps(tip, `Skill ${sk.label}: barra = progresso estimado até o próximo nível (não é botão).`),
          },
          { display: "flex", flexDirection: "column", minWidth: 0 },
          h(
            "span",
            {
              display: "flex",
              justifyContent: "space-between",
              gap: "8px",
              fontSize: "10px",
              color: C.dim,
            },
            h("span", { textTransform: "uppercase" as const, letterSpacing: "0.04em" }, sk.label),
            h("span", { fontWeight: 800, color: sk.key === "hacking" ? C.hi : "#e8eefc" }, String(sk.level)),
          ),
          thinSkillBar(sk.progress, sk.key === "hacking" ? "hack" : "muted"),
        ),
      ),
    ),
    hx(
      "span",
      panelTipProps(tip, "playtime interno do jogo e relógio usado na coleta (debug / consistência entre ticks)."),
      {
        display: "block",
        marginBottom: "8px",
        color: C.dim,
        fontSize: `${Math.max(10, layout.bodyFontPx - 1)}px`,
      },
      frag("playtime ms ", h("span", { fontWeight: 700 }, String(dto.playtimeMs))),
      " · tick ",
      h("span", { fontWeight: 700 }, String(dto.now)),
    ),
    hx(
      "span",
      panelTipProps(tip, "RAM usada e máxima da home; barra só leitura."),
      {
        display: "block",
        marginBottom: "4px",
        color: C.dim,
        fontSize: `${Math.max(10, layout.bodyFontPx - 1)}px`,
      },
      "home RAM",
    ),
    ramBar(dto.home.used, dto.home.max),
    hx(
      "span",
      panelTipProps(tip, "Valores numéricos de RAM da home (GB)."),
      {
        display: "block",
        fontSize: `${Math.max(10, layout.bodyFontPx - 1)}px`,
        marginTop: "4px",
        color: C.dim,
      },
      `${dto.home.used.toFixed(2)} / ${dto.home.max.toFixed(2)} GB (${pct(dto.home.used, dto.home.max)})`,
    ),
  );
  const overview = frag(...overviewParts);

  const leftColStyle: InlineStyle = {
    flex: layout.colFlexLeft,
    minWidth: layout.colMinLeft,
    maxWidth: "100%",
  };
  if (layout.stack) leftColStyle.width = "100%";

  const rightColStyle: InlineStyle = {
    flex: layout.colFlexRight,
    minWidth: layout.colMinRight,
    maxWidth: "100%",
  };
  if (layout.stack) rightColStyle.width = "100%";

  const brand = buildRaioTechBrandBlock(layout.tier);
  const brandBesideOverview = Boolean(brand && !layout.stack && !dto.showProcPanel);

  const overviewColumn =
    layout.stack && brand
      ? hx("span", null, leftColStyle, brand, overview, fleetBlock(dto, tip))
      : hx("span", null, leftColStyle, overview, fleetBlock(dto, tip));

  const brandTopStyle: InlineStyle = {
    ...rightColStyle,
    flex: "0 1 280px",
    minWidth: "min(100%, 220px)",
    alignSelf: "flex-start",
  };

  const topRowInner: UiNode[] = [overviewColumn];
  if (dto.showProcPanel) {
    topRowInner.push(hx("span", null, rightColStyle, processTable(dto, actions, controlCliFile, layout, tip)));
  } else if (brandBesideOverview && brand) {
    topRowInner.push(hx("span", null, brandTopStyle, brand));
  }

  const topRowUsesRow = !layout.stack && (dto.showProcPanel || brandBesideOverview);
  const topRow = hx(
    "span",
    null,
    {
      display: "flex",
      flexDirection: topRowUsesRow ? "row" : "column",
      flexWrap: "wrap",
      gap: `${layout.mainGapPx}px`,
      alignItems: "flex-start",
      width: "100%",
    },
    ...topRowInner,
  );

  const bodyGap = `${Math.max(6, layout.mainGapPx - 4)}px`;
  const splitCol: InlineStyle = {
    flex: "1 1 320px",
    minWidth: "min(100%, 260px)",
    maxWidth: "100%",
    display: "flex",
    flexDirection: "column",
    gap: bodyGap,
  };

  const leftBody = frag(
    trendStrip(dto, layout, tip),
    rendimentoStrip(dto, actions, layout, tip),
    daemonsStrip(dto, actions, layout, tip),
    worldExpandBlock(dto, actions, layout, tip),
  );
  const brandInRightColumn = Boolean(brand && !brandBesideOverview && !(layout.stack && brand));
  const rightBody = frag(
    ...(brandInRightColumn ? [brand] : []),
    workStrip(dto, actions, layout, tip),
    daemonMetricsBlock(dto, layout, tip),
    presetsBlock(dto, actions, controlCliFile, layout, tip),
  );

  const bodyRow = !layout.stack
    ? hx(
        "span",
        null,
        {
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          gap: `${layout.mainGapPx}px`,
          alignItems: "flex-start",
          width: "100%",
        },
        hx("span", null, splitCol, leftBody),
        hx("span", null, splitCol, rightBody),
      )
    : frag(leftBody, rightBody);

  const inner = hx("span", null, wrap, title, topRow, bodyRow);
  const shell: InlineStyle = {
    display: "block",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
  };
  return hx("span", { ref: rootRef, "data-cc-root": "1" }, shell, inner);
}

export function buildDashboard(
  dto: ControlCenterDto,
  actions: DashboardActions,
  controlCliFile: string,
  rootRef?: Ref<HTMLSpanElement>,
): UiNode {
  return React.createElement(ControlCenterDashboardView as unknown as FunctionComponent<DashboardShellProps>, {
    dto,
    actions,
    controlCliFile,
    rootRef,
  }) as UiNode;
}
