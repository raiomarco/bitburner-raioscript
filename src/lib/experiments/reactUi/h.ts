import type { UiNode } from "lib/experiments/reactUi/uiNode";

export type InlineStyle = Record<string, string | number>;

const rawCreate = React.createElement as (type: unknown, props?: unknown | null, ...child: unknown[]) => UiNode;

export function h(tag: string, style: InlineStyle | undefined, ...children: UiNode[]): UiNode {
  return rawCreate(tag, style ? { style } : null, ...children);
}

export function frag(...children: UiNode[]): UiNode {
  return rawCreate(React.Fragment, null, ...children);
}

export function hk(tag: string, reactKey: string, style: InlineStyle | undefined, ...children: UiNode[]): UiNode {
  return rawCreate(tag, { key: reactKey, ...(style ? { style } : {}) }, ...children);
}

export function hx(
  tag: string,
  props: Record<string, unknown> | null | undefined,
  style: InlineStyle | undefined,
  ...children: UiNode[]
): UiNode {
  const merged: Record<string, unknown> = { ...(props ?? {}) };
  if (style) merged.style = style;
  return rawCreate(tag, merged, ...children);
}
