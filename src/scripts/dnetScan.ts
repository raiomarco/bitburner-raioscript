import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()}`);
    ns.tprint(
      `Rode no host em que você está no jogo. Lista vizinhos darknet (probe), profundidade, charisma, dicas de auth, .cache, stasis e instabilidade.`,
    );
    return;
  }

  if (!("dnet" in ns) || ns.dnet === undefined) {
    ns.tprint("dnet indisponível neste save/bitnode.");
    return;
  }

  if (!ns.fileExists("DarkscapeNavigator.exe", "home")) {
    ns.tprint("DarkscapeNavigator.exe ausente — compra na Darkweb (precisa TOR) para usar dnet.");
    return;
  }

  for (const x of [
    "dnet.isDarknetServer",
    "dnet.probe",
    "dnet.getDepth",
    "dnet.getServerRequiredCharismaLevel",
    "dnet.getServerAuthDetails",
    "dnet.getDarknetInstability",
    "dnet.getStasisLinkLimit",
    "dnet.getStasisLinkedServers",
  ]) {
    ns.disableLog(x);
  }

  const d = ns.dnet;
  const here = ns.getHostname();
  const ch = ns.getPlayer().skills.charisma;
  let localDn = false;
  try {
    localDn = d.isDarknetServer(here) === true;
  } catch {
    localDn = false;
  }
  ns.tprint(`host: ${here} | charisma: ${ch}`);
  ns.tprint(`isDarknetServer(${here}): ${String(localDn)}`);

  if (localDn) {
    try {
      const self = d.getServerAuthDetails(here);
      const depthHere = d.getDepth(here);
      ns.tprint(
        `local: depth=${String(depthHere)} sessão=${String(self.hasSession)} hint=${self.passwordHint} len=${String(self.passwordLength)} fmt=${self.passwordFormat} modelo=${self.modelId}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      ns.tprint(`local auth details: erro: ${msg}`);
    }
  } else {
    ns.tprint("local: não é servidor darknet (ex.: home) — auth local omitido; veja vizinhos abaixo.");
  }

  let instab: unknown;
  try {
    instab = d.getDarknetInstability();
  } catch {
    instab = null;
  }
  ns.tprint(`instabilidade: ${JSON.stringify(instab)}`);
  ns.tprint(
    `stasis: limite=${d.getStasisLinkLimit()} | ligados=${d.getStasisLinkedServers().join(", ") || "(nenhum)"}`,
  );

  const neighbors = [...d.probe()].sort((a, b) => a.localeCompare(b));
  ns.tprint(`vizinhos: ${neighbors.join(", ") || "(nenhum)"}`);

  for (const h of neighbors) {
    const isDn = d.isDarknetServer(h);
    if (!isDn) {
      ns.tprint(`[${h}] não-darknet`);
      continue;
    }
    const depth = d.getDepth(h);
    const reqC = d.getServerRequiredCharismaLevel(h);
    try {
      const det = d.getServerAuthDetails(h);
      ns.tprint(
        `[${h}] depth=${depth} reqCharisma=${reqC} sessão=${det.hasSession} direto=${det.isConnectedToCurrentServer} hint=${det.passwordHint} len=${det.passwordLength} fmt=${det.passwordFormat} modelo=${det.modelId}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      ns.tprint(`[${h}] auth: erro: ${msg}`);
    }
  }

  const caches = ns.ls(here).filter((f) => f.endsWith(".cache"));
  ns.tprint(`.cache aqui: ${caches.join(", ") || "(nenhum)"}`);
}
