export function isBrowserDocumentHidden(): boolean {
  try {
    const d = (globalThis as unknown as { document?: { hidden?: boolean } }).document;
    return d?.hidden === true;
  } catch {
    return false;
  }
}
