export {};

declare global {
  const React: typeof import("@react");
  const ReactDOM: {
    createPortal: (child: unknown, container: Element | DocumentFragment, key?: unknown) => unknown;
  };
}
