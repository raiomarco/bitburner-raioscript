import { hx } from "lib/experiments/reactUi/h";
import type { UiNode } from "lib/experiments/reactUi/uiNode";
import type { MouseEvent as ReactMouseEvent } from "react";

const TIP_BORDER = "rgba(94,231,255,0.35)";
const TIP_BG = "rgba(20,28,48,0.92)";
const TIP_FG = "rgba(200,210,230,0.72)";

export type PanelTipHandlers = {
  show: (e: ReactMouseEvent<Element>, text: string) => void;
  move: (e: ReactMouseEvent<Element>) => void;
  hide: () => void;
};

export function clampPanelTipXY(clientX: number, clientY: number): { left: number; top: number } {
  const vw = typeof globalThis.innerWidth === "number" ? globalThis.innerWidth : 800;
  const vh = typeof globalThis.innerHeight === "number" ? globalThis.innerHeight : 600;
  const pad = 10;
  const maxW = 360;
  const offX = 14;
  const offY = 20;
  const estH = 168;
  let left = clientX + offX;
  let top = clientY + offY;
  if (left + maxW > vw - pad) left = Math.max(pad, clientX - maxW - 10);
  if (left < pad) left = pad;
  if (top + estH > vh - pad) top = Math.max(pad, clientY - estH - 12);
  if (top < pad) top = pad;
  return { left, top };
}

export function panelTipProps(
  tip: PanelTipHandlers,
  text: string,
): {
  onMouseEnter: (e: ReactMouseEvent<Element>) => void;
  onMouseMove: (e: ReactMouseEvent<Element>) => void;
  onMouseLeave: () => void;
} {
  return {
    onMouseEnter: (e: ReactMouseEvent<Element>) => tip.show(e, text),
    onMouseMove: (e: ReactMouseEvent<Element>) => tip.move(e),
    onMouseLeave: tip.hide,
  };
}

export function usePanelTooltip(): { tip: PanelTipHandlers; portal: UiNode | null } {
  const [state, setState] = React.useState<{ text: string; left: number; top: number } | null>(null);
  const show = (e: ReactMouseEvent<Element>, text: string) => {
    const p = clampPanelTipXY(e.clientX, e.clientY);
    setState({ text, ...p });
  };
  const move = (e: ReactMouseEvent<Element>) => {
    setState((prev) => (prev === null ? null : { ...prev, ...clampPanelTipXY(e.clientX, e.clientY) }));
  };
  const hide = () => setState(null);
  const tipHost = typeof document !== "undefined" ? document.body : null;
  const portal: UiNode | null =
    state === null || tipHost === null
      ? null
      : (ReactDOM.createPortal(
          hx(
            "div",
            { key: "cc-panel-tip", role: "tooltip" },
            {
              position: "fixed",
              left: `${state.left}px`,
              top: `${state.top}px`,
              maxWidth: "min(360px, calc(100vw - 16px))",
              maxHeight: "min(50vh, 280px)",
              overflowY: "auto",
              zIndex: 2147483647,
              padding: "8px 10px",
              borderRadius: "8px",
              border: `1px solid ${TIP_BORDER}`,
              background: TIP_BG,
              color: TIP_FG,
              fontSize: "11px",
              lineHeight: 1.45,
              fontFamily: "monospace",
              pointerEvents: "none",
              boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
              wordBreak: "break-word" as const,
            },
            state.text,
          ),
          tipHost,
        ) as unknown as UiNode);
  return { tip: { show, move, hide }, portal };
}
