import { mkdir, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

const root = `${import.meta.dir}/..`;
const scriptsDir = `${root}/dist/scripts`;

let debounce: ReturnType<typeof setTimeout> | undefined;

async function scriptsDirExists(): Promise<boolean> {
  try {
    return (await stat(scriptsDir)).isDirectory();
  } catch {
    return false;
  }
}

async function flatten(): Promise<void> {
  if (!(await scriptsDirExists())) {
    return;
  }
  for await (const rel of new Bun.Glob("**/*.js").scan({ cwd: scriptsDir, onlyFiles: true })) {
    const from = join(scriptsDir, rel);
    const to = join(root, "dist", rel);
    await mkdir(dirname(to), { recursive: true });
    await Bun.write(to, await Bun.file(from).bytes());
  }
  for await (const rel of new Bun.Glob("**/*.js.map").scan({ cwd: scriptsDir, onlyFiles: true })) {
    const from = join(scriptsDir, rel);
    const to = join(root, "dist", rel);
    await mkdir(dirname(to), { recursive: true });
    await Bun.write(to, await Bun.file(from).bytes());
  }
  await rm(scriptsDir, { recursive: true, force: true });
}

async function debouncedFlatten(): Promise<void> {
  if (debounce !== undefined) {
    clearTimeout(debounce);
  }
  debounce = setTimeout(() => {
    debounce = undefined;
    void flatten();
  }, 200);
}

const watchMode = process.argv.includes("--watch");

if (watchMode) {
  setInterval(() => {
    void debouncedFlatten();
  }, 800);
} else {
  await flatten();
}
