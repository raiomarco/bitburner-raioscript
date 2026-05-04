const TYPES_URL =
  "https://raw.githubusercontent.com/bitburner-official/bitburner-src/stable/src/ScriptEditor/NetscriptDefinitions.d.ts";
const OUT = `${import.meta.dir}/../NetscriptDefinitions.d.ts`;

const force = process.argv.includes("--force");

async function main() {
  const existing = await Bun.file(OUT).exists();
  if (existing && !force) {
    return;
  }
  try {
    const res = await fetch(TYPES_URL);
    if (!res.ok) {
      console.error(`setup-types: failed to fetch NetscriptDefinitions (${res.status}). Run: bun run setup:types`);
      process.exit(0);
      return;
    }
    const text = await res.text();
    await Bun.write(OUT, text);
  } catch (e) {
    console.error("setup-types: network error. Run later: bun run setup:types");
    console.error(e);
    process.exit(0);
  }
}

await main();
