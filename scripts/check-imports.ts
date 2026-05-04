const ROOT = `${import.meta.dir}/../src`;

const importSource = /from\s+["']([^"']+)["']/g;

function isAllowed(spec: string): boolean {
  if (spec.startsWith("./") || spec.startsWith("../")) return false;
  if (spec.startsWith("node:")) return false;
  if (spec === "@ns") return true;
  if (spec === "@react") return true;
  if (spec === "react" || spec === "react-dom") return true;
  if (spec.startsWith("lib/")) return true;
  if (spec.startsWith("scripts/")) return true;
  return false;
}

async function scanFile(path: string): Promise<string[]> {
  const text = await Bun.file(path).text();
  const bad: string[] = [];
  for (const m of text.matchAll(importSource)) {
    const spec = m[1] ?? "";
    if (!isAllowed(spec)) bad.push(`${path}: disallowed import source "${spec}"`);
  }
  return bad;
}

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  const glob = new Bun.Glob("**/*.ts");
  for await (const rel of glob.scan({ cwd: dir, onlyFiles: true })) {
    if (rel.endsWith(".test.ts")) continue;
    out.push(`${dir}/${rel}`);
  }
  return out;
}

const files = await walk(ROOT);
const problems: string[] = [];
for (const f of files) {
  problems.push(...(await scanFile(f)));
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
