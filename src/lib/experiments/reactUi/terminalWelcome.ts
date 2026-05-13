import { frag, h } from "lib/experiments/reactUi/h";
import type { UiNode } from "lib/experiments/reactUi/uiNode";

export type TerminalWelcomeProps = {
  script: string;
  hostname: string;
};

export function buildTerminalWelcome(p: TerminalWelcomeProps): UiNode {
  const boxStyle: Record<string, string | number> = {
    padding: "6px 8px",
    border: "1px solid rgba(120,140,160,0.45)",
    borderRadius: "4px",
    maxWidth: "520px",
    fontFamily: "monospace",
    fontSize: "13px",
    lineHeight: 1.45,
  };
  return h(
    "div",
    boxStyle,
    h("div", { fontWeight: 700, marginBottom: "6px", letterSpacing: "0.02em" }, "Experimento React → terminal"),
    h("div", { opacity: 0.92 }, frag("Script: ", h("span", { fontWeight: 600 }, p.script))),
    h("div", { opacity: 0.92 }, frag("Host: ", h("span", { fontWeight: 600 }, p.hostname))),
    h(
      "div",
      { marginTop: "8px", opacity: 0.78, fontSize: "12px" },
      "Emitido com ns.tprintRaw. Nada aqui altera hubs ou automações existentes.",
    ),
  );
}
