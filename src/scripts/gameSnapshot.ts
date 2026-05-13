import type { NS, Player } from "@ns";

import { formatHacknetMaxNodesUi } from "lib/controlCenter/hacknetRoutine";
import { listServers } from "lib/listServers";

const MAX_LINES_ROOTED_DETAIL = 80;
const MAX_AUG_LIST_CHARS = 2000;

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help || ns.args.includes("--help") || ns.args.includes("-h")) {
    ns.tprint("Roda uma vez e imprime um resumo para colar num chat (agente/I.A.).");
    ns.tprint(`Uso: run ${ns.getScriptName()}`);
    return;
  }

  const p = ns.getPlayer() as Player;
  const hp = `${p.hp.current} / ${p.hp.max}`;
  const factions = [...p.factions].sort().join(", ") || "(nenhuma)";
  const jobs = [...Object.keys(p.jobs)].sort().join(", ") || "(sem jobs objeto)";

  ns.tprint("========== BITBURNER SNAPSHOT ==========");
  ns.tprint("");
  ns.tprint("=== Script / host atual ===");
  ns.tprint(`Hostname: ${ns.getHostname()} | arquivo: ${ns.getScriptName()}`);
  ns.tprint("");
  ns.tprint("=== Player (NS.getPlayer) ===");
  ns.tprint(`Dinheiro (player.money): ${p.money}`);
  ns.tprint(`Cidade: ${p.city}`);
  ns.tprint(`Local (location): ${p.location}`);
  ns.tprint(`Karma: ${p.karma}`);
  ns.tprint(`HP: ${hp}`);
  ns.tprint(`Tempo total de jogo (ms): ${p.totalPlaytime}`);
  ns.tprint(`Entropia: ${p.entropy}`);
  ns.tprint(`Faction(s): ${factions}`);
  ns.tprint(`Job(s): ${jobs}`);
  ns.tprint("");
  ns.tprint("=== Skills (nivel | exp) ===");
  const sk = p.skills;
  const xp = p.exp;
  const skillKeys = ["hacking", "strength", "defense", "dexterity", "agility", "charisma"] as const;
  for (const k of skillKeys) {
    ns.tprint(`  ${k}: nivel ${sk[k]} | exp ${xp[k]}`);
  }
  ns.tprint("");
  ns.tprint("=== Multipliers hacking (compacto JSON) ===");
  const mh = {
    hacking: p.mults.hacking,
    hacking_chance: p.mults.hacking_chance,
    hacking_exp: p.mults.hacking_exp,
    hacking_money: p.mults.hacking_money,
    hacking_speed: p.mults.hacking_speed,
    hacking_grow: p.mults.hacking_grow,
  };
  ns.tprint(JSON.stringify(mh));
  ns.tprint("");

  ns.tprint("=== Home ===");
  const hmax = ns.getServerMaxRam("home");
  const hused = ns.getServerUsedRam("home");
  ns.tprint(`RAM home: ${hused.toFixed(2)} / ${hmax.toFixed(2)} GB`);
  ns.tprint(`Money ns.getServerMoneyAvailable(home): ${ns.getServerMoneyAvailable("home")}`);
  ns.tprint("");

  ns.tprint("=== Rede ===");
  ns.tprint(`TOR: ${ns.hasTorRouter() ? "sim" : "nao"}`);
  ns.tprint("");

  ns.tprint("=== Cloud servers (ns.cloud) ===");
  try {
    const cloudHosts = [...ns.cloud.getServerNames()];
    cloudHosts.sort();
    ns.tprint(`Cloud: ${cloudHosts.length} / limite ${ns.cloud.getServerLimit()}`);
    for (const host of cloudHosts) {
      ns.tprint(
        `  ${host} | RAM max ${ns.getServerMaxRam(host)} GB | usada ${ns.getServerUsedRam(host).toFixed(2)} GB`,
      );
    }
  } catch {
    ns.tprint("Cloud API indisponivel nesta run.");
  }
  ns.tprint("");

  ns.tprint("=== Hacknet (ns.hacknet) ===");
  try {
    ns.tprint(`Hacknet Nodes: ${ns.hacknet.numNodes()} / ${formatHacknetMaxNodesUi(ns.hacknet.maxNumNodes())}`);
  } catch {
    ns.tprint("ns.hacknet nao disponivel.");
  }
  ns.tprint("");

  ns.tprint("=== Singularity ===");
  try {
    if ("singularity" in ns && ns.singularity) {
      let allOwned = [...ns.singularity.getOwnedAugmentations(false)].sort().join(", ") || "(nenhuma entrada)";
      if (allOwned.length > MAX_AUG_LIST_CHARS) {
        allOwned = `${allOwned.slice(0, MAX_AUG_LIST_CHARS)}...`;
      }
      ns.tprint(`Augs todas (getOwnedAugmentations false): ${allOwned}`);
      ns.tprint(
        `Augs instaladas apenas: ${[...ns.singularity.getOwnedAugmentations(true)].sort().join(", ") || "(nenhuma)"}`,
      );
      try {
        const sf = ns.singularity.getOwnedSourceFiles();
        ns.tprint(`Source-files: ${JSON.stringify(sf)}`);
      } catch {
        ns.tprint("Source-files nao disponivel aqui.");
      }
    }
  } catch {
    ns.tprint("Singularity nao disponivel nesta run.");
  }
  ns.tprint("");

  const uniq = [...new Set([...listServers(ns), "home"])].sort();
  const rootedHosts = uniq.filter((h) => ns.serverExists(h) && ns.hasRootAccess(h));
  ns.tprint("=== Servidores com root (DFS desde home via listServers + home) ===");
  ns.tprint(`Total rooted: ${rootedHosts.length}`);
  ns.tprint("host | hackReq | portsNUKE | RAMmaxGB | maxMoney");
  let printed = 0;
  for (const host of rootedHosts) {
    if (printed >= MAX_LINES_ROOTED_DETAIL) {
      ns.tprint(`... omitidos mais ${rootedHosts.length - printed} host(s)`);
      break;
    }
    let hackReq = -1;
    let portsReq = -1;
    let maxMoney = -1;
    try {
      hackReq = ns.getServerRequiredHackingLevel(host);
    } catch {}
    try {
      portsReq = ns.getServerNumPortsRequired(host);
    } catch {}
    try {
      maxMoney = ns.getServerMaxMoney(host);
    } catch {}
    const mr = ns.getServerMaxRam(host);
    ns.tprint(`${host} | ${hackReq} | ${portsReq} | ${mr} | ${maxMoney}`);
    printed++;
  }

  ns.tprint("");
  ns.tprint("=== Home *.exe /.lit ===");
  const files = ns.ls("home");
  ns.tprint(
    files
      .filter((f) => f.endsWith(".exe") || f.endsWith(".lit"))
      .sort()
      .join(", ") || "(vazio)",
  );
  ns.tprint("");
  ns.tprint("========== FIM SNAPSHOT ==========");
}
