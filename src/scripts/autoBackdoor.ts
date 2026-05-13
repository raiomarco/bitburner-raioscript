import type { NS } from "@ns";

import { IMPORTANT_BACKDOOR_HOSTS } from "lib/constants/backdoorImportantHosts";
import { type FrozenWork, freezeCurrentWork, resumeFrozenWork } from "lib/controlCenter/workResume";
import { listServers } from "lib/listServers";
import { pathBetween } from "lib/serverPath";

const HOME = "home";

function connectAlong(ns: NS, path: string[], verbose: boolean): boolean {
  const sig = ns.singularity;
  for (let i = 1; i < path.length; i++) {
    const hop = path[i];
    if (hop === undefined) {
      return false;
    }
    const ok = sig.connect(hop);
    if (!ok) {
      ns.tprint(`falha ao conectar em ${hop}`);
      return false;
    }
    if (verbose) {
      ns.tprint(`conectado: ${hop}`);
    }
  }
  return true;
}

function traceBack(ns: NS, path: string[], verbose: boolean): void {
  const sig = ns.singularity;
  for (let i = path.length - 2; i >= 0; i--) {
    const hop = path[i];
    if (hop === undefined) {
      continue;
    }
    sig.connect(hop);
    if (verbose) {
      ns.tprint(`volta: ${hop}`);
    }
  }
}

function ensureAt(ns: NS, dest: string, verbose: boolean): boolean {
  const sig = ns.singularity;
  const cur = sig.getCurrentServer();
  if (cur === dest) {
    return true;
  }
  const path = pathBetween(ns, cur, dest);
  if (!path) {
    ns.tprint(`sem caminho de ${cur} para ${dest}`);
    return false;
  }
  return connectAlong(ns, path, verbose);
}

function rootedBackdoorCandidates(ns: NS, onlyImportant: boolean): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const host of listServers(ns)) {
    if (seen.has(host)) {
      continue;
    }
    seen.add(host);
    if (host === HOME) {
      continue;
    }
    if (!ns.serverExists(host)) {
      continue;
    }
    if (!ns.hasRootAccess(host)) {
      continue;
    }
    const needHack = ns.getServerRequiredHackingLevel(host);
    if (!Number.isFinite(needHack) || needHack > ns.getHackingLevel()) {
      continue;
    }
    const srv = ns.getServer(host);
    if (srv.purchasedByPlayer) {
      continue;
    }
    if (srv.backdoorInstalled === true) {
      continue;
    }
    if (onlyImportant && !IMPORTANT_BACKDOOR_HOSTS.has(host)) {
      continue;
    }
    out.push(host);
  }
  out.sort((a, b) => a.localeCompare(b));
  return out;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["dry-run", false],
    ["only-important", false],
    ["verbose", false],
  ]) as {
    help: boolean;
    "dry-run": boolean;
    "only-important": boolean;
    verbose: boolean;
  };

  if (args.help) {
    ns.tprint("Instala backdoors via Singularity (conecta no grafo como no terminal).");
    ns.tprint(`Uso: run ${ns.getScriptName()} [--dry-run] [--only-important] [--verbose]`);
    ns.tprint("--dry-run: apenas mostra o que faria (sem conectar / sem installBackdoor)");
    ns.tprint(
      "--only-important: corporacoes/faccoes com specialName no servidor (lista em lib/constants/backdoorImportantHosts)",
    );
    ns.tprint("--verbose: um log por hop de connect");
    ns.tprint(
      "Requer API Singularity (BN4 ou SF4). Pausa trabalho/curso/etc., instala BD e retoma o que estava rodando (exceto grafting). Backdoor exige nivel de hack >= required do host (root nao basta).",
    );
    return;
  }

  if (!("singularity" in ns) || !ns.singularity) {
    ns.tprint("Singularity API indisponivel neste save.");
    return;
  }

  const sig = ns.singularity;

  const dryRun = args["dry-run"];
  const onlyImportant = args["only-important"];
  const verbose = args.verbose;

  const targets = rootedBackdoorCandidates(ns, onlyImportant);
  if (targets.length === 0) {
    ns.tprint("Nenhum host elegivel (root, hack >= required, sem backdoor, servidor nao comprado pelo jogador).");
    return;
  }

  let frozen: FrozenWork | null = null;
  if (!dryRun && sig.isBusy()) {
    const cur = sig.getCurrentWork();
    if (cur?.type === "GRAFTING") {
      ns.tprint("autoBackdoor: grafting ativo; não pausa automaticamente.");
      return;
    }
    frozen = freezeCurrentWork(ns, cur);
    if (cur !== null && frozen === null) {
      ns.tprint(
        "autoBackdoor: ocupado com ação não suportada para retomada (pare manualmente ou use só quando livre).",
      );
      return;
    }
    if (cur !== null) {
      sig.stopAction();
    }
  }

  ns.tprint(
    `${targets.length} host(s) na fila${onlyImportant ? " (somente importantes)" : ""}${dryRun ? " [dry-run]" : ""}.`,
  );

  let okCount = 0;
  try {
    for (const target of targets) {
      const pathFromHome = pathBetween(ns, HOME, target);
      if (!pathFromHome) {
        ns.tprint(`${target}: sem caminho desde ${HOME}, ignorado.`);
        continue;
      }

      if (dryRun) {
        ns.tprint(`${target}: ${pathFromHome.join(" -> ")} -> installBackdoor -> volta ao ${HOME}`);
        okCount++;
        continue;
      }

      if (!ensureAt(ns, HOME, verbose)) {
        ns.tprint(`nao foi possivel normalizar em ${HOME}; abortando.`);
        break;
      }

      if (!connectAlong(ns, pathFromHome, verbose)) {
        ns.tprint(`falha ao alcancar ${target}; abortando.`);
        break;
      }

      try {
        await sig.installBackdoor();
        ns.tprint(`[${target}] backdoor instalado`);
        okCount++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        ns.tprint(`[${target}] installBackdoor falhou: ${msg}`);
      } finally {
        traceBack(ns, pathFromHome, verbose);
      }
    }
  } finally {
    if (frozen !== null && !dryRun) {
      const okResume = resumeFrozenWork(ns, frozen);
      if (!okResume) {
        ns.tprint("autoBackdoor: não foi possível retomar o trabalho anterior; recomece manualmente se precisar.");
      }
    }
  }

  ns.tprint(`Concluido: ${okCount} / ${targets.length}.`);
}
