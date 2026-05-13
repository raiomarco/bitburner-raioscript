import { frag, h } from "lib/experiments/reactUi/h";
import type { UiNode } from "lib/experiments/reactUi/uiNode";

const B = {
  acc: "#5ee7ff",
  bolt: "#2b9cff",
  warn: "#ffb347",
  hi: "#7af7a7",
  dim: "rgba(200,210,230,0.55)",
  border: "rgba(94,231,255,0.35)",
  card: "rgba(20,28,48,0.92)",
  void: "#0b1220",
  ink: "#2a5580",
} as const;

type LogoPart = { text: string; color: string };
type LogoRow = LogoPart[];

function rowBlock(parts: LogoRow, fs: string): UiNode {
  return h(
    "span",
    {
      display: "block",
      whiteSpace: "pre" as const,
      fontFamily: "monospace, ui-monospace, monospace",
      fontWeight: 700,
      fontSize: fs,
    },
    ...parts.map((p) => h("span", { color: p.color }, p.text)),
  );
}

const LOGO_FULL: LogoRow[] = [
  [
    { text: "         ", color: B.void },
    { text: "█", color: B.warn },
    { text: "           ", color: B.void },
    { text: "█", color: B.warn },
    { text: "           ", color: B.void },
    { text: "█", color: B.warn },
    { text: "         ", color: B.void },
  ],
  [
    { text: "          ", color: B.void },
    { text: "█", color: B.warn },
    { text: "        ", color: B.void },
    { text: "█████", color: B.warn },
    { text: "        ", color: B.void },
    { text: "█", color: B.warn },
    { text: "          ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "██", color: B.warn },
    { text: "   ", color: B.void },
    { text: "███████████", color: B.warn },
    { text: "   ", color: B.void },
    { text: "██", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: " ", color: B.void },
    { text: "█████████████", color: B.warn },
    { text: " ", color: B.void },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "            ", color: B.void },
    { text: "██████", color: B.warn },
    { text: "░░░", color: B.ink },
    { text: "█", color: B.bolt },
    { text: "░░░", color: B.ink },
    { text: "██████", color: B.warn },
    { text: "            ", color: B.void },
  ],
  [
    { text: "             ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░", color: B.ink },
    { text: "██", color: B.bolt },
    { text: "░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "             ", color: B.void },
  ],
  [
    { text: "            ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░", color: B.ink },
    { text: "███", color: B.bolt },
    { text: "░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "            ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░", color: B.ink },
    { text: "████", color: B.bolt },
    { text: "░░░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░", color: B.ink },
    { text: "█", color: B.bolt },
    { text: "░░░░░░░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░", color: B.ink },
    { text: "██", color: B.bolt },
    { text: "░░░░░░░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░", color: B.ink },
    { text: "███", color: B.bolt },
    { text: "░░░░░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░", color: B.ink },
    { text: "███", color: B.bolt },
    { text: "░░░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "   ", color: B.void },
    { text: "██████████", color: B.warn },
    { text: "░░░░", color: B.ink },
    { text: "████", color: B.bolt },
    { text: "░░░░░░░░░", color: B.ink },
    { text: "██████████", color: B.warn },
    { text: "   ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░", color: B.ink },
    { text: "███", color: B.bolt },
    { text: "░░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░░", color: B.ink },
    { text: "██", color: B.bolt },
    { text: "░░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "██", color: B.warn },
    { text: "░░░░░░░", color: B.ink },
    { text: "█", color: B.bolt },
    { text: "░░░░░░░░░", color: B.ink },
    { text: "██", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░░░", color: B.ink },
    { text: "██", color: B.bolt },
    { text: "░░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░░░░", color: B.ink },
    { text: "██", color: B.bolt },
    { text: "░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░░░░░", color: B.ink },
    { text: "██", color: B.bolt },
    { text: "░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "            ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░░░", color: B.ink },
    { text: "█", color: B.bolt },
    { text: "░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "            ", color: B.void },
  ],
  [
    { text: "             ", color: B.void },
    { text: "███", color: B.warn },
    { text: "░░░░░", color: B.ink },
    { text: "█", color: B.bolt },
    { text: "░░░░░", color: B.ink },
    { text: "███", color: B.warn },
    { text: "             ", color: B.void },
  ],
  [
    { text: "            ", color: B.void },
    { text: "██████", color: B.warn },
    { text: "░░░", color: B.ink },
    { text: "█", color: B.bolt },
    { text: "░░░", color: B.ink },
    { text: "██████", color: B.warn },
    { text: "            ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "███", color: B.warn },
    { text: " ", color: B.void },
    { text: "█████████████", color: B.warn },
    { text: " ", color: B.void },
    { text: "███", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "           ", color: B.void },
    { text: "██", color: B.warn },
    { text: "   ", color: B.void },
    { text: "███████████", color: B.warn },
    { text: "   ", color: B.void },
    { text: "██", color: B.warn },
    { text: "           ", color: B.void },
  ],
  [
    { text: "          ", color: B.void },
    { text: "█", color: B.warn },
    { text: "        ", color: B.void },
    { text: "█████", color: B.warn },
    { text: "        ", color: B.void },
    { text: "█", color: B.warn },
    { text: "          ", color: B.void },
  ],
  [
    { text: "         ", color: B.void },
    { text: "█", color: B.warn },
    { text: "           ", color: B.void },
    { text: "█", color: B.warn },
    { text: "           ", color: B.void },
    { text: "█", color: B.warn },
    { text: "         ", color: B.void },
  ],
];

const LOGO_MINI = [
  " ╭────────────────────────────────────╮ ",
  " │  ▓█  ██   RAIO · TECH   ██  █▓     │ ",
  " ╰────────────────────────────────────╯ ",
];

type Tier = "xs" | "sm" | "md" | "lg";

export function buildRaioTechBrandBlock(tier: Tier): UiNode | null {
  if (tier === "xs") return null;
  const mini = tier === "sm";
  const fs = mini ? "10px" : tier === "md" ? "11px" : "12px";

  const wrap: Record<string, string | number> = {
    display: "block",
    textAlign: "center" as const,
    fontFamily: "monospace, ui-monospace, monospace",
    lineHeight: mini ? 1.35 : 1.15,
    padding: mini ? "6px 6px" : "10px 8px",
    marginBottom: mini ? "6px" : "8px",
    border: `1px solid ${B.border}`,
    borderRadius: "10px",
    background: B.card,
    maxWidth: "100%",
    boxSizing: "border-box",
    overflow: "hidden" as const,
  };

  const foot = h(
    "span",
    {
      display: "block",
      marginTop: mini ? "5px" : "6px",
      fontSize: mini ? "8px" : "9px",
      color: B.dim,
      letterSpacing: "0.05em",
      fontWeight: 600,
    },
    "raioscript · painel",
  );

  const graphic = mini
    ? LOGO_MINI.map((text) =>
        h(
          "span",
          {
            display: "block",
            whiteSpace: "pre" as const,
            color: B.acc,
            fontWeight: 700,
            fontSize: fs,
          },
          text,
        ),
      )
    : LOGO_FULL.map((parts) => rowBlock(parts, fs));

  const title = mini
    ? null
    : h(
        "span",
        {
          display: "block",
          marginTop: "8px",
          fontSize: fs,
          fontWeight: 800,
          color: B.hi,
          letterSpacing: "0.26em",
        },
        "RAIO  ·  TECH",
      );

  return h("span", wrap, frag(...graphic, ...(title ? [title] : []), foot));
}
