export const HUB_HACK = "hub/hgwHack.js";
export const HUB_GROW = "hub/hgwGrow.js";
export const HUB_WEAKEN = "hub/hgwWeaken.js";
export const HUB_PREP = "hub/hgwPrep.js";
export const HUB_RUNNER = "hub/hgwRunner.js";

export const TICK_MS = 50;
export const TIME_BUFFER_MS = 200;
export const DEFAULT_STEAL_FRACTION = 0.92;
export const HOME_PANEL_RESERVE_GB = 44;
export const BATCH_RAM_HEADROOM = 0.97;
export const BATCH_SEP_TICKS = 3;
export const SHARE_DEPLOY_PERCENT_HWGW = 33;

export const HUB_SCRIPTS_READONLY = [HUB_HACK, HUB_GROW, HUB_WEAKEN, HUB_PREP, HUB_RUNNER] as const;
