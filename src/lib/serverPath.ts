import type { NS } from "@ns";

export function pathBetween(ns: NS, from: string, to: string): string[] | null {
  if (from === to) {
    return [from];
  }
  const queue: string[][] = [[from]];
  const visited = new Set<string>([from]);
  while (queue.length > 0) {
    const path = queue.shift();
    if (path === undefined || path.length === 0) {
      continue;
    }
    const tip = path[path.length - 1];
    if (tip === undefined) {
      continue;
    }
    for (const next of ns.scan(tip)) {
      if (visited.has(next)) {
        continue;
      }
      visited.add(next);
      const extended = [...path, next];
      if (next === to) {
        return extended;
      }
      queue.push(extended);
    }
  }
  return null;
}
